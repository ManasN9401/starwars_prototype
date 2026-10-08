'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
function pick(name){
 const at=src.indexOf('function '+name+'(');assert(at>=0,'Missing '+name);
 const open=src.indexOf('{',at);let depth=0,q='',escaped=false,comment='';
 for(let i=open;i<src.length;i++){
   const c=src[i],n=src[i+1];
   if(comment==='line'){if(c==='\n')comment='';continue;}
   if(comment==='block'){if(c==='*'&&n==='/'){comment='';i++;}continue;}
   if(q){if(escaped){escaped=false;continue;}if(c==='\\'){escaped=true;continue;}if(c===q)q='';continue;}
   if(c==='/'&&n==='/'){comment='line';i++;continue;}
   if(c==='/'&&n==='*'){comment='block';i++;continue;}
   if(c==='\''||c==='"'||c==='`'){q=c;continue;}
   if(c==='{')depth++;
   if(c==='}'&&--depth===0)return src.slice(at,i+1);
 }
 throw Error('Unterminated '+name);
}
function extract(names,ctx){return vm.createContext({...ctx,Math,console}),vm.runInContext(names.map(pick).join('\n'),ctx = vm.createContext({...ctx,Math,console}),{timeout:500}),ctx;}
class V3{
 constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
 clone(){return new V3(this.x,this.y,this.z);}copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this;}
 set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}setY(y){this.y=y;return this;}
 add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this;}sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this;}
 addScaledVector(v,k){this.x+=v.x*k;this.y+=v.y*k;this.z+=v.z*k;return this;}
 multiplyScalar(k){this.x*=k;this.y*=k;this.z*=k;return this;}
 dot(v){return this.x*v.x+this.y*v.y+this.z*v.z;}
 lengthSq(){return this.dot(this);}length(){return Math.sqrt(this.lengthSq());}
 distanceTo(v){return this.clone().sub(v).length();}
 normalize(){const l=this.length();return this.multiplyScalar(l>0?1/l:1);}
 setLength(l){return this.normalize().multiplyScalar(l);}
 lerp(v,u){return this.addScaledVector(v.clone().sub(this),u);}
 lerpVectors(a,b,u){return this.copy(a).lerp(b,u);}
}
class V2{constructor(x=0,y=0){this.x=x;this.y=y;}length(){return Math.hypot(this.x,this.y);}setLength(n){const l=this.length()||1;this.x*=n/l;this.y*=n/l;return this;}}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t;
const source={root:{position:new V3(0,0,0)}},target={root:{position:new V3(8,0,0)}};
const camera={position:new V3(4,3,8),aspect:16/9,fov:47,up:{set(){}},updateProjectionMatrix(){},lookAt(t){this.lookTarget=t.clone();}},
 game={cineTarget:new V3(4,1.1,0),cineCameraLock:null,cameraRoll:0,cameraShake:0,assaultActive:true};
const anime=Object.assign(()=>({}),{remove(){} });
const ctx=extract(['beginCinematicCameraLock','endCinematicCameraLock','frameCinePosition','frameCineTarget','cinematicCameraAnchor','cinematicCameraTarget','updateCinematicCameraTracking','cineCut','cineShot'],{
 source,target,game,camera,anime,THREE:{Vector3:V3,Vector2:V2},clamp,lerp,netRemoteClient:()=>false
});
vm.runInContext('beginCinematicCameraLock(source,target);cineCut(new THREE.Vector3(4,3,8),new THREE.Vector3(4,1.1,0))',ctx);
const p0=camera.position.clone(),l0=game.cineTarget.clone();
source.root.position.x=7;target.root.position.x=15;
vm.runInContext('updateCinematicCameraTracking()',ctx);
assert(Math.abs(game.cineTarget.x-11)<0.6,'Camera focus did not track dash midpoint');
assert(camera.position.x>p0.x+6,'Camera camera position stayed behind the advancing fighters');
assert(Math.abs(camera.lookTarget.x-game.cineTarget.x)<1e-7);
console.log('PASS Camera translates with both fighters during X lunge');
source.root.position.x=3;target.root.position.x=20;
vm.runInContext('updateCinematicCameraTracking()',ctx);
assert(Math.abs(game.cineTarget.x-11.5)<0.6,'Wide separation shifted camera off-centre');
assert(camera.fov>47 && camera.fov<=61,'Wide separation did not expand field of view');
console.log('PASS Wide separation remains centred with adaptive FOV');
vm.runInContext('endCinematicCameraLock()',ctx);
assert.equal(game.cineCameraLock,null);assert.equal(game._cineShotState,null);
console.log('PASS Cinematic tracking releases on exit');
const sent=[],hostHud=[],fctx=extract(['ascendantFeedback'],{multiplayerActive:()=>true,remoteFeedback:(...x)=>sent.push(x),toast:(...x)=>hostHud.push(x)});
vm.runInContext("ascendantFeedback(true,'ECLIPSE JUDGMENT LOCKED','#f00','FINAL ≤45%')",fctx);
assert.equal(hostHud.length,0,'Obi-Wan feedback incorrectly displayed for Anakin');
assert.equal(sent.length,1,'Obi-Wan LAN feedback was not routed to P2');
vm.runInContext("ascendantFeedback(false,'DEATH STAR LOCKED','#f00','FINAL ≤45%')",fctx);
assert.equal(hostHud.length,1);assert.equal(hostHud[0][3],false,'Anakin feedback broadcast to opponent');
console.log('PASS Failed-ability messages are private to each LAN player');
const sctx=extract(['ascendantFeedback'],{multiplayerActive:()=>false,remoteFeedback:()=>assert.fail('Sent remote message in single player'),toast:()=>assert.fail('Showed AI-only toast to Anakin')});
vm.runInContext("ascendantFeedback(true,'ECLIPSE LOCKED')",sctx);
console.log('PASS Failed AI ability does not appear in single-player host HUD');
const death=pick('vaderAscendantDeathStar');
const times=[['leap',"cinematicCue('FORCE LEAP'",1010],['liftoff',"cinematicCue('LIFTOFF'",1920],['escape',"cinematicCue('ESCAPE CONFIRMED'",3380],['beam',"cinematicCue('ORBITAL STRIKE'",5150],['impact',"cinematicCue('ZERO HOUR'",6560]];
for(const [name,marker,t] of times){assert(death.includes(marker),'Missing '+name);assert(death.includes('},'+t+');'),'Unexpected stage timing '+name);}
assert.match(death,/spawnOrbitalBeam\(center,0x45ff4d,2850,2\.05\)/);
assert.match(src,/function makeVaderEvacuationTIE\(/);
const remote=pick('playRemoteAscendantSpecialFx');assert.match(remote,/spawnOrbitalBeam\(arenaPoint,0x45ff4d/);
assert.match(remote,/launchVaderEvacuationTIE\(tie/);
assert.match(death,/const boarding=outbound\.multiplyScalar\(ARENA_RADIUS\+2\.25\)/);
assert.match(death,/keyframes:\[/);
console.log('PASS Off-arena TIE Force Leap and liftoff precede green orbital strike on host and remote');
assert.match(src,/game\.playerRecoveryEnd-190/);assert.match(src,/game\.enemyRecoveryEnd-175/);
assert.match(src,/hitStop\(30\+index\*5/);
console.log('PASS Faster ordinary attack chaining and less hit-stop');
console.log('SUCCESS: 7 camera, privacy, VFX and fluidity regression checks passed.');
