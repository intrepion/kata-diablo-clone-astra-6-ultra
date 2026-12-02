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
