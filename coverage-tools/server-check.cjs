const assert=require('node:assert/strict'),fs=require('node:fs'),{fork}=require('node:child_process');

const child=fork('scripts/server.mjs',[],{execArgv:['--require','./bridge.cjs'],stdio:['ignore','pipe','pipe','ipc']});
const read=()=>new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('server response timeout')),4000);child.once('message',m=>{clearTimeout(t);resolve(m);});});
(async()=>{
 try {
   const {port}=await read(); assert.ok(Number.isInteger(port)&&port>0);
   const base='http://127.0.0.1:'+port;
   for(const [route,file,mime] of [['/','index.html','text/html'],['/src/style.css','src/style.css','text/css'],['/src/favicon.svg','src/favicon.svg','image/svg+xml'],['/src/main.js','src/main.js','javascript']]){
     const expected=fs.readFileSync(file);
     const res=await fetch(base+route,{signal:AbortSignal.timeout(2000)});
     assert.equal(res.status,200); assert.ok(res.headers.get('content-type').includes(mime),route);
     assert.equal(Number(res.headers.get('content-length')),expected.length);
     assert.deepEqual(Buffer.from(await res.arrayBuffer()),expected);
     const head=await fetch(base+route,{method:'HEAD',signal:AbortSignal.timeout(2000)});
     assert.equal(head.status,200); assert.equal(head.headers.get('content-length'),res.headers.get('content-length'));
     assert.equal((await head.arrayBuffer()).byteLength,0);
   }
   const wait=read(); child.send('coverage');
   const f=(await wait).cov['scripts/server.mjs']; assert.ok(f);
   fs.writeFileSync(process.argv[2],JSON.stringify(f,null,2));
   console.log('8 normal loopback GET/HEAD responses verified');
 } finally { child.kill(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
