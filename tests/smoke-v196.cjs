'use strict';
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
const index=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8');
function pick(name){
 const start=src.indexOf('function '+name+'(');assert(start>=0,'missing '+name);
 let dep=0,quoted=null,backslash=false,comment=null;
 for(let i=src.indexOf('{',start);i<src.length;i++){
  const c=src[i],n=src[i+1];
  if(comment==='line'){if(c==='\n')comment=null;continue;}
  if(comment==='block'){if(c==='*'&&n==='/'){i++;comment=null;}continue;}
  if(quoted){if(backslash){backslash=false;continue;}if(c==='\\'){backslash=true;continue;}if(c===quoted)quoted=null;continue;}
  if(c==='/'&&n==='/'){i++;comment='line';continue;}
  if(c==='/'&&n==='*'){i++;comment='block';continue;}
  if(c==='\''||c==='"'||c==='`'){quoted=c;continue;}
  if(c==='{')dep++;else if(c==='}'&&!--dep)return src.slice(start,i+1);
 }
 throw new Error(name);
}
function context(names,extra){const c=vm.createContext({Math,...extra});vm.runInContext(names.map(pick).join('\n'),c);return c;}
function freshArena(){
 const sizeBtn={textContent:''},lavaBtn={textContent:''};
 const arenaOptions={size:0,expanded:false,lethalLava:false};
 let sent=[],notifications=[];
 const platform={scale:{set(x,y,z){this.x=x;this.y=y;this.z=z;}}},platformTop={scale:{set(x,y,z){this.x=x;this.y=y;this.z=z;}}},arenaFissures={scale:{set(x,y,z){this.x=x;this.y=y;this.z=z;}}};
 const net={role:'p1',connected:true,peerConnected:true,eventSeq:0};
 const c=context(['applyArenaSettings','toggleArenaSize','toggleLethalLava','sendArenaSettings'],{document:{getElementById:id=>id==='arenaSizeBtn'?sizeBtn:id==='lavaRuleBtn'?lavaBtn:null},ARENA_SIZES:[6.15,7.35,10.6],ARENA_LABELS:['STANDARD ARENA','EXPANDED ARENA','MASSIVE ARENA'],ARENA_STANDARD_RADIUS:6.15,ARENA_RADIUS:6.15,arenaOptions,arenaFissures,platform,platformTop,net,netHost:()=>net.role==='p1',netSend:msg=>sent.push(msg),toast:(...args)=>notifications.push(args)});
 return {c,sizeBtn,lavaBtn,arenaOptions,arenaFissures,platform,platformTop,net,sent,notifications};
}
{
 const a=freshArena();
 assert.match(index,/Massive \(\+72% radius/);
 let radii=[];
 for(const expected of [1,2,0]){
  vm.runInContext('toggleArenaSize()',a.c);
  assert.equal(a.arenaOptions.size,expected);
  assert.equal(a.arenaOptions.expanded,expected>0);
  assert.equal(a.sizeBtn.textContent,['STANDARD ARENA','EXPANDED ARENA','MASSIVE ARENA'][expected]);
  const rad=[6.15,7.35,10.6][expected];
  assert.equal(vm.runInContext('ARENA_RADIUS',a.c),rad);
  assert(Math.abs(a.platform.scale.x-rad/6.15)<1e-6);
  assert(Math.abs(a.platformTop.scale.x-rad/6.15)<1e-6);
  assert(Math.abs(a.arenaFissures.scale.x-rad/6.15)<1e-6);
  assert.equal(a.sent.at(-1).event.size,expected);
  radii.push(rad);
 }
 assert(Math.pow(10.6/6.15,2)>2.9);
 vm.runInContext('applyArenaSettings(true,false)',a.c);
 assert.equal(a.arenaOptions.size,1,'old clients sending expanded=true must still work');
 vm.runInContext('applyArenaSettings(false,false)',a.c);
 assert.equal(a.arenaOptions.size,0);
 vm.runInContext('applyArenaSettings(true,false,2)',a.c);
 vm.runInContext('toggleLethalLava()',a.c);
 assert.equal(a.arenaOptions.size,2,'lava toggle must not reset Massive');
 assert.equal(a.arenaOptions.lethalLava,true);
 a.net.role='p2';const oldCount=a.sent.length;
 vm.runInContext('toggleArenaSize()',a.c);
 assert.equal(a.sent.length,oldCount,'P2 cannot author arena sizes');
 assert.equal(a.arenaOptions.size,2);
 console.log('PASS three arena tiers, fissure geometry scaling, older boolean payload, lava option and host ownership');
}
assert.match(src,/arenaSize:arenaOptions.size/);
assert.match(src,/remoteSize!==arenaOptions.size/);
assert.match(src,/applyArenaSettings\(!!msg\.event\.expanded,!!msg\.event\.lethalLava,msg\.event\.size\)/);
assert.match(src,/applyArenaSettings\(arenaOptions\.expanded,arenaOptions\.lethalLava,arenaOptions\.size\)/);
assert.match(src,/const fissureBatchStats=batchStaticArenaDetails\(arenaFissures\)/);
console.log('PASS host snapshots, delta settings and rematches retain Massive; floor details are batched');
{
 const perfGovernor={scale:1,lowFor:0,highFor:0,lastSample:0};
 const game={quality:'cinematic',active:true,paused:false};
 const net={role:'p2',renderFps:24};
 const c=context(['renderPixelRatio','updateFrameBudget','useDirectRemoteRendering'],{game,net,perfGovernor,devicePixelRatio:2});
 assert.equal(vm.runInContext('renderPixelRatio()',c),1.35);
 for(let t=50;t<=3100;t+=50)vm.runInContext(`updateFrameBudget(${t})`,c);
 assert(perfGovernor.scale<.88,'P2 should adapt within three seconds of persistent low FPS');
 assert(vm.runInContext('renderPixelRatio()',c)<1.19);
 game.quality='performance';perfGovernor.scale=1;
 assert.equal(vm.runInContext('renderPixelRatio()',c),.95);
 assert.equal(vm.runInContext('useDirectRemoteRendering()',c),true);
 game.quality='cinematic';net.role='p1';
 assert.equal(vm.runInContext('renderPixelRatio()',c),2);
 console.log('PASS remote cinematic DPR cap, performance cap and early P2 adaptive downscaling; host quality intact');
}
{
 const net={role:'p2'};
 const shadow={mapSize:{x:4096,set(x,y){this.x=x;this.y=y;}},map:{dispose(){shadowDisposed++;}}};
 let shadowDisposed=0;
 const moon={shadow},renderer={shadowMap:{needsUpdate:false}},shadowRefresh={last:10};
 const c=context(['configureRemoteShadowBudget'],{net,moon,renderer,shadowRefresh});
 vm.runInContext('configureRemoteShadowBudget()',c);
 assert.equal(shadow.mapSize.x,2048);assert.equal(shadowDisposed,1);
 assert.equal(shadow.map,null);assert.equal(renderer.shadowMap.needsUpdate,true);
 net.role='p1';vm.runInContext('configureRemoteShadowBudget()',c);
 assert.equal(shadow.mapSize.x,4096);
 console.log('PASS remote-only 2048 shadow budget, allocation cleanup and host restoration');
}
{
 const cases=[['p2','cinematic',false],['spectator','cinematic',false],['p1','cinematic',true],['p2','performance',false]];
 for(const [role,quality,expectedSSAO] of cases){
  const renderer={setPixelRatio(){},setSize(){}};
  const ssao={enabled:true},bloom={strength:0,radius:0};
  const calls={size:0};
  const c=context(['applyRenderPipeline'],{postProcessingFailed:false,renderPerfBoostApplied:false,renderPerfRatioApplied:0,renderPerfRemoteDirect:false,renderPixelRatio:()=>1,useDirectRemoteRendering:()=>role==='p2'&&quality==='performance',game:{quality},net:{role},renderer,composer:{setPixelRatio(){},setSize(){calls.size++;}},ssao,bloom,innerWidth:1280,innerHeight:720,console});
  vm.runInContext('applyRenderPipeline(false,true)',c);
  if(role==='p2'&&quality==='performance')assert.equal(calls.size,0,'direct P2 bypass must allocate no composer');
  else assert.equal(ssao.enabled,expectedSSAO,`${role} ${quality} must have its own SSAO budget`);
 }
 console.log('PASS P2/spectator SSAO removed, cinematic host unchanged, Performance direct-render path preserved');
}
console.log('SUCCESS v1.96 arena scaling, LAN persistence and P2 optimization regression suite');
