const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const cp = require('node:child_process'), assert = require('node:assert/strict');
const {createInstrumenter}=require('istanbul-lib-instrument');
const {createCoverageMap}=require('istanbul-lib-coverage');
const ts=require('typescript');
const repo=path.resolve(__dirname,'..');
const stage=fs.mkdtempSync(path.join(os.tmpdir(),'ashveil-coverage-'));
const scope={'src-ts/main.ts':'src/main.js','src-ts/engine.ts':'src/engine.js',
  'src-ts/renderer.ts':'src/renderer.js','scripts/server.mjs':'scripts/server.mjs'};
const put=(name,value)=>{const target=path.join(stage,name);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,value);};
const copy=(from,to=from)=>put(to,fs.readFileSync(path.join(repo,from)));
const run=(args,cwd=stage)=>cp.execFileSync(process.execPath,args,{cwd,stdio:'inherit',timeout:30000});
const map=createCoverageMap({}), hashes=new Map();
const merge=(name,expected)=>{
  const raw=JSON.parse(fs.readFileSync(path.join(stage,name)));
  const entries=raw.path?{[raw.path]:raw}:raw;
  assert.deepEqual(Object.keys(entries).sort(),[...expected].sort(),name+' scope');
  for(const [file,entry] of Object.entries(entries)){
    const original=map.fileCoverageFor(file).toJSON();
    for(const k of ['statementMap','fnMap','branchMap'])
      assert.deepEqual(entry[k],original[k],file+' '+k);
    assert.match(entry.hash,/^[a-f0-9]{40}$/); if(hashes.has(file))assert.equal(entry.hash,hashes.get(file),file+' instrumentation hash'); hashes.set(file,entry.hash);
    for(const k of ['s','f','b']){
      assert.deepEqual(Object.keys(entry[k]),Object.keys(original[k]),file+' '+k);
      for(const [id,value] of Object.entries(entry[k])){
        assert.equal([value].flat().length,[original[k][id]].flat().length);
        assert.ok([value].flat().every(v=>Number.isSafeInteger(v)&&v>=0));
      }
    }
  }
  map.merge(entries);
};
try{
  const authored=fs.readdirSync(path.join(repo,'src-ts')).filter(n=>n.endsWith('.ts')).map(n=>'src-ts/'+n);
  const serverCode=fs.readdirSync(path.join(repo,'scripts')).filter(n=>n==='server.mjs').map(n=>'scripts/'+n);
  assert.deepEqual([...authored,...serverCode].sort(),Object.keys(scope).sort(),'current authored app source must match the declared coverage scope');
  run([require.resolve('typescript/lib/tsc'),'-p','tsconfig.json','--outDir',path.join(stage,'generated')],repo);
  put('package.json','{"type":"module"}');
  for(const [source,dest] of Object.entries(scope)){
    const isTs=source.endsWith('.ts');
    if(isTs){
      const expected=fs.readFileSync(path.join(repo,dest),'utf8').replace(/\r\n/g,'\n');
      const checked=fs.readFileSync(path.join(stage,'generated',path.basename(dest)),'utf8').replace(/\r\n/g,'\n');
      assert.equal(checked,expected,dest+' must match runtime compilation');
    }
    const instrumenter=createInstrumenter({esModules:true,coverageGlobalScope:'globalThis',coverageGlobalScopeFunc:false,parserPlugins:isTs?['typescript']:[]});
    let instrumented=instrumenter.instrumentSync(fs.readFileSync(path.join(repo,source),'utf8'),source);
    map.addFileCoverage(JSON.parse(JSON.stringify(instrumenter.lastFileCoverage())));
    if(isTs)instrumented=ts.transpileModule(instrumented,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
    put(dest,instrumented);
  }
  for(const name of ['index.html','src/style.css','src/favicon.svg','tests/engine.test.mjs'])copy(name);
  for(const name of ['camera.test.mjs','minimap.test.mjs','regression.test.mjs'])copy('coverage-tools/'+name,'tests/'+name);
  for(const name of ['entry.test.mjs','bridge.cjs','server-check.cjs'])copy('coverage-tools/'+name,name);
  put('engine-suite.mjs',[
    "import './tests/engine.test.mjs';",
    "import './tests/regression.test.mjs';",
    "import './tests/minimap.test.mjs';",
    "import './tests/camera.test.mjs';",
    "import fs from 'node:fs';",
    "process.on('exit',()=>fs.writeFileSync('engine.json',JSON.stringify(globalThis.__coverage__)));"
  ].join('\n'));
  run(['engine-suite.mjs']);
  merge('engine.json',['src-ts/engine.ts','src-ts/renderer.ts']);
  run(['entry.test.mjs','entry.json']);
  merge('entry.json',Object.keys(scope).filter(n=>n.startsWith('src-ts/')));
  run(['server-check.cjs','server.json']);
  merge('server.json',['scripts/server.mjs']);
  for(const name of fs.readdirSync(stage).filter(name=>/^server-cli-(?:\d+|shutdown)\.json$/.test(name)).sort()){
    merge(name,['scripts/server.mjs']);
  }
  const full=map.getCoverageSummary().toJSON();
  assert.equal(full.lines.total,1672,'line denominator');
  assert.equal(full.branches.total,1008,'branch denominator');
  const report={files:Object.fromEntries(Object.keys(scope).map(n=>[n,map.fileCoverageFor(n).toSummary().toJSON()])),full};
  const output=path.resolve(process.argv[2]||path.join(__dirname,'coverage-report.json'));
  fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
  console.log('Whole authored app: %d/%d lines, %d/%d branches.',full.lines.covered,full.lines.total,full.branches.covered,full.branches.total);
}finally{
  fs.rmSync(stage,{recursive:true,force:true});
}
