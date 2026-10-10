'use strict';
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
function pick(name){const start=src.indexOf('function '+name+'(');assert(start>=0,name+' not found');const brace=src.indexOf('{',start);let depth=0;for(let i=brace;i<src.length;i++){if(src[i]==='{')depth++;if(src[i]==='}'&&!--depth)return src.slice(start,i+1);}throw Error(name);}
let stopped=0,guardEnded=0,netSent=0;
const m={
  game:{keys:new Set(['KeyW','Space']),padMoveX:1,padMoveY:-1,manualSaber:{active:true},guard:true,enemyGuard:true,enemyManualSaber:{active:true}},
  net:{local:{keys:new Set(['KeyQ','KeyD']),lmb:true,rmb:true,moveX:1,moveY:1},remote:{keys:new Set(['KeyW']),lmb:true,rmb:true,moveX:1,moveY:-1,lastLmb:true,lastRmb:true,lastGuard:true},connected:true},
  PAD:{prev:[true,true],cur:[true,true]},
  stopManualSaber(){stopped++;},endPlayerGuard(){guardEnded++;},
  stopRemoteManualSaber(interrupted){assert.equal(interrupted,true);stopped++;},
  localObiWanControls(){return true;},sendP2Input(){netSent++;},
  Math
};
vm.createContext(m);
vm.runInContext([pick('neutralizeRemotePlayer'),pick('releaseControlsOnFocusLoss')].join('\n'),m);
vm.runInContext('neutralizeRemotePlayer();releaseControlsOnFocusLoss();',m);
assert.equal(m.game.keys.size,0);assert.equal(m.net.local.keys.size,0);assert.equal(m.net.remote.keys.size,0);
assert.equal(m.net.local.lmb,false);assert.equal(m.net.local.rmb,false);assert.equal(m.net.remote.lmb,false);
assert.equal(m.net.remote.rmb,false);assert.equal(m.net.remote.moveX,0);assert.equal(m.net.remote.moveY,0);
assert.equal(m.game.enemyGuard,false);assert.equal(m.game.padMoveX,0);assert.equal(m.game.padMoveY,0);
assert.equal(m.PAD.prev.some(Boolean),false);assert.equal(m.PAD.cur.some(Boolean),false);
assert.equal(stopped,2);assert.equal(guardEnded,1);assert.equal(netSent,1);
console.log('PASS tab-away and disconnect clear held controls for both combat slots');
let profilerUpdates=0,appends=0,removes=0;
const d={document:{createElement(tag){assert.equal(tag,'pre');return {style:{},remove(){removes++;}};},body:{appendChild(){appends++;}}},updatePerformanceOverlay(){profilerUpdates++;}};
vm.createContext(d);
vm.runInContext('let showPerformanceProfile=false,performanceOverlay=null;\n'+pick('setPerformanceOverlay')+'\nsetPerformanceOverlay(true);setPerformanceOverlay(true);setPerformanceOverlay(false);setPerformanceOverlay(true);',d);
assert.equal(appends,2);assert.equal(removes,1);assert.equal(profilerUpdates,2);
assert.match(src,/if\(e\.code==='F8'\)/);
console.log('PASS on-demand F8 profiler creates/removes one overlay without duplicate render listeners');
assert.match(src,/function scheduleLANReconnect\(\)/);
assert.match(src,/if\(game\.active&&net\.mode==='multiplayer'\)/);
assert.match(src,/if\(net\.reconnectPaused\)\{game\.paused=false/);
assert.match(src,/if\(!resuming\)toast\('PLAYER 2'/);
assert.match(src,/net\.targetSnapshot=null;net\.lastSnapshotSeq=0/);
console.log('PASS reconnect state, automatic match pause/resume and stale snapshot reset');
