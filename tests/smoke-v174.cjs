'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8');
const css=fs.readFileSync(path.join(__dirname,'../public/style.css'),'utf8');
function pick(name){const index=source.indexOf('function '+name+'(');assert(index>=0,'missing '+name);const begin=source.indexOf('{',index);let level=0,string=null,escape=false;
  for(let i=begin;i<source.length;i++){const c=source[i];if(string){if(escape)escape=false;else if(c==='\\')escape=true;else if(c===string)string=null;continue;}if(c==='"'||c==='\''||c==='`'){string=c;continue;}if(c==='{')level++;if(c==='}'&&--level===0)return source.slice(index,i+1);}throw Error('unclosed '+name);}
for(const id of ['soloPlayerCharacter','soloComputerCharacter','soloPlayerStyle','soloComputerStyle','soloPlayerCard','soloComputerCard'])assert(html.includes(`id="${id}"`),'missing menu element '+id);
assert(css.includes('.fighter-choice-select'),'character selector styling missing');
console.log('PASS Single-player player/computer selection UI and styling');
{
 const nodes={};
 function node(id){return nodes[id]||(nodes[id]={value:id==='soloPlayerCharacter'?'anakin':id==='soloComputerCharacter'?'obiwan':'',textContent:'',classList:{items:new Set(),toggle(cls,on){if(on)this.items.add(cls);else this.items.delete(cls);},contains(cls){return this.items.has(cls);}}});}
 const ctx={document:{getElementById:node},soloSelection:{player:'anakin',computer:'obiwan'}};vm.createContext(ctx);vm.runInContext(pick('updateSoloCharacterSelection'),ctx);
 vm.runInContext('updateSoloCharacterSelection()',ctx);
 assert.equal(node('soloPlayerStyle').textContent,'FORM V · DJEM SO');assert.equal(node('soloComputerStyle').textContent,'FORM III · SORESU');
 node('soloPlayerCharacter').value='obiwan';vm.runInContext("updateSoloCharacterSelection('player')",ctx);
 assert.equal(ctx.soloSelection.player,'obiwan');assert.equal(ctx.soloSelection.computer,'anakin');
 assert(node('soloPlayerCard').classList.contains('obiwan-card'));
 node('soloComputerCharacter').value='obiwan';vm.runInContext("updateSoloCharacterSelection('computer')",ctx);
 assert.equal(ctx.soloSelection.player,'anakin');assert.equal(ctx.soloSelection.computer,'obiwan');
 console.log('PASS Both selectors update independent roles and prevent unsupported mirror matches');
}
{
 const out=[];const inputs=[];
 const ctx={net:{role:'p1',connected:true,local:{mx:0.3,my:-.2,lmb:false,rmb:false,moveX:1,moveY:0,keys:new Set(['KeyW'])},seq:0},game:{enemyAscended:false},camera:{quaternion:{x:0,y:0,z:0,w:1}},performance:{now:()=>1000},soloAsObiWan:()=>true,localObiWanControls:()=>true,receiveRemoteInput:msg=>inputs.push(msg),netSend:msg=>out.push(msg),holdLeapCamera:()=>{}};
 vm.createContext(ctx);vm.runInContext(pick('sendP2Input'),ctx);vm.runInContext("sendP2Input('q')",ctx);
 assert.equal(inputs.length,1);assert.equal(out.length,0);assert.equal(inputs[0].action,'q');assert.equal(inputs[0].moveX,1);assert.equal(inputs[0].keys[0],'KeyW');
 ctx.soloAsObiWan=()=>false;vm.runInContext("sendP2Input('q')",ctx);
 assert.equal(out.length,1);assert.equal(out[0].type,'input');
 console.log('PASS Obi-Wan solo inputs reuse authoritative combat handling; LAN still sends network input');
}
{
 const calls=[];
 const game={paused:false,over:false,execution:false,assaultActive:false,vader:false,dark:0,playerMove:null,playerStaggerUntil:0,playerExhaustUntil:0,playerGuardBrokenUntil:0,playerRecoveryEnd:0,soloAiNextAction:0,soloAiNextTransform:0};
 const fighter=()=>({ragdoll:{active:false},root:{position:{distanceTo:()=>1.9}}});
 const ctx={game,anakin:fighter(),obiwan:fighter(),soloAsObiWan:()=>true,Math,performance:{now:()=>1000},healthFractionTotal:()=>1,becomeVader:()=>calls.push('transform'),ascendantRequirements:()=>({ok:false}),startPlayerMove:move=>{calls.push(move);return true;},selectPlayerMove:dir=>'move:'+dir};
 vm.createContext(ctx);vm.runInContext(pick('updateSoloAnakinAI'),ctx);vm.runInContext('updateSoloAnakinAI(1000)',ctx);
 assert.equal(calls.length,1);assert.match(calls[0],/^move:/);ctx.game.soloAiNextAction=0;ctx.game.dark=100;vm.runInContext('updateSoloAnakinAI(2000)',ctx);assert(calls.includes('transform'));
 console.log('PASS AI Anakin normal attacks and Vader transformation, using his original move engine');
}
for(const [name,expression] of [
  ['combat',/const remoteEnemyControlled=controlledObiWanHost\(\)/],
  ['locomotion',/const remoteControlled=controlledObiWanHost\(\)/],
  ['HUD',/const p2=localObiWanControls\(\)/],
  ['AI routing',/if\(soloAsObiWan\(\)\)updateSoloAnakinAI\(now\);else updateEnemyAI\(now\)/],
  ['camera',/const localF=localObiWanControls\(\)\?obiwan:anakin/],
])assert.match(source,expression,'missing reversed-mode '+name);
console.log('PASS Reversed single-player has correct movement, attacks, HUD, AI and camera ownership');
console.log('SUCCESS: v1.74 character selection regression checks passed');
