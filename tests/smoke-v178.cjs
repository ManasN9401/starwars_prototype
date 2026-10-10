'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
function pick(name){
 const st=src.indexOf('function '+name+'(');assert(st>=0,`missing ${name}`);const beg=src.indexOf('{',st);
 let n=0,q='',esc=false,line=false,block=false;
 for(let i=beg;i<src.length;i++){const ch=src[i],next=src[i+1];if(line){if(ch==='\n')line=false;continue;}if(block){if(ch==='*'&&next==='/'){block=false;i++;}continue;}
  if(q){if(esc){esc=false;continue;}if(ch==='\\'){esc=true;continue;}if(ch===q)q='';continue;}
  if(ch==='/'&&next==='/'){line=true;i++;continue;}if(ch==='/'&&next==='*'){block=true;i++;continue;}
  if(ch==='"'||ch==="'"||ch==='`'){q=ch;continue;}if(ch==='{')n++;else if(ch==='}'&&--n===0)return src.slice(st,i+1);
 }throw Error('unclosed '+name);
}
class V{
 constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
 set(x,y,z){Object.assign(this,{x,y,z});return this;}setY(y){this.y=y;return this;}
 clone(){return new V(this.x,this.y,this.z);}copy(v){return this.set(v.x,v.y,v.z);}
 sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this;}
 addScaledVector(v,k){this.x+=v.x*k;this.y+=v.y*k;this.z+=v.z*k;return this;}
 lengthSq(){return this.x**2+this.y**2+this.z**2;}length(){return Math.sqrt(this.lengthSq());}
 normalize(){const d=this.length()||1;this.x/=d;this.y/=d;this.z/=d;return this;}
 distanceTo(v){return Math.hypot(this.x-v.x,this.y-v.y,this.z-v.z);}
 multiplyScalar(k){this.x*=k;this.y*=k;this.z*=k;return this;}divideScalar(k){return this.multiplyScalar(1/k);}
}
const joint=()=>({position:new V(),rotation:{x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z});}},quaternion:{x:0,y:0,z:0,w:1},visible:true});
function group(){const g={...joint(),children:[],parent:null};g.add=x=>{x.parent?.remove?.(x);x.parent=g;g.children.push(x);};g.remove=x=>{g.children=g.children.filter(y=>y!==x);x.parent=null;};return g;}
function fighter(pos=0){
 const f={root:group(),body:group(),leftArm:group(),rightArm:group(),leftHand:group(),rightHand:group(),leftLeg:group(),rightLeg:group(),leftForearm:group(),rightForearm:group(),saberPivot:group(),torsoRig:joint(),head:joint(),hilt:group(),saber:group(),hair:joint(),vader:joint(),sith:joint(),ragdoll:{active:false,phase:''},reactionUntil:0,specialDefenseUntil:0,saberInFlight:false,forceSaberWakeAt:0,physics:{velocity:new V(),balance:1},state:{hands:{leftHand:true,rightHand:true},limbs:{leftArm:true,rightArm:true,leftLeg:true,rightLeg:true},saberHand:'right',forceSaberDropped:false,attackDisabled:false,guardDisabled:false},tabs:{}};
 f.root.position.x=pos;f.body.add(f.leftArm);f.body.add(f.rightArm);f.rightArm.add(f.rightForearm);f.leftArm.add(f.leftForearm);f.rightForearm.add(f.saberPivot);
 f.saber.userData={core:joint(),glow:joint(),haze:joint(),light:joint()};return f;
}
const animeOps=[];const anime=options=>{animeOps.push(options);return options;};anime.remove=()=>{};
const a=fighter(-2),o=fighter(2),game={force:100,enemyForce:100,enemyStamina:100,enemyInvuln:0,enemyGuard:false,enemyStaggerUntil:0,enemyBusyUntil:0,enemyForceLeapUntil:0,active:true,over:false,execution:false,assaultActive:false,paused:false,playerStaggerUntil:0},net={role:'p1',remoteCooldowns:{dodge:0},remote:{keys:new Set(),moveX:0,moveY:0}};
let now=5000;let detach=0,forceMessages=0;
const context=vm.createContext({Math,clamp:(x,a,b)=>Math.min(b,Math.max(a,x)),lerp:(a,b,k)=>a+(b-a)*k,THREE:{Vector3:V},game,net,anakin:a,obiwan:o,anime,performance:{now:()=>now},trails:[],toast(){forceMessages++;},remoteFeedback(){forceMessages++;},multiplayerActive:()=>false,soloAsObiWan:()=>false,cloneDetached(){detach++;},resolveArena(){},stopRemoteManualSaber(){},maybeDashTumble(){},cancelAnimations(){},trySpecialReaction:()=>false,V3A:new V(),V3B:new V(),V3C:new V(),V3D:new V(),faceEachOther(){}});
const names=['saberHandAvailable','syncSaberVisual','enableForceSaber','forceSaberIntent','forceSaberRequested','forceSaberAim','tickForceSaber','setSaberHand','hasUsableSaberGrip','reconcileLostSaberGrip','severHand','severLimb','animateOrdinaryDodge','remoteDodge','updateTabsPhysics','updateLocomotion','captureTransform','captureFighter','applyFighterSnapshot'];
vm.runInContext('const FORCE_SABER_CUTOFF=10,FORCE_SABER_REIGNITE=38,FORCE_SABER_ATTACK_DRAIN=18,FORCE_SABER_PARRY_DRAIN=12,FORCE_SABER_GUARD_DRAIN=0; const NET_NODES=[\"root\",\"body\",\"torsoRig\",\"head\",\"leftArm\",\"rightArm\",\"leftForearm\",\"rightForearm\",\"leftLeg\",\"rightLeg\",\"saberPivot\"];\n'+names.map(pick).join('\n'),context);
// Both hands gone while BOTH arms remain attached: the original bug.
context.severHand(a,'rightHand',new V());assert.equal(a.state.saberHand,'left');assert.equal(a.saberPivot.parent,a.leftForearm);
context.severHand(a,'leftHand',new V());assert.equal(a.state.saberHand,'force');assert.equal(a.saberPivot.parent,a.body);assert.equal(a.state.attackDisabled,false);assert.equal(a.saber.visible,false);assert.equal(a.hilt.visible,true);
assert.equal(a.state.limbs.leftArm,true);assert.equal(a.state.limbs.rightArm,true);assert.equal(detach,2);
console.log('PASS Both severed hands trigger Force saber despite both arms remaining');
// No valid hand+arm pair: one arm severed and the opposite hand severed.
const mixed=fighter();context.severLimb(mixed,'rightArm',new V());assert.equal(mixed.state.saberHand,'left');context.severHand(mixed,'leftHand',new V());assert.equal(mixed.state.saberHand,'force');assert.equal(mixed.saberPivot.parent,mixed.body);
console.log('PASS Mixed arm/hand loss triggers Force saber; intact off-hand takes over before total loss');
const noArms=fighter();context.severLimb(noArms,'rightArm',new V());assert.equal(noArms.state.saberHand,'left');context.severLimb(noArms,'leftArm',new V());assert.equal(noArms.state.saberHand,'force');assert.equal(noArms.saberPivot.parent,noArms.body);
console.log('PASS Both severed arms independently activate a floating saber');
// Exhaustion and later automatic recovery work without the character having hands.
game.playerMove={};game.playerRecoveryEnd=5300;game.force=12;context.tickForceSaber(a,.20,now,false,true);assert.equal(a.state.forceSaberDropped,true);assert.equal(a.saber.visible,false);assert.equal(a.hilt.visible,true);assert.equal(a.state.attackDisabled,true);
game.force=45;now+=700;context.tickForceSaber(a,.016,now,false,true);assert.equal(a.state.forceSaberDropped,false);assert.equal(a.saber.visible,false);assert.equal(a.state.attackDisabled,false);
console.log('PASS Force exhaustion extinguishes only blade, recovery restores control and blade');
// Verify host normal dodge authoring: movement, body, legs, weapon are all animated,
// with temporary ownership propagated through the pre-existing snapshot eDefRem field.
now=9000;context.remoteDodge();assert(o.specialDefenseUntil>now+300&&o.reactionUntil>now+300);assert(animeOps.some(p=>p.targets===o.root.position&&p.keyframes?.length===3));
for(const node of [o.body.position,o.torsoRig.rotation,o.leftLeg.rotation,o.rightLeg.rotation,o.rightArm.rotation])assert(animeOps.some(p=>p.targets===node), 'missing dodge pose tween');
assert.equal(net.remoteCooldowns.dodge,now+460);assert.equal(game.enemyStamina,88);
const startX=o.root.position.x;a.ragdoll.active=true;context.updateLocomotion(.016,now+170);assert.equal(o.root.position.x,startX,'host locomotion must not override authored dodge path');
o.root.position.y=.05;context.updateTabsPhysics(o,.016,now+170,true);assert.equal(o.root.position.y,.05,'active balance must not write over dodge pose');
console.log('PASS P2 normal dodge animates articulated pose and host locomotion/physics cannot overwrite it');
a.ragdoll.active=false;const snapshot=context.captureFighter(a);assert.equal(snapshot.state.saberHand,'force');assert.equal(snapshot.state.hands.leftHand,false);assert.equal(snapshot.state.hands.rightHand,false);assert.equal(snapshot.vis.rightHand,false);
const client=fighter();const dummyTransforms=[];context.applyTransform=(node,t)=>{dummyTransforms.push([node,t]);};
context.applyFighterSnapshot(client,snapshot);assert.equal(client.state.saberHand,'force');assert.equal(client.saberPivot.parent,client.body);assert.equal(client.state.hands.leftHand,false);assert.equal(client.state.hands.rightHand,false);assert.equal(client.rightHand.visible,false);assert.equal(client.leftHand.visible,false);
console.log('PASS LAN snapshot reproduces both missing hands, Force-saber parent and hilt state on client');
assert.match(pick('makeSnapshot'),/eDefRem:Math\.max\(0,\(obiwan\.specialDefenseUntil\|\|0\)-now\)/);
assert.match(pick('applyNetworkSnapshot'),/!remoteDefending/);
assert.match(pick('updateGame'),/now>=\(game\.remoteDefensePoseUntil\|\|0\)/);
console.log('PASS P2 prediction remains suspended during authoritative dodge animation');
console.log('SUCCESS: v1.78 dodge + Force-saber regression suite passed');
