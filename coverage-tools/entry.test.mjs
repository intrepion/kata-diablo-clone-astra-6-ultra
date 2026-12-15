import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
const nodes = new Map(), frames = [];
const noop = () => {};
const gradient = {addColorStop:noop};
const ctx = new Proxy({measureText:()=>({width:10}),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,createPattern:()=>({})},{get:(o,k)=>o[k]??noop});
class Element extends EventTarget {
  tagName='DIV'; hidden=false; open=false; dataset={}; textContent='';
  style={setProperty:noop}; classList={toggle:noop,add:noop,remove:noop,contains:()=>false};
  querySelector(){return new Element()} getContext(){return ctx} getBoundingClientRect(){return {x:0,y:0,left:0,top:0,right:800,bottom:600,width:800,height:600}}
  setAttribute(){} removeAttribute(){} focus(){} showModal(){this.open=true} close(){this.open=false}
}
const document=new EventTarget();
document.getElementById=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id)};
document.createElement=()=>new Element();
const skillButton=new Element();skillButton.dataset.skill="fireball";document.querySelectorAll=(selector)=>selector==="[data-skill]"?[skillButton]:[]; document.querySelector=()=>new Element();
document.body=new Element();
document.documentElement=new Element();
const window=new EventTarget(), data=new Map();
Object.assign(window,{devicePixelRatio:1,innerWidth:800,innerHeight:600});
Object.assign(globalThis,{document,window,location:{hostname:'localhost'},localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},requestAnimationFrame:cb=>frames.push(cb)});
const played=[];
let resumes=0;
window.AudioContext=class {
 state='suspended';currentTime=3;destination={};
 resume(){resumes++;this.state='running';return Promise.resolve();}
 createOscillator(){
  const tone={frequency:{setValueAtTime:noop,exponentialRampToValueAtTime:noop},
    connect(gain){return gain;},start(){played.push([this.type,'start']);},
    stop(){played.push([this.type,'stop']);}};
  return tone;
 }
 createGain(){return {gain:{setValueAtTime:noop,exponentialRampToValueAtTime:noop},connect:noop};}
};
data.set('ashveil.sound','true');
data.set('ashveil.best','{invalid record');
await import('./src/main.js');
const app=window.__ASHVEIL__; assert.ok(app);
assert.equal(app.game.paused,true);
app.openPanel('settings');
assert.match(nodes.get('panel-body').innerHTML,/ENTER THE CRYPT/);
app.openPanel('help');
assert.match(nodes.get('panel-body').innerHTML,/BEGIN YOUR DESCENT/);
nodes.get('help-play').onclick();
assert.equal(app.game.paused,false);
assert.deepEqual(played.slice(0,2),[['sine','start'],['sine','stop']]);
assert.equal(resumes,1);
window.dispatchEvent(new Event('blur')); assert.equal(app.game.paused,true);
assert.equal(nodes.get('pause-badge').hidden,false);
app.begin();
app.openPanel('inventory'); assert.equal(app.game.paused,true);
app.closePanel(); assert.equal(app.game.paused,false);
document.hidden=true;document.dispatchEvent(new Event('visibilitychange'));assert.equal(app.game.paused,true);
assert.ok(frames.length>0);
let now=performance.now()+50;
function frame(){const fn=frames.shift();assert.ok(fn);fn(now);now+=50;}
function key(type,k){const e=new Event(type,{cancelable:true});Object.assign(e,{key:k,code:'Key'+k.toUpperCase(),repeat:false});window.dispatchEvent(e);}
const pos=()=>[app.game.player.x,app.game.player.y];
app.begin();
app.game.enemies.length=0;
const start=pos(); key('keydown','d'); for(let i=0;i<3;i++)frame();
assert.notDeepEqual(pos(),start);
key('keyup','d'); const released=pos(); frame(); assert.deepEqual(pos(),released);
key('keydown','d');window.dispatchEvent(new Event('blur'));frame();assert.deepEqual(pos(),released);
app.begin();frame();assert.deepEqual(pos(),released);
key('keydown','a');frame();assert.notDeepEqual(pos(),released);
key('keyup','a');

