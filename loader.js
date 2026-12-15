import parts from './parts.json'
let pending,done=0
const pieces=[]
async function part(i){
 const {name,integrity}=parts[i]
 if(pieces[i])return
 for(let attempt=0;attempt<3;attempt++){
 const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),25000)
 try{
 const response=await fetch(name+(attempt?'?retry='+attempt:''),{integrity,signal:ctrl.signal})
 if(!response.ok)throw Error('HTTP '+response.status)
 pieces[i]=await response.arrayBuffer()
 done++
 return
 }catch(error){
 if(attempt===2)throw error
 await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)))
 }finally{clearTimeout(timeout)}
 }
}
async function runtime(){
 let next=0
 const results=await Promise.allSettled(Array.from({length:4},async()=>{
 while(next<parts.length)await part(next++)
 }))
 if(results.some(r=>r.status==='rejected'))throw Error('编译器下载中断，已保留成功下载的部分。请检查网络并点击「运行分析」重试。')
 const stream=new Blob(pieces).stream().pipeThrough(new DecompressionStream('gzip'))
 return URL.createObjectURL(new Blob([await new Response(stream).arrayBuffer()],{type:'text/javascript'}))
}
export function progress(){return '加载本地编译器 · '+done+' / '+parts.length}
export function loadRuntime(){
 if(!globalThis.DecompressionStream)throw Error('请使用支持 gzip 解压的新版浏览器。')
 return pending??=runtime().catch(e=>{pending=null;throw e})
}
