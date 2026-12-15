const fs=require('node:fs'),crypto=require('node:crypto'),zlib=require('node:zlib')
const data=zlib.gzipSync(Buffer.concat([fs.readFileSync('docs/soljson.js'),Buffer.from('\n;\n'),fs.readFileSync('runtime.tmp.js')]),{level:9})
let parts=[]
for(let i=0;i<data.length;i+=480000){
 const part=data.subarray(i,i+480000)
 const hash=crypto.createHash('sha256').update(part).digest()
 const name='runtime-'+hash.toString('hex').slice(0,16)+'.bin'
 fs.writeFileSync('docs/'+name,part)
 parts.push({name,integrity:'sha256-'+hash.toString('base64')})
}
fs.writeFileSync('parts.json',JSON.stringify(parts))
