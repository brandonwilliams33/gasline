const {chromium}=require('playwright');
(async()=>{let b=await chromium.launch({channel:'chrome'});try{
let p=await b.newPage(),fail=0,total=0,first=''
await p.route('**/runtime-*',r=>{let name=r.request().url().split('?')[0];first||=name;total++;return name===first&&++fail<=3?r.abort():r.continue()})
await p.goto('http://localhost:8765')
await p.getByText('加载失败').waitFor()
await p.click('#run')
await p.getByText('✓ 已完成').waitFor()
console.log('recovered',total,fail)
if(total!==18||fail!==4)throw Error('unexpected request count')
}finally{await b.close()}})()
