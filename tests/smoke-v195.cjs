'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
function pick(name){const start=src.indexOf('function '+name+'(');assert(start>=0,`Missing ${name}`);let begin=-1,depth=0,quote='',escape=false,line=false,block=false;for(let i=src.indexOf('){',start)+1;i<src.length;i++){const c=src[i],n=src[i+1];if(line){if(c==='\n')line=false;continue;}if(block){if(c==='*'&&n==='/'){i++;block=false;}continue;}if(quote){if(escape)escape=false;else if(c==='\\')escape=true;else if(c===quote)quote='';continue;}if(c==='/'&&n==='/'){line=true;i++;continue;}if(c==='/'&&n==='*'){block=true;i++;continue;}if("'\"`".includes(c)){quote=c;continue;}if(c==='{'){if(begin<0)begin=i;depth++;}else if(c==='}'&&!--depth)return src.slice(start,i+1);}throw Error('Unbalanced '+name);}
class Vec {constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z});}copy(v){return this.set(v.x,v.y,v.z);}clone(){return new Vec(this.x,this.y,this.z);}set(x,y,z){Object.assign(this,{x,y,z});return this;}setY(y){this.y=y;return this;}sub(b){this.x-=b.x;this.y-=b.y;this.z-=b.z;return this;}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z;}distanceTo(b){return Math.hypot(this.x-b.x,this.y-b.y,this.z-b.z);}normalize(){return this.multiplyScalar(1/(Math.sqrt(this.lengthSq())||1));}multiplyScalar(k){this.x*=k;this.y*=k;this.z*=k;return this;}}
const calc={clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),performance:{now:()=>1000},THREE:{Vector3:Vec,Vector2:class {constructor(x,y){this.x=x;this.y=y;}length(){return Math.hypot(this.x,this.y);}}},Math};
const events=[];
const ctx=vm.createContext({...calc,beginRagdoll:(...args)=>events.push(args)});
vm.runInContext(pick('forcePushImpact'),ctx);
function impact(a,b,h=5.2){events.length=0;ctx.attacker=a;ctx.target=b;vm.runInContext(`forcePushImpact(attacker,target,${h},.82,1120,.24)`,ctx);assert.equal(events.length,1);return events[0];}
const attacker=(x,z,yaw=0)=>({root:{position:new Vec(x,0,z),rotation:{y:yaw}}});
const target=(x,z,yaw=0)=>({root:{position:new Vec(x,0,z),rotation:{y:yaw}}});
for(const [ax,az,bx,bz] of [[0,0,0,3],[0,0,0,-3],[0,0,3,0],[0,0,-3,0],[2,5,0,2],[-1,-2,2,2]]){
  const [victim,impulse,opts]=impact(attacker(ax,az),target(bx,bz));
  const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
  assert(Math.abs(impulse.x/Math.hypot(impulse.x,impulse.z)-dx/len)<1e-9);
  assert(Math.abs(impulse.z/Math.hypot(impulse.x,impulse.z)-dz/len)<1e-9);
  assert(opts.forcePush&&opts.strictLine&&opts.backFall);
}
// Direction must be sampled at IMPACT, not stored at input/cast time.
const movingTarget=target(0,4),actor=attacker(0,0);
movingTarget.root.position.set(4,0,0);
const [,moved]=impact(actor,movingTarget);
assert(moved.x>5&&Math.abs(moved.z)<1e-9);
// Even a perfectly overlapping spawn uses the caster's *facing*, not a static fallback vector.
const [,overlap]=impact(attacker(0,0,Math.PI/2),target(0,0));
assert(overlap.x>5&&Math.abs(overlap.z)<1e-9);
console.log('PASS world-space Force Push uses impact-time radial vectors in every quadrant and directional overlap fallback');

// Execute actual ragdoll initialization to verify impact orientation translates
// to the victim's LOCAL pitch/roll, not a hard-coded backward knockdown.
const rot=()=>({x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z});return this;}});
function victim(yaw){
  const v={root:{position:new Vec(),rotation:{y:yaw}},physics:{velocity:new Vec()},
    leftArm:{rotation:rot()},rightArm:{rotation:rot()},leftForearm:{rotation:rot()},rightForearm:{rotation:rot()},leftLeg:{rotation:rot()},rightLeg:{rotation:rot()},
    ragdoll:{active:false,pivot:null,velocity:new Vec(),angular:new Vec(),lineDir:new Vec(),jointVels:[]}};
  return v;
}
const game={execution:false,assaultActive:false,forceLeapActive:false,playerStaggerUntil:0,enemyStaggerUntil:0,enemyBusyUntil:0,cameraShake:0};
const rctx=vm.createContext({...calc,game,anakin:{},stopRemoteManualSaber:()=>{},cancelAnimations:()=>{},sparkBurst:()=>{},sfx:()=>{},isAscendantSpecialEvaded:()=>false,RAGDOLL_RECOVERY_SPEED:.54,
  ensureRagdollPivot:f=>{f.ragdoll.pivot={rotation:rot()};return f.ragdoll.pivot;}});
vm.runInContext(pick('beginRagdoll'),rctx);vm.runInContext(pick('settleRagdoll'),rctx);
function checkFall(impulse,angle){const f=victim(angle);rctx.f=f;rctx.impulse=impulse;vm.runInContext(`beginRagdoll(f,impulse,{strictLine:true,backFall:true,forcePush:true,recoverDelay:800})`,rctx);vm.runInContext('settleRagdoll(f,1000)',rctx);return f.ragdoll;}
let r=checkFall(new Vec(0,1,-5),0);assert(r.targetX < -1.4&&Math.abs(r.targetZ)<.01,'front impact should knock backwards');
r=checkFall(new Vec(0,1,5),0);assert(r.targetX>1.4&&Math.abs(r.targetZ)<.01,'rear impact should pitch face-first');
r=checkFall(new Vec(5,1,0),0);assert(Math.abs(r.targetX)<.01&&r.targetZ < -1.4,'right-side impact should roll left');
r=checkFall(new Vec(-5,1,0),0);assert(Math.abs(r.targetX)<.01&&r.targetZ > 1.4,'left-side impact should roll right');
r=checkFall(new Vec(0,1,-5),Math.PI/2);assert(Math.abs(r.targetX)<.01&&r.targetZ < -1.4,'body-relative fall must rotate with victim facing');
console.log('PASS realistic front/back/side reaction pitches and rolls relative to defender facing, including rotated defenders');
assert.match(pick('forcePush'),/forcePushImpact\(anakin,obiwan/);
assert.match(pick('remoteForcePush'),/forcePushImpact\(obiwan,anakin/);
assert.match(pick('forcePush'),/later\(\(\)=>\{if\(!game\.execution/);
assert.match(pick('remoteForcePush'),/later\(\(\)=>\{if\(!game\.execution/);
console.log('PASS both playable seats and host-authoritative LAN use the same Force Push impulse and protected impact callback');
