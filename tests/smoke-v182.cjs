'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.resolve(__dirname,'../public/main.js'),'utf8');
function pick(name){
  const start=source.indexOf('function '+name+'(');assert(start!==-1,'missing '+name);
  const brace=source.indexOf('{',start);let depth=0,quote='',escape=false,line=false,block=false;
  for(let i=brace;i<source.length;i++){
    const c=source[i],n=source[i+1];
    if(line){if(c==='\n')line=false;continue;}
    if(block){if(c==='*'&&n==='/'){block=false;i++;}continue;}
    if(quote){if(escape){escape=false;continue;}if(c==='\\'){escape=true;continue;}if(c===quote)quote='';continue;}
    if(c==='/'&&n==='/'){line=true;i++;continue;}if(c==='/'&&n==='*'){block=true;i++;continue;}
    if(c==='"'||c==="'"||c==='`'){quote=c;continue;}
    if(c==='{')depth++;else if(c==='}'&&--depth===0)return source.slice(start,i+1);
  }
  throw Error('unclosed '+name);
}
const rot=()=>({x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z});}});
const position=()=>({x:.28,y:1.02,z:-.27,set(x,y,z){Object.assign(this,{x,y,z});}});
function fighter(){return {
  state:{saberHand:'force',forceSaberDropped:false,forceSaberEngaged:false,forceSaberReturning:false,attackDisabled:false,guardDisabled:false},
  forceSaberSpecialUntil:0,forceSaberWakeAt:0,forceSaberSpin:0,forceSaberBlend:0,saberInFlight:false,
  saberPivot:{position:position(),rotation:rot()},hilt:{visible:true},saber:{visible:false,userData:{core:{},glow:{},haze:{},light:{}}}
};}
const anakin=fighter(),obiwan=fighter();
const game={force:80,enemyForce:80,assaultActive:false,assaultOwner:null,playerMove:null,enemyMove:null,
  manualSaber:{active:false,controlX:0,controlY:0,swingEnergy:0,strokeDistance:0},
  enemyManualSaber:{active:false,controlX:0,controlY:0,swingEnergy:0,strokeDistance:0},
  playerRecoveryEnd:0,enemyRecoveryEnd:0,parryWindowUntil:0,enemyParryReadyUntil:0,
  guard:false,enemyGuard:false,mouseX:0,mouseY:0};
const net={remote:{mx:0,my:0}};
let exhausted=0;
const context=vm.createContext({Math,THREE:{},anakin,obiwan,game,net,trails:[],
  stopManualSaber(){},stopRemoteManualSaber(){},remoteFeedback(){exhausted++;},toast(){exhausted++;},soloAsObiWan:()=>false});
