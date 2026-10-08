'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
function pick(name){
 const st=src.indexOf('function '+name+'(');assert(st>=0,`missing ${name}`);const beg=src.indexOf('{',st);let depth=0,q='',esc=false,line=false,block=false;
 for(let i=beg;i<src.length;i++){
  const x=src[i],y=src[i+1];if(line){if(x==='\n')line=false;continue;}if(block){if(x==='*'&&y==='/'){i++;block=false;}continue;}
  if(q){if(esc){esc=false;continue;}if(x==='\\'){esc=true;continue;}if(x===q)q='';continue;}
  if(x==='/'&&y==='/'){line=true;i++;continue;}if(x==='/'&&y==='*'){block=true;i++;continue;}
  if(x==='\''||x==='"'||x==='`'){q=x;continue;}if(x==='{')depth++;else if(x==='}'&&--depth===0)return src.slice(st,i+1);
 }throw Error(`unclosed ${name}`);
}
class V{
 constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
 clone(){return new V(this.x,this.y,this.z)}sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this}setY(y){this.y=y;return this}
 lengthSq(){return this.x**2+this.y**2+this.z**2}normalize(){const m=Math.sqrt(this.lengthSq())||1;this.x/=m;this.y/=m;this.z/=m;return this}
 addScaledVector(v,k){this.x+=v.x*k;this.y+=v.y*k;this.z+=v.z*k;return this}
 distanceTo(v){return Math.hypot(this.x-v.x,this.y-v.y,this.z-v.z)}lerp(v,k){this.x+=(v.x-this.x)*k;this.y+=(v.y-this.y)*k;this.z+=(v.z-this.z)*k;return this}
}
function f(x,z,hand='right'){
 const rot=()=>({rotation:{x:0,y:0,z:0}}),v=()=>({position:new V()});
 return {root:{position:new V(x,0,z)},body:{position:new V()},torsoRig:rot(),head:rot(),leftLeg:rot(),rightLeg:rot(),leftArm:rot(),rightArm:rot(),leftForearm:rot(),rightForearm:rot(),saberPivot:rot(),ragdoll:{active:false},state:{saberHand:hand,forceSaberDropped:false},physics:{velocity:{multiplyScalar(){}}},reactionUntil:0,specialDefenseUntil:0};
}
let current=8000,poses=[],sparks=[],released=0,canceled=0,feedback=[];
const anime=opts=>{poses.push(opts);return {}};anime.remove=()=>{};
const anakin=f(0,0),obiwan=f(1.8,0,'left');
const net={role:'p1',remoteCooldowns:{parry:0,dodge:0}},game={assaultActive:true,assaultOwner:'enemy',assaultToken:9,assaultTarget:anakin,assaultUntil:11000,playerStaggerUntil:11000,enemyStaggerUntil:11000,enemyBusyUntil:11000,stamina:100,enemyStamina:90,parryCooldownUntil:0,dodgeCooldown:0,playerGuardBrokenUntil:0,enemyGuardBrokenUntil:0,execution:false,over:false};
const ctx={Math,performance:{now:()=>current},THREE:{Vector3:V},game,net,anakin,obiwan,anime,resolveArena(v){v.x=Math.max(-4,Math.min(4,v.x));v.z=Math.max(-4,Math.min(4,v.z));},telegraphTarget(){},cancelAnimations(){canceled++},endCinematicCameraLock(){released++},sparkBurst(...a){sparks.push(a)},sfx(){},soloAsObiWan:()=>false,multiplayerActive:()=>true,remoteFeedback(...a){feedback.push(a)},toast(){},later(){}};
vm.createContext(ctx);vm.runInContext('const SPECIAL_REACTION_COST={dodge:12,parry:18};\n'+['openSpecialReaction','isAscendantSpecialEvaded','animateSpecialCounterChoreography','trySpecialReaction'].map(pick).join('\n'),ctx);
vm.runInContext("openSpecialReaction('enemy','x',8000)",ctx);
assert.equal(vm.runInContext("trySpecialReaction(false,'parry',8170)",ctx),true);
assert.equal(game.assaultActive,false);assert.equal(game.stamina,82);assert.equal(game.enemyStaggerUntil,8920);assert.equal(released,1);assert.equal(sparks.length,1);assert.equal(sparks[0][2],8);
assert(poses.some(p=>p.targets===anakin.head.rotation),'defender head must be animated');
assert(poses.some(p=>p.targets===anakin.leftLeg.rotation),'defender left foot must be animated');
assert(poses.some(p=>p.targets===anakin.rightLeg.rotation),'defender right foot must be animated');
assert(poses.some(p=>p.targets===anakin.saberPivot.rotation),'parry must animate held saber');
assert(poses.some(p=>p.targets===obiwan.leftArm.rotation),'attacker must react to a deflection');
assert(anakin.specialDefenseUntil>current,'host must reserve recovery window for networked pose');
const pos=poses.find(p=>p.targets===anakin.root.position);assert.equal(pos.keyframes.length,3);assert.equal(pos.keyframes.reduce((a,k)=>a+k.duration,0),480);
console.log('PASS P1 parry: 3-beat footwork, torso, blade contact, attacker recoil, camera release, light VFX');
// Defender at the arena edge must choose the clear side; LAN player 2 receives the host pose.
poses=[];sparks=[];const oa=anakin.root.position;oa.x=0;oa.z=0;obiwan.root.position.x=3.95;obiwan.root.position.z=0;
current=9000;game.assaultActive=true;game.assaultOwner='player';game.assaultToken=20;game.enemyStamina=90;vm.runInContext("openSpecialReaction('player','x',9000,130)",ctx);
assert.equal(vm.runInContext("trySpecialReaction(true,'dodge',9250)",ctx),true);assert.equal(game.enemyStamina,78);
const root=poses.find(p=>p.targets===obiwan.root.position);assert(root,'P2 dodge must drive authoritative root');
const end=root.keyframes[1];assert(Math.abs(end.z)>=1.55,'P2 dodge clears the attack line at arena edge');
assert.equal(root.keyframes.reduce((a,k)=>a+k.duration,0),475);assert.equal(sparks.length,0,'dodge should add no particle effects');
assert(obiwan.specialDefenseUntil>current);
console.log('PASS P2 dodge: three smooth phases, arena-side fallback, no particles, host-owned movement');
// Ascendant counters must NOT prematurely cancel the attacker's cinematic.
poses=[];current=10000;game.assaultActive=true;game.assaultOwner='ascendant-enemy-special';game.stamina=90;vm.runInContext("openSpecialReaction('ascendant-enemy-special','ascendant',10000)",ctx);
const prevCancel=canceled,prevRelease=released;game.stamina=22;assert.equal(vm.runInContext("trySpecialReaction(false,'dodge',10150)",ctx),true);
assert.equal(game.stamina,78);assert.equal(canceled,prevCancel);assert.equal(released,prevRelease);assert.equal(game.assaultActive,true);
assert.equal(vm.runInContext('isAscendantSpecialEvaded(anakin)',ctx),true);
assert(!poses.some(p=>p.targets===obiwan.torsoRig.rotation),'attacker cinematic should remain independently authored');
console.log('PASS Ascendant dodge: authoritative defense preserves cinematic, refunds early penalty and suppresses damage');
// Double-arm loss uses floating saber without trying to rotate an attached wrist weapon.
poses=[];current=11000;game.assaultActive=true;game.assaultOwner='player';game.enemyStamina=95;obiwan.state.saberHand='force';
vm.runInContext("openSpecialReaction('player','x',11000)",ctx);assert.equal(vm.runInContext("trySpecialReaction(true,'parry',11140)",ctx),true);
assert(!poses.some(p=>p.targets===obiwan.saberPivot.rotation),'do not animate hand grip with Force-wielded saber');
console.log('PASS Force-wielded counters do not apply detached-hand grip animations');
// Host must transmit a dedicated remaining-pose window after X camera release, and P2 must honor it.
const snapshot=pick('makeSnapshot'),apply=pick('applyNetworkSnapshot'),update=pick('updateGame');
assert.match(snapshot,/pDefRem:Math\.max/);assert.match(snapshot,/eDefRem:Math\.max/);
assert.match(apply,/remoteDefending/);assert.match(apply,/!remoteDefending/);assert.match(apply,/remoteDefensePoseUntil/);
assert.match(update,/now>=\(game\.remoteDefensePoseUntil\|\|0\)/);
assert.match(pick('cancelAnimations'),/anime\.remove\(f\.leftLeg\.rotation\)/);
console.log('PASS LAN snapshots preserve defensive animations and prevent P2 local-pose overrides');
// Reversed single-player: human Obi-Wan must receive the prompt, never an AI reaction.
{
 const auto=[],notices=[],reactions=[],g={assaultActive:true,specialCounter:null};let isReverse=true,tick=16000;
 const math=Object.create(Math);math.random=()=>.10;
 const t={game:g,anakin,obiwan,Math:math,performance:{now:()=>tick},telegraphTarget(){},multiplayerActive:()=>false,soloAsObiWan:()=>isReverse,toast(...args){notices.push(args)},later(fn,delay){auto.push({fn,delay})},trySpecialReaction(...args){reactions.push(args)}};
 vm.createContext(t);vm.runInContext(pick('openSpecialReaction'),t);
 vm.runInContext("openSpecialReaction('player','x',16000)",t);
 assert.equal(auto.length,0,'never auto-react on the human Obi-Wan side');
 assert.equal(notices.length,1,'human Obi-Wan must receive the X warning');
 vm.runInContext("openSpecialReaction('enemy','x',16000)",t);
 assert.equal(auto.length,1,'AI Anakin may react to human Obi-Wan');
 auto[0].fn();assert.equal(reactions.length,1);assert.equal(reactions[0][0],false,'AI Anakin counters on P1, not P2');
 isReverse=false;auto.length=0;notices.length=0;reactions.length=0;
 vm.runInContext("openSpecialReaction('player','x',16000)",t);
 assert.equal(auto.length,1,'AI Obi-Wan can respond to human Anakin');
 auto[0].fn();assert.equal(reactions[0][0],true);
 console.log('PASS Both solo matchup directions route counter warnings to humans and auto-reactions to AI');
}
console.log('SUCCESS: v1.75 special-defense choreography suite passed');