const hero=app.game.player;
const tap=k=>{key('keydown',k);key('keyup',k)};
hero.hp=hero.maxHp;
const pots=hero.potions; assert.ok(pots>0);
tap('q'); assert.equal(hero.potions,pots);
hero.hp=Math.round(hero.maxHp/2); const hurt=hero.hp;
tap('q'); assert.ok(hero.hp>hurt);assert.equal(hero.potions,pots-1);
assert.ok(hero.maxMana>=25); hero.mana=hero.maxMana;
app.openPanel('inventory');tap('2');assert.equal(hero.mana,hero.maxMana);
app.closePanel();tap('2');assert.equal(hero.mana,hero.maxMana-25);assert.equal(hero.skills.fireball,3);
assert.deepEqual(played.slice(-2),[['triangle','start'],['triangle','stop']]);
nodes.get('sound-button').onclick();
const mutedTones=played.length;hero.mana=hero.maxMana;hero.skills.fireball=0;
tap('2');assert.equal(hero.mana,hero.maxMana-25);assert.equal(played.length,mutedTones);
nodes.get('sound-button').onclick();
assert.deepEqual(played.slice(-2),[['sine','start'],['sine','stop']]);
tap('2');assert.equal(hero.mana,hero.maxMana-25);assert.equal(hero.skills.fireball,3);
hero.mana=0;tap('1');assert.equal(hero.skills.cleave,0);assert.equal(hero.mana,0);


const items = [{id:'test-knife',name:'Silver Knife',type:'weapon',rarity:'rare',damage:18,armor:0},
  {id:'test-mail',name:'Mail Coat',type:'armor',rarity:'common',damage:0,armor:8},
  {id:'test-relic',name:'Ancient Charm',type:'relic',rarity:'rare',damage:0,armor:0}];
hero.inventory.splice(0,hero.inventory.length,...items);
const oldWeapon=hero.equipment.weapon;
const clicks=[];
document.querySelectorAll = sel => {
 if(sel !== '[data-equip]') return [];
 return Array.from((nodes.get('panel-body').innerHTML??'').matchAll(/data-equip="([^"]+)"/g), ([,id]) => {
   const b=new Element();b.dataset.equip=id;clicks.push(b);return b;
 });
};
app.openPanel('inventory');
assert.match(nodes.get('panel-body').innerHTML,/Ancient power/);
assert.equal(app.game.paused,true);
const knife = clicks.find(b=>b.dataset.equip==='test-knife');assert.ok(knife);
knife.dispatchEvent(new Event('click'));
assert.equal(hero.equipment.weapon,items[0]);
assert.ok(!hero.inventory.includes(items[0]));
if(oldWeapon)assert.ok(hero.inventory.includes(oldWeapon));
knife.dispatchEvent(new Event('click'));
assert.equal(hero.equipment.weapon,items[0]);
clicks.find(b=>b.dataset.equip==='test-mail').dispatchEvent(new Event('click'));
assert.equal(hero.equipment.armor,items[1]);
clicks.find(b=>b.dataset.equip==='test-relic').dispatchEvent(new Event('click'));
assert.equal(hero.equipment.relic,items[2]);
assert.equal(app.game.paused,true);
app.closePanel();assert.equal(app.game.paused,false);

const first=app.game;
first.floor=2; first.kills=20; first.time=45;
hero.hp=2;
app.updateHud();
assert.match(nodes.get('scene-hint').textContent,/Life is fading/);
first.exitUnlocked=true;
hero.x=first.map.exit.x; hero.y=first.map.exit.y;
app.updateHud();
assert.equal(nodes.get('interact-button').hidden,false);
assert.equal(nodes.get('quest-progress').textContent,'Find the stairs below');
first.floor=3; app.updateHud();
assert.equal(nodes.get('quest-progress').textContent,'Leave the hollow behind');
first.floor=2;
app.reset();
assert.notEqual(app.game,first);
assert.equal(app.game.floor,1);
assert.equal(app.game.paused,false);
assert.equal(app.game.player.hp,app.game.player.maxHp);
assert.deepEqual(JSON.parse(data.get('ashveil.best')),{floor:3,kills:20,victory:false,time:45});
app.game.kills=19;app.reset();
assert.equal(JSON.parse(data.get('ashveil.best')).kills,20);

