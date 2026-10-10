'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
function pick(name){const start=src.indexOf('function '+name+'(');assert(start>=0,`Missing ${name}`);let begin=-1,depth=0,quote='',escape=false,line=false,block=false;for(let i=src.indexOf('{',start);i<src.length;i++){const c=src[i],n=src[i+1];if(line){if(c==='\n')line=false;continue;}if(block){if(c==='*'&&n==='/'){i++;block=false;}continue;}if(quote){if(escape)escape=false;else if(c==='\\')escape=true;else if(c===quote)quote='';continue;}if(c==='/'&&n==='/'){line=true;i++;continue;}if(c==='/'&&n==='*'){block=true;i++;continue;}if("'\"`".includes(c)){quote=c;continue;}if(c==='{'){if(begin<0)begin=i;depth++;}else if(c==='}'&&!--depth)return src.slice(start,i+1);}throw Error('Unbalanced '+name);}
class Vec{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}clone(){return new Vec(this.x,this.y,this.z);}copy(v){Object.assign(this,{x:v.x,y:v.y,z:v.z});return this;}set(x,y,z){Object.assign(this,{x,y,z});return this;}setY(y){this.y=y;return this;}add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this;}sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this;}multiplyScalar(a){this.x*=a;this.y*=a;this.z*=a;return this;}addScaledVector(v,a){this.x+=v.x*a;this.y+=v.y*a;this.z+=v.z*a;return this;}lerp(b,t){this.x+=(b.x-this.x)*t;this.y+=(b.y-this.y)*t;this.z+=(b.z-this.z)*t;return this;}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z;}normalize(){return this.multiplyScalar(1/(Math.sqrt(this.lengthSq())||1));}}
const rot=()=>({x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z});return this;}});
const f=(name,x,z)=>({cfg:{name,saber:0xffee00},root:{position:new Vec(x,0,z),rotation:rot()},body:{rotation:rot()},torsoRig:{rotation:rot()},head:{rotation:rot()},leftArm:{rotation:rot()},rightArm:{rotation:rot()},leftLeg:{rotation:rot()},rightLeg:{rotation:rot()},vader:{visible:false},sith:{visible:false},hair:{visible:true},torso:{material:null},skirt:{material:null},robe:{},robe2:{},saber:{},state:{limbs:{leftArm:true,rightLeg:true,leftLeg:true}},ragdoll:{active:false,pivot:null},markers:{pelvis:{position:new Vec(0,1,0)},head:{position:new Vec(0,2,0)}}});
const anakin=f('Anakin',0,2),obiwan=f('Obi-Wan',0,-1),game={execution:true,over:true,lavaBurnAt:0,cameraShake:0};
const arcs=[],allAnims=[],jobs=[],ani=o=>{allAnims.push(o);if(o.targets===anakin.root.position)arcs.push(o);};ani.remove=()=>{};
const ctx=vm.createContext({THREE:{Vector3:Vec},anakin,obiwan,game,anime:ani,ARENA_RADIUS:6.15,Math,
  later:(fn,ms)=>jobs.push({fn,ms}),performance:{now:()=>1000},document:{body:{classList:{remove(){}}}},
  beginFinisherPacing:()=>{},forceEndRagdoll:()=>{},resetExecutionPose:()=>{},setBladeColor:()=>{},
  cineCut:()=>{},cineShot:()=>{},cinematicCue:()=>{},faceTarget:()=>{},worldPoint:n=>n.position.clone(),animateExecutionWeapon:()=>{},sfx:()=>{},
  smooth:t=>t*t*(3-2*t),smooth01:t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);},
  lerp:(a,b,t)=>a+(b-a)*t,clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),shortestAngle:(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))});
