'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
function pick(name){const st=src.indexOf('function '+name+'(');assert(st>=0,'missing '+name);let beg=-1,depth=0,q='',escape=false,line=false,block=false;for(let i=src.indexOf('{',st);i<src.length;i++){const c=src[i],n=src[i+1];if(line){if(c==='\n')line=false;continue;}if(block){if(c==='*'&&n==='/'){block=false;i++;}continue;}if(q){if(escape){escape=false;continue;}if(c==='\\'){escape=true;continue;}if(c===q)q='';continue;}if(c==='/'&&n==='/'){line=true;i++;continue;}if(c==='/'&&n==='*'){block=true;i++;continue;}if("'\"`".includes(c)){q=c;continue;}if(c==='{'){if(beg<0)beg=i;depth++;}else if(c==='}'&&!--depth)return src.slice(st,i+1);}throw Error(name);}
class Vec{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}clone(){return new Vec(this.x,this.y,this.z);}add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this;}sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this;}addScaledVector(v,n){this.x+=v.x*n;this.y+=v.y*n;this.z+=v.z*n;return this;}normalize(){let n=Math.hypot(this.x,this.y,this.z)||1;this.x/=n;this.y/=n;this.z/=n;return this;}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z;}distanceTo(v){return Math.hypot(this.x-v.x,this.y-v.y,this.z-v.z);}}
const r=()=>({active:true,phase:'air',lavaFall:false,evasive:false,escapeBufferedUntil:0,groundHits:0,groundProtectedUntil:0,recoverAt:6500});
const a={ragdoll:r(),root:{position:new Vec(0,0,0)},state:{saberHand:'right',attackDisabled:false},rightArm:{rotation:{}},markers:{chest:{}}};
const o={ragdoll:r(),root:{position:new Vec(0,0,2)},state:{saberHand:'right',attackDisabled:false},rightArm:{rotation:{}},markers:{chest:{}}};
let t=5000,now=()=>t;
const game={execution:false,over:false,active:true,paused:false,assaultActive:false,stamina:100,enemyStamina:100,force:100,enemyForce:100,playerInvuln:0,enemyInvuln:0,dodgeCooldown:0,enemySpecialCooldown:0,playerStaggerUntil:0,enemyBusyUntil:0,playerAscended:false,enemyAscended:false,cooldowns:{q:0,e:0,x:0,f:0}};
const net={remoteCooldowns:{q:0,e:0,x:0,f:0,dodge:0},remote:{keys:new Set()}};
const called={getups:[],hits:[],fx:[]};
const c=vm.createContext({game,net,anakin:a,obiwan:o,GROUND_ESCAPE_COST:15,performance:{now},Math,THREE:{Vector3:Vec},clamp:(v,l,h)=>Math.max(l,Math.min(h,v)),
 startGetUp:(f,time,evasive)=>{called.getups.push({f,time,evasive});f.ragdoll.phase='getup';f.ragdoll.evasive=evasive;},
 fighterStatusToast:(...args)=>called.fx.push(args),faceTarget:()=>{},primeForceSaberSpecial:()=>{},stopManualSaber:()=>{},stopRemoteManualSaber:()=>{},forceRing:()=>{},worldPoint:()=>new Vec(0,.1,0),
 anime:()=>{},damageEnemy:(...args)=>called.hits.push(['enemy',...args]),damagePlayer:(...args)=>called.hits.push(['player',...args]),
 resolveArena:()=>{}});
