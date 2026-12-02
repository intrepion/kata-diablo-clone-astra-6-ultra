const http=require('node:http'),fs=require('node:fs'),listen=http.Server.prototype.listen;
http.Server.prototype.listen=function(...args){this.once('listening',()=>process.send({port:this.address().port}));return listen.call(this,0,...args.slice(1))};
process.on('message',()=>process.send({cov:globalThis.__coverage__}));
