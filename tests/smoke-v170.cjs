'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
function pick(name){
  const st=src.indexOf('function '+name+'(');assert(st>=0,'Missing '+name);
  const open=src.indexOf('{',st);let depth=0,q='',escape=false,line=false,block=false;
  for(let i=open;i<src.length;i++){
    const c=src[i],n=src[i+1];if(line){if(c==='\n')line=false;continue;}
    if(block){if(c==='*'&&n==='/'){i++;block=false;}continue;}
    if(q){if(escape){escape=false;continue;}if(c==='\\'){escape=true;continue;}if(c===q)q='';continue;}
    if(c==='/'&&n==='/'){line=true;i++;continue;}
    if(c==='/'&&n==='*'){block=true;i++;continue;}
    if(c==='\''||c==='"'||c==='`'){q=c;continue;}
    if(c==='{')depth++;else if(c==='}'&&--depth===0)return src.slice(st,i+1);
  }throw Error('Unterminated '+name);
}
function ctx(names,bindings){const c=vm.createContext({Math,console,...bindings});vm.runInContext(names.map(pick).join('\n'),c);return c;}
const blank=(o={})=>new Proxy(o,{get(t,k){return k in t?t[k]:undefined;}});
// Unit-level test: real applyNetworkSnapshot function must use authoritative P2 root
// throughout the host's leap, and restore local prediction after it finishes.
let now=1000,opts,correct=0,reset=0;
const snapshot={g:{execution:false,assaultActive:false,ascensionCinematic:false,over:false,eLeapRem:600,paRem:0,eaRem:0},a:{},o:{rag:{active:false}},cam:null};
const game={playerHp:100,enemyHp:100,enemyForceLeapUntil:0,cooldowns:{},enemyParryReadyUntil:0};
const net={role:'p2',targetSnapshot:snapshot,targetSnapshotRecv:900,lastSnapshotAt:900,stale:false,snapshots:[],local:{keys:new Set(),lmb:false,rmb:false},lastHudUpdate:1000};
const c=ctx(['applyNetworkSnapshot'],{
  performance:{now:()=>now},net,game,anakin:{},obiwan:{},
  snapshotPair:()=>({a:snapshot,b:snapshot,k:1,extrapolate:0}),
  applyFighterSnapshot:(f,a,b,k,o)=>{if(f===c.obiwan)opts=o;},
  updateP2Prediction:()=>correct++,resetP2Prediction:()=>reset++,
  updateP2Facing:()=>{},applyRemoteVisualModes:()=>{},syncSaberVisual:()=>{},
  updateHUD:()=>{},document:{body:{classList:{toggle:()=>{}}}},ui:{endPanel:{classList:{contains:()=>false}}},
  setLANStatus:()=>{},applyArenaSettings:()=>{},arenaOptions:{expanded:false,lethalLava:false},
  camera:{},setPlanetDestroyed:()=>{},setBladeColor:()=>{},lerp:(a,b,k)=>a+(b-a)*k,
  clamp:(x,a,b)=>Math.max(a,Math.min(b,x))
});
vm.runInContext('applyNetworkSnapshot(.016,1000)',c);
assert.equal(opts,null,'During host Force Leap P2 must not skip the authoritative root');
assert.equal(correct,0,'No concurrent local position prediction during Force Leap');
assert.equal(reset,1);
assert.equal(game.enemyForceLeapUntil,1500);
snapshot.g.eLeapRem=0;now=1700;net.targetSnapshotRecv=1690;
vm.runInContext('applyNetworkSnapshot(.016,1700)',c);
assert.equal(opts.skipRoot,true,'Local prediction must resume after the leap');
assert.equal(correct,1);
assert.equal(game.enemyForceLeapUntil,0);
console.log('PASS P2 applies host-authored leap path and resumes prediction after landing');
assert.match(pick('remoteForceLeap'),/game\.enemyForceLeapUntil=now\+760/);
assert.match(pick('remoteForceLeap'),/game\.assaultActive\|\|game\.execution/);
assert.match(pick('computeForceLeapLanding'),/dist<2\.65\?2\.75/);
assert.match(pick('makeSnapshot'),/eLeapRem:Math\.max\(0,game\.enemyForceLeapUntil-now\)/);
assert.match(pick('updateGame'),/now<game\.freezeUntil\)[\s\S]*?sendSnapshot\(now\);return/);
assert.match(pick('updateGame'),/now>=game\.enemyForceLeapUntil/);
let sentDuringHitstop=0;
const freezeCtx=ctx(['updateGame'],{
  game:{active:true,paused:false,forceLeapActive:false,freezeUntil:1500},netRemoteClient:()=>false,
  updateRemotePlayerControl:()=>{},updateHealthGates:()=>{},updateAscendantState:()=>{},
  syncSaberVisual:()=>{},anakin:{},obiwan:{},updateFX:()=>{},updateCamera:()=>{},
  sendSnapshot:()=>sentDuringHitstop++
});
vm.runInContext('updateGame(.016,1000)',freezeCtx);
assert.equal(sentDuringHitstop,1,'Even during hit-stop the host must maintain the snapshot cadence');
console.log('PASS Host leap markers, far-side landing and live snapshots during hit-stop');
// Real adaptive governor logic: slow FPS is sustained, not immediate, and
// increases only after a long stable high-FPS interval.
const perfNet={role:'p2',renderFps:38},governor={scale:1,lowFor:0,highFor:0,lastSample:0};
const perfGame={quality:'performance',active:true,paused:false};
const pc=ctx(['updateFrameBudget','renderPixelRatio','useDirectRemoteRendering'],{net:perfNet,game:perfGame,perfGovernor:governor,devicePixelRatio:2,Math});
for(let t=250;t<=2500;t+=250)vm.runInContext(`updateFrameBudget(${t})`,pc);
assert(governor.scale<1&&governor.scale>=.65);
assert.equal(vm.runInContext('useDirectRemoteRendering()',pc),true);
assert(vm.runInContext('renderPixelRatio()',pc)<.9,'P2 performance must reduce render pixel ratio');
perfNet.renderFps=65;
for(let t=2750;t<=12000;t+=250)vm.runInContext(`updateFrameBudget(${t})`,pc);
assert(governor.scale> .90,'Must recover render resolution gradually after FPS improves');
perfNet.role='p1';assert.equal(vm.runInContext('useDirectRemoteRendering()',pc),false);
console.log('PASS P2-only adaptive resolution, full-screen pass bypass and hysteresis');
let direct=true,rendererResizes=0,composerResizes=0;
const pipe=ctx(['applyRenderPipeline'],{
  postProcessingFailed:false,renderPerfBoostApplied:false,renderPerfRatioApplied:0,renderPerfRemoteDirect:false,
  renderPixelRatio:()=>.80,useDirectRemoteRendering:()=>direct,
  game:{quality:'performance'},innerWidth:1280,innerHeight:720,
  renderer:{setPixelRatio:()=>{},setSize:()=>rendererResizes++},
  composer:{setPixelRatio:()=>{},setSize:()=>composerResizes++},
  ssao:{enabled:false,setSize:()=>{}},bloom:{strength:0,radius:0}
});
vm.runInContext('applyRenderPipeline(false,true)',pipe);
assert.equal(rendererResizes,1);assert.equal(composerResizes,0,'Direct mode must not reallocate the unused composer');
direct=false;vm.runInContext('applyRenderPipeline(false,true)',pipe);
assert.equal(composerResizes,1,'Switching back to post-processing must restore its buffers');
console.log('PASS Direct mode avoids render-target reallocations and restores cinematic buffers');
assert.match(pick('updateCameraOcclusion'),/intersectObjects\(cameraOcclusionMeshes,false\)/);
assert.match(pick('updateCameraOcclusion'),/now-lastCameraOcclusionScan>=50/);
assert.match(pick('updateAtmosphere'),/emberTempMatrix/);
console.log('PASS Camera raycast allocations removed and P2 raycasts rate limited');
const eclipse=pick('kenobiAscendantEclipse');
for(const item of ['kenobiAscendantWard','s.root.position','off.rotation','weapon.rotation','s.torsoRig.rotation','t.root.position','t.torsoRig.rotation','makeAscendantSaberProjectile','aimAscendantProjectile','Math.cos(angle+.75)','Math.sin(angle+.75)','finishAscendantFatality'])assert(eclipse.includes(item),'Eclipse missing animated beat '+item);
assert.match(pick('playRemoteAscendantSpecialFx'),/else if\(move==='eclipse'\)/);
assert.match(pick('captureFighter'),/for\(const k of NET_NODES\)n\[k\]=captureTransform\(f\[k\]\)/);
console.log('PASS Eclipse has staged ward, movement, suspended victim and directed orbiting blades; limb poses travel in LAN snapshots');
console.log('SUCCESS: v1.70 authoritative multiplayer and performance regression checks passed');
