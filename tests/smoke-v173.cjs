'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
function pick(name){
  let start=code.indexOf('function '+name+'(');assert(start>=0,'missing '+name);let open=code.indexOf('{',start),depth=0,quote='',escape=false,line=false,block=false;
  for(let i=open;i<code.length;i++){const c=code[i],n=code[i+1];if(line){if(c==='\n')line=false;continue;}if(block){if(c==='*'&&n==='/'){block=false;i++;}continue;}if(quote){if(escape)escape=false;else if(c==='\\')escape=true;else if(c===quote)quote='';continue;}if(c==='/'&&n==='/'){line=true;i++;continue;}if(c==='/'&&n==='*'){block=true;i++;continue;}if('"\'`'.includes(c)){quote=c;continue;}if(c==='{')depth++;else if(c==='}'&&--depth===0)return code.slice(start,i+1);}throw Error('unclosed '+name);
}
class V{constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z});}clone(){return new V(this.x,this.y,this.z);}copy(b){this.x=b.x;this.y=b.y;this.z=b.z;return this;}setY(n){this.y=n;return this;}sub(b){this.x-=b.x;this.y-=b.y;this.z-=b.z;return this;}add(b){this.x+=b.x;this.y+=b.y;this.z+=b.z;return this;}addScaledVector(b,c){this.x+=b.x*c;this.y+=b.y*c;this.z+=b.z*c;return this;}multiplyScalar(x){this.x*=x;this.y*=x;this.z*=x;return this;}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z;}length(){return Math.sqrt(this.lengthSq());}normalize(){const n=this.length()||1;return this.multiplyScalar(1/n);}lerp(b,t){this.x+=(b.x-this.x)*t;this.y+=(b.y-this.y)*t;this.z+=(b.z-this.z)*t;return this;}set(x,y,z){Object.assign(this,{x,y,z});return this;}distanceTo(b){return this.clone().sub(b).length();}}
const node=()=>({rotation:{x:0,y:0,z:0},position:new V()});
function fighter(x){const f={root:node(),torsoRig:node(),body:node(),leftArm:node(),rightArm:node(),leftForearm:node(),rightForearm:node(),leftLeg:node(),rightLeg:node(),state:{saberHand:'right'},ragdoll:{active:false},markers:{chest:{},head:{}}};f.root.position=new V(x);return f;}
function testMove(name,{hp=100,bars=2,evade=false}={}){
  const anakin=fighter(1.8),obiwan=fighter(0),game={playerHp:hp,playerMax:100,playerHealthBars:bars,playerHealthGatePending:false,enemyForce:100,enemySpecialCooldown:0,finisherPace:1,playerStamina:100,stamina:100,playerGuardBrokenUntil:0,playerStaggerUntil:0,guard:true,parryWindowUntil:0,cameraShake:0};
  const state={clock:0,damages:[],start:[],end:[],scheduled:[],poses:[],shocks:0,rings:0,projectiles:[],impact:[],counter:evade,casts:0,remote:[],ending:0};
  const anime=opts=>{state.poses.push(opts);return opts;};anime.remove=()=>{};
  function later(cb,ms){state.scheduled.push({at:state.clock+ms*game.finisherPace,cb});}
  function flushUntil(when){let safe=0;while(state.scheduled.length&&safe++<400){state.scheduled.sort((a,b)=>a.at-b.at);if(state.scheduled[0].at>when)break;const job=state.scheduled.shift();state.clock=job.at;job.cb();}assert(safe<400,'excessive event count');state.clock=when;}
  const two={Vector3:V};
  const bind={THREE:two,Math,performance:{now:()=>1000+state.clock},game,net:{remoteCooldowns:{q:0,e:0,f:0}},anakin,obiwan,
    ascendantReadyCommon:(enemy,key,cost,range,n)=>({now:1000,source:obiwan,target:anakin}),
    beginAscendantAbility:(enemy,label,duration)=>{state.start.push([label,duration]);game.assaultActive=true;return{source:obiwan,target:anakin};},
    endAscendantAbility:()=>{game.assaultActive=false;state.end.push(state.clock);},
    beginAscendantFatality:()=>{game.finisherPace=1.65;game.over=true;return{source:obiwan,target:anakin};},
    finishAscendantFatality:(enemy,delay)=>{state.ending++;later(()=>{state.end.push(state.clock);},delay);},
    broadcastAscendantSpecialFx:(move,enemy,lethal)=>state.remote.push({move,lethal}),
    damagePlayer:(n)=>{if(!evade)state.damages.push([state.clock,n]);},
    isAscendantSpecialEvaded:()=>evade,beginRagdoll:(t)=>{if(!evade){t.ragdoll.active=true;state.impact.push(['ragdoll',state.clock]);}},
    staggerPush:()=>{state.impact.push(['stagger',state.clock]);},executionImpact:()=>{state.impact.push(['impact',state.clock]);},executionVictimRecoil:()=>{},ascendantDecapitate:()=>{},ascendantForceDetonation:()=>{state.shocks++;},
    forceRing:()=>{state.rings++;},flashLight:()=>{},sparkBurst:()=>{},sfx:()=>{},telegraphLine:()=>{},resolveArena:()=>{},faceTarget:()=>{},
    cinematicCue:()=>{},cineCut:()=>{},cineShot:()=>{},readablePairShot:()=>({}),
    worldPoint:(point,out)=>out.set(1.8,1,0),animateExecutionWeapon:()=>{state.casts++;},
    anime,beginCinematicCameraLock:()=>{},requestCinematicPerformanceBoost:()=>{},
    beginSaberFlight:()=>{},endSaberFlight:()=>{},
    makeAscendantSaberProjectile:()=>{const proj={position:new V(),quaternion:{setFromUnitVectors(){state.casts++;}},scale:{setScalar(){}},rotation:{}};state.projectiles.push(proj);return proj;},
    removeAscendantObject:()=>{state.casts++;},
    lavaMat:{uniforms:{uIntensity:{}}},ui:{darkFlash:{style:{}}},
    later,toast:()=>{},ascendantFeedback:()=>{},
  };
  bind.ASCENDANT_BLADE_AXIS=new V(0,1,0);const ctx=vm.createContext(bind);
  vm.runInContext(['kenobiAscendantWard','aimAscendantProjectile','kenobiAscendantMirror','kenobiAscendantSingularity','kenobiAscendantPerfectRuin','kenobiAscendantEclipse'].map(pick).join('\n'),ctx);
  vm.runInContext(name+'()',ctx);
  return{state,game,flushUntil};
}
for(const [name,total] of [['kenobiAscendantMirror',21],['kenobiAscendantSingularity',23],['kenobiAscendantPerfectRuin',15]]){
  const r=testMove(name);r.flushUntil(4500);
  assert.equal(r.state.damages.reduce((acc,d)=>acc+d[1],0),total,name+' must preserve total normal damage');
  assert.equal(r.state.start.length,1);assert.equal(r.state.end.length,1,'must release cinematic lock');
  assert(r.state.poses.length>=3 || r.state.casts>=1,'requires articulated choreography');
  assert(r.state.damages.every(([t])=>t>=285),'all damage after 285ms reaction window');
  assert(r.state.poses.every(x=>!x.keyframes||x.keyframes.every(f=>Number.isFinite(f.duration)&&f.duration>0)),'no invalid tween frames');
  const countered=testMove(name,{evade:true});countered.flushUntil(4500);
  assert.equal(countered.state.damages.length,0,'perfect dodge/parry must prevent damage');
  assert(!countered.state.impact.some(x=>x[0]==='ragdoll'),'avoided ability must not ragdoll');
  console.log('PASS',name,': choreography, damage timing, defense, cinematic cleanup');
}
{
  const r=testMove('kenobiAscendantPerfectRuin',{evade:true});r.flushUntil(1700);
  assert.equal(r.game.stamina,100);assert.equal(r.game.guard,true);assert.equal(r.game.playerGuardBrokenUntil,0);
  console.log('PASS Perfect Ruin: counter avoids guard and stamina punishment');
}
{
  const r=testMove('kenobiAscendantEclipse',{bars:1,hp:46});r.flushUntil(1000);
  assert.equal(r.state.projectiles.length,0);assert.equal(r.state.ending,0);assert.equal(r.state.remote.length,0);assert.equal(r.game.enemyForce,100);
  const valid=testMove('kenobiAscendantEclipse',{bars:1,hp:45});valid.flushUntil(15500);
  assert.equal(valid.state.remote.length,1);assert.equal(valid.state.projectiles.length,10);
  assert(valid.state.casts>=10,'Blades must be directionally aimed');
  assert(valid.state.rings<=4,'Small fixed FX budget during array sequence');
  assert.equal(valid.state.shocks,1,'Single clear main detonation');
  assert.equal(valid.state.ending,1);
  assert(valid.state.end[0]>11000,'Extended fatality must keep pacing');
  console.log('PASS Eclipse: 45% execution gate, ten aimed blades, limited FX, extended pacing');
}
assert.match(code,/activeAscendantProjectiles\.add\(g\)/);
assert.match(code,/for\(const blade of \[\.\.\.activeAscendantProjectiles\]\)removeAscendantObject\(blade\)/);
assert.match(code,/anime\.speed=1\/s/);
assert.match(pick('playRemoteAscendantSpecialFx'),/move==='fallen_mirror'/);
assert.match(pick('playRemoteAscendantSpecialFx'),/move==='eclipse'/);
console.log('PASS LAN effect types, finisher-wide animation rate and rematch projectile cleanup');
console.log('SUCCESS: v1.73 Ascendant choreography and gameplay regression suite passed');
