'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
function pick(name){const st=src.indexOf('function '+name+'(');assert(st>=0,'missing '+name);let beg=-1,depth=0,q='',escape=false,line=false,block=false;for(let i=src.indexOf('{',st);i<src.length;i++){const c=src[i],n=src[i+1];if(line){if(c==='\n')line=false;continue;}if(block){if(c==='*'&&n==='/'){block=false;i++;}continue;}if(q){if(escape){escape=false;continue;}if(c==='\\'){escape=true;continue;}if(c===q)q='';continue;}if(c==='/'&&n==='/'){line=true;i++;continue;}if(c==='/'&&n==='*'){block=true;i++;continue;}if("'\"`".includes(c)){q=c;continue;}if(c==='{'){if(beg<0)beg=i;depth++;}else if(c==='}'&&!--depth)return src.slice(st,i+1);}throw Error(name);}
class Vec{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}copy(v){return this.set(v.x,v.y,v.z);}clone(){return new Vec(this.x,this.y,this.z);}add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this;}distanceTo(v){return Math.hypot(this.x-v.x,this.y-v.y,this.z-v.z);}multiplyScalar(k){this.x*=k;this.y*=k;this.z*=k;return this;}}
class Node{constructor(){this.parent=null;this.children=[];this.position=new Vec();this.rotation=new Vec();this.quaternion={x:0,y:0,z:0,w:1};this.scale=new Vec(1,1,1);this.visible=true;this.material={};this.userData={};}add(...args){for(const a of args){if(a.parent)a.parent.remove(a);this.children.push(a);a.parent=this;}return this;}remove(a){const i=this.children.indexOf(a);if(i>=0){this.children.splice(i,1);a.parent=null;}return this;}}
function mat(){return {color:{offsetHSL(){}},clone:mat};}
function createNode(_a,_b,pos=[0,0,0]){const n=new Node();if(Array.isArray(pos))n.position.set(...pos);return n;}
const world=new Node();
const fake={THREE:{Group:Node,Vector3:Vec,Object3D:Node,CylinderGeometry:class{},MeshBasicMaterial:class{constructor(){}}},world,MAT:{metal:mat(),metalDark:mat()},matStandard:mat,
 box:createNode,rbox:(_a,_b,_c,_d,_mat,pos)=>createNode(null,null,pos),sphere:createNode,
 cyl:(_a,_b,_c,_d,_m,pos)=>createNode(null,null,pos),ellipsoid:(_a,_b,_c,_m,pos)=>createNode(null,null,pos),
 taperedLimb:(_a,_b,_c,_m,pos)=>createNode(null,null,pos),
 torus:(_a,_b,_m,pos)=>createNode(null,null,pos),
 mesh:()=>new Node(),
 addFinger:hand=>hand.add(new Node()),
 makeFaceDetail(group){for(let i=0;i<15;i++)group.add(createNode(null,null,[0,2.1+i*.001,.2]));},
 makeGlowBlade:()=>{const v=new Node();v.userData={};return v;},
 Math};
