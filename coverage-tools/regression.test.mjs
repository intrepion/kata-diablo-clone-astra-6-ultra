import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,interact,drinkPotion,useSkill} from '../src/engine.js';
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