const pausedRun=app.game;
const pressPanel=(id)=>{const body=nodes.get('panel-body').innerHTML;assert.ok(body.includes('id="'+id+'"'));const handler=nodes.get(id).onclick;assert.equal(typeof handler,'function');handler();};
app.openPanel('settings');
assert.equal(pausedRun.paused,true);
assert.match(nodes.get('panel-title').textContent,/Make the dark your own/);
const baseSound=nodes.get('sound-button').title==='Mute sound';
pressPanel('setting-sound');
assert.equal(JSON.parse(data.get('ashveil.sound')),!baseSound);
assert.equal(nodes.get('setting-sound').textContent,baseSound?'OFF':'ON');
pressPanel('setting-sound');
assert.equal(JSON.parse(data.get('ashveil.sound')),baseSound);
assert.equal(nodes.get('setting-sound').textContent,baseSound?'ON':'OFF');
pressPanel('setting-help');
assert.match(nodes.get('panel-title').textContent,/A guide for the lost/);
assert.equal(pausedRun.paused,true);
app.openPanel('pause');
pressPanel('restart-button');
assert.match(nodes.get('panel-title').textContent,/Leave this life behind/);
assert.equal(app.game,pausedRun);
pressPanel('cancel-restart');
assert.match(nodes.get('panel-title').textContent,/A moment of stillness/);
assert.equal(app.game,pausedRun);
assert.equal(pausedRun.paused,true);
pressPanel('resume-button');
assert.equal(pausedRun.paused,false);
app.openPanel('pause');
pressPanel('restart-button');
pressPanel('confirm-restart');
assert.notEqual(app.game,pausedRun);
assert.equal(app.game.paused,false);
assert.equal(app.game.floor,1);
assert.equal(JSON.parse(data.get('ashveil.best')).kills,20);

const run=app.game;
const use=()=>nodes.get('interact-button').onclick();
const collector=run.player;
const pick=(type,value,other={})=>({id:'test-'+type,type,value,x:collector.x,y:collector.y,collected:false,...other});
const coin=pick('gold',11), potion=pick('potion',2), blade=pick('weapon',0,{name:'Test Blade',rarity:'legendary',damage:12});
const far=pick('gold',75,{x:collector.x+6});
const initialGold=collector.gold, initialTotal=run.stats.goldCollected;
collector.potions=9;
run.loot=[coin,potion,blade,far];
use();
assert.equal(collector.gold,initialGold+11);
assert.equal(run.stats.goldCollected,initialTotal+11);
assert.equal(collector.potions,9);
assert.ok(collector.inventory.includes(blade));
assert.deepEqual(run.loot,[potion,far]);
assert.equal(nodes.get('new-loot-dot').hidden,false);
app.openPanel('inventory');assert.equal(nodes.get('new-loot-dot').hidden,true);app.closePanel();
collector.potions=8;use();
assert.equal(collector.potions,9);
assert.deepEqual(run.loot,[far]);
assert.equal(collector.gold,initialGold+11);
assert.equal(collector.inventory.filter(it=>it===blade).length,1);

run.player.x=run.map.exit.x;run.player.y=run.map.exit.y;
run.exitUnlocked=false;use();assert.equal(run.floor,1);
run.exitUnlocked=true;
app.openPanel('inventory');use();assert.equal(run.floor,1);
app.closePanel();
run.player.x=run.map.exit.x+4;use();assert.equal(run.floor,1);
run.player.x=run.map.exit.x;run.player.y=run.map.exit.y;use();
assert.equal(run.floor,2);assert.equal(run.exitUnlocked,false);
run.floor=3;run.exitUnlocked=true;run.player.x=run.map.exit.x;run.player.y=run.map.exit.y;
use();assert.equal(run.status,'victory');
use();assert.equal(run.status,'victory');

