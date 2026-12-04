import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,interact,drinkPotion,useSkill,restartGame,updateGame} from '../src/engine.js';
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
