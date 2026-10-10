'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
function pick(name){
 const st=code.indexOf('function '+name+'(');assert(st>=0,'Missing '+name);const i0=code.indexOf('{',st);let depth=0,quote='',escaped=false,line=false,block=false;
 for(let i=i0;i<code.length;i++){const c=code[i],n=code[i+1];if(line){if(c==='\n')line=false;continue;}if(block){if(c==='*'&&n==='/'){block=false;i++;}continue;}if(quote){if(escaped){escaped=false;continue;}if(c==='\\'){escaped=true;continue;}if(c===quote)quote='';continue;}if(c==='/'&&n==='/'){line=true;i++;continue;}if(c==='/'&&n==='*'){block=true;i++;continue;}if(c==='"'||c==='\''||c==='`'){quote=c;continue;}if(c==='{')depth++;else if(c==='}'&&--depth===0)return code.slice(st,i+1);}throw Error('Unclosed '+name);
}
function context(names,values){const c=vm.createContext({Math,console,lanSelection:{p1:'anakin',p2:'obiwan'},...values});const deps=names.includes('updateHUD')?['validCharacter','displayCharacter','seatCharacter','seatCharacterName','seatCharacterTag']:[];vm.runInContext([...deps,...names].map(pick).join('\n'),c);return c;}
class Vec{
 constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
 set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}
 copy(p){return this.set(p.x,p.y,p.z);}
 sub(p){this.x-=p.x;this.y-=p.y;this.z-=p.z;return this;}
 add(p){this.x+=p.x;this.y+=p.y;this.z+=p.z;return this;}
 setY(y){this.y=y;return this;}
 length(){return Math.hypot(this.x,this.y,this.z);}
 lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z;}
 divideScalar(s){this.x/=s;this.y/=s;this.z/=s;return this;}
 multiplyScalar(k){this.x*=k;this.y*=k;this.z*=k;return this;}
 addScaledVector(v,k){this.x+=v.x*k;this.y+=v.y*k;this.z+=v.z*k;return this;}
 clone(){return new Vec(this.x,this.y,this.z);}
 lerp(v,k){this.x+=(v.x-this.x)*k;this.y+=(v.y-this.y)*k;this.z+=(v.z-this.z)*k;return this;}
 distanceTo(v){return Math.hypot(this.x-v.x,this.y-v.y,this.z-v.z);}
 normalize(){return this.divideScalar(this.length()||1);}
}
{
 const fighter={root:{position:new Vec(0,2.4,0),rotation:{x:0,z:0,y:0}},ragdoll:{active:false},tabs:{},physics:{velocity:new Vec(),balance:.8}};
 const c=context(['updateTabsPhysics'],{game:{execution:false,assaultActive:false,enemyForceLeapUntil:2000},anakin:{},obiwan:fighter});
 c.updateTabsPhysics(fighter,.016,1300,true);
 assert.equal(fighter.root.position.y,2.4,'Balance physics must not squash the airborne P2 root');
 console.log('PASS host active-balance update preserves Obi-Wan leap height');
}
{
 const a={root:{position:new Vec(0,0,3)},physics:{balance:.8},state:{limp:0},ragdoll:{active:true}},o={root:{position:new Vec(0,2.1,-1)},physics:{velocity:new Vec(1,0,4),balance:.8},state:{limp:0},ragdoll:{active:false}};
 const c=context(['updateLocomotion'],{game:{over:false,execution:false,assaultActive:false,enemyForceLeapUntil:2000},anakin:a,obiwan:o, V3A:new Vec(),V3B:new Vec(),V3C:new Vec(),Math,faceEachOther(){} });
 c.updateLocomotion(.016,1300);
 assert.equal(o.root.position.y,2.1);
 assert.equal(o.root.position.z,-1,'Locomotion must not move an airborne actor off its tween path');
 console.log('PASS host locomotion never overwrites an authored P2 leap path');
}
{
 // Run the actual host P2 ability, then the mid-air physics update that used to flatten it.
 let canceled=0,sequence=null,now=1000;
 const limb=()=>({rotation:{x:0,y:0,z:0}});
 const o={root:{position:new Vec(0,0,0),rotation:{x:0,y:0,z:0}},ragdoll:{active:false},state:{saberHand:'right'},
  rightArm:limb(),leftArm:limb(),torsoRig:limb(),physics:{velocity:new Vec(.8,0,.5),balance:1},tabs:{}};
 const a={root:{position:new Vec(0,0,1.2)}};
 const g={active:true,over:false,execution:false,assaultActive:false,ascensionCinematic:false,enemyForce:90,enemyStamina:80,enemyForceLeapUntil:0,enemyInvuln:0,enemyBusyUntil:0,enemyParryReadyUntil:0,enemyGuardUntil:0};
 function anime(t){return t;}
 anime.timeline=(opts)=>{sequence={opts,stages:[],add(stage){this.stages.push(stage);return this;}};return sequence;};
 const c=context(['computeForceLeapLanding','remoteForceLeap','updateTabsPhysics'],{
  game:g,net:{remoteCooldowns:{e:0},remote:{keys:new Set(),moveY:0}},performance:{now:()=>now},
  obiwan:o,anakin:a,V3A:new Vec(),THREE:{Vector3:Vec},anime,
  resolveArena(){},stopRemoteManualSaber(){},holdLeapCamera(){},faceTarget(){},forceShockwave(){},toast(){},cancelAnimations(){canceled++}
 });
 c.remoteForceLeap();
 assert(sequence&&sequence.stages.length===2,'Host must schedule rising and landing movement');
 const rise=sequence.stages[0];o.root.position.set(rise.x,rise.y,rise.z);
 assert(o.root.position.y>=1.8,'Host leap should have nonzero vertical arc');
 c.updateTabsPhysics(o,.016,now+330,true);
 assert(o.root.position.y>=1.8,'Host physics must preserve height through leap midpoint');
 assert(o.root.position.z>1.2,'Close-range leap crosses beyond opponent');
 const land=sequence.stages[1];o.root.position.set(land.x,land.y,land.z);sequence.opts.complete();
 assert.equal(o.root.position.y,0);assert(o.root.position.z>1.2);
 assert.equal(o.physics.velocity.z,0);assert(canceled>0,'Conflicting old tweens are cancelled');
 console.log('PASS actual host P2 leap creates a vertical arc, crosses target and lands');
}
function makeNode(){const set=new Set();return {textContent:'',style:{setProperty(){},width:''},classList:{add(s){set.add(s)},remove(s){set.delete(s)},toggle(s,b){if(b)set.add(s);else set.delete(s)},contains(s){return set.has(s)}},querySelector(){return makeNode()},querySelectorAll(){return[]}};}
{
 const snap={g:{execution:false,assaultActive:false,ascensionCinematic:false,over:false,eLeapRem:0,rq:4200,re:4500,rx:10500,rf:6500,paRem:0,eaRem:0},a:{},o:{rag:{active:false}}};
 let now=1120;const net={role:'p2',targetSnapshot:snap,targetSnapshotRecv:1000,snapshots:[],lastSnapshotAt:1000,local:{lmb:false,rmb:false,keys:new Set()},p2Prediction:{},lastHudUpdate:1000};
 const game={playerHp:100,enemyHp:100,playerMax:100,enemyMax:100,playerHealthBars:3,enemyHealthBars:3,stamina:100,enemyStamina:100,force:100,enemyForce:100,dark:0,enemyRage:0,enemyForceLeapUntil:0,cooldowns:{},enemyParryReadyUntil:0};
 const anakin={ragdoll:{active:false},root:{position:{distanceTo:()=>3}}},obiwan={ragdoll:{active:false},root:{position:{distanceTo:()=>3}}};
 const nodes={};const ui=new Proxy({}, {get(_t,k){return nodes[k]??(nodes[k]=makeNode());}});
 const ctx=context(['applyNetworkSnapshot','syncLocalAscendantHud','updateHUD'],{net,game,anakin,obiwan,ui,Math,performance:{now:()=>now},
  snapshotPair:()=>({a:snap,b:snap,k:1,extrapolate:0}),applyFighterSnapshot(){},updateP2Prediction(){},resetP2Prediction(){},applyRemoteVisualModes(){},syncSaberVisual(){},
  document:{body:{classList:{toggle(){}}}},setLANStatus(){},setPlanetDestroyed(){},arenaOptions:{expanded:false,lethalLava:false},applyArenaSettings(){},camera:{},renderHealthStack(){},toast(){},updateGuardUI(){},ascendantRequirements:()=>({ok:false}),
  clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),lerp:(a,b,k)=>a+(b-a)*k,localObiWanControls:()=>true,soloAsObiWan:()=>false,
  X_SPECIAL_COOLDOWN_MS:11000,ASCEND_REUSE_COOLDOWN_MS:40000
 });
 ctx.applyNetworkSnapshot(.016,now);ctx.updateHUD(now);
 assert.equal(game.cooldowns.x,11500,'Host X cooldown transmitted and aged correctly');
 assert.equal(ui.xCd.textContent,'10.4');
 assert(ui.abilityX.classList.contains('cooling'),'A blocked/parried special must display greyscale cooldown');
 assert(!ui.abilityX.classList.contains('ready'));
 assert.equal(ui.qCd.textContent,'4.1');assert.equal(ui.eCd.textContent,'4.4');
 assert.equal(ui.fCd.textContent,'6.4');
 console.log('PASS authoritative P2 Q/E/X/F cooldowns show proper greyed-out timer, including countered X');
 now=12100;ctx.applyNetworkSnapshot(.016,now);ctx.updateHUD(now);
 assert.equal(ui.xCd.textContent,'READY');assert(!ui.abilityX.classList.contains('cooling'));assert(ui.abilityX.classList.contains('ready'));
 console.log('PASS disconnected/stale snapshot countdown still expires without an extra packet');
}
assert.match(pick('remoteForceLeap'),/cancelAnimations\(obiwan\)/);
assert.match(pick('makeSnapshot'),/rx:Math\.max\(0,game\.enemySpecialCooldown-now\)/);
console.log('SUCCESS: v1.77 leap ownership and LAN cooldown HUD checks passed');