vm.runInContext(['bufferRecoveryAction','requestGroundRecovery','groundTargetable','groundFollowupAvailable','consumeGroundFollowup','groundedSpecialFollowup'].map(pick).join('\n'),c);
assert.equal(vm.runInContext('requestGroundRecovery(anakin,5000)',c),true);
assert.equal(a.ragdoll.escapeBufferedUntil,6850,'early Shift is buffered during flight');
assert.equal(game.stamina,100,'buffering does not charge before landing');
a.ragdoll.phase='down';assert.equal(vm.runInContext('requestGroundRecovery(anakin,5110)',c),true);
assert.equal(game.stamina,85);assert.equal(game.dodgeCooldown,5730);assert.equal(called.getups.length,1);assert.equal(called.getups[0].evasive,true);
assert.equal(vm.runInContext('requestGroundRecovery(anakin,5200)',c),false,'cannot spam a second evasive getup');
assert.equal(vm.runInContext('groundFollowupAvailable(anakin,5200)',c),false,'escape roll blocks ground combo');
console.log('PASS airborne Shift buffers until landing, costs 15 stamina once, and begins evasive get-up');
// A clean knockdown permits precisely one offensive ground hit.
a.ragdoll={...r(),phase:'down'};
assert.equal(vm.runInContext('groundFollowupAvailable(anakin,5200)',c),true);
assert.equal(vm.runInContext('consumeGroundFollowup(anakin,5200)',c),true);
assert.equal(a.ragdoll.groundHits,1);assert.equal(a.ragdoll.recoverAt,5285);
assert.equal(vm.runInContext('consumeGroundFollowup(anakin,5201)',c),false);
assert.equal(vm.runInContext('groundFollowupAvailable(anakin,5201)',c),false);
console.log('PASS grounded defender allows one follow-up, then gets accelerated protected recovery');
// The actual player X-grounded alternate consumes Force/cooldown once.
o.ragdoll={...r(),phase:'down'};a.ragdoll.active=false;
assert.equal(vm.runInContext("groundedSpecialFollowup(false,'x')",c),true);
assert.equal(game.force,76);assert.equal(game.cooldowns.x,16000);assert.equal(o.ragdoll.groundHits,1);
assert.equal(called.hits.length,1);assert.equal(called.hits[0][0],'enemy');assert.equal(called.hits[0][1],8.2);assert.equal(called.hits[0][4],'ground');
assert.equal(vm.runInContext("groundedSpecialFollowup(false,'x')",c),true);
assert.equal(game.force,76);assert.equal(called.hits.length,1,'no second ground hit');
console.log('PASS regular X uses grounded variant, spends Force, starts cooldown and never double-hits');
// Ascendant alternatives use Force and their own cooldown slots, for both sides.
o.ragdoll={...r(),phase:'down'};game.playerAscended=true;t=6000;
vm.runInContext("groundedSpecialFollowup(false,'e')",c);
assert.equal(game.force,50);assert.equal(game.cooldowns.e,11200);assert.equal(o.ragdoll.groundHits,1);
a.ragdoll={...r(),phase:'down'};o.ragdoll.active=false;game.enemyAscended=true;t=12000;
vm.runInContext("groundedSpecialFollowup(true,'q')",c);
assert.equal(game.enemyForce,82);assert.equal(net.remoteCooldowns.q,15200);assert.equal(a.ragdoll.groundHits,1);
assert.equal(called.hits.length,3);
console.log('PASS Ascendant ground specials use per-slot Force, cooldown and host damage paths');
// Both LAN slots share the same authoritative phase plus escape metadata.
assert.match(pick('captureFighter'),/groundHits:f\.ragdoll\.groundHits/);
assert.match(pick('captureFighter'),/evasive:!!f\.ragdoll\.evasive/);
assert.match(pick('applyFighterSnapshot'),/f\.ragdoll\.groundHits=late\.rag\?\.groundHits/);
assert.match(pick('updateGetUpPose'),/r\.escapeEnd/);
assert.match(pick('updateGetUpPose'),/const queued=r\.queuedAction/);
assert.match(pick('updateGame'),/updateRagdoll\(anakin,dt,now\);updateRagdoll\(obiwan,dt,now\)/);
console.log('PASS host-authoritative LAN snapshots carry escape phase and anti-combo counters');
// A grounded move must not initiate the old standing-only cinematic fatality.
assert.match(pick('damageEnemy'),/source==='ground'&&game\.enemyHealthBars===1\?1:0/);
assert.match(pick('damagePlayer'),/source==='ground'&&game\.playerHealthBars===1\?1:0/);
assert.match(pick('updateSaberCombat'),/consumeGroundFollowup\(obiwan,now\)/);
assert.match(pick('updateSaberCombat'),/consumeGroundFollowup\(anakin,now\)/);
assert.match(pick('handleRemoteAction'),/bufferRecoveryAction\(obiwan,action\)/);
console.log('PASS grounded strikes avoid standing-only finishers; input and blade paths use single follow-up gate');
console.log('SUCCESS v1.87 active knockdown, evasive recovery, grounded variants, LAN regression checks');
