'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
function pick(name){
 const start=src.indexOf('function '+name+'(');assert(start>=0,'Missing '+name);
 const open=src.indexOf('){',start)+1;let depth=0,quote='',escape=false,comment='';
 for(let i=open;i<src.length;i++){
  const c=src[i],n=src[i+1];
  if(comment==='line'){if(c==='\n')comment='';continue;}
  if(comment==='block'){if(c==='*'&&n==='/'){i++;comment='';}continue;}
  if(quote){if(escape){escape=false;continue;}if(c==='\\'){escape=true;continue;}if(c===quote)quote='';continue;}
  if(c==='/'&&n==='/'){comment='line';i++;continue;}
  if(c==='/'&&n==='*'){comment='block';i++;continue;}
  if(c==='\''||c==='"'||c==='`'){quote=c;continue;}
  if(c==='{')depth++;if(c==='}'&&--depth===0)return src.slice(start,i+1);
 }
 throw Error('Unterminated '+name);
}
function context(names,scope){const ctx=vm.createContext({...scope,Math,console});vm.runInContext(names.map(pick).join('\n'),ctx);return ctx;}
const saber={userData:{core:{visible:true},glow:{visible:true},haze:{visible:true},light:{visible:true}},visible:true},f={
 state:{saberHand:'right',hands:{rightHand:true},limbs:{rightArm:true},attackDisabled:false},
 saber,saberPivot:{visible:true},hilt:{visible:true},saberInFlight:false
};
const trail={f,mesh:{visible:true}};
const sc=context(['saberHandAvailable','syncSaberVisual','beginSaberFlight','endSaberFlight'],{trails:[trail]});
assert.equal(vm.runInContext('syncSaberVisual(f)',Object.assign(sc,{f})),true);
vm.runInContext('beginSaberFlight(f)',sc);
assert.equal(f.saberInFlight,true);assert.equal(f.saberPivot.visible,false);
assert.equal(vm.runInContext('syncSaberVisual(f)',sc),false,'Frame sync revived thrown saber');
assert.equal(f.saber.visible,false);assert.equal(trail.mesh.visible,false);
vm.runInContext('endSaberFlight(f)',sc);
assert.equal(f.saberInFlight,false);assert.equal(f.saberPivot.visible,true);assert.equal(trail.mesh.visible,true);
console.log('PASS Saber throw hides handheld blade and trail throughout frame sync, then restores it on catch');
assert.match(pick('captureFighter'),/saberInFlight:!!f\.saberInFlight/);
assert.match(pick('applyFighterSnapshot'),/f\.saberInFlight=late\.state\.saberInFlight/);
assert.match(pick('playRemoteAscendantSpecialFx'),/beginSaberFlight\(source\)/);
assert.match(pick('vaderAscendantSaberReaper'),/beginSaberFlight\(s\)/);
assert.match(pick('vaderAscendantSaberReaper'),/endSaberFlight\(source\)/);
console.log('PASS Both local and LAN replica saber-throw states are propagated');
const anakin={root:{position:{x:0,z:0},rotation:{y:1.5}},ragdoll:{active:false},},obiwan={root:{position:{x:3,z:0},rotation:{y:3}},ragdoll:{active:true,phase:'down'}};
const faceCtx=context(['shortestAngle','targetYaw','faceTarget','faceEachOther'],{anakin,obiwan,game:{playerMove:null,enemyMove:null,playerRecoveryEnd:0,enemyRecoveryEnd:0}});
vm.runInContext('faceEachOther(1000)',faceCtx);
assert(Math.abs(anakin.root.rotation.y-Math.PI/2)<.2,'Standing player did not face grounded opponent');
assert(obiwan.root.rotation.y!==3,'Grounded player did not align while recovering');
obiwan.root.rotation.y=2;obiwan.ragdoll.phase='air';vm.runInContext('faceEachOther(1000)',faceCtx);
assert.equal(obiwan.root.rotation.y,2,'Airborne physics should not be forcibly rotated');
console.log('PASS Upright fighter tracks downed opponent; grounded recovery turns gently, airborne physics remains free');
const cam=pick('updateCamera');
assert.match(cam,/!game\.assaultActive&&!game\.execution&&!game\.ascensionCinematic\)endCinematicCameraLock\(\)/);
assert.match(cam,/recovering\?12\.5:6\.8/);
assert.match(pick('endCinematicCameraLock'),/game\.cameraRecoverUntil=/);
assert.match(pick('djemSoAssault'),/game\.assaultToken===assaultToken/);
assert.match(pick('enemyKnockbackCombo'),/game\.assaultToken===assaultToken/);
assert.match(pick('beginRagdoll'),/game\.assaultToken\+\+;endCinematicCameraLock\(\)/);
console.log('PASS Interrupted X sequences discard delayed strikes and release cinematic camera');
const tie=pick('makeVaderEvacuationTIE'),death=pick('vaderAscendantDeathStar');
assert.match(tie,/new THREE\.ExtrudeGeometry\(panelShape/);
assert.match(tie,/const windshield=/);assert.match(tie,/const pylon=/);
assert.match(death,/ARENA_RADIUS\+2\.25/);
assert.match(death,/lock\.followMode='escape'/);
assert.match(death,/lock\.followMode='actor'/);
assert.match(death,/cinematicCue\('FORCE LEAP'/);
assert.match(pick('cinematicCameraAnchor'),/lock\.followMode==='escape'/);
console.log('PASS TIE three-quarter boarding shot, angular wings, off-arena Force Leap and craft follow');
console.log('SUCCESS: 5 v1.68 regression groups passed.');
