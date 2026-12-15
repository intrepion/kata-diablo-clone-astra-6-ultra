import test from 'node:test';
import assert from 'node:assert/strict';
import {DungeonRenderer} from '../src/renderer.js';
test('pointer picking stays inverse to isometric projection after a resize and camera move',()=>{
  const t=[],rect={left:29,top:47,width:800,height:450};
  const main={getBoundingClientRect:()=>rect,getContext(kind,opts){assert.equal(kind,'2d');assert.deepEqual(opts,{alpha:false});return {setTransform(...x){t.push(x);}}}};
  const terrain={translate(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},stroke(){},save(){},restore(){},clip(){},fillRect(){},ellipse(){},createLinearGradient(){return {addColorStop(){}};}};
  let textures=0;
  globalThis.window={devicePixelRatio:1};
  globalThis.document={createElement(tag){assert.equal(tag,'canvas'); textures++;return {getContext(){return terrain;}};}};
  try {
    const d=new DungeonRenderer(main), player={x:5,y:2};
    assert.equal(textures,12);
    assert.deepEqual([main.width,main.height],[800,450]);
    assert.deepEqual(d.screenToWorld(rect.left+400,rect.top+216,{player}),player);
    rect.width=640; rect.height=300;
    window.devicePixelRatio=3; d.resize();
    assert.deepEqual([main.width,main.height],[1280,600]);
    assert.deepEqual(t.at(-1),[2,0,0,2,0,0]);
    d.camera=d.project(2,8);
    for(const [x,y] of [[5,2],[0,0],[3.25,7.5]]) {
      const screen=d.screen(x,y);
      const world=d.screenToWorld(rect.left+screen.x,rect.top+screen.y,{player});
      assert.ok(Math.abs(world.x-x)<1e-9 && Math.abs(world.y-y)<1e-9);
    }
    const map={width:3,height:3,tiles:[[0,0,0],[0,1,0],[0,0,0]]};
    d.prepareMap(map);
    assert.deepEqual(d.walls.map(e=>[e.x,e.y]),[[1.5,.5],[.5,1.5],[2.5,1.5],[1.5,2.5]]);
    const original=d.walls;
    d.prepareMap(map);
    assert.equal(d.walls,original);
    d.prepareMap({width:1,height:1,tiles:[[1]]});
    assert.deepEqual(d.walls,[]);
  } finally {delete globalThis.window;delete globalThis.document;}
});

test('enemy windups warn at the correct range and wounded enemies show their remaining health',()=>{
  const check=(type,scale,radius,barY)=>{
    const calls=[],gradient={addColorStop(){}};
    const c=new Proxy({createRadialGradient:()=>gradient,createLinearGradient:()=>gradient},
      {get(o,k){return o[k]??((...args)=>calls.push([k,...args]));}});
    const enemy={id:4,type,windup:0.5,windupMax:1,attackRange:2,attackTimer:0.25,hitFlash:0.1,hp:20,maxHp:40};
    DungeonRenderer.prototype.drawEnemy(c,enemy,{time:0});
    assert.ok(calls.some(([op,x,y,r,start,end])=>op==='arc'&&x===0&&y===0&&r===radius&&start===-Math.PI/2&&end===Math.PI/2));
    assert.deepEqual(calls.filter(([op,x,y])=>op==='scale'&&x===y).map(([,x])=>x),scale?[scale]:[]);
    assert.ok(calls.some(([op,x,y,w,h])=>op==='fillRect'&&x===-19&&y===barY&&w===19&&h===2));
    calls.length=0;
    DungeonRenderer.prototype.drawEnemy(c,{...enemy,windup:0,hp:40,hitFlash:0,attackTimer:0},{time:0});
    assert.ok(!calls.some(([op,x,y,r])=>op==='arc'&&x===0&&y===0&&r===radius));
    assert.ok(!calls.some(([op,x,y,w,h])=>op==='fillRect'&&x===-19&&y===barY&&w===19&&h===2));
  };
  check('wraith',null,36,-72);
  check('brute',1.25,90,-79);
  check('boss',1.7,90,-79);
  check('skeleton',null,90,-79);
});

test('spell rendering distinguishes hostile projectiles and status effects',()=>{
 const calls=[];
 const c=new Proxy({createRadialGradient(...args){
   calls.push(['gradient',...args]);
   return {addColorStop(at,color){calls.push(['stop',at,color]);}};
 }},{get(o,k){return o[k]??((...args)=>calls.push([k,...args]));},
    set(o,k,v){o[k]=v;calls.push(['style',k,v]);return true;}});
 const view={ctx:c,screen:(x,y)=>({x:x*2,y:y*2})};
 const draw=(type,args={})=>{
  calls.length=0;
  DungeonRenderer.prototype.drawEffect.call(view,{type,x:4,y:7,life:.5,maxLife:1,...args},{});
  assert.deepEqual(calls[1],['translate',8,-5]);
  assert.deepEqual(calls.at(-1),['restore']);
  return [...calls];
 };
 const has=(record,expected)=>record.some(x=>JSON.stringify(x)===JSON.stringify(expected));
 for(const [source,color] of [['enemy','#acdcd9c0'],['player','#ffe09ec0']]){
  assert.ok(has(draw('fireball',{source,vx:2,vy:1}),['stop',0,color]));
 }
 for(const [type,radius,color] of [['slash',55,'#e4e0c0'],['cleave',88,'#f0c276']]){
  const trace=draw(type);
  assert.ok(trace.some(([op,x,y,r])=>op==='arc'&&x===0&&y===0&&r===radius));
  assert.ok(has(trace,['style','strokeStyle',color]));
 }
 assert.ok(has(draw('slash',{angle:1,color:'#bbaaff'}),['style','strokeStyle','#bbaaff']));
 for(const [type,n] of [['explosion',18],['death',9],['hit',9],['heal',12],['levelup',12],['dash',2]]){
  const trace=draw(type);
  assert.equal(trace.filter(([op])=>op==='ellipse').length,n,type);
 }
 assert.ok(has(draw('heal'),['style','strokeStyle','#a5c7a0']));
 assert.ok(has(draw('levelup'),['style','strokeStyle','#edce8e']));
});

