import {VM} from '@ethereumjs/vm'
import {Address,Account,hexToBytes} from '@ethereumjs/util'
import {Common,Chain,Hardfork} from '@ethereumjs/common'
import {Interface,concat} from 'ethers'
importScripts('./soljson.js')
let compiled
const compile=self.Module.cwrap('solidity_compile','string',['string','number','number'])
function args(s){
 let v=JSON.parse(s||'[]',(_,n)=>{if(typeof n==='number'&&!Number.isSafeInteger(n))throw Error('大整数请加双引号');return n})
 if(!Array.isArray(v))throw Error('参数请使用 JSON 数组')
 return v
}
function check(r){
 if(r.execResult.exceptionError)throw Error('EVM · '+r.execResult.exceptionError.error+'，请检查参数、余额与 Gas 上限')
}
self.onmessage=async({data:d})=>{
 try{
 if(d.src!==undefined){
 let out=JSON.parse(compile(JSON.stringify({language:'Solidity',sources:{'Input.sol':{content:d.src}},settings:{evmVersion:'cancun',outputSelection:{'*':{'*':['abi','evm.bytecode.object','evm.deployedBytecode.sourceMap']}}}}),0,0))
 const err=out.errors?.filter(x=>x.severity==='error')
 if(err?.length)throw Error(err.map(x=>x.formattedMessage).join('\n'))
 compiled=out.contracts?.['Input.sol']||{}
 let list=[]
 for(let [name,c] of Object.entries(compiled)){
 if(!c.evm.bytecode.object)continue
 let abi=new Interface(c.abi)
 abi.forEachFunction(f=>list.push({name,fn:f.format(),inputs:f.inputs.map(x=>x.format('full')),ctor:abi.deploy.inputs.map(x=>x.format('full'))}))
 }
 if(!list.length)throw Error('请提供含 public 或 external 函数的可部署合约')
 return postMessage({list})
 }
 let c=compiled[d.name], abi=new Interface(c.abi)
 let vm=await VM.create({common:new Common({chain:Chain.Mainnet,hardfork:Hardfork.Cancun})})
 let caller=Address.fromString('0x'+'11'.repeat(20))
 await vm.stateManager.putAccount(caller,Account.fromAccountData({balance:10n**25n}))
 let dep=await vm.evm.runCall({caller,data:hexToBytes(concat(['0x'+c.evm.bytecode.object,abi.encodeDeploy(args(d.construct))])),gasLimit:30000000n})
 check(dep)
 await vm.evm.journal.cleanup()
 vm.stateManager.originalStorageCache.clear()
 const to=dep.createdAddress,code=await vm.stateManager.getContractCode(to)
 let lines=[],line=1
 for(let b of new TextEncoder().encode(d.source)){lines.push(line);if(b===10)line++}
 let pc=0, map=[], fields=[]
 for(let item of c.evm.deployedBytecode.sourceMap.split(';')){
 item.split(':').forEach((v,i)=>{if(v!=='')fields[i]=+v})
 if(fields[2]===0&&fields[1]>0&&lines[fields[0]]===lines[fields[0]+fields[1]-1])map[pc]=lines[fields[0]]
 let op=code[pc];pc+=1+(op>=96&&op<=127?op-95:0)
 }
 let hits=[],last,count=0
 vm.evm.events.on('step',s=>{
 if(s.depth!==0)return
 let l=map[s.pc]
 if(l&&l!==last&&d.pins.includes(l)){
 count++
 if(hits.length<500)hits.push({line:l,gas:Number(s.gasLeft)})
 }
 if(l)last=l
 })
 let limit=BigInt(d.limit)
 if(limit<1||limit>30000000n)throw Error('Gas 上限范围为 1 至 30,000,000')
 let run=await vm.evm.runCall({caller,to,data:hexToBytes(abi.encodeFunctionData(d.fn,args(d.params))),gasLimit:limit,value:BigInt(d.value||0)})
 check(run)
 let used=Number(run.execResult.executionGasUsed)
 postMessage({hits,used,count,limit:Number(limit),result:JSON.stringify(abi.decodeFunctionResult(d.fn,run.execResult.returnValue),(_,v)=>typeof v==='bigint'?String(v):v)})
 }catch(e){postMessage({error:e.message})}
}