const c=vm.createContext(fake);
vm.runInContext([pick('makeFighter'),pick('syncHeadVisual'),pick('detachCompleteHead')].join('\n'),c);
let f=vm.runInContext("makeFighter({hairStyle:'anakin',robe:1,robe2:2,hair:3,skin:4,saber:5})",c);
assert.equal(f.headMesh.parent,f.naturalHead,'skull must be inside complete head rig');
assert.equal(f.head,f.headRig,'head animations must rotate the entire face, not only the skull');
assert(f.naturalHead.children.length>=20,'facial meshes, hair, eyes, beard/face pieces must attach to the head rig');
assert.equal(f.vaderHead.children.length,5,'Vader helmet and mask belong to detachable rig');
assert.equal(f.sithHead.children.length,3,'Kenobi hood and both eyes belong to detachable rig');
assert(Math.abs(f.headMesh.position.y)<1e-9,'head mesh offset correctly from centred rig');
assert(Math.abs(f.headRig.position.y-2.17)<1e-9,'head rig pivot centred on neck/head');
assert(f.vader.children.length>=3,'cape and torso pieces must not detach');
console.log('PASS complete head rig includes skull, facial detail, hair, Vader mask and Kenobi hood while leaving torso armour attached');
f.vader.visible=true;c.f=f;vm.runInContext('syncHeadVisual(f)',c);assert.equal(f.vaderHead.visible,true);assert.equal(f.sithHead.visible,false);
let clones=0,cloned=null;
c.cloneDetached=g=>{clones++;cloned={headParts:f.naturalHead?.children.length,helmet:f.vaderHead?.visible,hood:f.sithHead?.visible};};
const run=c;
assert.equal(vm.runInContext('detachCompleteHead(f,new THREE.Vector3(0,2,0))',run),true);
assert.equal(f.headRig.visible,false);assert.equal(f.head.visible,false);
assert.equal(cloned.helmet,true);
assert.equal(vm.runInContext('detachCompleteHead(f,new THREE.Vector3(0,2,0))',run),false);assert.equal(clones,1,'never spawn a second falling head');
f.headRig.visible=true;f.head.visible=true;f._headDetachedEffect=false;f.vader.visible=false;f.sith.visible=true;
assert.equal(vm.runInContext('detachCompleteHead(f,new THREE.Vector3(0,2,0))',run),true);assert.equal(cloned.hood,true,'Kenobi hood follows severed head');
console.log('PASS detached head is complete, one-time, costume-aware, and can be reset for another round');
assert.match(pick('resetDamage'),/f\._headDetachedEffect=false/);
assert.match(pick('captureFighter'),/head:f\.headRig\?\.visible/);
assert.match(pick('applyFighterSnapshot'),/v\.head==='boolean'/);
assert.match(pick('playRemoteAscendantSpecialFx'),/if\(lethal\)detachCompleteHead\(target,head\)/);
assert.match(pick('ascendantDecapitate'),/detachCompleteHead\(target,headPt\)/);
console.log('PASS both local and replicated Saber Reaper finishers use complete-head detachment with snapshot visibility');
// Run the real X entrance guard with controlled coordinates; it must reject
// long-range starts without Force consumption, cooldown or cinematic lock.
let toasts=[],lockCalls=0;
const A={root:{position:new Vec(0,0,0)},ragdoll:{active:false}},B={root:{position:new Vec(0,0,4.5)},ragdoll:{active:false}};
const game={playerAscended:false,active:true,paused:false,over:false,execution:false,assaultActive:false,forceLeapActive:false,force:100,cooldowns:{x:0}};
const xctx=vm.createContext({game,anakin:A,obiwan:B,performance:{now:()=>5000},toast:x=>toasts.push(x),playerActionLockedByLeap:()=>false,beginCinematicCameraLock:()=>{lockCalls++;},Math,STANDARD_X_MAX_DISTANCE:3.45});
vm.runInContext(pick('djemSoAssault'),xctx);
vm.runInContext('djemSoAssault()',xctx);
assert.equal(game.force,100);assert.equal(game.cooldowns.x,0);assert.equal(game.assaultActive,false);assert.equal(lockCalls,0);assert.deepEqual(toasts,['OUT OF RANGE']);
B.root.position.z=3.44;toasts=[];
// At valid range, execution should pass the range check and continue into
// the existing attack code (the next mocked dependency is stopManualSaber).
assert.throws(()=>vm.runInContext('djemSoAssault()',xctx),/stopManualSaber is not defined/);
assert.deepEqual(toasts,[],'valid X range passes without an out-of-range warning');
assert.match(pick('djemSoAssault'),/game\.cooldowns\.x=now\+X_SPECIAL_COOLDOWN_MS/);
assert.match(pick('djemSoAssault'),/if\(game\.playerAscended\)/);
console.log('PASS base/Vader X rejects excessive range before spending resources, but retains close-range entry and 11s cooldown');
console.log('SUCCESS v1.85 finisher rig and regular X range regression checks');
