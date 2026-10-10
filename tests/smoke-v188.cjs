'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
function pick(name){
  const st=src.indexOf('function '+name+'(');assert(st>=0,`missing ${name}`);
  let depth=0,begin=-1,quote='',esc=false,line=false,block=false;
  for(let i=src.indexOf('{',st);i<src.length;i++){
    const c=src[i],n=src[i+1];
    if(line){if(c==='\n')line=false;continue;}
    if(block){if(c==='*'&&n==='/'){block=false;i++;}continue;}
    if(quote){if(esc){esc=false;continue;}if(c==='\\'){esc=true;continue;}if(c===quote)quote='';continue;}
    if(c==='/'&&n==='/'){line=true;i++;continue;}
    if(c==='/'&&n==='*'){block=true;i++;continue;}
    if("'\"`".includes(c)){quote=c;continue;}
    if(c==='{'){if(begin<0)begin=i;depth++;}
    else if(c==='}'&&!--depth)return src.slice(st,i+1);
  }
  throw Error(`unterminated ${name}`);
}
assert.match(pick('ensureRagdollPivot'),/pivot\.position\.set\(0,RAGDOLL_PIVOT_HEIGHT,0\)/);
assert.doesNotMatch(pick('startGetUp'),/lockRecoveryToFloor/,'getting up must not start with a floor-correction pop');
assert.doesNotMatch(pick('updateGetUpPose'),/lockRecoveryToFloor/,'ground adjustment must not fight vertical motion');
assert.match(pick('captureFighter'),/ragPivot/);
assert.match(pick('applyFighterSnapshot'),/if\(ragActive&&f\.ragdoll\.pivot\)/);
const source=[`const RAGDOLL_PIVOT_HEIGHT=1.02;`,...['smooth01','poseLerp','getupAnchor','startGetUp','updateGetUpPose'].map(pick)].join('\n');
class Vec3{
  constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
  clone(){return new Vec3(this.x,this.y,this.z);}
  sub(o){this.x-=o.x;this.y-=o.y;this.z-=o.z;return this;}
  setY(y){this.y=y;return this;}
  lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z;}
  set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}
  normalize(){const r=Math.sqrt(this.lengthSq());if(r){this.x/=r;this.y/=r;this.z/=r;}return this;}
  addScaledVector(o,s){this.x+=o.x*s;this.y+=o.y*s;this.z+=o.z*s;return this;}
  multiplyScalar(s){this.x*=s;this.y*=s;this.z*=s;return this;}
}
function runGetup(initialY,backFall,evasive,steps){
  const rotation=()=>({x:0,y:0,z:0});
  const node=()=>({rotation:rotation()});
  let restoreCount=0,verticalBeforeRestore=null,verticalAfterRestore=null,now=7000;
  const root={position:new Vec3(0,initialY,0)};
  const pivot={rotation:rotation(),position:{x:0,y:1.02,z:0}};
  const f={root,body:{position:{y:-1.02}},leftArm:node(),rightArm:node(),leftForearm:node(),rightForearm:node(),leftLeg:node(),rightLeg:node(),torsoRig:node(),head:node(),state:{saberHand:'right'},ragdoll:{active:true,phase:'down',pivot,backFall,side:1,queuedAction:null,groundHits:0}};
  const foe={root:{position:new Vec3(0,0,3)}};
  const ctx=vm.createContext({Math,performance:{now:()=>now},anakin:f,obiwan:foe,game:{active:true,paused:false,over:false,execution:false,keys:new Set()},net:{remote:{keys:new Set()}},THREE:{Vector3:Vec3},anime:{remove(){}},clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),lerp:(a,b,t)=>a+(b-a)*t,resolveArena(){},faceEachOther(){},later(){},restoreRagdollRig(who){
    restoreCount++;
    verticalBeforeRestore=who.root.position.y+1.02+who.body.position.y;
    who.root.position.y=0;who.body.position.y=0;who.ragdoll.pivot=null;who.ragdoll.active=false;
    verticalAfterRestore=who.root.position.y+who.body.position.y;
  }});
  vm.runInContext(source,ctx);
  ctx.f=f;ctx.start=7000;
  vm.runInContext('startGetUp(f,start,'+(evasive?'true':'false')+')',ctx);
  assert.equal(f.root.position.y,initialY,'initial frame should not pop upward');
  assert.equal(f.ragdoll.getupStartY,initialY,'initial grounded height must be captured');
  let previousY=initialY,maxDiscontinuity=0;
  for(let i=0;i<=steps;i++){
    now=7000+f.ragdoll.getupDuration*i/steps;
    vm.runInContext('updateGetUpPose(f,performance.now())',ctx);
    const y=f.root.position.y;
    assert(y>=previousY-1e-8,`root bounced down at step ${i}: ${previousY} -> ${y}`);
    assert(y<=.000001&&y>=initialY-.000001,`root left ground-to-standing envelope ${y}`);
    if(i<steps){
      const crouch=Math.sin(Math.PI*Math.min(1,Math.max(0,((i/steps)-.28)/.60)));
      assert(Math.abs(f.body.position.y-(-1.02-.055*crouch))<1e-7,'body must retain ragdoll pivot inverse offset');
    }
    maxDiscontinuity=Math.max(maxDiscontinuity,Math.abs(y-previousY));previousY=y;
  }
  assert.equal(restoreCount,1,'must restore exactly once');
  assert(Math.abs(verticalBeforeRestore-verticalAfterRestore)<1e-8,`rig changes height when unparented: ${verticalBeforeRestore} -> ${verticalAfterRestore}`);
  assert.equal(f.root.position.y,0);assert.equal(f.body.position.y,0);
  return {maxDiscontinuity};
}
for(const backFall of [false,true])for(const evasive of [false,true]){
  const h30=runGetup(-.72,backFall,evasive,25);
  const h120=runGetup(-.72,backFall,evasive,100);
  assert(h30.maxDiscontinuity<.05,'30fps height rises in gradual increments, not a snap');
  assert(h120.maxDiscontinuity<.018,'120fps height rises in gradual increments');
  console.log(`PASS ${backFall?'back':'side'} fall + ${evasive?'evasive':'normal'} recovery: no elevation bounce or pivot-removal pop at 30/120fps`);
}
console.log('SUCCESS v1.88 continuous recovery height, preserved pivot offset, and LAN-authoritative pose regression checks');