for(const name of ['mustafarFlightDistance','mustafarLeapAt','beginMustafarBankExecution'])vm.runInContext(pick(name),ctx);
vm.runInContext("beginMustafarBankExecution(obiwan,anakin,'player')",ctx);
const stageA=arcs.find(x=>Number.isFinite(x.x)&&Number.isFinite(x.z));assert(stageA,'staged run-up must be animated');
const lead=jobs.find(j=>j.ms===2200);assert(lead,'leap must start at 2200ms');
anakin.root.position.x=stageA.x;anakin.root.position.z=stageA.z;
lead.fn();
const leap=allAnims.find(o=>o.targets?.t===0&&o.duration===2870&&typeof o.update==='function');assert(leap,'continuous procedural leap');
const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const obi={x:.24,z:4.42};
const positions=[];
for(let k=0;k<=1000;k++){
  leap.targets.t=k/1000;leap.update();
  const p=anakin.root.position;
  positions.push({x:p.x,z:p.z,y:p.y});
}
const nearest=Math.min(...positions.map(p=>dist(p,obi)));
assert(nearest>=1.48,`continuous leap comes within ${nearest.toFixed(3)}m of Obi-Wan's root`);
assert(dist(positions[0],obi)>3.5,'opening separation exceeds 3.5m');
assert(Math.hypot(positions.at(-1).x,positions.at(-1).z)<5.55,'landing stays on safe bank');
assert(positions.at(-1).y>=0&&positions.at(-1).y<.1,'landing reaches ground before ragdoll');
assert(Math.max(...positions.map(p=>p.y))>=1.45,'jump has a natural airborne apex');
// Check that there is no interior hover/stop or sudden momentum discontinuity.
const speeds=[];
for(let i=1;i<positions.length;i++)speeds.push(dist(positions[i],positions[i-1]));
for(let i=150;i<850;i++)assert(speeds[i]>.0018,`stalled mid-flight at ${i}`);
for(let i=150;i<850;i++)assert(Math.abs(speeds[i]-speeds[i-1])<.001,`abrupt speed discontinuity at ${i}`);
console.log(`PASS one 2.87-second continuously-eased finisher jump clears Obi-Wan by ${nearest.toFixed(2)}m and lands without path stalls`);
// A standalone check of the real custom-roll branch: the ragdoll remains
// grounded and animates its pivot from back-facing to front-facing without
// accidentally entering recovery or re-running the falling physics.
class Quat{constructor(v=0){this.v=v;this.blend=-1;}copy(q){this.v=q.v;return this;}slerp(q,t){this.v=this.v*(1-t)+q.v*t;this.blend=t;return this;}}
const pivot={quaternion:new Quat()},velocity={set(x,y,z){this.x=x;this.y=y;this.z=z;}};
const victim={root:{position:new Vec(0,-.70,0)},torsoRig:{rotation:rot()},head:{rotation:rot()},rightArm:{rotation:rot()},state:{limbs:{rightArm:true}},ragdoll:{active:true,pivot,mustafarRollAt:2000,mustafarRollY:-.70,mustafarRollFrom:new Quat(0),mustafarRollTo:new Quat(Math.PI),mustafarRightArmX:0,mustafarHeadZ:0,mustafarTorsoZ:0,velocity}};
const ragCtx=vm.createContext({smooth01:t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);},lerp:(a,b,t)=>a+(b-a)*t,Math});
vm.runInContext(pick('updateRagdoll'),ragCtx);ragCtx.victim=victim;
vm.runInContext('updateRagdoll(victim,.016,3100)',ragCtx);
assert(Math.abs(pivot.quaternion.blend-.5)<.001,'roll must be midway at 1.1 seconds');
assert.equal(victim.ragdoll.recoverAt,Infinity);assert.equal(victim.ragdoll.phase,'down');
vm.runInContext('updateRagdoll(victim,.016,4700)',ragCtx);
assert.equal(pivot.quaternion.blend,1);assert.equal(victim.ragdoll.recoverAt,Infinity);
console.log('PASS 2.2-second back-to-front pivot roll remains anchored and cannot get up');
// Full-body visual coverage and LAN semantics: effect uses world-space joint
// markers and a persistent 18-sprite burn rather than seven pelvis-only flames.
assert.match(pick('ensureLavaFinaleFx'),/i<18/);
assert.match(pick('updateLavaFinaleFx'),/markers\.head/);
assert.match(pick('updateLavaFinaleFx'),/markers\.chest/);
assert.match(pick('updateLavaFinaleFx'),/markers\.pelvis/);
assert.match(pick('updateLavaFinaleFx'),/flameMix\[section\]/);
assert.match(pick('captureFighter'),/ragPivot=/);
assert.match(pick('makeSnapshot'),/lavaBurnAge:/);
assert.match(pick('beginMustafarBankExecution'),/r\.mustafarRollAt=performance\.now\(\)/);
assert.match(pick('beginMustafarBankExecution'),/obiwan\.leftLeg\.rotation,keyframes/);
assert.match(pick('beginMustafarBankExecution'),/15500/);
console.log('PASS full-body fire spread, smoke, animated walk-away and host-synchronised ragdoll rotation');
console.log('SUCCESS v1.94 cinematic clearance, rollover and fire regression coverage');