const functions=['saberHandAvailable','syncSaberVisual','primeForceSaberSpecial','forceSaberIntent','forceSaberRequested','forceSaberAim','tickForceSaber'];
vm.runInContext('const FORCE_SABER_CUTOFF=10,FORCE_SABER_REIGNITE=38,FORCE_SABER_ATTACK_DRAIN=18,FORCE_SABER_PARRY_DRAIN=12,FORCE_SABER_GUARD_DRAIN=0;\n'+functions.map(pick).join('\n'),context);
context.tickForceSaber(anakin,.1,1000,false,true);assert.equal(game.force,80);assert(!anakin.saber.visible);
console.log('PASS idle Force saber parks without draining');
// Holding Space for 2 seconds should neither end the blade pose when the
// 245ms perfect-parry interval closes nor consume ~68 Force/sec.
game.guard=true;game.parryWindowUntil=1300;
for(let i=0;i<120;i++)context.tickForceSaber(anakin,1/60,1100+i*1000/60,false,true);
assert.equal(Math.round(game.force),77);assert(anakin.saber.visible);assert(anakin.state.forceSaberEngaged);
assert.equal(exhausted,0);
console.log('PASS held guard stays lit after perfect-parry window without force exhaustion');
game.guard=false;game.manualSaber.active=true;game.manualSaber.swingEnergy=1;
const beforeAttack=game.force;
for(let i=0;i<30;i++)context.tickForceSaber(anakin,1/60,3500+i*1000/60,false,true);
assert(Math.abs((beforeAttack-game.force)-9)<.15,'half-second attack should use 9 Force');
assert(anakin.state.forceSaberEngaged);
console.log('PASS attack drain reduced to 18 Force/sec');
// The blade keeps orbiting while it travels to the resting hilt position.
game.manualSaber.active=false;game.manualSaber.swingEnergy=0;
const phase=anakin.forceSaberSpin,forceAtRelease=game.force;
context.tickForceSaber(anakin,.016,4100,false,true);
assert(anakin.state.forceSaberReturning);assert(anakin.saber.visible);
assert(anakin.forceSaberSpin!==phase);assert.equal(game.force,forceAtRelease);
context.tickForceSaber(anakin,.50,4600,false,true);
assert(anakin.saberPivot.position.z<.65,'orbit should travel toward belt');
context.tickForceSaber(anakin,1,5600,false,true);
assert.equal(anakin.state.forceSaberReturning,false);assert.equal(anakin.saber.visible,false);assert(anakin.hilt.visible);
console.log('PASS spinning return glides to belt before the blade extinguishes');
// Real depletion extinguishes the blade, not the hilt; specials may revive a
// dropped hilt without consuming further Force during their choreography.
game.force=10.5;game.manualSaber.active=true;game.manualSaber.swingEnergy=1;
context.tickForceSaber(anakin,.10,6200,false,true);
assert(anakin.state.forceSaberDropped);assert(!anakin.saber.visible);assert(anakin.hilt.visible);
context.primeForceSaberSpecial(anakin,6300,2200);
for(let i=0;i<90;i++)context.tickForceSaber(anakin,1/60,6300+i*1000/60,false,true);
assert(anakin.saber.visible);assert(anakin.state.forceSaberEngaged);
assert.equal(game.force,8.7);
assert(!anakin.state.forceSaberDropped);
console.log('PASS a committed 2.2s special stays lit at depleted Force, with no mid-special Force charge');
// Mouse / LAN camera mouse changes direction without resetting orbital motion.
game.manualSaber.active=false;game.force=85;game.mouseX=-1;game.mouseY=-.7;
context.tickForceSaber(anakin,.05,9000,false,true);const yawLeft=anakin.saberPivot.rotation.y;
game.mouseX=1;game.mouseY=.7;const originalPhase=anakin.forceSaberSpin;
context.tickForceSaber(anakin,.05,9050,false,true);const yawRight=anakin.saberPivot.rotation.y;
assert(yawRight>yawLeft,'mouse must steer the blade pointing direction');assert(anakin.forceSaberSpin>originalPhase);
net.remote.mx=-1;game.enemyGuard=true;context.tickForceSaber(obiwan,.20,9200,true,true);const guestLeft=obiwan.saberPivot.rotation.y;
net.remote.mx=1;context.tickForceSaber(obiwan,.20,9400,true,true);assert(obiwan.saberPivot.rotation.y>guestLeft,'P2 mouse coordinates must steer hosted saber');
console.log('PASS orbit spin continues while P1/P2 mouse direction steers weapon aim');
// The remote interpolates the authoritative pivot pose and visibility instead
// of running a second orbit clock that would cause jitter or wrong orientation.
const x=obiwan.saberPivot.position.x,spin=obiwan.forceSaberSpin;
context.tickForceSaber(obiwan,.1,9500,true,false);
assert.equal(obiwan.saberPivot.position.x,x);assert.equal(obiwan.forceSaberSpin,spin);
assert.match(pick('captureFighter'),/forceSaberReturning:!!f\.state\.forceSaberReturning/);
assert.match(pick('applyFighterSnapshot'),/f\.state\.forceSaberReturning=late\.state\.forceSaberReturning/);
console.log('PASS P2 renders host-authoritative orbit and replicated returning state');
assert.match(pick('beginAscendantAbility'),/primeForceSaberSpecial\(source,now,duration\)/);
assert.match(pick('beginAscendantFatality'),/primeForceSaberSpecial\(source,performance\.now\(\),60000\)/);
assert.match(pick('updateGame'),/tickForceSaber\(anakin,dt,now,false,true\);tickForceSaber\(obiwan,dt,now,true,true\);enforceCinematicWeaponClearance/);
console.log('PASS X, Ascendant and finisher weapon protection extends through scripted animation');
console.log('SUCCESS v1.82 telekinetic saber economy, docking, aim, cinematic and LAN regression checks');
