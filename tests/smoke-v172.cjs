'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const main=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
const fxStart=main.indexOf('const activePerformanceBeams=new Set();');
const fxEnd=main.indexOf('function beginAscendantAbility(',fxStart);
assert(fxStart>0&&fxEnd>fxStart);
const section=main.slice(fxStart,fxEnd);
let textureAllocations=0,shaders=0,burstCount=0,postCalls=0;
const world={objects:new Set(),add(...o){for(const x of o)this.objects.add(x);},remove(o){this.objects.delete(o);}};
const calls=[],laterCalls=[];
const anime=opts=>{calls.push(opts);};anime.remove=()=>{};
class Color{constructor(v){this.value=v;}lerp(){return this;}}
class Material{constructor(opts){Object.assign(this,opts);this.disposed=false;}dispose(){this.disposed=true;}}
class ShaderMaterial extends Material{constructor(opts){super(opts);shaders++;}}
class SpriteMaterial extends Material{}
class MeshBasicMaterial extends Material{}
function makeMesh(mat,seg){return {material:mat,segments:seg,scale:{x:1,y:1,z:1,set(x,y,z){Object.assign(this,{x,y,z});}},geometry:{disposed:false,dispose(){this.disposed=true;}},castShadow:true,receiveShadow:true};}
class Sprite{constructor(material){this.material=material;this.position={set(x,y,z){Object.assign(this,{x,y,z});}};this.scale={set(x,y,z){Object.assign(this,{x,y,z});}};}}
const THREE={Color,ShaderMaterial,SpriteMaterial,MeshBasicMaterial,Sprite,
  ClampToEdgeWrapping:1,AdditiveBlending:2};
const game={quality:'performance',finisherPace:1};
let direct=true;
const context=vm.createContext({Math,THREE,game,world,
  postProcessingFailed:false,useDirectRemoteRendering:()=>direct,
  requestCinematicPerformanceBoost(){},
  canvasTexture(w,h,fn){textureAllocations++;assert.equal(w,64);assert.equal(h,64);
    const ctx={createRadialGradient(){return {addColorStop(){}};},fillRect(){},set fillStyle(v){}};
    fn(ctx,w,h);return {wrapS:0,wrapT:0};},
  cyl(rt,rb,h,seg,material,pos){assert.equal(h,86);assert(seg<=24);return makeMesh(material,seg);},
  anime,later(fn,ms){laterCalls.push(fn);},
  removeAscendantObject(o){world.remove(o);o.geometry.dispose();o.material.dispose();},
  burst(){burstCount++;},composerRender(){postCalls++;},
});
vm.runInContext(section,context);
function evalSrc(code){return vm.runInContext(code,context);}
let b=evalSrc('spawnOrbitalBeam({x:0,y:0,z:0},0x45ff4d,2850,2.05)');
assert(b.outer.material instanceof ShaderMaterial,'Performance should use procedural plasma shader');
assert.equal(b.outer.segments,16);assert.equal(b.core.segments,12);
assert(b.flare instanceof Sprite,'Performance should include the direct-render halo');
assert.equal(world.objects.size,3,'Only two cylinders plus one sprite');
assert.equal(shaders,1);assert.equal(textureAllocations,1);
assert.equal(b.outer.material.uniforms.uAlpha.value,0);
assert.match(b.outer.material.fragmentShader,/uTime/);
assert.match(b.outer.material.fragmentShader,/filament/);
evalSrc('tickPerformanceBeamFX(2400)');
assert.equal(b.outer.material.uniforms.uTime.value,2.4,'Time comes from same render RAF');
assert.equal(burstCount,0);assert.equal(postCalls,0);
assert.equal(laterCalls.length,1);
laterCalls.shift()();
assert.equal(world.objects.size,0);assert(b.outer.material.disposed);assert(b.core.material.disposed);assert(b.flare.material.disposed);
assert.equal(evalSrc('activePerformanceBeams.size'),0);
assert.equal(evalSrc('activeOrbitalBeamObjects.size'),0);
console.log('PASS Performance beam: live plasma shader, bright core, one impact sprite and no bloom/particles');
console.log('PASS RAF uniform update and all geometry/materials released on completion');
// Separate strikes reuse 64x64 texture (no repeated canvas allocation).
b=evalSrc('spawnOrbitalBeam({x:0,y:0,z:0},0x45ff4d,1650,.19)');
assert.equal(textureAllocations,1);laterCalls.shift()();
console.log('PASS Guide and main beam reuse one cached 64x64 glow texture');
// Reset cancels timers, so it must synchronously dispose pending beams and uniforms.
b=evalSrc('spawnOrbitalBeam({x:0,y:0,z:0},0x45ff4d,2850,2.05)');
assert.equal(world.objects.size,3);evalSrc('clearOrbitalBeamFX()');
assert.equal(world.objects.size,0);assert.equal(evalSrc('activePerformanceBeams.size'),0);
assert.equal(evalSrc('activeOrbitalBeamObjects.size'),0);
assert(b.flare.material.disposed);laterCalls.shift()();
console.log('PASS Menu/rematch cleanup disposes live beams even when timers are cancelled');
// Existing full-quality visuals are not altered.
game.quality='cinematic';direct=false;
b=evalSrc('spawnOrbitalBeam({x:0,y:0,z:0},0x45ff4d,2850,2.05)');
assert(b.outer.material instanceof MeshBasicMaterial);
assert.equal(b.outer.segments,24);assert.equal(b.core.segments,20);
assert.equal(b.flare,null);assert.equal(world.objects.size,2);
laterCalls.shift()();assert.equal(world.objects.size,0);
console.log('PASS Cinematic Quality keeps original two-cylinder beam and unchanged post-processing');
assert(main.includes('tickPerformanceBeamFX(now);tickSaberReaperFlights(now);updateAtmosphere(dt,now)'), 'RAF integration missing');
assert.equal(main.match(/function tickPerformanceBeamFX\(/g).length,1);
console.log('SUCCESS: v1.72 beam effect regression tests passed');