test('exit labels, loot icons, and danger vignette issue the expected Canvas commands',()=>{
 const trace=[];
 const c=new Proxy({createLinearGradient:()=>({addColorStop(){}}),measureText:text=>({width:text.length*6}),createRadialGradient(...args){
   trace.push(['gradient',...args]);
   return {addColorStop(at,color){trace.push(['stop',at,color]);}};
 }},{get(o,k){return o[k]??((...args)=>trace.push([k,...args]));}});
 const view={ctx:c,width:800,height:600,textures:[{},{}],screen:(x,y)=>({x:x*18,y:y*18})};
 const game={time:1,map:{exit:{x:5,y:4}},player:{x:5,y:4,hp:29,maxHp:100},exitUnlocked:false};
 const call=(method,...args)=>{
  trace.length=0;
  DungeonRenderer.prototype[method].call(view,...args);
  return [...trace];
 };
 const labels=steps=>steps.filter(([op])=>op==='fillText').map(([,text])=>text);
 assert.deepEqual(labels(call('drawExit',game)),['THE WAY IS SEALED']);
 game.exitUnlocked=true;
 const opened=call('drawExit',game);
 assert.deepEqual(labels(opened),['E  ·  DESCEND']);
 assert.ok(opened.some(([op,at,color])=>op==='stop'&&at===0&&color==='#f3d69c62'));
 game.player.x=22;
 assert.deepEqual(labels(call('drawExit',game)),[]);
 game.map.exit.x=500;
 assert.deepEqual(call('drawExit',game),[]);
 game.player.x=5;
 const item=(type,rarity,x=5)=>({type,rarity,x,y:4,name:type.toUpperCase(),value:17});
 const coin=call('drawLoot',item('gold','common'),false,game);
 assert.equal(coin.filter(([op])=>op==='ellipse').length,7);
 assert.deepEqual(labels(call('drawLoot',item('gold','common'),true,game)),[]);
 assert.deepEqual(labels(call('drawLoot',item('potion','common'),true,game)),['HEALTH POTION']);
 for(const type of ['potion','weapon','armor','ring']){
  assert.ok(call('drawLoot',item(type,'rare'),false,game).some(([op])=>op==='fill'),type);
 }
 assert.deepEqual(labels(call('drawLoot',item('weapon','rare',20),true,game)),[]);
 assert.deepEqual(call('drawLoot',item('armor','rare',500),false,game),[]);
 assert.ok(call('drawLoot',item('potion',undefined),true,game).some(([op,t])=>op==='fillText'&&t==='HEALTH POTION'));
 assert.ok(call('drawVignette',game).some(([op,at,color])=>op==='stop'&&at===0&&color==='#600b0a00'));
 game.player.hp=30;
 assert.equal(call('drawVignette',game).filter(([op])=>op==='gradient').length,1);
 call('destroy');assert.deepEqual(view.textures,[]);
});

test('partial effect records draw finite geometry and text uses its fallback color',()=>{
 const traces=[];
 const gradient={addColorStop(){}};
 const c=new Proxy({createRadialGradient:()=>gradient,createLinearGradient:()=>gradient},{
  get(o,k){return o[k]??((...args)=>traces.push([k,...args]));},
  set(o,k,v){o[k]=v;traces.push(['style',k,v]);return true;},
 });
 const view={ctx:c,screen:(x,y)=>({x:x*2,y:y*2})};
 for(const [type,args] of [['fireball',{source:'player'}],['unknown',{}]]){
  traces.length=0;
  DungeonRenderer.prototype.drawEffect.call(view,{type,x:3,y:5,life:.25,...args},{});
  assert.equal(traces.at(-1)[0],'restore');
  assert.ok(traces.every(command=>command.every(value=>typeof value!=='number'||Number.isFinite(value))));
  if(type==='unknown')assert.ok(!traces.some(([op])=>op==='ellipse'));
 }
 traces.length=0;
 DungeonRenderer.prototype.drawFloatingTexts.call(view,{floatingTexts:[{x:1,y:2,life:.5,text:'Relic claimed'}]});
 assert.ok(traces.some(([op,key,value])=>op==='style'&&key==='font'&&value==='13px Georgia, serif'));
 assert.ok(traces.some(([op,key,value])=>op==='style'&&key==='fillStyle'&&value==='#e0c99d'));
 assert.ok(traces.some(([op,text,x,y])=>op==='fillText'&&text==='Relic claimed'&&x===2&&y===-86));
});
