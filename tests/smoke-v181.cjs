'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const main=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
function pick(name){const st=main.indexOf('function '+name+'(');assert(st>=0,name);let paren=0,beg=-1;for(let j=main.indexOf('(',st);j<main.length;j++){if(main[j]==='(')paren++;else if(main[j]===')'&&--paren===0){beg=main.indexOf('{',j);break;}}assert(beg>=0);let depth=0,q='',esc=false,comment='';for(let i=beg;i<main.length;i++){const c=main[i],n=main[i+1];if(comment==='line'){if(c==='\n')comment='';continue;}if(comment==='block'){if(c==='*'&&n==='/'){comment='';i++;}continue;}if(q){if(esc){esc=false;continue;}if(c==='\\'){esc=true;continue;}if(c===q)q='';continue;}if(c==='/'&&n==='/'){comment='line';i++;continue;}if(c==='/'&&n==='*'){comment='block';i++;continue;}if(c==='"'||c==="'"||c==='`'){q=c;continue;}if(c==='{')depth++;else if(c==='}'&&--depth===0)return main.slice(st,i+1);}throw Error('unclosed '+name);}
class Vec{
  constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
  clone(){return new Vec(this.x,this.y,this.z);}
  copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this;}
  set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}
  sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this;}
  addScaledVector(v,k){this.x+=v.x*k;this.y+=v.y*k;this.z+=v.z*k;return this;}
  lengthSq(){return this.x**2+this.y**2+this.z**2;}
  normalize(){const d=Math.sqrt(this.lengthSq());if(d){this.x/=d;this.y/=d;this.z/=d;}return this;}
  distanceToSquared(v){return (this.x-v.x)**2+(this.y-v.y)**2+(this.z-v.z)**2;}
  distanceTo(v){return Math.sqrt(this.distanceToSquared(v));}
  dot(v){return this.x*v.x+this.y*v.y+this.z*v.z;}
  lerp(v,t){this.x+=(v.x-this.x)*t;this.y+=(v.y-this.y)*t;this.z+=(v.z-this.z)*t;return this;}
  toArray(){return [this.x,this.y,this.z];}
}
let clock=1000,lan=false,damage=0,ragdolls=0,caught=0,removed=0,ended=0,netEvents=[];
const source={saberPivot:{position:new Vec(0,1,0)},root:{position:new Vec(0,0,0)},ragdoll:{active:false},reactionUntil:0,specialDefenseUntil:0};
const target={markers:{chest:{position:new Vec(0,1,5)}},root:{position:new Vec(0,0,5)},ragdoll:{active:false},reactionUntil:0,specialDefenseUntil:0};
const game={assaultActive:true,assaultOwner:'ascendant-player-special',enemyStamina:100,stamina:100,guard:false,enemyGuard:false,playerStaggerUntil:0,enemyStaggerUntil:0,playerGuardBrokenUntil:0,enemyGuardBrokenUntil:0,over:false,execution:false,enemyInvuln:0};
const net={remoteCooldowns:{dodge:0,parry:0},eventSeq:0};
const vars={
  Math,THREE:{Vector3:Vec},performance:{now:()=>clock},source,target,anakin:source,obiwan:target,game,net,
  multiplayerActive:()=>lan,netSend:x=>netEvents.push(x),
  worldPoint:(node,point)=>point.copy(node.position),
  makeAscendantSaberProjectile:()=>({position:new Vec(),rotation:{set(){}},}),
  beginSaberFlight:f=>{f.saberInFlight=true;},endSaberFlight:f=>{f.saberInFlight=false;caught++;},
  removeAscendantObject:()=>{removed++;},broadcastAscendantSpecialFx:(move,isEnemy,lethal,projectile)=>{netEvents.push({type:'start',move,isEnemy,lethal,projectile});},
  openSpecialReaction:(owner,kind,now)=>{game.specialCounter={owner,kind,from:now,until:now+1800,countered:false,defenderStamina:game.enemyStamina};},
  damageEnemy:()=>{damage++;},beginRagdoll:()=>{ragdolls++;},sparkBurst(){},forceShockwave(){},sfx(){},
  endAscendantAbility:()=>{ended++;game.assaultActive=false;},
  remoteFeedback(){},toast(){},animateSpecialCounterChoreography(){},
};
const ctx=vm.createContext(vars);
vm.runInContext("const activeSaberReaperFlights=new Map(); let nextSaberReaperId=0; const SABER_REAPER_SPEED=11.8,SABER_REAPER_HIT_RADIUS=.70,SABER_REAPER_LAN_CONTACT_GRACE_MS=115, SPECIAL_REACTION_COST={dodge:12,parry:18};\n"+['reaperSegmentHit','launchSaberReaperFlight','resolveSaberReaperFlight','tickSaberReaperFlights','clearSaberReaperFlights','trySpecialReaction'].map(pick).join('\n'),ctx);
function reset({network=false}={}){vm.runInContext('clearSaberReaperFlights()',ctx);clock=1000;lan=network;damage=0;ragdolls=0;caught=0;removed=0;ended=0;netEvents.length=0;target.markers.chest.position.set(0,1,5);game.enemyStamina=100;game.stamina=100;game.assaultActive=true;game.assaultOwner='ascendant-player-special';game.over=game.execution=false;game.playerStaggerUntil=0;net.remoteCooldowns.parry=0;net.remoteCooldowns.dodge=0;}
function launch(){return vm.runInContext('launchSaberReaperFlight(source,target)',ctx);}
function tick(t){clock=t;vm.runInContext('tickSaberReaperFlights(performance.now())',ctx);}
reset();let f=launch();assert.equal(source.saberInFlight,true);assert.equal(f.phase,'outbound');tick(1140);assert.equal(damage,0,'no scripted opening damage');assert.equal(vm.runInContext("trySpecialReaction(true,'dodge',1140)",ctx),false,'distant premature dodge cannot auto-counter');
tick(1420);assert.equal(damage,1,'swept blade must hit even if frame skips collision');assert.equal(ragdolls,1);tick(1450);assert.equal(damage,1,'never apply the same hit twice');tick(1950);assert.equal(source.saberInFlight,false);assert.equal(ended,1);console.log('PASS actual swept-path hit, one damage+ragdoll, automatic catch and cinematic release');
reset();f=launch();tick(1360);assert.equal(vm.runInContext("trySpecialReaction(true,'dodge',1360)",ctx),true);assert.equal(f.outcome,'dodged');tick(1700);tick(2000);assert.equal(damage,0);assert.equal(ragdolls,0);assert.equal(game.enemyStamina,88);console.log('PASS time-of-flight dodge avoids both damage and knockdown, spends stamina');
reset();f=launch();tick(1360);assert.equal(vm.runInContext("trySpecialReaction(true,'parry',1360)",ctx),true);assert.equal(f.phase,'deflected');assert(game.playerStaggerUntil>=2510,'parry staggers Vader long enough for retaliation');tick(1700);tick(2150);assert.equal(damage,0);assert.equal(ragdolls,0);console.log('PASS close-range parry visibly deflects, staggers the attacker, and deals no damage');
reset();f=launch();target.markers.chest.position.set(3,1,5);tick(1620);assert.equal(f.outcome,'missed');tick(2150);assert.equal(damage,0);console.log('PASS moving away from projectile trajectory creates a genuine miss');
reset({network:true});f=launch();tick(1420);assert.equal(f.phase,'contactPending');assert.equal(damage,0,'LAN packet grace must postpone hit');clock=1490;assert.equal(vm.runInContext("trySpecialReaction(true,'dodge',performance.now())",ctx),true,'delayed LAN dodge should be accepted on contact');assert.equal(damage,0);assert(netEvents.some(x=>x.event?.kind==='saber_reaper_result'&&x.event.outcome==='dodged'));tick(1690);assert.equal(damage,0);console.log('PASS authoritative LAN contact grace accepts a timely delayed dodge and broadcasts its result');
reset({network:true});f=launch();tick(1420);tick(1536);assert.equal(damage,1,'uncontested contact damages once after LAN grace');assert(netEvents.some(x=>x.event?.kind==='saber_reaper_result'&&x.event.outcome==='hit'));console.log('PASS uncontested LAN impact hits after grace and sends authoritative outcome');
reset();const packet={id:99,start:[0,1,0],aim:[0,1,5]};f=vm.runInContext('launchSaberReaperFlight(source,target,{remote:true,info:{id:99,start:[0,1,0],aim:[0,1,5]}})',ctx);tick(1420);assert.equal(damage,0,'remote visual cannot execute combat');assert.equal(f.remote,true);vm.runInContext("resolveSaberReaperFlight(activeSaberReaperFlights.get(99),'parried',performance.now())",ctx);tick(1800);tick(2400);assert.equal(damage,0);assert.equal(source.saberInFlight,false);console.log('PASS networked replica is cosmetic only and follows parry-deflect/catch result');
assert.match(pick('vaderAscendantSaberReaper'),/launchSaberReaperFlight\(source,target\)/);
assert.doesNotMatch(pick('vaderAscendantSaberReaper'),/damageEnemy\(22/);
assert.match(pick('beginAscendantAbility'),/label!==['"]SABER REAPER['"]/);
assert.match(main,/tickSaberReaperFlights\(now\);updateAtmosphere/);
assert.match(main,/kind:'saber_reaper_result'/);
assert.match(main,/msg\.event\?\.kind==='saber_reaper_result'/);
assert.match(pick('resetDuel'),/clearSaberReaperFlights\(\)/);
console.log('SUCCESS v1.81 projectile gameplay, counter windows, LAN and cleanup');