assert.equal(nodes.get('panel').open,true);
assert.equal(nodes.get('close-panel').hidden,true);
assert.match(nodes.get('panel-title').textContent,/Even the hollow has an end/);
assert.equal(JSON.parse(data.get('ashveil.best')).victory,true);
pressPanel('end-codex');
assert.match(nodes.get('panel-body').innerHTML,/The Hollow King defeated/);
app.closePanel();
assert.match(nodes.get('panel-title').textContent,/Even the hollow has an end/);
pressPanel('play-again');
assert.notEqual(app.game,run);
assert.equal(app.game.floor,1);
assert.equal(app.game.paused,false);
assert.equal(JSON.parse(data.get('ashveil.best')).victory,true);
nodes.get('map-button').onclick();
assert.equal(app.game.paused,true);
assert.match(nodes.get('panel-body').innerHTML,/Expanded dungeon map/);
assert.match(nodes.get('panel-body').innerHTML,/Hostiles/);
nodes.get('expand-map').onclick();
assert.equal(nodes.get('panel').open,false);
assert.equal(app.game.paused,false);

document.hidden=false;
const nearby=app.game.enemies[0]; assert.ok(nearby);
app.game.enemies.length=0;
const dungeon=nodes.get('dungeon'), player=app.game.player;
const pointerEvent=(type,button=0)=>Object.assign(new Event(type,{cancelable:true}),{clientX:410,clientY:305,button});
const dispatchPointer=(type,button=0)=>{const e=pointerEvent(type,button);dungeon.dispatchEvent(e);return e;};
const effectsBefore=app.game.effects.length;
app.openPanel('inventory');
assert.equal(dispatchPointer('pointerdown').defaultPrevented,false);
assert.equal(app.game.effects.length,effectsBefore);
app.closePanel();
dispatchPointer('pointermove');
assert.equal(dispatchPointer('pointerdown',1).defaultPrevented,true);
assert.equal(app.game.effects.length,effectsBefore);
const expectedTarget=app.renderer.screenToWorld(410,305,app.game);
assert.equal(dispatchPointer('pointerdown').defaultPrevented,true);
const destination=app.game.effects.at(-1);
assert.equal(destination.type,'dash');
assert.deepEqual([destination.x,destination.y],[expectedTarget.x,expectedTarget.y]);
assert.equal(dispatchPointer('contextmenu').defaultPrevented,true);
Object.assign(nearby,{x:player.x,y:player.y,hp:999,maxHp:999,attackCooldown:100});
app.game.enemies.push(nearby);
dispatchPointer('pointerdown',2);
frame();
assert.ok(player.attackCooldown>0);
window.dispatchEvent(pointerEvent('pointerup',2));
player.attackCooldown=0;
frame();
assert.equal(player.attackCooldown,0);
dispatchPointer('pointerdown',2);
window.dispatchEvent(pointerEvent('pointercancel',2));
frame();
assert.equal(player.attackCooldown,0);

window.dispatchEvent(new Event('blur'));
app.begin();
Object.assign(nearby,{dead:false,hp:999,maxHp:999,x:player.x,y:player.y});
const overlap={...nearby,id:10001,type:'brute',hp:999,maxHp:999,attackCooldown:100};
const boss={...nearby,id:10002,type:'boss',x:player.x+4,y:player.y+3,hp:2,maxHp:4,attackCooldown:100};
const fallen={...nearby,id:10003,dead:true};
const depleted={...nearby,id:10004,x:player.x+4,y:player.y+3,hp:0};
app.game.enemies.push(overlap,boss,fallen,depleted);
const clickSprite=(enemy,dy)=>{
 const point=app.renderer.screen(enemy.x,enemy.y);
 dungeon.dispatchEvent(Object.assign(new Event('pointerdown',{cancelable:true}),
  {button:0,clientX:point.x,clientY:point.y+dy}));
};
const chaseTargets=[nearby,overlap];
const targetHealth=chaseTargets.map(enemy=>enemy.hp);
clickSprite(nearby,-28);
assert.equal(app.game.paused,false);
frame();
const chosen=chaseTargets.find((target,index)=>target.hp<targetHealth[index]);
assert.ok(chosen,'clicking a live sprite attacks without a held right button');
for(const enemy of chaseTargets)enemy.dead=true;player.attackCooldown=0;
frame();
assert.equal(player.attackCooldown,0,'removing a selected enemy ends automatic pursuit');
app.game.enemies.length=0;

