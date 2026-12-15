import {loadRuntime,progress} from './loader.js'
let generation=0
import CM from 'codemirror'
import 'codemirror/lib/codemirror.css'
import 'codemirror/mode/clike/clike'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './style.css'
const $=id=>document.getElementById(id)
const demo=`// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract Counter {
    uint256 public total;

    function accumulate(uint256 n)
        external returns (uint256)
    {
        uint256 sum = 0;

        // Accumulate locally
        for (uint256 i = 0; i < n; i++) {
            sum += i;
        }

        // Write to storage
        total = sum;

        return total;
    }
}`
const ed=CM.fromTextArea($('editor'),{lineNumbers:true,gutters:['pins','CodeMirror-linenumbers'],mode:{name:'clike',keywords:Object.fromEntries('pragma solidity contract function public external returns return for uint256 private view pure if else require mapping address bool memory storage calldata internal event emit payable constructor string bytes'.split(' ').map(w=>[w,true]))},lineWrapping:true,tabSize:4})
let worker,timer,delay,list=[],pins=[],running=false
const fmt=n=>n.toLocaleString('en-US')
function mark(){
 ed.clearGutter('pins')
 pins.forEach(l=>{let p=document.createElement('div');p.className='dot';ed.setGutterMarker(l-1,'pins',p)})
 $('num').textContent='●  '+pins.length+' 个断点'
}
function message(t,s='待运行'){
 $('trace').textContent=t;$('status').textContent=s
}
function stop(){
 generation++
 clearTimeout(timer);worker?.terminate();worker=null;running=false;$('run').textContent='▶　运行分析'
}
function stale(){if(running)stop();message('点击「运行分析」更新轨迹')}
ed.on('gutterClick',(_,n)=>{let l=n+1;pins=pins.includes(l)?pins.filter(x=>x!==l):[...pins,l];mark();stale()})
$('clear').onclick=()=>{pins=[];mark();stale()}
function load(src,sample=false){
 ed.setValue(src);pins=sample?[10,18,20]:[];mark();$('params').value=sample?'[8]':'[]';$('construct').value='[]';$('value').value='0';$('limit').value='3000000';compile(sample)
}
ed.on('change',(_,c)=>{
 let delta=c.text.length-1-(c.to.line-c.from.line)
 pins=pins.flatMap(l=>l<=c.from.line?[l]:l>c.to.line+1?[l+delta]:c.from.line===c.to.line?[l]:[])
 mark();stop();clearTimeout(delay);list=[];$('method').replaceChildren();message('正在检查源码…','编译中');delay=setTimeout(()=>compile(false),650)
})
function dispatch(d){
 running=true;$('run').textContent='■　停止'
 timer=setTimeout(()=>{stop();message('执行超时，请减少循环次数或检查代码','超时')},30000)
 worker.postMessage(d)
}
async function compile(auto){
 clearTimeout(delay);stop()
 const id=generation
 running=true;$('run').textContent='■　停止'
 const tick=()=>{if(id===generation)message(progress(),'加载中')}
 tick()
 const interval=setInterval(tick,250)
 try{
 const url=await loadRuntime()
 if(id!==generation)return
 worker=new Worker(url)
 }catch(e){if(id===generation){stop();message(e.message,'加载失败')}return}
 finally{clearInterval(interval)}
 worker.onerror=e=>{stop();message(e.message||'请重新加载页面','加载失败')}
 worker.onmessage=({data:d})=>{
 clearTimeout(timer);running=false;$('run').textContent='▶　运行分析'
 if(d.error)return message(d.error,'出错')
 if(d.list){
 list=d.list;$('method').replaceChildren(...list.map((v,i)=>new Option(v.name+' · '+v.fn,i)))
 config();if(auto)run()
 }else render(d)
 }
 message('正在本地编译 Solidity…','编译中');dispatch({src:ed.getValue()})
}
function config(){
 let f=list[+$('method').value];if(!f)return
 for(let [id,key] of [['ctor','ctor'],['arg','inputs']]){
 $(id).hidden=!f[key].length;$(id).firstChild.textContent=(id==='ctor'?'构造参数':'函数参数')+' · '+f[key].join(', ')
 }
 stale()
}
$('method').onchange=()=>{$('params').value='[]';config()}
document.querySelectorAll('article input').forEach(el=>el.oninput=stale)
function run(){
 if(running){stop();message('已停止');return}
 if(!worker||!list.length)return compile(true)
 let f=list[+$('method').value]
 message('正在运行本地 EVM…','运行中')
 dispatch({...f,source:ed.getValue(),params:f.inputs.length?$('params').value:'[]',construct:f.ctor.length?$('construct').value:'[]',value:$('value').value,limit:$('limit').value,pins})
}
function render({hits,used,count,limit,result}){
 message('','✓ 已完成')
 let box=$('trace')
 box.innerHTML='<div class="total">执行消耗 <strong>'+fmt(used)+'</strong> gas <i></i>'+count+' 次命中</div>'
 function row(label,gas,l){
 let el=document.createElement(l?'button':'div');el.className='row'
 el.innerHTML='<b>'+label+'</b><i></i>'+fmt(gas)
 if(l)el.onclick=()=>{ed.setCursor(l-1,0);ed.scrollIntoView({line:l-1,ch:0},80);ed.focus();let h=ed.addLineClass(l-1,'background','flash');setTimeout(()=>ed.removeLineClass(h,'background','flash'),900)}
 box.append(el)
 }
 row('调用开始 · Gas 剩余',limit)
 let prev=limit
 if(count<=500)hits.push({gas:limit-used})
 for(let h of hits){
 let cost=prev-h.gas
 let bar=document.createElement('div');bar.className='bar'
 bar.innerHTML='<div><span style="width:'+Math.max(0.6,100*cost/(used||1))+'%"></span></div>−'+fmt(cost)
 box.append(bar);row(h.line?'L'+h.line:'调用结束',h.gas,h.line);prev=h.gas
 }
 let info=document.createElement('p')
 info.textContent=(count>500?'仅显示前 500 次命中。':!count?'未命中断点，请点击可执行语句的行号。':'')+' 返回值 '+result
 box.append(info)
}
$('run').onclick=run
document.onkeydown=e=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();run()}}
$('open').onclick=()=>$('upload').click()
$('upload').onchange=async e=>{let file=e.target.files[0];if(file)load(await file.text());e.target.value=''}
$('example').onclick=()=>load(demo,true)
$('help').onclick=()=>document.querySelector('dialog').showModal()
$('close').onclick=()=>document.querySelector('dialog').close()
load(demo,true)
