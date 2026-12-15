import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,interact,drinkPotion,useSkill,restartGame,updateGame,equipItem} from '../src/engine.js';
test('a full flask bag leaves nearby loot untouched until a flask is used',()=>{
  const g=createGame({seed:3}),p=g.player;
  p.potions=9;
  p.hp=p.maxHp-10;
  g.loot.push({id:'staged-flask',type:'potion',x:p.x,y:p.y,value:1,collected:false});
  assert.equal(interact(g),false);
  assert.equal(g.loot.find(item=>item.id==='staged-flask').collected,false);
  assert.equal(p.potions,9);
  assert.equal(drinkPotion(g),true);
  assert.equal(p.hp,p.maxHp);
  assert.equal(p.potions,8);
  assert.equal(interact(g),true);
  assert.ok(!g.loot.some(item=>item.id==='staged-flask'));
  assert.equal(p.potions,9);
  assert.equal(interact(g),false);
});
test('unknown or inherited skill names do not mutate the game',()=>{
  const g=createGame({seed:3}), before=structuredClone(g);
  for(const skill of ['unavailable','toString','__proto__'])assert.equal(useSkill(g,skill),false);
  assert.deepEqual(g,before);
});

test('the sealed exit rejects entry until unlocked, then loads the next floor',()=>{
 const g=createGame({seed:3});
 Object.assign(g.player,g.map.exit);
 assert.equal(interact(g),false);
 assert.equal(g.floor,1);
 g.exitUnlocked=true;
 assert.equal(interact(g),true);
 assert.equal(g.floor,2);
 assert.equal(g.exitUnlocked,false);
});
test('paused input does not advance time or use the open final exit',()=>{
 const g=createGame({seed:3});
 g.floor=3;
 g.exitUnlocked=true;
 Object.assign(g.player,g.map.exit);
 g.paused=true;
 const time=g.time;
 updateGame(g,0.1,{moveX:1});
 assert.equal(g.time,time);
 assert.equal(interact(g),false);
 g.paused=false;
 assert.equal(interact(g),true);
 assert.equal(g.status,'victory');
 const fresh=restartGame(g);
 assert.equal(fresh,g);
 assert.deepEqual(fresh,createGame({seed:3}));
});

test('wall targets choose reachable floor and unreachable islands do not move the hero',()=>{
 const g=createGame({seed:3});
 g.map={width:9,height:7,tiles:[
  [0,0,0,0,0,0,0,0,0],
  [0,1,1,0,0,0,0,1,0],
  [0,1,1,0,0,0,0,0,0],
  [0,1,1,1,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,0],
 ]};
 g.enemies=[];
 Object.assign(g.player,{x:1.5,y:1.5});
 g.player.path=[];
 for(let i=0;i<15;i++)updateGame(g,.04,{target:{x:3.1,y:2.2}});
 assert.ok(g.player.x>1.5,'a click on a wall can route to nearby walkable floor');
 g.player.path=[];
 const before=[g.player.x,g.player.y];
 updateGame(g,.04,{target:{x:7.5,y:1.5}});
 assert.deepEqual(g.player.path,[]);
 assert.deepEqual([g.player.x,g.player.y],before,'unconnected floor is not a shortcut through walls');
 updateGame(g,.04,{target:{x:-100,y:-100}});
 assert.deepEqual(g.player.path,[]);
 assert.deepEqual([g.player.x,g.player.y],before);
});


test('gear guards reject loose potions and cannot equip after defeat',()=>{
 const made=createGame({seed:NaN});
 assert.deepEqual(made,createGame({seed:1}));
 const potion={id:'loose-potion',type:'potion'};
 made.player.inventory.push(potion);
 assert.equal(equipItem(made,potion.id),false);
 assert.equal(made.player.inventory.at(-1),potion);
 made.status='dead';
 const known=made.player.inventory[0];
 assert.equal(equipItem(made,known.id),false);
 assert.equal(made.player.inventory[0],known);
});

test('an already centered click preserves position while vertical motion stops at stone',()=>{
 const g=createGame({seed:3});
 g.enemies=[];
 g.map={width:3,height:3,tiles:[[0,0,0],[0,1,0],[0,0,0]]};
 Object.assign(g.player,{x:1.5,y:1.5,path:[]});
 updateGame(g,.04,{target:{x:1.5,y:1.5}});
 assert.deepEqual([g.player.x,g.player.y],[1.5,1.5]);
 for(let frame=0;frame<15;frame++)updateGame(g,.04,{moveY:-1});
 assert.ok(g.player.y<1.5);
 assert.ok(g.player.y>1,'the player radius stays inside walkable floor');
 const y=g.player.y;
 updateGame(g,.04,{moveY:-1});assert.equal(g.player.y,y);
});
