'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
function pick(name){
 const st=src.indexOf('function '+name+'(');assert(st>=0,name+' is missing');const beg=name==='beginRagdoll'?src.indexOf('){',st)+1:src.indexOf('{',st);let depth=0,q='',esc=false,line=false,block=false;
 for(let i=beg;i<src.length;i++){const x=src[i],y=src[i+1];if(line){if(x==='\n')line=false;continue;}if(block){if(x==='*'&&y==='/'){i++;block=false;}continue;}
 if(q){if(esc){esc=false;continue;}if(x==='\\'){esc=true;continue;}if(x===q)q='';continue;}
 if(x==='/'&&y==='/'){line=true;i++;continue;}if(x==='/'&&y==='*'){block=true;i++;continue;}
 if(x==='\''||x==='"'||x==='`'){q=x;continue;}
 if(x==='{')depth++;else if(x==='}'&&--depth===0)return src.slice(st,i+1);
 }throw Error('unclosed '+name);
}
class V{
 constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z});}
 clone(){return new V(this.x,this.y,this.z);}sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this;}
 setY(v){this.y=v;return this;}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z;}
 normalize(){let l=Math.sqrt(this.lengthSq())||1;this.x/=l;this.y/=l;this.z/=l;return this;}
 addScaledVector(v,c){this.x+=v.x*c;this.y+=v.y*c;this.z+=v.z*c;return this;}
 set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}
 add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this;}
}
const anime=()=>({});anime.remove=()=>{};
function fakeFighter(x){
 const f={root:{position:new V(x,0,0)},ragdoll:{active:false},reactionUntil:0,body:{},state:{saberHand:'right',hands:{leftHand:true,rightHand:true},limbs:{leftArm:true,rightArm:true},attackDisabled:false,guardDisabled:false,forceSaberDropped:false},saberInFlight:false,physics:{velocity:{set(){}}}};
 f.saber={userData:{core:{},glow:{},haze:{},light:{}}};f.hilt={visible:true};f.saberPivot={visible:true,position:new V(),rotation:{set(x,y,z){this.x=x;this.y=y;this.z=z;}},parent:null};
 f.rightForearm={add(child){child.parent=this;},remove(child){child.parent=null;}};f.body.add=child=>{child.parent=f.body;};f.body.remove=child=>{child.parent=null;};
 f.rightForearm.add(f.saberPivot);return f;
}
let now=5000,cameraUnwinds=0,cancelled=0,remoteCues=[];
const anakin=fakeFighter(0),obiwan=fakeFighter(1.5);
const game={active:true,assaultActive:true,assaultOwner:'enemy',assaultToken:4,assaultTarget:anakin,assaultUntil:7000,playerStaggerUntil:7000,enemyStaggerUntil:7000,enemyBusyUntil:7000,stamina:90,enemyStamina:94,parryCooldownUntil:0,dodgeCooldown:0,playerGuardBrokenUntil:0,enemyGuardBrokenUntil:0,execution:false,over:false,force:42,enemyForce:80};
const net={role:'p1',remoteCooldowns:{parry:0,dodge:0}};
const c=vm.createContext({Math,performance:{now:()=>now},THREE:{Vector3:V},game,net,anakin,obiwan,anime,resolveArena(){},telegraphTarget(){},animateSpecialCounterChoreography(){},cancelAnimations(){cancelled++;},endCinematicCameraLock(){cameraUnwinds++;},deflectWeapon(){},sparkBurst(){},multiplayerActive:()=>true,soloAsObiWan:()=>false,remoteFeedback(...a){remoteCues.push(a);},toast(){},later(){}});
vm.runInContext("const SPECIAL_REACTION_COST={dodge:12,parry:18};\n"+['openSpecialReaction','isAscendantSpecialEvaded','trySpecialReaction'].map(pick).join('\n'),c);
vm.runInContext("openSpecialReaction('enemy','x',5000)",c);assert.equal(game.specialCounter.owner,'enemy');
assert.equal(vm.runInContext("trySpecialReaction(true,'dodge',5120)",c),false,'The attacking side must not counter its own move');
now=5160;assert.equal(vm.runInContext("trySpecialReaction(false,'parry',5160)",c),true);
assert.equal(game.assaultActive,false);assert.equal(game.assaultToken,5);assert.equal(game.stamina,72);assert.equal(game.enemyStaggerUntil,5910);assert.equal(cameraUnwinds,1);assert(cancelled>=2);
console.log('PASS P1 perfect parry interrupts Obi-Wan X, restores camera, punishes attacker');
// P2 incoming X, with delayed LAN input. Host must resolve reaction, not P2 predict it.
game.assaultActive=true;game.assaultOwner='player';game.assaultToken=11;now=6000;
vm.runInContext("openSpecialReaction('player','x',6000,200)",c);
assert(remoteCues.some(x=>x[0]==='INCOMING SPECIAL'),'P2 should receive targeted telegraph');
now=6380;assert.equal(vm.runInContext("trySpecialReaction(true,'dodge',6380)",c),true);
assert.equal(game.assaultActive,false);assert.equal(game.enemyStamina,82);assert.equal(cameraUnwinds,2);
console.log('PASS P2 LAN dodge interrupts Anakin X during distance-aware lunge');
// Ascendant setup immediately drains stamina. Correct defense refunds that penalty,
// but still charges the selected counter cost, and cannot cancel a finished fatality.
game.assaultActive=true;game.assaultOwner='ascendant-enemy-special';game.specialCounter=null;game.stamina=85;now=7000;
vm.runInContext("openSpecialReaction('ascendant-enemy-special','ascendant',7000)",c);
game.stamina=30;game.playerGuardBrokenUntil=9000;game.playerStaggerUntil=9000;now=7120;
assert.equal(vm.runInContext("trySpecialReaction(false,'dodge',7120)",c),true);
assert.equal(game.stamina,73);assert.equal(game.playerGuardBrokenUntil,7240);
assert.equal(vm.runInContext('isAscendantSpecialEvaded(anakin)',c),true);
assert.equal(vm.runInContext('isAscendantSpecialEvaded(obiwan)',c),false);
game.assaultActive=false;assert.equal(vm.runInContext('isAscendantSpecialEvaded(anakin)',c),false);
console.log('PASS Ascendant evasion restores early guard penalty, deducts dodge cost and expires');
assert.match(pick('damagePlayer'),/isAscendantSpecialEvaded\(anakin\)/);
assert.match(pick('damageEnemy'),/isAscendantSpecialEvaded\(obiwan\)/);
assert.match(pick('beginRagdoll'),/isAscendantSpecialEvaded\(f\)/);
assert.match(pick('beginAscendantFatality'),/game\.execution=true/);
console.log('PASS Ascendant damage and scripted ragdoll respect successful evasion; lethal cutscenes remain committed');
// Arm loss and force wield: same parent on host & P2, blade vs hilt visibility.
const forceSrc=[pick('saberHandAvailable'),pick('syncSaberVisual'),pick('enableForceSaber'),pick('forceSaberRequested'),pick('forceSaberIntent'),pick('forceSaberAim'),pick('tickForceSaber')].join('\n');
const fc=vm.createContext({Math,THREE:{},anakin,obiwan,game,net:{role:'p1'},trails:[],toast(){},multiplayerActive:()=>false,soloAsObiWan:()=>false,remoteFeedback(){},syncSaberVisual:null});
vm.runInContext("const FORCE_SABER_CUTOFF=10,FORCE_SABER_REIGNITE=38,FORCE_SABER_ATTACK_DRAIN=18,FORCE_SABER_PARRY_DRAIN=12,FORCE_SABER_GUARD_DRAIN=0;\n"+forceSrc,fc);
vm.runInContext('enableForceSaber(anakin)',fc);
assert.equal(anakin.state.saberHand,'force');assert.equal(anakin.saberPivot.parent,anakin.body);assert.equal(anakin.state.attackDisabled,false);assert.equal(anakin.hilt.visible,true);assert.equal(anakin.saber.visible,false);
game.playerMove={};game.playerRecoveryEnd=8400;game.force=12;vm.runInContext('tickForceSaber(anakin,.20,8000,false,true)',fc);
assert.equal(anakin.state.forceSaberDropped,true);assert.equal(anakin.saber.visible,false);assert.equal(anakin.hilt.visible,true);assert.equal(anakin.state.attackDisabled,true);
game.force=45;vm.runInContext('tickForceSaber(anakin,.02,9000,false,true)',fc);
assert.equal(anakin.state.forceSaberDropped,false);assert.equal(anakin.saber.visible,false);assert.equal(anakin.state.attackDisabled,false);
console.log('PASS Double-arm Force wield switches hilt parent, drains Force, drops dark, restores bright');
assert.match(pick('severLimb'),/reconcileLostSaberGrip\(f\);[\s\S]*cloneDetached\(grp,point\)/,'Must transfer or Force-wield the saber before cloning the detached arm');
assert.match(pick('severHand'),/reconcileLostSaberGrip\(f\)/,'Hand loss must also reconcile Force-wielding');
assert.match(pick('captureFighter'),/forceSaberDropped/);
assert.match(pick('applyFighterSnapshot'),/enableForceSaber\(f\)/);
assert.match(pick('applyFighterSnapshot'),/f\.state\.forceSaberDropped=late\.state\.forceSaberDropped/);
assert.match(pick('applyNetworkSnapshot'),/s1\.o\?\.state\?\.saberHand!=='force'/);
console.log('PASS Host snapshots carry Force saber mode and dropped state; P2 local saber pose is suppressed');
