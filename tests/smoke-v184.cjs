'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
function extract(name){
  const start=source.indexOf(`function ${name}(`);assert(start!==-1,name);
  const pos=source.indexOf('{',start);
  let depth=0;
  for(let i=pos;i<source.length;i++){
    if(source[i]==='{')depth++;else if(source[i]==='}'&&!--depth)return source.slice(start,i+1);
  }throw Error(`Invalid ${name}`);
}
function context(names,extra){const c=vm.createContext({Math,...extra});vm.runInContext(names.map(extract).join('\n'),c);return c;}
// P1 used to be excluded from the adaptive resolution governor.
{
  const game={active:true,paused:false,quality:'cinematic'};
  const net={role:'p1',renderFps:22};
  const perfGovernor={scale:1,lowFor:0,highFor:0,lastSample:0};
  const ctx=context(['updateFrameBudget','renderPixelRatio'],{game,net,perfGovernor,devicePixelRatio:2});
  for(let i=50;i<=5000;i+=50)vm.runInContext(`updateFrameBudget(${i})`,ctx);
  assert(perfGovernor.scale<.60,`Host should downscale under persistent 22FPS, got ${perfGovernor.scale}`);
  const stressed=vm.runInContext('renderPixelRatio()',ctx);
  assert(stressed<2,`Host display backing should downscale: ${stressed}`);
  net.renderFps=105;
  for(let i=5050;i<=31000;i+=50)vm.runInContext(`updateFrameBudget(${i})`,ctx);
  assert(perfGovernor.scale>.90,`Quality must recover after FPS rises: ${perfGovernor.scale}`);
  console.log('PASS host P1 Cinematic adaptive resolution under low FPS, gradual restoration at high FPS');
}
// Offline solo sessions should not miss the protection either.
{
  const game={active:true,paused:false,quality:'cinematic'};
  const net={role:'offline',renderFps:29};
  const perfGovernor={scale:1,lowFor:0,highFor:0,lastSample:0};
  const ctx=context(['updateFrameBudget'],{game,net,perfGovernor});
  for(let i=50;i<=2500;i+=50)vm.runInContext(`updateFrameBudget(${i})`,ctx);
  assert(perfGovernor.scale<1);
  console.log('PASS offline/singleplayer adaptive resolution now supported');
}
// P2 now reacts sooner to severe frame drops rather than persisting at blurry/slow cinematic frame times.
{
  const game={active:true,paused:false,quality:'performance'};
  const net={role:'p2',renderFps:22};
  const perfGovernor={scale:1,lowFor:0,highFor:0,lastSample:0};
  const ctx=context(['updateFrameBudget'],{game,net,perfGovernor});
  for(let i=50;i<=6000;i+=50)vm.runInContext(`updateFrameBudget(${i})`,ctx);
  assert(perfGovernor.scale>=.55&&perfGovernor.scale<.75,`P2 should reduce render load under persistent 22FPS, got ${perfGovernor.scale}`);
  console.log('PASS P2 governor rapidly reduces resolution under sustained low FPS');
}
// Shadow atlas still maintains the original map size; slow frames only change refresh cadence.
{
  const game={active:true,paused:false,quality:'cinematic'};
  const net={renderFps:22};
  const renderer={shadowMap:{needsUpdate:false}};
  const shadowRefresh={last:0};
  const ctx=context(['refreshShadowAtlas'],{game,net,renderer,shadowRefresh});
  let updates=0;
  for(let i=5;i<=1000;i+=5){renderer.shadowMap.needsUpdate=false;vm.runInContext(`refreshShadowAtlas(${i})`,ctx);if(renderer.shadowMap.needsUpdate)updates++;}
  assert(updates>=10&&updates<=12,`Expected 11 low-fps shadow refreshes, found ${updates}`);
  assert.match(source,/moon\.shadow\.mapSize\.set\(4096,4096\)/);
  console.log('PASS low-fps 4096px shadow update cadence reduces redundant redraws');
}
assert.match(source,/WEBGL_debug_renderer_info/);
assert.match(source,/WARNING: SOFTWARE GRAPHICS/);
assert.match(source,/GPU execution time not measured/);
console.log('PASS WebGL software-renderer warning and explicit GPU timing limitation');
console.log('SUCCESS: v1.84 targeted graphics governor regression tests');
