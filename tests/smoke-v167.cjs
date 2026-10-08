'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const src=fs.readFileSync(path.resolve(__dirname,'../public/main.js'),'utf8');
function pick(name){
  const at=src.indexOf('function '+name+'(');assert(at>=0,'Missing function '+name);
  const open=src.indexOf('{',at);let depth=0,q='',escape=false,comment='';
  for(let i=open;i<src.length;i++){const c=src[i],next=src[i+1];
    if(comment==='line'){if(c==='\n')comment='';continue;}if(comment==='block'){if(c==='*'&&next==='/'){i++;comment='';}continue;}
    if(q){if(escape){escape=false;continue;}if(c==='\\'){escape=true;continue;}if(c===q)q='';continue;}
    if(c==='/'&&next==='/'){comment='line';i++;continue;}if(c==='/'&&next==='*'){comment='block';i++;continue;}
    if(c==='"'||c==='\''||c==='`'){q=c;continue;}if(c==='{')depth++;if(c==='}'&&--depth===0)return src.slice(at,i+1);
  }throw Error('Unterminated '+name);
}
function create(names,ctx){const scope=vm.createContext({...ctx,Math,console});vm.runInContext(names.map(pick).join('\n'),scope);return scope;}
class V3{
  constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
  set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}clone(){return new V3(this.x,this.y,this.z);}
  copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this;}setY(y){this.y=y;return this;}
  add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this;}
  sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this;}
  addScaledVector(v,t){this.x+=v.x*t;this.y+=v.y*t;this.z+=v.z*t;return this;}
  multiplyScalar(t){this.x*=t;this.y*=t;this.z*=t;return this;}
  length(){return Math.hypot(this.x,this.y,this.z);}lengthSq(){return this.x**2+this.y**2+this.z**2;}
  distanceTo(v){return this.clone().sub(v).length();}normalize(){return this.multiplyScalar(1/Math.max(1e-9,this.length()));}
  lerp(v,t){return this.addScaledVector(v.clone().sub(this),t);}
}
const source={root:{position:new V3(0,0,0)}},target={root:{position:new V3(1.2,0,0)}};
const jump=create(['computeForceLeapLanding'],{resolveArena(p){return p;},source,target});
const forward=new V3(1,0,0);
let land=vm.runInContext('computeForceLeapLanding(source,target,new THREE.Vector3(1,0,0),false)',vm.createContext({...jump,THREE:{Vector3:V3}}));
assert(Math.abs(land.x-3.95)<.01,'Close leap must finish beyond target');
assert(land.x>target.root.position.x+2.7,'Close leap must not land on original side');
target.root.position.set(4,0,0);
land=vm.runInContext('computeForceLeapLanding(source,target,new THREE.Vector3(1,0,0),false)',vm.createContext({...jump,THREE:{Vector3:V3}}));
assert(Math.abs(land.x-2.82)<.01,'Longer-range leap should preserve its previous target-close landing');
land=vm.runInContext('computeForceLeapLanding(source,target,new THREE.Vector3(1,0,0),true)',vm.createContext({...jump,THREE:{Vector3:V3}}));
assert(Math.abs(land.x+2.45)<.01,'S+E must still leap backwards');
console.log('PASS Shared P1/P2 Force Leap landing: close crosses target, distant approach and backleap preserved');

const env={visible:true},stars={visible:false},scene={background:'lava',fog:'ash'},lavaKey={intensity:10},lavaFill={intensity:7},game={cameraShake:1};
const stage=create(['setPlanetDestroyed'],{ENV:env,destroyedPlanetSky:stars,scene,lavaKey,lavaFill,game,normalPlanetBackground:'lava',normalPlanetFog:'ash',THREE:{Color:class{constructor(hex){this.hex=hex;}}}});
vm.runInContext('setPlanetDestroyed(true)',stage);
assert.equal(env.visible,false,'Mustafar AND lava must disappear');assert.equal(stars.visible,true,'Stars must be visible');assert.equal(scene.fog,null);assert.equal(scene.background.hex,0);
assert.equal(lavaKey.intensity,0);assert.equal(lavaFill.intensity,0);
vm.runInContext('setPlanetDestroyed(false)',stage);
assert.equal(env.visible,true);assert.equal(stars.visible,false);assert.equal(scene.background,'lava');assert.equal(scene.fog,'ash');
console.log('PASS Planet annihilation removes entire Mustafar and restores it on reset');

assert.match(src,/const starPositions=new Float32Array\(1200\*3\)/);
assert.match(src,/tie\.scale\.setScalar\(1\.18\)/);
assert.match(src,/new THREE\.ExtrudeGeometry\(panelShape/);
assert.match(src,/boarding=source\.root\.position\.clone\(\)\.setY\(0\)/);
assert.match(src,/const boarding=outbound\.multiplyScalar\(ARENA_RADIUS\+2\.25\)/);
assert.match(pick('vaderAscendantDeathStar'),/setPlanetDestroyed\(true\)/);
assert.match(pick('playRemoteAscendantSpecialFx'),/setPlanetDestroyed\(true\)/);
assert.match(pick('resetDuel'),/setPlanetDestroyed\(false\)/);
console.log('PASS Detailed TIE solar-panel geometry, offstage evacuation and host/P2 Death Star aftermath');

const title={textContent:''},sub={textContent:'UNCHANGED'},cue={style:{setProperty(){}},querySelector(s){return s==='b'?title:sub;}};
let animations=0;const anim=Object.assign(()=>{animations++;return{};},{remove(){}});
const captions=create(['cinematicCue'],{ui:{cinematicCue:cue},anime:anim,multiplayerActive:()=>false,CINEMATIC_TITLES:new Set(['TIE EVACUATION','ORBITAL STRIKE','ZERO HOUR','NO DAWN'])});
vm.runInContext("cinematicCue('FINAL RIPOSTE','OVERHEAD HIT → KNOCKBACK')",captions);
assert.equal(animations,0,'Choreography microlabel should not animate');
vm.runInContext("cinematicCue('ZERO HOUR','PLANETARY DESTRUCTION')",captions);
assert.equal(title.textContent,'ZERO HOUR');assert.equal(sub.textContent,'','Do not render verbose subtitle');assert(animations>0);
assert(!src.includes("toast('DASH STUMBLE'"));
console.log('PASS Removed dash stumble popup and verbose choreography captions while preserving major finisher title');

const cameraFunction=pick('updateCamera');assert.match(cameraFunction,/leapViewActive/);
assert.match(cameraFunction,/back\.copy\(held\.back\)/);
assert.match(cameraFunction,/Math\.atan2\(Math\.sin\(a1-a0\),Math\.cos\(a1-a0\)\)/);
assert.match(pick('sendP2Input'),/holdLeapCamera\(1080\)/);
assert.match(pick('remoteForceLeap'),/computeForceLeapLanding\(obiwan,anakin,to,back\)/);
assert.match(pick('forceLeap'),/computeForceLeapLanding\(anakin,obiwan,toEnemy,backward\)/);
assert.match(pick('forceLeap'),/holdLeapCamera\(duration\)/);
console.log('PASS Leap camera side lock and both-character landing implementation');
console.log('SUCCESS: 5 targeted v1.67 regression groups passed.');
