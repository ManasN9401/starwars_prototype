'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
function pick(name){const st=src.indexOf('function '+name+'(');assert(st>=0,`missing ${name}`);let start=-1,depth=0,quote='',comment=false,block=false,esc=false;for(let i=src.indexOf('{',st);i<src.length;i++){const c=src[i],n=src[i+1];if(comment){if(c==='\n')comment=false;continue;}if(block){if(c==='*'&&n==='/'){i++;block=false;}continue;}if(quote){if(esc){esc=false;continue;}if(c==='\\'){esc=true;continue;}if(c===quote)quote='';continue;}if(c==='/'&&n==='/'){comment=true;i++;continue;}if(c==='/'&&n==='*'){block=true;i++;continue;}if("'\"`".includes(c)){quote=c;continue;}if(c==='{'){if(start<0)start=i;depth++;}else if(c==='}'&&!--depth)return src.slice(st,i+1);}throw Error(name);}
class Vec{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;} set(x,y,z){this.x=x;this.y=y;this.z=z;return this;} clone(){return new Vec(this.x,this.y,this.z);} copy(v){return this.set(v.x,v.y,v.z);} add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this;} addScaledVector(v,k){this.x+=v.x*k;this.y+=v.y*k;this.z+=v.z*k;return this;} sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this;} setY(y){this.y=y;return this;} multiplyScalar(k){this.x*=k;this.y*=k;this.z*=k;return this;} lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z;} normalize(){return this.multiplyScalar(1/(Math.sqrt(this.lengthSq())||1));} lerp(v,t){this.x+=(v.x-this.x)*t;this.y+=(v.y-this.y)*t;this.z+=(v.z-this.z)*t;return this;}}
function rot(){return {x:0,y:0,z:0,set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}};}
function makeFighter(name,x,z){const f={cfg:{name,saber:0x42bfff},root:{position:new Vec(x,0,z),rotation:rot()},body:{rotation:rot()},torsoRig:{rotation:rot()},head:{rotation:rot()},leftLeg:{rotation:rot()},rightLeg:{rotation:rot()},leftArm:{rotation:rot()},rightArm:{rotation:rot()},vader:{visible:false},sith:{visible:false},hair:{visible:false},saber:{},torso:{material:null},skirt:{material:null},robe:{},robe2:{},state:{limbs:{leftArm:true,leftLeg:true,rightLeg:true}},ragdoll:{active:false},markers:{}};for(const p of ['leftArm','leftLeg','rightLeg','head','pelvis'])f.markers[p]={position:new Vec(x,1,z)};return f;}
let now=1000;const jobs=[];let shots=0,cutOrder=[],cloned=0,finish=false,remotePackets=[];const ani=()=>{};ani.remove=()=>{};
const anakin=makeFighter('Anakin',0,2),obiwan=makeFighter('Obi-Wan',0,-1);
const game={lavaFinaleActive:false,lavaBurnAt:0,cameraShake:0,execution:true,over:true};
const ctx=vm.createContext({THREE:{Vector3:Vec},game,anakin,obiwan,Math,ARENA_RADIUS:6.15,anime:ani,
  later:(fn,ms)=>jobs.push({ms,fn}),performance:{now:()=>now},worldPoint:(node)=>node.position.clone(),smooth:t=>t*t*(3-2*t),clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),
  beginFinisherPacing:s=>assert.equal(s,1),forceEndRagdoll:f=>{f.ragdoll.active=false;},resetExecutionPose:()=>{},
  setBladeColor:()=>{},document:{body:{classList:{remove:()=>{}}}},
  cineCut:()=>{shots++;},cineShot:()=>{shots++;},cinematicCue:()=>{},faceTarget:()=>{},animateExecutionWeapon:()=>{},sfx:()=>{},shortestAngle:(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a)),
  sparkBurst:()=>{},ensureLavaFinaleFx:()=>{},showEnd:win=>{assert.equal(win,false);finish=true;},
  beginRagdoll:(f,v,opts)=>{assert.equal(opts.allowExecution,true);f.ragdoll.active=true;},
  lavaFinaleCut:part=>{if(anakin.state.limbs[part]){cutOrder.push(part);anakin.state.limbs[part]=false;}},
});
vm.runInContext(pick('beginMustafarBankExecution'),ctx);
vm.runInContext("beginMustafarBankExecution(obiwan,anakin,'player')",ctx);
assert.match(game.cineVariant,/HIGH GROUND/);
assert.equal(game.lavaFinaleActive,true);assert.equal(game.vader,false);
assert(jobs.length>=12,'full sequence should have several distinct cinematic beats');
assert(shots>0);let maxMs=0;
for(const job of jobs.sort((a,b)=>a.ms-b.ms)){now=1000+job.ms;maxMs=Math.max(maxMs,job.ms);job.fn();}
assert.deepEqual(cutOrder,['leftArm','rightLeg','leftLeg']);
assert.equal(anakin.ragdoll.active,true);
assert.equal(game.lavaBurnAt,9380);assert.equal(maxMs,15500);assert.equal(finish,true);
assert(shots>=7,'cinematic should have several camera transitions');
console.log('PASS 15.5-second Mustafar cinematic has multi-shot leap, three ordered cuts, sustained fire, roll and walk-away');
// The actual lethal path must use this finisher in the canonical matchup,
// including when Anakin had transformed to Vader earlier in the battle.
assert.match(pick('beginEnemyExecution'),/mustafarFinaleActors\('enemy'\)/);
assert.doesNotMatch(pick('beginEnemyExecution'),/!game\.vader&&anakin\.cfg/);
assert.match(pick('beginMustafarBankExecution'),/game\.vader=false;game\.playerAscended=false/);
assert.match(pick('damagePlayer'),/if\(game\.playerHp<=0\)beginEnemyExecution\(\)/);
console.log('PASS fatal Obi-Wan win routes into the custom scene even after Vader transformation; unrelated matchups retain their own finishers');
// Both visuals and state need LAN replication and reset/reconnect cleanup.
assert.match(src,/kind:'lava_finale_cut',part,point/);
assert.match(src,/kind==='lava_finale_cut'\)remoteLavaFinaleCut/);
assert.match(pick('makeSnapshot'),/lavaFinale:!!game\.lavaFinaleActive,lavaFinaleVictimSide:[\s\S]*?lavaBurnAge:/);
assert.match(pick('applyNetworkSnapshot'),/game\.lavaBurnAt=game\.lavaFinaleActive&&g\.lavaBurnAge>0/);
assert.match(pick('resetRemoteGame'),/clearLavaFinaleFx\(\)/);
assert.match(pick('resetDuel'),/clearLavaFinaleFx\(\)/);
assert.match(pick('updateGame'),/if\(netRemoteClient\(\)\)\{[\s\S]*?updateDebris\(dt\);updateFX\(dt\)/);
assert.match(pick('frame'),/updateLavaFinaleFx\(now\)/);
console.log('PASS LAN carries cut events and authoritative burn age; both players and rematch/reset clean up effects');
// Run real remote cut callback with a model initially hidden by a prior snapshot.
let seen=false;const hidden={visible:false};const rem=vm.createContext({anakin:{leftArm:hidden},THREE:{Vector3:Vec},worldPoint:()=>new Vec(),cloneDetached:node=>{seen=node.visible;},sparkBurst:()=>{},sfx:()=>{},Math});
vm.runInContext(pick('remoteLavaFinaleCut'),rem);
vm.runInContext("remoteLavaFinaleCut('leftArm',[1,2,3])",rem);
assert.equal(seen,true);assert.equal(hidden.visible,false);
vm.runInContext("remoteLavaFinaleCut('nonexistent',[1,2,3])",rem);
console.log('PASS LAN can show one detached limb after a snapshot has already hidden the original mesh');
console.log('SUCCESS v1.91 Mustafar finisher staging, routing, LAN and cleanups');