const hot=(k,repeat=false)=>{const e=Object.assign(new Event('keydown',{cancelable:true}),{key:k,repeat});window.dispatchEvent(e);return e;};
window.tagName='INPUT';
assert.equal(hot('i').defaultPrevented,false);assert.equal(nodes.get('panel').open,false);
window.tagName='DIV';
window.closest=()=>({tagName:'BUTTON'});
assert.equal(hot(' ').defaultPrevented,false);
window.closest=()=>null;
assert.equal(hot('F2').defaultPrevented,false);
assert.equal(hot('i',true).defaultPrevented,true);
assert.equal(nodes.get('panel').open,false);
assert.equal(hot('i').defaultPrevented,true);
assert.equal(app.game.paused,true);
assert.equal(hot('m').defaultPrevented,false);
assert.match(nodes.get('panel-body').innerHTML,/Your satchel|Satchel|EQUIPMENT|Equipment|equipment/);
hot('i');assert.equal(app.game.paused,false);
hot('m');assert.match(nodes.get('panel-body').innerHTML,/Expanded dungeon map/);
hot('m');assert.equal(app.game.paused,false);
hot('?');assert.match(nodes.get('panel-title').textContent,/A guide for the lost/);
hot('Escape',true);assert.equal(app.game.paused,true);
hot('Escape');assert.equal(app.game.paused,false);
hot('Escape');assert.match(nodes.get('panel-title').textContent,/A moment of stillness/);
hot('Escape');assert.equal(app.game.paused,false);

const modal=nodes.get('panel');
const backdrop=(x,y)=>modal.dispatchEvent(Object.assign(new Event('click',{cancelable:true}),{clientX:x,clientY:y}));
nodes.get('inventory-link').onclick();
backdrop(400,300); assert.equal(modal.open,true);
window.dispatchEvent(new Event('blur'));
document.hidden=true;document.dispatchEvent(new Event('visibilitychange'));
assert.equal(modal.open,true);assert.equal(nodes.get('pause-badge').hidden,true);
document.hidden=false;document.dispatchEvent(new Event('visibilitychange'));
assert.equal(app.game.paused,true);
backdrop(400,601);assert.equal(modal.open,false);assert.equal(app.game.paused,false);
nodes.get('footer-help').onclick();assert.match(nodes.get('panel-title').textContent,/A guide for the lost/);
const cancel=new Event('cancel',{cancelable:true});modal.dispatchEvent(cancel);
assert.equal(cancel.defaultPrevented,true);assert.equal(app.game.paused,false);
nodes.get('settings-button').onclick();
assert.match(nodes.get('panel-title').textContent,/Make the dark your own/);
nodes.get('descent-button').onclick();assert.equal(app.game.paused,false);
window.dispatchEvent(new Event('blur'));assert.equal(app.game.paused,true);
nodes.get('descent-button').onclick();assert.equal(app.game.paused,false);
nodes.get('codex-button').onclick();assert.match(nodes.get('panel-title').textContent,/That which waits below/);
nodes.get('close-panel').onclick();assert.equal(modal.open,false);
app.game.player.mana=100;app.game.player.skills.fireball=0;
skillButton.dispatchEvent(new Event('click'));assert.equal(app.game.player.skills.fireball,3);assert.equal(app.game.player.mana,75);

