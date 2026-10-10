'use strict';
// Isolated regression tests for the production HUD function. No external libraries
// or GPU required. This previously caught an ascActive temporal-dead-zone error
// which stopped the whole game on its initial reset.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const file = fs.readFileSync(path.join(__dirname,'..','public','main.js'),'utf8');
const begin = file.indexOf('function syncLocalAscendantHud(');
const end = file.indexOf('function resetFighterVisual(',begin);
assert(begin!==-1 && end>begin,'could not locate updateHUD in the production file');
const helpers = file.slice(file.indexOf('function validCharacter('), file.indexOf('// Each seat has a stable mutable fighter object'));;
const src = helpers + '\n' + file.slice(begin,end);
function node(){
  const classSet=new Set();
  const n={textContent:'',style:{width:'',setProperty(k,v){this[k]=v;}},
    classList:{toggle(k,on){if(on)classSet.add(k);else classSet.delete(k);},add(k){classSet.add(k);},remove(k){classSet.delete(k);},contains(k){return classSet.has(k);}},
    querySelector(){return node();},querySelectorAll(){return[];}};
  return n;
}
function makeGame(){return {
  playerHp:100,enemyHp:100,playerMax:100,enemyMax:100,
  playerHealthBars:3,enemyHealthBars:3,playerHealthGatePending:false,enemyHealthGatePending:false,
  stamina:100,enemyStamina:100,force:100,enemyForce:100,dark:0,enemyRage:0,
  playerAscended:false,enemyAscended:false,playerAscendUntil:0,enemyAscendUntil:0,
  playerAscendUsed:false,enemyAscendUsed:false,vader:false,enemySith:false,
  localStaminaWarnUntil:0,cooldowns:{q:0,e:0,x:0},guardBreakCooldown:0,
  manualSaber:{active:false,hitChain:0,prepUntil:0,strokeDistance:0,swingEnergy:0},
  guard:false,enemyGuard:false,assaultActive:false,over:false,execution:false,
  comboCount:0,enemyParryReadyUntil:0,playerExhaustUntil:0,enemyExhaustUntil:0,
  enemyGuardBrokenUntil:0,playerGuardBrokenUntil:0,
  enemyChokeUntil:0,enemyChokeRecoveryUntil:0,playerStaggerUntil:0,
  playerHpText:0
};}
let passed=0;
function runCase(description,role,overrides,expected){
  const nodes={};const ui=new Proxy({}, {get(_t,k){return nodes[k]??(nodes[k]=node());}});
  const game=Object.assign(makeGame(),overrides);
  game.enemySpecialCooldown=game.cooldowns.x;
  const net={role,mode:'multiplayer',remoteCooldowns:{...game.cooldowns,f:game.guardBreakCooldown},local:{rmb:false,lmb:false,keys:new Set()}};
  const ctx={X_SPECIAL_COOLDOWN_MS:11000,ui,game,net,lanSelection:{p1:'anakin',p2:'obiwan'},document:{body:{classList:node().classList}},anakin:{ragdoll:{active:false},root:{position:{distanceTo:()=>3}}},obiwan:{ragdoll:{active:false},root:{position:{distanceTo:()=>3}}},
    performance:{now:()=>10000},Math,
    clamp:(x,lo,hi)=>Math.max(lo,Math.min(hi,x)),
    renderHealthStack:()=>{},toast:()=>{},localObiWanControls:()=>role==='p2',soloAsObiWan:()=>false,
    ascendantRequirements:()=>({ok:false}),updateGuardUI:()=>{}};
  vm.createContext(ctx);
  try{vm.runInContext(src+'\nupdateHUD(10000);',ctx,{filename:'public/main.js',timeout:1000});}
  catch(e){throw new Error(description+' failed: '+e.stack);}
  assert.equal(ui.abilityX.classList.contains('locked'), expected.locked, description+' X lock');
  assert.equal(ui.xCd.textContent,expected.status,description+' X status');
  assert.equal(ui.playerHpText.textContent,Math.ceil(role==='p2'?game.enemyHp:game.playerHp),description+' health');
  console.log('PASS',description);passed++;
}
runCase('P1 initial boot (3 bars, not ascended)','p1',{}, {locked:false,status:'READY'});
runCase('P2 initial boot (3 bars, not ascended)','p2',{}, {locked:false,status:'READY'});
runCase('P1 ascended, target still on second bar','p1',{playerAscended:true,enemyHealthBars:2,enemyHp:1},{locked:true,status:'LOCKED'});
runCase('P2 ascended, target still on second bar','p2',{enemyAscended:true,playerHealthBars:2,playerHp:1},{locked:true,status:'LOCKED'});
runCase('P1 ascended, target final bar at 46 HP','p1',{playerAscended:true,enemyHealthBars:1,enemyHp:46},{locked:true,status:'LOCKED'});
runCase('P2 ascended, target final bar at 46 HP','p2',{enemyAscended:true,playerHealthBars:1,playerHp:46},{locked:true,status:'LOCKED'});
runCase('P1 ascended, target final bar at 45 HP','p1',{playerAscended:true,enemyHealthBars:1,enemyHp:45},{locked:false,status:'READY'});
runCase('P2 ascended, target final bar at 45 HP','p2',{enemyAscended:true,playerHealthBars:1,playerHp:45},{locked:false,status:'READY'});
runCase('P1 ascended, target final bar transition pending','p1',{playerAscended:true,enemyHealthBars:1,enemyHp:25,enemyHealthGatePending:true},{locked:true,status:'LOCKED'});
runCase('P2 ascended, target final bar transition pending','p2',{enemyAscended:true,playerHealthBars:1,playerHp:25,playerHealthGatePending:true},{locked:true,status:'LOCKED'});
runCase('P1 ascended, target vulnerable but not enough Force','p1',{playerAscended:true,enemyHealthBars:1,enemyHp:20,force:30},{locked:true,status:'FORCE'});
runCase('P2 ascended, target vulnerable but not enough Force','p2',{enemyAscended:true,playerHealthBars:1,playerHp:20,enemyForce:30},{locked:true,status:'FORCE'});
runCase('P1 ascended, target vulnerable, super on cooldown','p1',{playerAscended:true,enemyHealthBars:1,enemyHp:20,cooldowns:{q:0,e:0,x:14000}},{locked:true,status:'4.0'});
runCase('P2 ascended, target vulnerable, super on cooldown','p2',{enemyAscended:true,playerHealthBars:1,playerHp:20,cooldowns:{q:0,e:0,x:14000}},{locked:true,status:'4.0'});
console.log(`SUCCESS: ${passed} production HUD cases passed.`);
