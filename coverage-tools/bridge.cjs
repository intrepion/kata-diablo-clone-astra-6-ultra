const http=require('node:http'),fs=require('node:fs'),listen=http.Server.prototype.listen;
http.Server.prototype.listen=function(...args){this.once('listening',()=>process.send({port:this.address().port}));return listen.call(this,0,...args.slice(1))};
process.on('message',()=>process.send({cov:globalThis.__coverage__}));

if(process.env.ASHVEIL_COVERAGE_ON_EXIT)process.on('exit',()=>fs.writeFileSync(process.env.ASHVEIL_COVERAGE_ON_EXIT,JSON.stringify(globalThis.__coverage__)));

if(process.env.ASHVEIL_FILESYSTEM_FIXTURES==='1'){
 const promises=require('node:fs/promises'),{basename}=require('node:path');
 const realpath=promises.realpath;
 const failures=new Map([['coverage-denied.png','EACCES'],['coverage-unavailable.png','EIO']]);
 promises.realpath=async(filename,...args)=>{
  const code=failures.get(basename(filename));
  if(code)throw Object.assign(Error('fixture filesystem error'),{code});
  return realpath(filename,...args);
 };
 require('node:module').syncBuiltinESMExports();
}
