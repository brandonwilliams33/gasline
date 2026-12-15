import {Interface,getAddress} from 'ethers'
const $=id=>document.getElementById(id)
const iface=new Interface(['function attack(address target,uint256 gasBase,uint256 attempts) returns(uint256)','function entrant() view returns(address)'])
const state={account:null,match:null,target:null,attacker:null}
function show(text,type=''){ $('status').textContent=text;$('status').className=type }
function address(id){try{return getAddress($(id).value.trim())}catch{throw Error(id==='target'?'关卡地址无效':'中间合约地址无效')}}
async function rpc(method,params=[]){return window.ethereum.request({method,params})}
async function setup(){
 if(!window.ethereum)throw Error('没有检测到钱包。请在安装 MetaMask 的浏览器中打开。')
 const chain=await rpc('eth_chainId')
 if(chain!=='0xaa36a7')throw Error('当前钱包网络不是 Sepolia，请切换到 Sepolia。')
 const accounts=await rpc('eth_requestAccounts')
 if(!accounts.length)throw Error('请先连接钱包。')
 state.account=getAddress(accounts[0]);state.target=address('target');state.attacker=address('attacker')
 for(const [name,addr] of [['关卡',state.target],['中间合约',state.attacker]]){
  if(await rpc('eth_getCode',[addr,'latest'])==='0x')throw Error(name+'地址在 Sepolia 没有合约代码。')
 }
 $('account').textContent='当前钱包 '+state.account
}
function reverted(error){
 const s=JSON.stringify(error,(_,v)=>typeof v==='bigint'?String(v):v).toLowerCase()
 return /execution reverted|revert|no matching gas value/.test(s)
}
async function probe(base,size){
 const data=iface.encodeFunctionData('attack',[state.target,base,size])
 try{
  const result=await rpc('eth_call',[{from:state.account,to:state.attacker,data,gas:'0x2dc6c0'},'latest'])
  return iface.decodeFunctionResult('attack',result)[0]
 }catch(e){if(reverted(e))return 0n;throw e}
}
$('find').onclick=async()=>{
 $('find').disabled=true;$('send').disabled=true;state.match=null;show('正在检查钱包和合约…')
 try{
  await setup()
  const base=24573n,total=8191n,chunk=128n
  for(let offset=0n;offset<total;offset+=chunk){
   const size=total-offset<chunk?total-offset:chunk
   show('链下模拟中 · 已检查 '+offset+' / '+total+' 个 Gas 值')
   const found=await probe(base+offset,size)
   if(found){state.match=found;break}
  }
  if(!state.match)throw Error('完整周期内未命中。请核对关卡地址以及中间合约是否使用本页约定的 attack 函数。')
  $('found').textContent=state.match.toString()
  $('send').disabled=false
  show('已找到 '+state.match+' Gas。现在可发送一次尝试。','ok')
 }catch(e){show(e.message||String(e),'error')}
 finally{$('find').disabled=false}
}
$('send').onclick=async()=>{
 $('send').disabled=true
 try{
  await setup()
  if(!state.match)throw Error('请先完成链下模拟。')
  const data=iface.encodeFunctionData('attack',[state.target,state.match,1])
  show('正在钱包中确认交易…')
  const hash=await rpc('eth_sendTransaction',[{from:state.account,to:state.attacker,data,gas:'0x493e0'}])
  $('tx').href='https://sepolia.etherscan.io/tx/'+hash;$('tx').textContent='查看交易 '+hash.slice(0,12)+'…';$('tx').hidden=false
  show('交易已提交。请在区块浏览器确认状态，再读取 entrant。','ok')
 }catch(e){show(e.message||String(e),'error');$('send').disabled=false}
}
$('check').onclick=async()=>{
 try{await setup();const data=iface.encodeFunctionData('entrant');const raw=await rpc('eth_call',[{to:state.target,data},'latest']);const entrant=iface.decodeFunctionResult('entrant',raw)[0];show('entrant = '+entrant+(entrant.toLowerCase()===state.account.toLowerCase()?' · 已是当前钱包':' · 尚未成为当前钱包'),entrant.toLowerCase()===state.account.toLowerCase()?'ok':'')}
 catch(e){show(e.message||String(e),'error')}
}
for(const id of ['target','attacker'])$(id).oninput=()=>{state.match=null;$('send').disabled=true;$('found').textContent='—'}
