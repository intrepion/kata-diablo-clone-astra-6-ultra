import test from 'node:test';
import assert from 'node:assert/strict';
import {drawMinimap} from '../src/renderer.js';
function surface(width,height) {
  const calls=[],c={beginPath(){},closePath(){},lineTo(){},moveTo(){},fill(){},stroke(){},
    setTransform(...a){calls.push(['transform',...a]);},clearRect(...a){calls.push(['clear',...a]);},
    ellipse(...a){calls.push(['ellipse',...a.slice(0,4)]);},
    strokeRect(...a){calls.push(['exit',this.strokeStyle,...a]);}};
  return [{width:0,height:0,getBoundingClientRect:()=>({width,height}), getContext(k){assert.equal(k,'2d');return c;}},calls];
}
test('minimap scales, distinguishes locked exit, and omits dead enemies',()=>{
  globalThis.window={devicePixelRatio:3};
  try {
    const g={map:{width:3,height:3,tiles:[[1,1,1],[1,1,1],[1,1,1]],exit:{x:2,y:2}},
      player:{x:1,y:1},enemies:[{x:1.5,y:1.5,type:'boss'},{x:.5,y:.5,type:'skeleton'},{x:2,y:1,type:'skeleton',dead:true}],exitUnlocked:false};
    const [canvas,calls]=surface(180,150);
    drawMinimap(canvas,g);
    assert.deepEqual([canvas.width,canvas.height],[360,300]);
    assert.deepEqual(calls[0],['transform',2,0,0,2,0,0]);
    assert.deepEqual(calls[1],['clear',0,0,180,150]);
    assert.deepEqual(calls.filter(c=>c[0]==='ellipse').map(a=>a.slice(3)),[[3,3],[1.3,1.3],[5,5]]);
    const [kind,color,x,y,ew,eh]=calls.find(c=>c[0]==='exit'); assert.deepEqual([kind,color,x,ew,eh],['exit','#828c7c',87,6,6]); assert.ok(Math.abs(y-(72+160/12))<1e-10);
    g.exitUnlocked=true;
    const [expanded,messages]=surface(0,0);
    window.devicePixelRatio=1;
    drawMinimap(expanded,g,true);
    assert.deepEqual([expanded.width,expanded.height],[480,400]);
    assert.equal(messages.find(c=>c[0]==='exit')[1],'#d9c282');
    assert.doesNotThrow(()=>drawMinimap(null,g));
  } finally { delete globalThis.window; }
});

test('a not-yet-laid-out compact map uses its default size at 1×',()=>{
 globalThis.window={};
 try {
  const [canvas,commands]=surface(0,0);
  const game={map:{width:1,height:1,tiles:[[1]],exit:{x:.5,y:.5}},player:{x:.5,y:.5},enemies:[]};
  drawMinimap(canvas,game,false);
  assert.deepEqual([canvas.width,canvas.height],[180,150]);
  assert.deepEqual(commands[0],['transform',1,0,0,1,0,0]);
 } finally { delete globalThis.window; }
});
