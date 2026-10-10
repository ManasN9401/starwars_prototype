'use strict';
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'..','public','main.js'),'utf8');
const css=fs.readFileSync(path.join(__dirname,'..','public','style.css'),'utf8');
let count=0;function ok(label){++count;console.log('PASS',label);}
function functionSource(name){const at=src.indexOf('function '+name+'(');assert(at>=0,'Missing '+name);const open=src.indexOf('{',at);let depth=0,q=null,escape=false;
  for(let i=open;i<src.length;i++){const c=src[i];if(q){if(escape){escape=false;continue;}if(c==='\\'){escape=true;continue;}if(c===q){q=null;}continue;}if(c==='\''||c==='"'||c==='`'){q=c;continue;}if(c==='{')depth++;if(c==='}'&&--depth===0)return src.slice(at,i+1);}
  throw Error('No closing brace for '+name);
}
function exec(names,ctx,script){const context=vm.createContext(ctx);vm.runInContext(names.map(functionSource).join('\n')+'\n'+script,context,{timeout:1000});return context;}
class Vec {
 constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
 clone(){return new Vec(this.x,this.y,this.z);} copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this;}
 set(x,y,z){this.x=x;this.y=y;this.z=z;return this;} setY(y){this.y=y;return this;}
 add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this;}
 sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this;}
 multiplyScalar(s){this.x*=s;this.y*=s;this.z*=s;return this;}
 addScaledVector(v,s){this.x+=v.x*s;this.y+=v.y*s;this.z+=v.z*s;return this;}
 lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z;}
 length(){return Math.sqrt(this.lengthSq());} normalize(){return this.multiplyScalar(1/Math.max(1e-12,this.length()));}
 setLength(n){return this.normalize().multiplyScalar(n);} dot(v){return this.x*v.x+this.y*v.y+this.z*v.z;}
 distanceTo(v){return this.clone().sub(v).length();}
 lerp(v,t){return this.addScaledVector(v.clone().sub(this),t);}
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// Camera director keeps the original 180-degree axis as the actors move.
{
 const a={root:{position:new Vec(-1,0,0)}},b={root:{position:new Vec(1,0,0)}};
 let cancels=0;const camera={position:new Vec(0,3,7),aspect:1.8,up:{set(){}},lookAt(){}};
 const game={cineCameraLock:null,_cineCamProxy:{},cameraRoll:0,cameraShake:.3};
 const ctx={a,b,game,camera,THREE:{Vector3:Vec},Math,clamp,anime:{remove(){cancels++;}}};
 exec(['beginCinematicCameraLock','frameCinePosition','endCinematicCameraLock'],ctx,`beginCinematicCameraLock(a,b);`);
 const ref=game.cineCameraLock.right.clone();const side=game.cineCameraLock.side;
 a.root.position.set(4,0,0);b.root.position.set(-4,0,0);
 exec(['frameCinePosition'],{...ctx},'');
 assert.deepEqual([game.cineCameraLock.right.x,game.cineCameraLock.right.z],[ref.x,ref.z]);
 const candidate=new Vec(0,2,-6),target=new Vec(0,1,0);
 const fixed=ctx.game.cineCameraLock;
 const along=candidate.clone().sub(fixed.origin).dot(fixed.forward);
 const out=vm.runInContext('frameCinePosition(new THREE.Vector3(0,2,-6),new THREE.Vector3(0,1,0),4)',ctx);
 assert.equal(Math.sign(out.clone().sub(fixed.origin).dot(ref)),side);
 vm.runInContext('endCinematicCameraLock()',ctx);
 assert.equal(cancels,1);assert.equal(game._cineCamProxy,null);assert.equal(game.cineCameraLock,null);
 ok('Cinematic axis remains fixed as actors cross, with tween cleanup');
}
// Both fighters reascend after 20 active seconds plus a 40-second cooldown.
{
 const game={playerAscended:true,enemyAscended:true,playerAscendUntil:20000,enemyAscendUntil:20000,playerAscendCooldownUntil:0,enemyAscendCooldownUntil:0,dark:0,enemyRage:0,execution:false,assaultActive:false};
 const bodyClasses={removed:[],remove(x){this.removed.push(x);}};
 const anakin={saber:{}},obiwan={saber:{}};
 let now=19999;
 const ctx={ASCEND_REUSE_COOLDOWN_MS:40000,game,anakin,obiwan,Math,performance:{now:()=>now},netRemoteClient:()=>false,netHost:()=>true,multiplayerActive:()=>false,
   setBladeColor:()=>{},toast:()=>{},fighterStatusToast:()=>{},document:{body:{classList:bodyClasses}},lavaMat:{uniforms:{uIntensity:{value:1}}},lerp:(a,b,t)=>a+(b-a)*t};
 exec(['updateAscendantState'],ctx,'updateAscendantState(19999)');assert.equal(game.playerAscended,true);
 vm.runInContext('updateAscendantState(20000)',ctx);assert.equal(game.playerAscended,false);assert.equal(game.enemyAscended,false);
 assert.equal(game.playerAscendCooldownUntil,60000);assert.equal(game.enemyAscendCooldownUntil,60000);
 vm.runInContext('updateAscendantState(59999)',ctx);assert.equal(game.playerAscendCooldownUntil,60000);
 vm.runInContext('updateAscendantState(60000)',ctx);
 assert.equal(game.playerAscendCooldownUntil,0);assert.equal(game.enemyAscendCooldownUntil,0);
 assert.equal(game.dark,100);assert.equal(game.enemyRage,100);
 ok('Both Ascendant forms last 20s and recharge after 40s');
}
// Requirements block use during cooldown, but never block permanently after prior usage.
{
 const game={vader:true,enemySith:true,playerAscended:false,enemyAscended:false,playerAscendUsed:true,enemyAscendUsed:true,
   playerAscendCooldownUntil:60000,enemyAscendCooldownUntil:60000,over:false,execution:false,assaultActive:false,
   playerHp:80,playerMax:100,enemyHp:80,enemyMax:100,dark:100,enemyRage:100,force:100,enemyForce:100,stamina:100,enemyStamina:100,
   playerGuardBrokenUntil:0,enemyGuardBrokenUntil:0,playerStaggerUntil:0,enemyStaggerUntil:0};
 const a={root:{position:new Vec(0,0,0)},ragdoll:{active:false}},b={root:{position:new Vec(0,0,2)},ragdoll:{active:false}};
 const ctx={game,anakin:a,obiwan:b,healthBarsRemaining:()=>2,performance:{now:()=>80000}};
 exec(['ascendantRequirements'],ctx,'');
 assert.equal(vm.runInContext('ascendantRequirements(false,59999).ok',ctx),false);
 assert.equal(vm.runInContext('ascendantRequirements(true,59999).ok',ctx),false);
 assert.equal(vm.runInContext('ascendantRequirements(false,80000).ok',ctx),true);
 assert.equal(vm.runInContext('ascendantRequirements(true,80000).ok',ctx),true);
 ok('Prior Ascendant use does not permanently lock either player');
}
// A dash stumble is improbable while balanced and more likely with failed footing.
{
 const game={active:true,over:false,execution:false,assaultActive:false};
 const mk=x=>({root:{position:new Vec(x,0,0)},ragdoll:{active:false},tabs:{lastFall:0},physics:{balance:1}});
 const anakin=mk(0),obiwan=mk(3);let deferred=null;
 const ctx={game,anakin,obiwan,Math:Object.create(Math),clamp,THREE:{Vector3:Vec},later:fn=>{deferred=fn;},toast:()=>{},multiplayerActive:()=>false};
 ctx.Math.random=()=>.99;exec(['maybeDashTumble'],ctx,'');
 assert.equal(vm.runInContext('maybeDashTumble(anakin,new THREE.Vector3(0,0,1),1.2,1.2,10000)',ctx),false);
 anakin.physics.balance=.15;ctx.Math.random=()=>.08;
 assert.equal(vm.runInContext('maybeDashTumble(anakin,new THREE.Vector3(0,0,1),1.2,.2,10000)',ctx),true);
 assert.equal(typeof deferred,'function');assert.equal(anakin.tabs.lastFall,10000);
 ok('Physics-conditioned dash tumble is gated, with a realistic random check');
}
assert.match(src,/game\.cooldowns\.x=now\+X_SPECIAL_COOLDOWN_MS/);
assert.match(src,/game\.enemySpecialCooldown=now\+X_SPECIAL_COOLDOWN_MS/);
assert.match(src,/const X_SPECIAL_COOLDOWN_MS=11000/);
assert.match(src,/r\.getupDuration=evasive\?565:\(r\.backFall\?830:760\)/);
assert.match(css,/\.right-combat-hud \.ability-tile\.locked\s*\{[^}]*opacity:\.33!important/);
ok('11-second X cooldown, accelerated get-up, and strong grey disabled-state CSS');
console.log(`SUCCESS: ${count} combat/camera/timing test groups passed.`);
