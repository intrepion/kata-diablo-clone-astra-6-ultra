const assert=require('node:assert/strict'),fs=require('node:fs'),{fork,spawnSync}=require('node:child_process');

let cliIndex=0;
for(const [args,expected] of [
 [['--port','0'],/Port must be an integer/],
 [['--port=65536'],/Port must be an integer/],
 [['--port=abc'],/Port must be an integer/],
 [['--help'],/Unknown option/],
]){
 const report='server-cli-'+(cliIndex++)+'.json';
 const result=spawnSync(process.execPath,['--require','./bridge.cjs','scripts/server.mjs',...args],{
   encoding:'utf8',timeout:3000,env:{...process.env,ASHVEIL_COVERAGE_ON_EXIT:report},
 });
 assert.ifError(result.error);
 assert.equal(result.status,1);
 assert.match(result.stderr,expected);
}
const child=fork('scripts/server.mjs',['--port=4173'],{
 execArgv:['--require','./bridge.cjs'],stdio:['ignore','pipe','pipe','ipc'],
 env:{...process.env,ASHVEIL_FILESYSTEM_FIXTURES:'1',ASHVEIL_COVERAGE_ON_EXIT:'server-cli-shutdown.json'},
});
child.stderr.resume();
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
   for(const [route,method,status,text] of [
     ['/missing-building-image.png','GET',404,'Not found'],
     ['/src/','GET',404,'Not found'],
     ['/src/style.css/not-a-directory','GET',404,'Not found'],
     ['/coverage-denied.png','GET',403,'Forbidden'],
     ['/coverage-unavailable.png','GET',500,'Internal server error'],
     ['/','OPTIONS',405,'Method not allowed'],
   ]){
     const response=await fetch(base+route,{method,signal:AbortSignal.timeout(2000)});
     assert.equal(response.status,status);
     assert.equal(await response.text(),text);
     assert.equal(response.headers.get('x-content-type-options'),'nosniff');
     assert.equal(response.headers.get('cache-control'),'no-cache');
     if(status===405)assert.equal(response.headers.get('allow'),'GET, HEAD');
   }
   const fixture=Buffer.from([0,127,128,255]);
   fs.writeFileSync('coverage-sample.bin',fixture);
   const binary=await fetch(base+'/coverage-sample.bin?cache=0',{signal:AbortSignal.timeout(2000)});
   assert.equal(binary.headers.get('content-type'),'application/octet-stream');
   assert.deepEqual(Buffer.from(await binary.arrayBuffer()),fixture);
   const wait=read(); child.send('coverage');
   const f=(await wait).cov['scripts/server.mjs']; assert.ok(f);
   fs.writeFileSync(process.argv[2],JSON.stringify(f,null,2));
   const exit=new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>reject(Error('server shutdown timeout')),3000);
     child.once('exit',(code,signal)=>{clearTimeout(timer);resolve([code,signal]);});
   });
   child.kill('SIGTERM');
   assert.deepEqual(await exit,[0,null]);
   console.log('Loopback assets, HTTP and filesystem responses, CLI validation, and clean shutdown verified');
 } finally { child.kill(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
