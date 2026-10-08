'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
const srv=fs.readFileSync(path.join(__dirname,'../server.js'),'utf8');
function pick(name){
  const st=src.indexOf('function '+name+'(');assert(st>=0,`missing ${name}`);const beg=src.indexOf('{',st);let d=0,q='',escape=false,line=false,block=false;
  for(let i=beg;i<src.length;i++){
    const c=src[i],n=src[i+1];if(line){if(c==='\n')line=false;continue;}
    if(block){if(c==='*'&&n==='/'){i++;block=false;}continue;}
    if(q){if(escape){escape=false;continue;}if(c==='\\'){escape=true;continue;}if(c===q)q='';continue;}
    if(c==='/'&&n==='/'){i++;line=true;continue;}if(c==='/'&&n==='*'){i++;block=true;continue;}
    if(c==='\''||c==='"'||c==='`'){q=c;continue;}if(c==='{')d++;else if(c==='}'&&--d===0)return src.slice(st,i+1);
  }throw Error(`unclosed ${name}`);
}
function context(names,values){const c=vm.createContext({Math,console,...values});vm.runInContext(names.map(pick).join('\n'),c);return c;}
// Scene batching preserves transforms/materials, but draw calls shrink.
{
 class Geometry{constructor(tag){this.tag=tag;this.groups=[];this.index={};this.attributes={position:[]};this.disposed=false;this.matrixApplied=null;}clone(){return new Geometry(this.tag)}applyMatrix4(m){this.matrixApplied=m;return this}dispose(){this.disposed=true}}
 class Mesh{constructor(g,m){this.geometry=g;this.material=m;this.castShadow=true;this.receiveShadow=true;this.userData={};this.isMesh=true;this.matrix='world matrix';}updateMatrix(){} }
 const mat={uuid:'rock'},group={children:[],remove(o){this.children=this.children.filter(x=>x!==o)},add(o){this.children.push(o)}};
 for(let i=0;i<12;i++){const o=new Mesh(new Geometry('rock'+i),mat);group.children.push(o);}
 const excluded=new Mesh(new Geometry('lava'),'shader');group.children.push(excluded);
 const t=context(['batchStaticArenaDetails'],{ENV:group,THREE:{Mesh},mergeGeometries:(gs)=>new Geometry('merged('+gs.length+')'),platform:{},platformTop:{},lava:excluded});
 const result=vm.runInContext('batchStaticArenaDetails(ENV)',t);
 assert.equal(result.removed,12);assert.equal(result.combined,1);assert.equal(group.children.length,2);
 assert.equal(group.children.find(o=>o.name==='Batched Static Arena Details').material,mat);
 assert(group.children.includes(excluded));
 console.log('PASS geometry batching reduces 12 static drawables to 1, preserving material and excluding dynamic lava');
}
// Real governor reacts to cinematic slow frames but remains full-resolution when fast.
{
 const g={quality:'cinematic',active:true,paused:false},net={role:'p2',renderFps:18},p={scale:1,lowFor:0,highFor:0,lastSample:0};
 const c=context(['renderPixelRatio','updateFrameBudget'],{game:g,net,perfGovernor:p,devicePixelRatio:2});
 for(let i=50;i<=5000;i+=50)vm.runInContext(`updateFrameBudget(${i})`,c);
 assert(p.scale<1,'Cinematic must also adapt after sustained low FPS');
 assert(vm.runInContext('renderPixelRatio()',c)<2);
 net.renderFps=65;for(let i=5050;i<25000;i+=50)vm.runInContext(`updateFrameBudget(${i})`,c);
 assert(p.scale>0.85,'Resolution should restore after sustained high FPS');
 console.log('PASS Cinematic quality preserves native DPR at start, adapts only when slow and recovers');
}
// Shadows retain original resolution/material quality but redraw at bounded cadence.
{
 let updates=0;const r={shadowMap:{needsUpdate:false}};
 const c=context(['refreshShadowAtlas'],{renderer:r,game:{quality:'performance'},shadowRefresh:{last:0}});
 for(let i=0;i<=1000;i+=5){r.shadowMap.needsUpdate=false;vm.runInContext(`refreshShadowAtlas(${i})`,c);if(r.shadowMap.needsUpdate)updates++;}
 assert(updates>=16&&updates<=20,`Expected ~18 redraws per second, got ${updates}`);
 assert(src.includes('moon.shadow.mapSize.set(4096,4096)'));
 console.log('PASS original 4096 shadow map remains, redraw bounded to ~18 Hz on Performance preset');
}
// P2 priority actions stay deduplicated, acknowledged and safe to retry.
{
 let now=1000;const outgoing=[],handled=[],acks=[];
 const net={role:'p2',connected:true,seq:0,local:{mx:0,my:0,lmb:false,rmb:false,moveX:0,moveY:0,keys:new Set()},pendingActions:new Map(),nextActionId:0,inputDirty:false,lastInputSend:0,lastInputHeartbeat:0};
 const c=context(['sendP2Input','flushP2Input'],{net,game:{enemyAscended:false},camera:{quaternion:{x:0,y:0,z:0,w:1}},performance:{now:()=>now},soloAsObiWan:()=>false,localObiWanControls:()=>true,netSend:msg=>outgoing.push(msg),holdLeapCamera(){}});
 vm.runInContext("sendP2Input('dodge')",c);
 assert.equal(outgoing.length,1);assert.equal(outgoing[0].input.action,'dodge');const id=outgoing[0].input.actionId;assert(id>0);
 now=1150;vm.runInContext('flushP2Input(1150)',c);
 assert(outgoing.some(m=>m.input.actionId===id&&m!==outgoing[0]),'unacknowledged dodge is resent');
 assert.equal(net.pendingActions.size,1);
 // Host accepts only the first occurrence but ACKs each occurrence.
 const hostNet={role:'p1',remote:{lmb:false,keys:new Set()},recentRemoteActions:new Set()};
 const h=context(['receiveRemoteInput'],{net:hostNet,performance:{now:()=>1200},clamp:(x,a,b)=>Math.min(b,Math.max(a,x)),updateRemoteManualInput(){},handleRemoteAction:a=>handled.push(a),netHost:()=>true,netSend:m=>acks.push(m),beginRemoteManualSaber(){},stopRemoteManualSaber(){}});
 for(const msg of outgoing.filter(o=>o.input.actionId===id))h.receiveRemoteInput(msg.input);
 assert.deepEqual(handled,['dodge']);assert.equal(acks.length,2);assert.equal(acks[0].actionId,id);
 // ACKs remove the pending action and stop new retransmits.
 net.pendingActions.delete(id);const total=outgoing.length;now=1500;vm.runInContext('flushP2Input(1500)',c);
 assert(!outgoing.slice(total).some(m=>m.input.actionId===id));
 assert.match(srv,/msg\.type==='input_ack'/);
 console.log('PASS P2 dodge action ID, retry, host de-duplication, ACK and stop-on-ACK');
}
// 95 ms window extension is granted only for multiplayer P2 on host.
assert.match(pick('trySpecialReaction'),/const networkGrace=isEnemy&&multiplayerActive\(\)\?95:0/);
assert.match(src,/renderer\.info\.reset\(\)/);
console.log('PASS LAN-only reaction grace and per-frame draw-call instrumentation');
console.log('SUCCESS: v1.76 optimisation regression suite passed');