const doomed=app.game;
doomed.player.hp=0;doomed.status='dead';app.updateHud();
assert.equal(modal.open,true);
assert.equal(nodes.get('close-panel').hidden,true);
assert.match(nodes.get('panel-title').textContent,/The crypt remembers you/);
assert.match(nodes.get('panel-body').innerHTML,/RISE AGAIN/);
const blocked=dispatchPointer('pointerdown');
assert.equal(blocked.defaultPrevented,false);
hot('Escape');assert.equal(modal.open,true);assert.equal(app.game,doomed);
pressPanel('play-again');
assert.equal(modal.open,false);assert.notEqual(app.game,doomed);assert.equal(app.game.paused,false);
assert.equal(app.game.player.hp,app.game.player.maxHp);
assert.equal(JSON.parse(data.get('ashveil.best')).victory,true);

// A browser may deny storage writes (for example, when storage is full).
const persist=data.get('ashveil.best');
const normalSetItem=globalThis.localStorage.setItem;
let rejectedWrites=0;
globalThis.localStorage.setItem=()=>{rejectedWrites++;throw new DOMException('Storage full','QuotaExceededError');};
try {
 const beforeReset=app.game;
 beforeReset.floor=3;
 beforeReset.kills=1000;
 assert.doesNotThrow(()=>app.reset());
 assert.notEqual(app.game,beforeReset);
 assert.equal(app.game.floor,1);
 assert.equal(app.game.paused,false);
 const soundWas=nodes.get('sound-button').title;
 assert.doesNotThrow(()=>nodes.get('sound-button').onclick());
 assert.notEqual(nodes.get('sound-button').title,soundWas);
 assert.equal(rejectedWrites,2);
 assert.equal(data.get('ashveil.best'),persist);
} finally {
 globalThis.localStorage.setItem=normalSetItem;
}


app.game.player.skills.dash=0;
const beforeDash=[app.game.player.x,app.game.player.y];
key('keydown','d');
hot(' ');
key('keyup','d');
assert.notDeepEqual([app.game.player.x,app.game.player.y],beforeDash);

app.game.player.potions=1;
app.game.player.hp=app.game.player.maxHp-10;
app.openPanel('inventory');
app.cast('potion');
nodes.get('interact-button').onclick();
assert.equal(app.game.player.potions,1,'the inventory blocks hotbar actions');
app.closePanel();
app.cast('attack');

const final=app.game;
final.floor=3;
final.exitUnlocked=false;
final.enemies=[{...boss,x:final.player.x+2,y:final.player.y,hp:2,maxHp:4,dead:false}];
app.updateHud();
assert.equal(nodes.get('quest-description').textContent,'End the reign of the Hollow King.');
assert.equal(nodes.get('boss-bar').hidden,false);
assert.equal(nodes.get('boss-health').style.width,'50%');
final.enemies.length=0;
final.exitUnlocked=true;
Object.assign(final.player,final.map.exit);
hot('e');
assert.equal(final.status,'victory');
assert.match(nodes.get('panel-title').textContent,/Even the hollow has an end/);
pressPanel('play-again');

const record=JSON.parse(data.get('ashveil.best'));
assert.equal(record.victory,true);
app.game.messages.push({id:Number.MAX_SAFE_INTEGER,text:'A&B <their phrase> "Hi" \'yes\'',kind:'info'});
const realPerf=globalThis.performance;
let uiClock=realPerf.now();
Object.defineProperty(globalThis,'performance',{value:{now:()=>uiClock},configurable:true});
try {
 app.updateHud();
 assert.match(nodes.get('toasts').innerHTML,/A&amp;B &lt;their phrase&gt; &quot;Hi&quot; &#39;yes&#39;/);
 uiClock+=4700; app.updateHud();
 assert.equal(nodes.get('toasts').innerHTML,'');
} finally {
 Object.defineProperty(globalThis,'performance',{value:realPerf,configurable:true});
}

writeFileSync(process.argv[2],JSON.stringify(globalThis.__coverage__),{flag:'wx'});
console.log('Ashveil modal and defeat: dismissal, protected game-over, restart and record retention');
