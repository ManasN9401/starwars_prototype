import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import anime from 'animejs';

// ---------------------------------------------------------------------------
// Duel of Mustafar — standalone procedural combat demo
// ---------------------------------------------------------------------------
const app = document.getElementById('app');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x110301);
scene.fog = new THREE.FogExp2(0x2a0703, 0.012);

const camera = new THREE.PerspectiveCamera(47, innerWidth / innerHeight, 0.035, 180);
camera.position.set(6.8, 3.25, 7.8);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false });
renderer.setSize(innerWidth, innerHeight);
// Avoid eagerly allocating 2x postprocessing targets during menu startup.
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.86;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// Host retains full-quality PCF shadows; remote clients receive a smaller atlas.
// v1.76: keep the full-quality PCF shadows but do not regenerate the 4096px
// shadow atlas for every single display refresh. Characters are still rendered
// every frame; only their shadows update at a bounded rate.
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.info.autoReset = false;
app.appendChild(renderer.domElement);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const ssao = new SSAOPass(scene, camera, innerWidth, innerHeight);
ssao.kernelRadius = 8;
ssao.minDistance = 0.002;
ssao.maxDistance = 0.13;
composer.addPass(ssao);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.82, 0.52, 0.77);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const world = new THREE.Group();
scene.add(world);

function matStandard(color, roughness=.55, metalness=.05, extra={}){
  return new THREE.MeshStandardMaterial({color, roughness, metalness, ...extra});
}
function mesh(geo, mat, pos=[0,0,0], rot=[0,0,0], cast=true, receive=true){
  const o = new THREE.Mesh(geo, mat); o.position.set(...pos); o.rotation.set(...rot); o.castShadow=cast; o.receiveShadow=receive; return o;
}
function box(w,h,d,mat,pos=[0,0,0],rot=[0,0,0],cast=true){ return mesh(new THREE.BoxGeometry(w,h,d),mat,pos,rot,cast,true); }
function rbox(w,h,d,r,mat,pos=[0,0,0],rot=[0,0,0],cast=true){ return mesh(new RoundedBoxGeometry(w,h,d,5,r),mat,pos,rot,cast,true); }
function cyl(rt,rb,h,seg,mat,pos=[0,0,0],rot=[0,0,0]){ return mesh(new THREE.CylinderGeometry(rt,rb,h,seg),mat,pos,rot); }
function sphere(r,mat,pos=[0,0,0],seg=24){ return mesh(new THREE.SphereGeometry(r,seg,Math.max(12,seg>>1)),mat,pos); }
function torus(R,r,mat,pos=[0,0,0],rot=[0,0,0],radial=18,tubular=64){ return mesh(new THREE.TorusGeometry(R,r,radial,tubular),mat,pos,rot); }
function tube(points,radius,material,segments=48){ return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),segments,radius,10,false),material); }
function canvasTexture(w,h,draw){ const c=document.createElement('canvas'); c.width=w;c.height=h;const ctx=c.getContext('2d');draw(ctx,w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t; }
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);

const MAT = {
  rock: matStandard(0x231c18,.93,.03),
  rock2: matStandard(0x171310,.98,.01),
  basalt: matStandard(0x302621,.88,.04),
  metal: matStandard(0x343a3c,.28,.78),
  metalDark: matStandard(0x14191b,.25,.74),
  clothDark: matStandard(0x191512,.78,.01),
  leather: matStandard(0x352318,.70,.04),
  ember: new THREE.MeshBasicMaterial({color:0xff7b23,toneMapped:false}),
  blood: new THREE.MeshBasicMaterial({color:0x6e080b,toneMapped:false,transparent:true,opacity:.9}),
};
const auraSpriteTex=canvasTexture(96,96,(ctx,w,h)=>{const g=ctx.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.5);g.addColorStop(0,'rgba(255,255,255,0.95)');g.addColorStop(.18,'rgba(255,160,190,0.65)');g.addColorStop(.46,'rgba(255,60,110,0.28)');g.addColorStop(1,'rgba(255,20,60,0)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);});
const rockBump=canvasTexture(256,256,(ctx,w,h)=>{const im=ctx.createImageData(w,h);for(let i=0;i<im.data.length;i+=4){const n=60+Math.floor(Math.random()*150);im.data[i]=im.data[i+1]=im.data[i+2]=n;im.data[i+3]=255;}ctx.putImageData(im,0,0);});rockBump.wrapS=rockBump.wrapT=THREE.RepeatWrapping;rockBump.repeat.set(7,7);MAT.rock.bumpMap=rockBump;MAT.rock.bumpScale=.08;MAT.rock.needsUpdate=true;MAT.basalt.bumpMap=rockBump;MAT.basalt.bumpScale=.055;MAT.basalt.needsUpdate=true;

// ---------------------------------------------------------------------------
// Environment — volcanic arena, industrial structures, lava shader, atmosphere
// ---------------------------------------------------------------------------
const ENV = new THREE.Group(); world.add(ENV);
// Radius, not diameter. Massive is ~2.9x the original *playable area*;
// the arena uses scalable existing geometry rather than extra per-frame props.
const ARENA_STANDARD_RADIUS=6.15,ARENA_EXPANDED_RADIUS=7.35,ARENA_MASSIVE_RADIUS=10.6;
const ARENA_SIZES=[ARENA_STANDARD_RADIUS,ARENA_EXPANDED_RADIUS,ARENA_MASSIVE_RADIUS];
const ARENA_LABELS=['STANDARD ARENA','EXPANDED ARENA','MASSIVE ARENA'];
let ARENA_RADIUS=ARENA_STANDARD_RADIUS;
const arenaOptions={expanded:false,size:0,lethalLava:false};
// v1.97: optional saber-focused combat. Defaults ON, but the original engine is
// left unchanged when the host chooses Classic. The host owns LAN combat rules.
let saberFocusEnabled=true;
try{const saved=localStorage.getItem('mustafar_saber_focus');if(saved==='off')saberFocusEnabled=false;}catch{}
const focusState={guardP:0,guardE:0,guardAtP:0,guardAtE:0,chainP:0,chainE:0,chainPUntil:0,chainEUntil:0,dodgePCount:0,dodgeECount:0,dodgePAt:0,dodgeEAt:0,dodgeLockP:0,dodgeLockE:0};
function clearFocusState(){for(const k in focusState)focusState[k]=0;}
function applySaberFocus(enabled,persist=false){
  const next=!!enabled;if(next!==saberFocusEnabled)clearFocusState();saberFocusEnabled=next;
  const btn=document.getElementById('saberFocusBtn');if(btn){btn.textContent=next?'SABER FOCUS · ON':'CLASSIC COMBAT · ON';btn.setAttribute('aria-pressed',String(next));}
  document.body.classList.toggle('saber-focus-active',next);
  if(persist)try{localStorage.setItem('mustafar_saber_focus',next?'on':'off');}catch{}
}

const arenaColliders=[];

const lavaMat = new THREE.ShaderMaterial({
  uniforms:{uTime:{value:0},uIntensity:{value:1}}, side:THREE.DoubleSide,
  vertexShader:`varying vec2 vUv; varying vec3 vPos; void main(){vUv=uv;vPos=position;vec3 p=position;p.z+=sin(position.x*.23)*.06+cos(position.y*.19)*.05;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}`,
  fragmentShader:`
    varying vec2 vUv; uniform float uTime; uniform float uIntensity;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float s=0.;float a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+vec2(7.1,3.7);a*=.5;}return s;}
    void main(){vec2 uv=vUv*6.0;float n=fbm(uv+vec2(uTime*.09,-uTime*.12));float n2=fbm(uv*1.8+vec2(-uTime*.17,uTime*.05));float veins=smoothstep(.54,.82,n*.72+n2*.42);vec3 dark=vec3(.055,.004,.002);vec3 red=vec3(.62,.035,.004);vec3 hot=vec3(1.0,.47,.035);vec3 c=mix(dark,red,smoothstep(.25,.64,n));c=mix(c,hot,veins);c+=hot*pow(max(0.,n2-.68)*3.1,2.0)*uIntensity;gl_FragColor=vec4(c,1.0);}
  `
});
const lava = mesh(new THREE.PlaneGeometry(90,90,32,32),lavaMat,[0,-1.42,0],[-Math.PI/2,0,0],false,false); ENV.add(lava);

const platform = cyl(6.45,6.75,.72,72,MAT.rock,[0,-.35,0]); ENV.add(platform);
const platformTop = cyl(5.9,6.25,.12,72,MAT.basalt,[0,.02,0]); ENV.add(platformTop);
function applyArenaSettings(expanded=arenaOptions.expanded,lethalLava=arenaOptions.lethalLava,size=null){
  // size is the authoritative v1.96 tier; old boolean packets remain compatible.
  const tier=Number.isInteger(size)&&size>=0&&size<ARENA_SIZES.length?size:(expanded?1:0);
  arenaOptions.size=tier;arenaOptions.expanded=tier>0;arenaOptions.lethalLava=!!lethalLava;
  ARENA_RADIUS=ARENA_SIZES[tier];
  const scale=ARENA_RADIUS/ARENA_STANDARD_RADIUS;
  platform.scale.set(scale,1,scale);platformTop.scale.set(scale,1,scale);
  arenaFissures.scale.set(scale,1,scale);
  const sizeBtn=document.getElementById('arenaSizeBtn'),lavaBtn=document.getElementById('lavaRuleBtn');
  if(sizeBtn)sizeBtn.textContent=ARENA_LABELS[tier];
  if(lavaBtn)lavaBtn.textContent=arenaOptions.lethalLava?'LETHAL LAVA · ON':'LETHAL LAVA · OFF';
}


// ring seams and glowing fissures
const crackMat = new THREE.MeshBasicMaterial({color:0xff4915,transparent:true,opacity:.55,blending:THREE.AdditiveBlending,toneMapped:false,depthWrite:false});
// Floor markings grow with each arena setting. Keep them in one batched group
// so Massive does not add draw calls, animated instances or raycasts.
const arenaFissures=new THREE.Group();ENV.add(arenaFissures);
for(let i=0;i<21;i++){
  const a=(i/21)*Math.PI*2 + (Math.random()-.5)*.13;
  const r0=.7+Math.random()*1.3, r1=4.8+Math.random()*.8;
  const pts=[]; for(let j=0;j<5;j++){const r=lerp(r0,r1,j/4);pts.push(new THREE.Vector3(Math.cos(a+j*.045*Math.sin(i))*r,.087,Math.sin(a+j*.045*Math.sin(i))*r));}
  const c=tube(pts,.012+Math.random()*.012,crackMat,22); c.castShadow=false;c.receiveShadow=false;arenaFissures.add(c);
}

// Outer rock spires and mesas
for(let i=0;i<34;i++){
  const a=(i/34)*Math.PI*2+(Math.random()-.5)*.12; const rr=12+Math.random()*24; const h=4+Math.random()*16; const rad=.8+Math.random()*2.8;
  const geo=new THREE.ConeGeometry(rad,h,6+Math.floor(Math.random()*3)); const m=mesh(geo,i%3?MAT.rock2:MAT.rock,[Math.cos(a)*rr,h*.5-1.35,Math.sin(a)*rr],[0,Math.random()*Math.PI,0]); ENV.add(m);
}

// Industrial pylons / gantries — also physical colliders
// Each pylon owns cloned materials so camera occlusion fading never changes
// the shared metal materials used elsewhere in the arena.
const pylonOccluders=[];
function addPylon(x,z,rot=0){
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rot;ENV.add(g);
  g.add(rbox(1.05,3.9,1.05,.08,MAT.metalDark,[0,1.85,0]));
  g.add(rbox(1.35,.22,1.35,.04,MAT.metal,[0,3.75,0]));
  g.add(rbox(1.35,.18,1.35,.04,MAT.metal,[0,.18,0]));
  for(const sx of [-1,1]) for(const sz of [-1,1]) g.add(cyl(.065,.065,3.5,10,MAT.metal,[sx*.48,1.92,sz*.48]));
  const red=matStandard(0x4c0909,.32,.18,{emissive:0xff2716,emissiveIntensity:1.7});g.add(rbox(.42,.12,.12,.03,red,[0,2.65,.57]));
  const fadeMeshes=[];
  g.traverse(o=>{
    if(!o.isMesh||!o.material)return;
    const mats=Array.isArray(o.material)?o.material:[o.material];
    const clones=mats.map(m=>{const c=m.clone();c.transparent=true;c.opacity=1;c.depthWrite=true;c.userData={...(c.userData||{}),baseOpacity:1};return c;});
    o.material=Array.isArray(o.material)?clones:clones[0];
    o.userData.occlusionPylon=g;fadeMeshes.push(o);
  });
  g.userData.fadeMeshes=fadeMeshes;g.userData.fade=1;g.userData.fadeTarget=1;
  pylonOccluders.push(g);
  arenaColliders.push({x,z,r:.78});
}
addPylon(-4.4,-3.65,.12); addPylon(4.55,-3.15,-.2); addPylon(-4.75,3.35,.18);

// pipes and rail fragments
for(const side of [-1,1]){
  const z=-5.55; const rail=new THREE.Group();rail.position.set(0,0,z);ENV.add(rail);
  rail.add(cyl(.055,.055,8.2,10,MAT.metal,[side*2.0,1.12,0],[0,0,Math.PI/2]));
  for(let x=-3.8;x<=3.8;x+=1.25) rail.add(cyl(.055,.055,1.1,10,MAT.metal,[x,.57,0]));
}
const pipeMat=matStandard(0x3f4140,.27,.62);
ENV.add(tube([new THREE.Vector3(-6.0,.28,1.2),new THREE.Vector3(-5.6,.5,.5),new THREE.Vector3(-5.2,.65,-.4),new THREE.Vector3(-5.0,.65,-2.5)],.16,pipeMat,40));
ENV.add(tube([new THREE.Vector3(5.8,.25,1.8),new THREE.Vector3(5.3,.45,.7),new THREE.Vector3(5.1,.62,-.7),new THREE.Vector3(5.4,.66,-2.7)],.13,pipeMat,40));

// Lava falls in the distance
for(const x of [-13,-7,9,15]){
  const mat=lavaMat.clone();mat.uniforms={uTime:{value:Math.random()*8},uIntensity:{value:1.2}};
  const fall=mesh(new THREE.PlaneGeometry(3+Math.random()*2,9+Math.random()*6,16,24),mat,[x,3,-17-Math.random()*8],[0,0,0],false,false);ENV.add(fall); fall.userData.lavaFall=true;
}

// Ash cloud points
const ashCount=950; const ashPos=new Float32Array(ashCount*3); const ashSpeed=new Float32Array(ashCount);
for(let i=0;i<ashCount;i++){ashPos[i*3]=(Math.random()-.5)*48;ashPos[i*3+1]=Math.random()*16-2;ashPos[i*3+2]=(Math.random()-.5)*48;ashSpeed[i]=.22+Math.random()*.75;}
const ashGeo=new THREE.BufferGeometry();ashGeo.setAttribute('position',new THREE.BufferAttribute(ashPos,3));
const ash=new THREE.Points(ashGeo,new THREE.PointsMaterial({color:0xb16b48,size:.025,transparent:true,opacity:.45,depthWrite:false,blending:THREE.AdditiveBlending}));ENV.add(ash);ash.userData.speed=ashSpeed;
const smokeTex=canvasTexture(128,128,(ctx,w,h)=>{const g=ctx.createRadialGradient(w/2,h/2,4,w/2,h/2,w/2);g.addColorStop(0,'rgba(92,67,57,.38)');g.addColorStop(.45,'rgba(52,38,34,.24)');g.addColorStop(1,'rgba(12,8,7,0)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);});
const smokeSprites=[];for(let i=0;i<34;i++){const sm=new THREE.Sprite(new THREE.SpriteMaterial({map:smokeTex,color:i%3?0x6f4a3c:0x3f302c,transparent:true,opacity:.16+Math.random()*.16,depthWrite:false}));const a=Math.random()*Math.PI*2,rr=9+Math.random()*22;sm.position.set(Math.cos(a)*rr,Math.random()*7-1,Math.sin(a)*rr);const sc=3+Math.random()*6;sm.scale.set(sc,sc*.72,1);sm.userData={rise:.08+Math.random()*.16,baseX:sm.position.x,phase:Math.random()*10};ENV.add(sm);smokeSprites.push(sm);}

// Ember field
const emberCount=280;const emberGeo=new THREE.SphereGeometry(.025,6,5);const emberMat=new THREE.MeshBasicMaterial({color:0xff8a32,toneMapped:false,transparent:true,opacity:.9});const embers=new THREE.InstancedMesh(emberGeo,emberMat,emberCount);const eM=new THREE.Matrix4();
for(let i=0;i<emberCount;i++){eM.makeTranslation((Math.random()-.5)*30,Math.random()*9-1,(Math.random()-.5)*30);eM.scale(new THREE.Vector3(.4+Math.random()*1.8,.4+Math.random()*1.8,.4+Math.random()*1.8));embers.setMatrixAt(i,eM);}ENV.add(embers);

// Sky dome
const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{uTime:{value:0}},vertexShader:`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 vP;uniform float uTime;float h(vec2 p){return fract(sin(dot(p,vec2(31.7,57.3)))*41758.13);}void main(){float y=normalize(vP).y;vec3 c=mix(vec3(.18,.018,.008),vec3(.012,.004,.004),smoothstep(-.1,.72,y));float q=h(floor(vP.xz*.11+uTime*.01));c+=vec3(.12,.025,.006)*smoothstep(.82,.98,q)*(1.-smoothstep(.1,.8,y));gl_FragColor=vec4(c,1.);}`});
ENV.add(mesh(new THREE.SphereGeometry(90,32,20),skyMat,[0,14,0],[0,0,0],false,false));

// v1.76: batch static arena details that already share an identical material.
// Baking each object's local matrix into a merged geometry preserves all
// positions, colours, materials, lighting and shadows while reducing draw calls.
// Dynamic pylons (which fade), changing platforms, lava and animated effects
// are intentionally excluded. Avoid mixing indexed and non-indexed geometries.
function batchStaticArenaDetails(group){
  const buckets=new Map();
  for(const o of group.children){
    if(!o.isMesh||!o.geometry||!o.material||Array.isArray(o.material)||o.userData?.lavaFall||o.userData?.occlusionPylon)continue;
    if(o===platform||o===platformTop||o===lava||o.material.isShaderMaterial||o.geometry.groups.length>1)continue;
    const attributeNames=Object.keys(o.geometry.attributes).sort().join(',');
    const key=[o.material.uuid,o.castShadow?1:0,o.receiveShadow?1:0,o.geometry.index?1:0,attributeNames].join('|');
    if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(o);
  }
  let combined=0,removed=0;
  for(const members of buckets.values()){
    if(members.length<3)continue;
    const geometries=[];
    for(const o of members){o.updateMatrix();geometries.push(o.geometry.clone().applyMatrix4(o.matrix));}
    const joined=mergeGeometries(geometries,false);
    for(const g of geometries)g.dispose();
    if(!joined)continue; // Some atypical attribute layouts cannot be merged.
    const original=members[0];
    const unified=new THREE.Mesh(joined,original.material);
    unified.castShadow=original.castShadow;unified.receiveShadow=original.receiveShadow;
    unified.name='Batched Static Arena Details';
    for(const o of members)group.remove(o);
    group.add(unified);removed+=members.length;combined++;
  }
  return {removed,combined};
}
const arenaBatchStats=batchStaticArenaDetails(ENV);
const fissureBatchStats=batchStaticArenaDetails(arenaFissures);
const staticBatchStats={removed:arenaBatchStats.removed+fissureBatchStats.removed,combined:arenaBatchStats.combined+fissureBatchStats.combined};

// The Death Star leaves no ground, lava, rock, structures or volcanic sky.
// This environment is a single persistent starfield (one Points draw call) with
// soft, low-opacity green nebula sprites. No per-frame particle allocation.
const destroyedPlanetSky=new THREE.Group(); scene.add(destroyedPlanetSky); destroyedPlanetSky.visible=false;
const starPositions=new Float32Array(1200*3);
for(let i=0;i<1200;i++){
  const u=((i*0.61803398875)%1)*2-1,theta=(i*2.399963229728653),r=72+(i%17)*1.6;
  const horizontal=Math.sqrt(Math.max(0,1-u*u));
  starPositions[i*3]=Math.cos(theta)*horizontal*r;
  starPositions[i*3+1]=u*r;
  starPositions[i*3+2]=Math.sin(theta)*horizontal*r;
}
const starGeometry=new THREE.BufferGeometry();starGeometry.setAttribute('position',new THREE.BufferAttribute(starPositions,3));
destroyedPlanetSky.add(new THREE.Points(starGeometry,new THREE.PointsMaterial({color:0xcce8d5,size:.18,sizeAttenuation:true,depthWrite:false,fog:false})));
const voidGlowTex=canvasTexture(128,128,(ctx,w,h)=>{
  const grad=ctx.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.5);
  grad.addColorStop(0,'rgba(74,255,120,.46)');grad.addColorStop(.24,'rgba(20,144,71,.20)');
  grad.addColorStop(.58,'rgba(10,80,42,.09)');grad.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
});
for(const [x,y,z,w,h,alpha] of [[-15,9,-38,47,32,.38],[26,-6,-55,62,44,.28],[-37,-13,14,40,27,.17]]){
  const haze=new THREE.Sprite(new THREE.SpriteMaterial({map:voidGlowTex,color:0x65ffaa,transparent:true,opacity:alpha,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:false,fog:false}));
  haze.position.set(x,y,z);haze.scale.set(w,h,1);destroyedPlanetSky.add(haze);
}
let deathStarVoidActive=false;
const normalPlanetBackground=scene.background,normalPlanetFog=scene.fog;
function setPlanetDestroyed(destroyed){
  deathStarVoidActive=!!destroyed;
  ENV.visible=!deathStarVoidActive;
  destroyedPlanetSky.visible=deathStarVoidActive;
  scene.background=deathStarVoidActive?new THREE.Color(0x000000):normalPlanetBackground;
  scene.fog=deathStarVoidActive?null:normalPlanetFog;
  if(deathStarVoidActive){
    lavaKey.intensity=0;lavaFill.intensity=0;
    game.cameraShake=Math.min(game.cameraShake,.08);
  }
}

// Lighting
scene.add(new THREE.HemisphereLight(0x6b4435,0x130706,.48));
const moon=new THREE.DirectionalLight(0x8c9fbd,.65);moon.position.set(7,13,9);moon.castShadow=true;moon.shadow.mapSize.set(4096,4096);moon.shadow.camera.left=-10;moon.shadow.camera.right=10;moon.shadow.camera.top=10;moon.shadow.camera.bottom=-10;scene.add(moon);
const lavaKey=new THREE.PointLight(0xff4918,10,28,1.3);lavaKey.position.set(0,1.3,-6);scene.add(lavaKey);
const lavaFill=new THREE.PointLight(0xff7a2a,7,22,1.6);lavaFill.position.set(-7,.2,4);scene.add(lavaFill);
const rim=new THREE.DirectionalLight(0xff6b2b,2.0);rim.position.set(-8,8,-12);scene.add(rim);

// ---------------------------------------------------------------------------
// Audio — synthesized hum / swing / clash / force
// ---------------------------------------------------------------------------
let audioCtx=null, humA=null, humB=null;
function ensureAudio(){
  try{
    audioCtx??=new (window.AudioContext||window.webkitAudioContext)();
    if(audioCtx.state==='suspended')audioCtx.resume();
    if(!humA){
      const makeHum=(freq,gain)=>{const o=audioCtx.createOscillator(),g=audioCtx.createGain(),f=audioCtx.createBiquadFilter();o.type='sawtooth';o.frequency.value=freq;f.type='lowpass';f.frequency.value=260;g.gain.value=gain;o.connect(f).connect(g).connect(audioCtx.destination);o.start();return {o,g};};
      humA=makeHum(74,.009);humB=makeHum(67,.007);
    }
  }catch{}
}
function sfx(type='clash',strength=1){
  try{
    ensureAudio();const t=audioCtx.currentTime,o=audioCtx.createOscillator(),g=audioCtx.createGain(),f=audioCtx.createBiquadFilter();
    const map={clash:[180,44,'square',850],swing:[120,58,'sawtooth',520],force:[82,31,'sine',320],hit:[105,38,'sawtooth',420],break:[260,70,'square',680]};
    const [f0,f1,wave,cut]=map[type]||map.clash;o.type=wave;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+.15);f.type='lowpass';f.frequency.value=cut;g.gain.setValueAtTime(.022*strength,t);g.gain.exponentialRampToValueAtTime(.0001,t+.18);o.connect(f).connect(g).connect(audioCtx.destination);o.start(t);o.stop(t+.2);
  }catch{}
}

// ---------------------------------------------------------------------------
// Fighters — articulated procedural rigs, layered clothing, detailed sabers
// ---------------------------------------------------------------------------
function makeGlowBlade(color){
  const g=new THREE.Group();
  const coreMat=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false});
  const glowMat=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.74,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
  const hazeMat=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.14,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
  const core=cyl(.027,.027,1.48,20,coreMat,[0,.87,0]);core.castShadow=false;
  const glow=cyl(.058,.058,1.50,20,glowMat,[0,.87,0]);glow.castShadow=false;
  const haze=cyl(.105,.105,1.54,20,hazeMat,[0,.87,0]);haze.castShadow=false;
  g.add(haze,glow,core);
  const base=new THREE.Object3D();base.position.set(0,.12,0);g.add(base);
  const tip=new THREE.Object3D();tip.position.set(0,1.63,0);g.add(tip);
  const light=new THREE.PointLight(color,4.1,3.8,2);light.position.set(0,.92,0);g.add(light);
  g.userData={coreMat,glowMat,hazeMat,core,glow,haze,base,tip,light,color};
  return g;
}
function setBladeColor(saber,color){const d=saber.userData;d.color=color;d.glowMat.color.setHex(color);d.hazeMat.color.setHex(color);d.light.color.setHex(color);if(d.trailMat)d.trailMat.color.setHex(color);}

function makeFaceDetail(group,skin,hairMat,beard=false,opts={}){
  const anakinStyle=opts.style==='anakin';
  const eyeMat=new THREE.MeshBasicMaterial({color:0x17130f});
  const sclera=matStandard(0xe2d7c8,.58,0);
  // eye sockets + eyes sit slightly inside the face instead of floating on it
  const socketMat=skin.clone(); socketMat.color.offsetHSL(0,-.02,-.035);
  const ls=sphere(.050,socketMat,[-.088,2.195,.248],14);ls.scale.set(1.18,.72,.55);group.add(ls);
  const rs=sphere(.050,socketMat,[.088,2.195,.248],14);rs.scale.set(1.18,.72,.55);group.add(rs);
  const le=sphere(.037,sclera,[-.085,2.196,.273],14);le.scale.set(1.2,.68,.55);group.add(le);
  const re=sphere(.037,sclera,[.085,2.196,.273],14);re.scale.set(1.2,.68,.55);group.add(re);
  group.add(sphere(.021,eyeMat,[-.085,2.196,.298],10));group.add(sphere(.021,eyeMat,[.085,2.196,.298],10));
  // brows, nose bridge / tip, cheek planes, jaw, chin and ears
  const browL=rbox(anakinStyle?.128:.145,.030,.030,.012,hairMat,[anakinStyle?-.082:-.087,anakinStyle?2.252:2.247,.275],[0,0,-.07]);group.add(browL);
  const browR=rbox(anakinStyle?.128:.145,.030,.030,.012,hairMat,[anakinStyle?.082:.087,anakinStyle?2.252:2.247,.275],[0,0,.07]);group.add(browR);
  const bridge=cyl(.036,.047,.135,14,skin,[0,2.165,.270],[Math.PI/2,0,0]);group.add(bridge);
  const noseTip=sphere(.058,skin,[0,2.112,.305],14);noseTip.scale.set(.9,.75,1.0);group.add(noseTip);
  for(const sx of [-1,1]){
    // Obi-Wan uses a much leaner cheek plane: higher cheekbones, less lateral volume.
    const cheekR=beard?.072:(anakinStyle?.064:.095);
    const cheek=sphere(cheekR,skin,[sx*(beard?.118:(anakinStyle?.112:.128)),beard?2.118:(anakinStyle?2.098:2.105),beard?.228:(anakinStyle?.220:.225)],18);
    cheek.scale.set(beard?.88:(anakinStyle?.78:1.2),beard?.52:(anakinStyle?.48:.72),beard?.52:(anakinStyle?.50:.68));group.add(cheek);
    const ear=sphere(beard?.064:(anakinStyle?.060:.068),skin,[sx*(beard?.278:(anakinStyle?.282:.292)),anakinStyle?2.178:2.175,-.005],16);ear.scale.set(.52,1.08,.70);group.add(ear);
  }
  const jaw=sphere(beard?.184:(anakinStyle?.168:.205),skin,[0,beard?2.048:(anakinStyle?2.046:2.055),.018],22);
  jaw.scale.set(beard?.91:(anakinStyle?.86:1.10),beard?.55:(anakinStyle?.45:.46),beard?.82:(anakinStyle?.76:.86));group.add(jaw);
  // Longer, narrower chin prevents the lower face reading as round.
  const chin=sphere(beard?.076:(anakinStyle?.074:.082),skin,[0,beard?1.982:(anakinStyle?1.988:1.994),.248],16);chin.scale.set(beard?.82:(anakinStyle?.88:1.0),beard?.82:(anakinStyle?.72:.65),beard?.66:(anakinStyle?.68:.70));group.add(chin);
  const lipMat=skin.clone();lipMat.color.offsetHSL(-.01,.06,-.08);
  group.add(rbox(beard?.112:.125,.018,.022,.009,lipMat,[0,2.055,.306]));
  if(beard){
    const beardMat=hairMat.clone();beardMat.roughness=.90;
    // Angular beard construction that follows the jaw instead of inflating the cheeks.
    const beardChin=ellipsoid(.118,.105,.074,beardMat,[0,1.992,.277],18);group.add(beardChin);
    const beardL=rbox(.070,.245,.050,.026,beardMat,[-.128,2.045,.235],[0,0,-.24]);group.add(beardL);
    const beardR=rbox(.070,.245,.050,.026,beardMat,[.128,2.045,.235],[0,0,.24]);group.add(beardR);
    group.add(rbox(.105,.105,.042,.025,beardMat,[0,2.018,.302]));
    group.add(rbox(.235,.050,.035,.022,beardMat,[0,2.079,.302]));
    // subtle moustache split for more facial structure
    group.add(rbox(.102,.030,.028,.018,beardMat,[-.055,2.094,.312],[0,0,-.08]));
    group.add(rbox(.102,.030,.028,.018,beardMat,[.055,2.094,.312],[0,0,.08]));
  }
}


function ellipsoid(rx,ry,rz,material,pos=[0,0,0],seg=22){
  const m=sphere(1,material,pos,seg);m.scale.set(rx,ry,rz);return m;
}
function taperedLimb(rt,rb,h,material,pos=[0,0,0],rot=[0,0,0],seg=18){
  return mesh(new THREE.CylinderGeometry(rt,rb,h,seg,1,false),material,pos,rot);
}
function addFinger(hand,skin,x,z,len=.105,spread=0){
  const f=taperedLimb(.020,.016,len,skin,[x,-.058,z],[0,0,spread],10);hand.add(f);return f;
}

function makeAscendantAura(color=0xff2248){
  const group=new THREE.Group();
  group.visible=false;
  group.userData={phase:Math.random()*Math.PI*2};
  const ringMat1=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.34,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false,side:THREE.DoubleSide});
  const ringMat2=ringMat1.clone(); ringMat2.opacity=.24;
  const ground=torus(.62,.055,ringMat1,[0,.08,0],[Math.PI/2,0,0],14,52);ground.castShadow=false;ground.receiveShadow=false;group.add(ground);
  const waist=torus(.42,.042,ringMat2,[0,1.03,0],[Math.PI/2,.3,0],12,44);waist.castShadow=false;waist.receiveShadow=false;group.add(waist);
  const sparks=[];
  for(let i=0;i<4;i++){
    const spr=new THREE.Sprite(new THREE.SpriteMaterial({map:auraSpriteTex,color,transparent:true,opacity:.20,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));
    spr.scale.set(.85,1.15,1);
    spr.center.set(.5,.5);
    group.add(spr);
    sparks.push(spr);
  }
  group.userData.parts={ground,waist,sparks};
  return group;
}
function setAscendantAuraActive(f,active,color){
  if(!f?.aura)return;
  f.aura.visible=!!active;
  f.aura.userData.active=!!active;
  if(color!=null){
    const hex=new THREE.Color(color);
    const parts=f.aura.userData.parts;
    parts.ground.material.color.copy(hex);
    parts.waist.material.color.copy(hex);
    for(const spr of parts.sparks)spr.material.color.copy(hex);
  }
}
function updateAscendantAura(f,active,now,dt,color){
  if(!f?.aura)return;
  setAscendantAuraActive(f,active,color);
  if(!active)return;
  const phase=(f.aura.userData.phase||0)+dt*1.85; f.aura.userData.phase=phase;
  const lift=.05*Math.sin(now*0.0042+phase*1.6);
  const pulse=.94+.10*Math.sin(now*0.007+phase*1.1);
  const parts=f.aura.userData.parts;
  parts.ground.position.y=.08+lift*.4;
  parts.ground.rotation.z=phase*.16;
  parts.ground.scale.setScalar(1.0+.045*Math.sin(now*0.006+phase));
  parts.ground.material.opacity=.28+.08*Math.sin(now*0.008+phase);
  parts.waist.position.y=1.02+lift;
  parts.waist.rotation.y=phase*1.65;
  parts.waist.rotation.z=.48*Math.sin(now*0.0025+phase*.5);
  parts.waist.scale.setScalar(pulse);
  parts.waist.material.opacity=.18+.08*Math.sin(now*0.0075+phase*.4);
  const radius=.52;
  parts.sparks.forEach((spr,i)=>{
    const a=phase*1.35+i*(Math.PI*2/parts.sparks.length);
    const y=.55+i*.22+.08*Math.sin(now*0.0045+a*1.7);
    spr.position.set(Math.cos(a)*radius,y,Math.sin(a)*radius);
    const sc=.64+.22*Math.sin(now*0.006+i*.7+phase);
    spr.scale.set(.75*sc,1.05*sc,1);
    spr.material.opacity=.12+.10*Math.sin(now*0.008+i*.6+phase);
  });
}

function makeFighter(cfg){
  const root=new THREE.Group();world.add(root);
  const body=new THREE.Group();root.add(body);
  const anakinStyle=cfg.hairStyle==='anakin';
  if(cfg.slimBody){ body.scale.set(.91,1.018,.95); }
  const robe=matStandard(cfg.robe,.66,.025),robe2=matStandard(cfg.robe2,.72,.02),leather=matStandard(cfg.leather||0x493328,.62,.06),skin=matStandard(cfg.skin,.69,.0),hairMat=matStandard(cfg.hair,.80,.01),boot=matStandard(0x171413,.38,.24);
  const torsoRig=new THREE.Group();torsoRig.position.y=1.43;body.add(torsoRig);
  const torso=rbox(.80,.78,.43,.09,robe,[0,0,0]);torsoRig.add(torso);
  // Anatomical torso volumes: ribcage, abdomen, clavicles and trapezius build depth behind the tunic.
  const rib=ellipsoid(.47,.40,.285,robe,[0,.09,0],28);torsoRig.add(rib);
  const upperChest=ellipsoid(.44,.22,.30,robe,[0,.27,.015],24);torsoRig.add(upperChest);
  const abdomen=ellipsoid(.355,.27,.255,robe2,[0,-.26,.005],24);torsoRig.add(abdomen);
  const sternum=rbox(.10,.45,.035,.018,robe2,[0,.03,.285]);torsoRig.add(sternum);
  const trapL=ellipsoid(.22,.115,.18,robe,[-.28,.36,-.01],20);trapL.rotation.z=-.25;torsoRig.add(trapL);
  const trapR=ellipsoid(.22,.115,.18,robe,[.28,.36,-.01],20);trapR.rotation.z=.25;torsoRig.add(trapR);
  const clavL=rbox(.34,.055,.055,.018,robe2,[-.18,.31,.255],[0,0,-.16]);torsoRig.add(clavL);
  const clavR=rbox(.34,.055,.055,.018,robe2,[.18,.31,.255],[0,0,.16]);torsoRig.add(clavR);
  torsoRig.add(rbox(.25,.86,.055,.025,robe2,[-.15,-.02,.245],[0,0,.035]));torsoRig.add(rbox(.25,.86,.055,.025,robe2,[.15,-.02,.245],[0,0,-.035]));
  torsoRig.add(rbox(.92,.12,.49,.04,leather,[0,-.40,0]));
  for(const sx of [-1,1]) torsoRig.add(rbox(.23,.17,.52,.06,leather,[sx*.46,.23,0],[0,0,sx*.10]));
  // layered tunic and harness detail
  torsoRig.add(rbox(.12,1.02,.05,.02,robe2,[0,-.08,.248]));
  torsoRig.add(rbox(.14,.86,.045,.02,robe2,[0,-.18,-.235]));
  torsoRig.add(rbox(.07,.92,.05,.02,leather,[-.15,-.06,.242],[0,0,.10]));
  torsoRig.add(rbox(.07,.92,.05,.02,leather,[.15,-.06,.242],[0,0,-.10]));
  torsoRig.add(rbox(.58,.06,.07,.025,leather,[0,.12,.235],[0,0,.58]));
  torsoRig.add(rbox(.58,.06,.07,.025,leather,[0,.12,.235],[0,0,-.58]));
  const skirtRig=new THREE.Group();skirtRig.position.y=.86;body.add(skirtRig);
  const pelvisCore=ellipsoid(.43,.24,.30,robe2,[0,.13,0],24);skirtRig.add(pelvisCore);
  const hipL=ellipsoid(.22,.20,.245,robe2,[.25,.10,0],20);skirtRig.add(hipL);
  const hipR=ellipsoid(.22,.20,.245,robe2,[-.25,.10,0],20);skirtRig.add(hipR);
  const skirt=mesh(new THREE.CylinderGeometry(.41,.55,.78,20),robe2,[0,0,0]);skirtRig.add(skirt);
  for(const sx of [-1,1]) skirtRig.add(rbox(.18,.67,.045,.02,leather,[sx*.18,-.02,.39],[0,0,sx*.025]));
  skirtRig.add(rbox(.14,.78,.035,.018,leather,[0,-.06,.39]));
  skirtRig.add(rbox(.16,.62,.03,.015,leather,[0,-.02,-.34]));
  const belt=cyl(.47,.47,.12,24,leather,[0,1.02,0]);body.add(belt);body.add(rbox(.16,.10,.05,.025,MAT.metal,[0,1.02,.47]));
  // belt pouches
  for(const sx of [-1,1])body.add(rbox(.18,.22,.11,.035,leather,[sx*.36,.95,.34],[0,sx*.18,0]));
  const neck=taperedLimb(.13,.15,.20,skin,[0,1.91,0],[0,0,0],18);body.add(neck);
  const neckBase=ellipsoid(.23,.10,.19,robe,[0,1.83,-.01],20);body.add(neckBase);
  // The face, hair and skull must detach together in execution animations.
  // Keep all their original body-local positions when moving to the head pivot.
  const headRig=new THREE.Group();headRig.position.y=2.17;body.add(headRig);
  const naturalHead=new THREE.Group();headRig.add(naturalHead);
  const headMeshStart=body.children.length;
  const head=sphere(.285,skin,[0,2.17,0],32);head.scale.set(cfg.beard?.94:(anakinStyle?.88:1),cfg.beard?1.015:(anakinStyle?1.015:.97),cfg.beard?.89:(anakinStyle?.86:.91));body.add(head);
  const cranium=ellipsoid(cfg.beard?.245:(anakinStyle?.242:.255),cfg.beard?.232:(anakinStyle?.235:.225),cfg.beard?.238:(anakinStyle?.228:.245),skin,[0,anakinStyle?2.275:2.27,-.02],28);body.add(cranium);
  const facePlane=ellipsoid(cfg.beard?.202:(anakinStyle?.188:.225),cfg.beard?.218:(anakinStyle?.218:.205),cfg.beard?.153:(anakinStyle?.145:.165),skin,[0,cfg.beard?2.125:(anakinStyle?2.122:2.13),.105],24);body.add(facePlane);
  let hair;
  if(anakinStyle){
    // Full, layered crown with visible volume above and behind the skull. The forehead stays open,
    // but the silhouette now reads as thick medium-length hair instead of a tiny cap.
    hair=ellipsoid(.292,.172,.252,hairMat,[0,2.375,-.035],32);body.add(hair);
    const backHair=ellipsoid(.278,.205,.185,hairMat,[0,2.292,-.155],28);body.add(backHair);
    const leftHair=ellipsoid(.115,.185,.105,hairMat,[-.205,2.285,-.045],22);leftHair.rotation.z=-.18;body.add(leftHair);
    const rightHair=ellipsoid(.115,.185,.105,hairMat,[.205,2.285,-.045],22);rightHair.rotation.z=.18;body.add(rightHair);
    body.add(rbox(.40,.165,.16,.055,hairMat,[0,2.285,-.19]));
    // Front swept locks: enough hairline coverage to avoid a balding look without hiding the face.
    body.add(rbox(.20,.075,.085,.030,hairMat,[-.075,2.330,.165],[0,0,-.16]));
    body.add(rbox(.17,.068,.078,.028,hairMat,[.095,2.325,.158],[0,0,.20]));
    body.add(rbox(.105,.235,.060,.030,hairMat,[-.195,2.245,.105],[0,0,-.14]));
    body.add(rbox(.105,.235,.060,.030,hairMat,[.195,2.245,.105],[0,0,.14]));
  } else {
    hair=sphere(.30,hairMat,[0,2.32,-.02],28);hair.scale.set(1.03,.40,.95);body.add(hair);
    body.add(rbox(.48,.28,.18,.08,hairMat,[0,2.23,-.20]));
  }
  makeFaceDetail(body,skin,hairMat,cfg.beard,{style: anakinStyle ? 'anakin' : ''});
  // All facial details were created at absolute body coordinates. Reparenting
  // under a head-centred pivot preserves those coordinates and enables one
  // complete detached model rather than an extra bald skull.
  for(const part of body.children.slice(headMeshStart)){
    body.remove(part);naturalHead.add(part);part.position.y-=headRig.position.y;
  }

  const leftLeg=new THREE.Group();leftLeg.position.set(.20,.90,0);body.add(leftLeg);
  leftLeg.add(ellipsoid(.155,.30,.17,robe2,[0,.04,0],20));
  leftLeg.add(taperedLimb(.135,.115,.48,robe2,[0,-.16,0],[0,0,0],18));
  const leftKnee=ellipsoid(.145,.115,.145,robe2,[0,-.40,.025],18);leftLeg.add(leftKnee);
  leftLeg.add(taperedLimb(.125,.095,.38,boot,[0,-.55,.01],[0,0,0],18));
  leftLeg.add(ellipsoid(.14,.20,.15,boot,[0,-.50,-.005],18));
  leftLeg.add(rbox(.24,.13,.46,.06,boot,[0,-.72,.13],[-.03,0,0]));
  leftLeg.add(rbox(.18,.08,.12,.02,leather,[0,-.18,.10],[0,0,.12]));leftLeg.add(rbox(.15,.18,.05,.015,leather,[0,-.50,.15]));
  const rightLeg=new THREE.Group();rightLeg.position.set(-.20,.90,0);body.add(rightLeg);
  rightLeg.add(ellipsoid(.155,.30,.17,robe2,[0,.04,0],20));
  rightLeg.add(taperedLimb(.135,.115,.48,robe2,[0,-.16,0],[0,0,0],18));
  const rightKnee=ellipsoid(.145,.115,.145,robe2,[0,-.40,.025],18);rightLeg.add(rightKnee);
  rightLeg.add(taperedLimb(.125,.095,.38,boot,[0,-.55,.01],[0,0,0],18));
  rightLeg.add(ellipsoid(.14,.20,.15,boot,[0,-.50,-.005],18));
  rightLeg.add(rbox(.24,.13,.46,.06,boot,[0,-.72,.13],[-.03,0,0]));
  rightLeg.add(rbox(.18,.08,.12,.02,leather,[0,-.18,.10],[0,0,.12]));rightLeg.add(rbox(.15,.18,.05,.015,leather,[0,-.50,.15]));

  // boot soles / toe caps for stronger foot silhouette
  leftLeg.add(rbox(.255,.055,.47,.035,boot,[0,-.79,.14]));leftLeg.add(ellipsoid(.13,.07,.16,boot,[0,-.72,.31],16));
  rightLeg.add(rbox(.255,.055,.47,.035,boot,[0,-.79,.14]));rightLeg.add(ellipsoid(.13,.07,.16,boot,[0,-.72,.31],16));

  // Articulated two-joint arms: shoulder -> forearm -> hand.
  const leftArm=new THREE.Group();leftArm.position.set(.48,1.72,0);leftArm.rotation.order='YXZ';body.add(leftArm);
  const leftDeltoid=ellipsoid(.165,.155,.175,robe2,[.01,-.045,0],20);leftArm.add(leftDeltoid);
  leftArm.add(rbox(.22,.10,.20,.03,leather,[.03,-.01,.02],[0,0,.12]));
  leftArm.add(ellipsoid(.125,.20,.125,robe2,[.015,-.18,.005],18));
  leftArm.add(taperedLimb(.112,.092,.31,robe2,[0,-.20,0],[0,0,0],16));
  const leftForearm=new THREE.Group();leftForearm.position.set(.015,-.36,.015);leftForearm.rotation.order='YXZ';leftArm.add(leftForearm);
  const leftElbow=ellipsoid(.108,.085,.11,robe2,[0,.01,0],16);leftForearm.add(leftElbow);
  leftForearm.add(taperedLimb(.102,.072,.32,robe2,[0,-.18,0],[0,0,0],16));
  leftForearm.add(ellipsoid(.105,.16,.115,robe2,[0,-.13,.005],16));
  leftForearm.add(rbox(.14,.22,.14,.03,leather,[.01,-.23,.02],[.12,0,.08]));
  const leftHand=new THREE.Group();leftHand.position.set(.02,-.39,.025);leftForearm.add(leftHand);
  leftHand.add(ellipsoid(.10,.085,.12,skin,[0,0,0],18));leftHand.add(rbox(.12,.045,.14,.018,leather,[0,.01,.04],[0,0,.12]));
  addFinger(leftHand,skin,-.055,.065,.095,.06);addFinger(leftHand,skin,-.020,.075,.108,.025);addFinger(leftHand,skin,.020,.075,.112,-.01);addFinger(leftHand,skin,.055,.065,.095,-.045);const lthumb=taperedLimb(.022,.016,.085,skin,[.095,-.005,.02],[0,0,-.75],10);leftHand.add(lthumb);

  const rightArm=new THREE.Group();rightArm.position.set(-.48,1.72,.01);rightArm.rotation.order='YXZ';body.add(rightArm);
  const rightDeltoid=ellipsoid(.168,.158,.178,robe2,[-.01,-.045,0],20);rightArm.add(rightDeltoid);
  rightArm.add(rbox(.22,.10,.20,.03,leather,[-.03,-.01,.02],[0,0,-.12]));
  rightArm.add(ellipsoid(.128,.205,.128,robe2,[-.015,-.18,.005],18));
  rightArm.add(taperedLimb(.114,.094,.315,robe2,[0,-.20,0],[0,0,0],16));
  const rightForearm=new THREE.Group();rightForearm.position.set(-.01,-.37,.02);rightForearm.rotation.order='YXZ';rightArm.add(rightForearm);
  const rightElbow=ellipsoid(.11,.087,.112,robe2,[0,.01,0],16);rightForearm.add(rightElbow);
  rightForearm.add(taperedLimb(.104,.074,.325,robe2,[0,-.18,0],[0,0,0],16));
  rightForearm.add(ellipsoid(.107,.165,.117,robe2,[0,-.13,.005],16));
  rightForearm.add(rbox(.14,.22,.14,.03,leather,[-.01,-.23,.02],[.12,0,-.08]));
  const rightHand=new THREE.Group();rightHand.position.set(-.015,-.40,.035);rightForearm.add(rightHand);
  rightHand.add(ellipsoid(.103,.088,.122,skin,[0,0,0],18));rightHand.add(rbox(.12,.045,.14,.018,leather,[0,.01,.04],[0,0,-.12]));
  addFinger(rightHand,skin,-.055,.065,.095,.06);addFinger(rightHand,skin,-.020,.075,.108,.025);addFinger(rightHand,skin,.020,.075,.112,-.01);addFinger(rightHand,skin,.055,.065,.095,-.045);const rthumb=taperedLimb(.022,.016,.085,skin,[-.095,-.005,.02],[0,0,.75],10);rightHand.add(rthumb);

  const saberPivot=new THREE.Group();saberPivot.position.set(0,-.39,.055);rightForearm.add(saberPivot);saberPivot.rotation.order='YXZ';
  const hilt=new THREE.Group();hilt.position.set(0,.08,0);saberPivot.add(hilt);
  hilt.add(cyl(.062,.075,.31,20,MAT.metal,[0,.01,0]));hilt.add(cyl(.096,.090,.058,20,MAT.metalDark,[0,-.17,0]));hilt.add(cyl(.078,.084,.045,20,MAT.metalDark,[0,.16,0]));
  for(let i=0;i<6;i++){const a=i/6*Math.PI*2;hilt.add(box(.018,.18,.026,MAT.metalDark,[Math.sin(a)*.068,-.01,Math.cos(a)*.068],[0,a,0]));}
  hilt.add(sphere(.025,new THREE.MeshBasicMaterial({color:0xff493e,toneMapped:false}),[.06,.075,.04],8));
  const saber=makeGlowBlade(cfg.saber);saber.position.set(0,-.06,0);saber.rotation.z=Math.PI;hilt.add(saber);saberPivot.rotation.set(.08,0,-.35);

  const markers={};
  for(const [k,p] of Object.entries({head:[0,2.17,0],chest:[0,1.47,0],pelvis:[0,.93,0]})){const m=new THREE.Object3D();m.position.set(...p);body.add(m);markers[k]=m;}
  const bindMarker=(name,parent,pos)=>{const m=new THREE.Object3D();m.position.set(...pos);parent.add(m);markers[name]=m;};
  bindMarker('leftHand',leftHand,[0,0,0]);bindMarker('rightHand',rightHand,[0,0,0]);
  bindMarker('leftArm',leftArm,[0,-.25,0]);bindMarker('rightArm',rightArm,[0,-.25,0]);
  bindMarker('leftLeg',leftLeg,[0,-.05,0]);bindMarker('rightLeg',rightLeg,[0,-.05,0]);

  const vader=new THREE.Group();vader.visible=false;body.add(vader);
  const vBlack=matStandard(0x07080a,.24,.72),vSoft=matStandard(0x101116,.48,.24);
  const helmet=sphere(.34,vBlack,[0,2.19,0],36);helmet.scale.set(1.03,1.12,1.02);vader.add(helmet);vader.add(rbox(.39,.33,.18,.045,vBlack,[0,2.06,.29],[.08,0,0]));
  vader.add(rbox(.18,.24,.08,.02,MAT.metalDark,[-.17,2.19,.27],[0,0,-.18]));vader.add(rbox(.18,.24,.08,.02,MAT.metalDark,[.17,2.19,.27],[0,0,.18]));vader.add(rbox(.12,.31,.06,.02,vBlack,[0,2.16,.33]));
  vader.add(box(.96,1.62,.045,vSoft,[0,1.28,-.30],[.045,0,0]));vader.add(rbox(.42,.34,.08,.025,vBlack,[0,1.44,.28]));
  vader.add(box(.055,.035,.02,new THREE.MeshBasicMaterial({color:0xff343a,toneMapped:false}),[-.09,1.48,.33]));vader.add(box(.055,.035,.02,new THREE.MeshBasicMaterial({color:0x5fd5ff,toneMapped:false}),[.09,1.48,.33]));

  const sith=new THREE.Group();sith.visible=false;body.add(sith);
  const sBlack=matStandard(0x09080d,.28,.52),sRed=matStandard(0x310913,.42,.16,{emissive:0x260006,emissiveIntensity:.28});
  const hood=torus(.34,.085,sBlack,[0,2.25,-.02],[Math.PI/2,0,0],16,52);hood.scale.set(1,1.08,.82);sith.add(hood);sith.add(box(.92,1.45,.035,sBlack,[0,1.28,-.29],[.04,0,0]));sith.add(rbox(.18,.50,.08,.03,sRed,[-.34,1.36,.23]));sith.add(rbox(.18,.50,.08,.03,sRed,[.34,1.36,.23]));
  const eyes=new THREE.MeshBasicMaterial({color:0xff5b36,toneMapped:false});sith.add(sphere(.024,eyes,[-.085,2.19,.27],9));sith.add(sphere(.024,eyes,[.085,2.19,.27],9));
  // Vader's helmet/mask and Kenobi's hood/eyes are head pieces too, but their
  // cape and torso armour remain on the body after decapitation.
  const vaderHead=new THREE.Group(),sithHead=new THREE.Group();headRig.add(vaderHead,sithHead);
  for(const part of vader.children.slice(0,5)){
    vader.remove(part);vaderHead.add(part);part.position.y-=headRig.position.y;
  }
  for(const part of [sith.children[0],...sith.children.slice(-2)]){
    sith.remove(part);sithHead.add(part);part.position.y-=headRig.position.y;
  }
  vaderHead.visible=false;sithHead.visible=false;

  const aura=(typeof makeAscendantAura==='function'?makeAscendantAura(cfg.beard?0xff2458:0xff183b):new THREE.Group());root.add(aura);
  const fighter={root,body,torsoRig,skirtRig,torso,skirt,head:headRig,headMesh:head,headRig,naturalHead,vaderHead,sithHead,leftArm,rightArm,leftForearm,rightForearm,leftHand,rightHand,leftLeg,rightLeg,hair,saberPivot,hilt,saber,markers,vader,sith,aura,robe,robe2,leather,skin,cfg};
  fighter.state={hands:{leftHand:true,rightHand:true},limbs:{leftArm:true,rightArm:true,leftLeg:true,rightLeg:true},saberHand:'right',forceSaberDropped:false,forceSaberEngaged:false,forceSaberReturning:false,attackDisabled:false,guardDisabled:false,limp:0};
  fighter.limbHp={leftArm:28,rightArm:32,leftLeg:34,rightLeg:34};fighter.reactionUntil=0;fighter.specialDefenseUntil=0;fighter.saberInFlight=false;fighter.forceSaberWakeAt=0;fighter.forceSaberSpecialUntil=0;fighter.forceSaberBlend=0;fighter.forceSaberSpin=0;
  fighter.motion={stride:0,breath:0};
  fighter.physics={velocity:new THREE.Vector3(),mass:cfg.mass||82,baseMass:cfg.mass||82,radius:.53,balance:1,groundDrag:7.2,accel:15,maxSpeed:2.55};
  fighter.tabs={tiltX:0,tiltZ:0,velX:0,velZ:0,kickX:0,kickZ:0,wobbleSeed:Math.random()*20,impact:0,lastFall:0,limbKick:0,jointOffsets:new Map()};
  fighter.ragdoll={active:false,phase:'none',pivot:null,velocity:new THREE.Vector3(),angular:new THREE.Vector3(),jointVels:[],downJointTargets:[],side:1,bounces:0,recoverAt:0,recoverDelay:1350,downY:-.72,impactSpeed:0,strictLine:false,lineDir:new THREE.Vector3(),settleYaw:0,bounceElasticity:.18,limbDrag:.975,getupStart:0,getupDuration:0,getupVariant:0,escapeBufferedUntil:0,queuedAction:null,evasive:false,escapeStart:null,escapeEnd:null,groundHits:0,groundProtectedUntil:0,lavaFall:false,lavaImpact:false};
  return fighter;
}
const anakin=makeFighter({name:'Anakin',mass:84,robe:0x3b3029,robe2:0x1f1b19,leather:0x4b3024,hair:0x4a3022,skin:0xc89878,saber:0x42bfff,hairStyle:'anakin',slimBody:true});
const obiwan=makeFighter({name:'Obi-Wan',mass:80,robe:0xcbbda6,robe2:0x81684f,leather:0x6d4b32,hair:0x8d6444,skin:0xca9e82,saber:0x68c8ff,beard:true});

function makeSaberTrail(f,color){
  const n=12,pos=new Float32Array(n*2*3),idx=[];for(let i=0;i<n-1;i++){const a=i*2,b=a+1,c=a+2,d=a+3;idx.push(a,b,c,b,d,c);}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setIndex(idx);const mat=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.12,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});const m=new THREE.Mesh(geo,mat);m.frustumCulled=false;scene.add(m);const hist=Array.from({length:n},()=>({base:new THREE.Vector3(),tip:new THREE.Vector3()}));saberSegment(f,hist[0].base,hist[0].tip);for(let i=1;i<n;i++){hist[i].base.copy(hist[0].base);hist[i].tip.copy(hist[0].tip);}f.saber.userData.trailMat=mat;return{mesh:m,geo,hist,f};
}
const trails=[makeSaberTrail(anakin,0x42bfff),makeSaberTrail(obiwan,0x68c8ff)];
function saberHandAvailable(f){
  const side=f.state?.saberHand||'right',hand=side==='left'?'leftHand':'rightHand',arm=side==='left'?'leftArm':'rightArm';
  return (side==='force'?!f.state.forceSaberDropped:(f.state?.hands?.[hand]!==false&&f.state?.limbs?.[arm]!==false))&&!f.state?.attackDisabled;
}
function syncSaberVisual(f){
  const visible=!!saberHandAvailable(f)&&!f.saberInFlight&&(f.state.saberHand!=='force'||!!f.state.forceSaberEngaged||!!f.state.forceSaberReturning),d=f.saber.userData;
  // A spent Force saber falls and its BLADE goes dark, but the hilt remains visible.
  f.saberPivot.visible=(f.state.saberHand==='force'&&!f.saberInFlight)||visible;f.hilt.visible=f.saberPivot.visible;f.saber.visible=visible;
  if(d.core)d.core.visible=visible;if(d.glow)d.glow.visible=visible;if(d.haze)d.haze.visible=visible;if(d.light)d.light.visible=visible;
  const t=trails.find(x=>x.f===f);if(t)t.mesh.visible=visible;
  return visible;
}
function beginSaberFlight(f){f.saberInFlight=true;syncSaberVisual(f);}
function endSaberFlight(f){f.saberInFlight=false;syncSaberVisual(f);}
function updateTrails(){for(const t of trails){syncHeadVisual(t.f);
  const visible=syncSaberVisual(t.f),base=new THREE.Vector3(),tip=new THREE.Vector3();saberSegment(t.f,base,tip);
  if(!visible){for(const h of t.hist){h.base.copy(base);h.tip.copy(tip);}continue;}
  for(let i=t.hist.length-1;i>0;i--){t.hist[i].base.lerp(t.hist[i-1].base,.62);t.hist[i].tip.lerp(t.hist[i-1].tip,.62);}t.hist[0].base.copy(base);t.hist[0].tip.copy(tip);const a=t.geo.attributes.position.array;let k=0;for(const h of t.hist){a[k++]=h.base.x;a[k++]=h.base.y;a[k++]=h.base.z;a[k++]=h.tip.x;a[k++]=h.tip.y;a[k++]=h.tip.z;}t.geo.attributes.position.needsUpdate=true;
}}

// ---------------------------------------------------------------------------
// Geometry collision, hit zones, particles and dismemberment
// ---------------------------------------------------------------------------
const V3A=new THREE.Vector3(),V3B=new THREE.Vector3(),V3C=new THREE.Vector3(),V3D=new THREE.Vector3(),V3E=new THREE.Vector3(),V3F=new THREE.Vector3();
const FX=[];const DEBRIS=[];
function worldPoint(obj,target=new THREE.Vector3()){obj.getWorldPosition(target);return target;}
function saberSegment(f,a=new THREE.Vector3(),b=new THREE.Vector3()){f.saber.userData.base.getWorldPosition(a);f.saber.userData.tip.getWorldPosition(b);return[a,b];}
function pointSegmentDistance(a,b,p){const ab=V3F.copy(b).sub(a),d=ab.lengthSq();const t=d?clamp(V3E.copy(p).sub(a).dot(ab)/d,0,1):0;return V3D.copy(a).addScaledVector(ab,t).distanceTo(p);}
function segmentSegmentInfo(p1,q1,p2,q2){
  const d1=new THREE.Vector3().subVectors(q1,p1),d2=new THREE.Vector3().subVectors(q2,p2),r=new THREE.Vector3().subVectors(p1,p2);const a=d1.dot(d1),e=d2.dot(d2),f=d2.dot(r);let s=0,t=0;
  if(a<=1e-7&&e<=1e-7)return{distance:p1.distanceTo(p2),point:p1.clone().lerp(p2,.5)};
  if(a<=1e-7){t=clamp(f/e,0,1);}else{const c=d1.dot(r);if(e<=1e-7)s=clamp(-c/a,0,1);else{const b=d1.dot(d2),den=a*e-b*b;if(Math.abs(den)>1e-7)s=clamp((b*f-c*e)/den,0,1);let tn=(b*s+f)/e;if(tn<0){t=0;s=clamp(-c/a,0,1);}else if(tn>1){t=1;s=clamp((b-c)/a,0,1);}else t=tn;}}
  const pa=p1.clone().addScaledVector(d1,s),pb=p2.clone().addScaledVector(d2,t);return{distance:pa.distanceTo(pb),point:pa.lerp(pb,.5),s,t};
}
function bladeHitOnSegment(a,b,target){
  const zones=[['leftHand',.205],['rightHand',.205],['head',.32],['leftArm',.275],['rightArm',.275],['chest',.49],['pelvis',.39],['leftLeg',.295],['rightLeg',.295]];
  const line=new THREE.Line3(a,b),center=new THREE.Vector3(),closest=new THREE.Vector3();let best=999,part='chest',pt=new THREE.Vector3();
  for(const[z,r]of zones){if(target.state.hands?.[z]===false||target.state.limbs?.[z]===false)continue;target.markers[z].getWorldPosition(center);line.closestPointToPoint(center,true,closest);const d=closest.distanceTo(center)-r;if(d<best){best=d;part=z;pt.copy(closest);}}
  return{hit:best<.085,part,point:pt,distance:best};
}
function bladeHit(attacker,target){const a=new THREE.Vector3(),b=new THREE.Vector3();saberSegment(attacker,a,b);return bladeHitOnSegment(a,b,target);}
function sweptBladeHit(prevA,prevB,currA,currB,target){
  let best={hit:false,part:'chest',point:new THREE.Vector3(),distance:999};const a=new THREE.Vector3(),b=new THREE.Vector3();
  for(let i=0;i<=6;i++){const t=i/6;a.lerpVectors(prevA,currA,t);b.lerpVectors(prevB,currB,t);const h=bladeHitOnSegment(a,b,target);if(h.distance<best.distance)best=h;if(h.hit)return h;}
  const tip=bladeHitOnSegment(prevB,currB,target);if(tip.distance<best.distance)best=tip;if(tip.hit)return tip;const base=bladeHitOnSegment(prevA,currA,target);if(base.distance<best.distance)best=base;return best;
}
function sweptClashInfo(pa0,pb0,pa1,pb1,ea0,eb0,ea1,eb1){
  let best={distance:999,point:new THREE.Vector3()};const a0=new THREE.Vector3(),a1=new THREE.Vector3(),b0=new THREE.Vector3(),b1=new THREE.Vector3();
  for(let i=0;i<=5;i++){const t=i/5;a0.lerpVectors(pa0,pa1,t);a1.lerpVectors(pb0,pb1,t);b0.lerpVectors(ea0,ea1,t);b1.lerpVectors(eb0,eb1,t);const c=segmentSegmentInfo(a0,a1,b0,b1);if(c.distance<best.distance)best=c;}return best;
}
function sparkBurst(pos,color=0xeafaff,count=22,power=1){
  // v1.62: one GPU Points batch per burst instead of one mesh/material/geometry per spark.
  // This removes hundreds of draw calls during Death Star / Eclipse impacts while preserving the visible shower.
  const fps=typeof net!=='undefined'&&net.renderFps>0?net.renderFps:60,heavy=typeof game!=='undefined'&&performance.now()<(game.cinematicPerfUntil||0);
  const fpsBudget=fps<34?.42:(fps<46?.62:(fps<56?.82:1)),heavyBudget=heavy?.82:1;
  count=Math.max(5,Math.min(120,Math.round(count*fpsBudget*heavyBudget)));
  const positions=new Float32Array(count*3),velocities=new Float32Array(count*3);
  for(let i=0,j=0;i<count;i++,j+=3){positions[j]=pos.x;positions[j+1]=pos.y;positions[j+2]=pos.z;velocities[j]=(Math.random()-.5)*3.1*power;velocities[j+1]=(Math.random()*2.7+.15)*power;velocities[j+2]=(Math.random()-.5)*3.1*power;}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(positions,3));
  const mat=new THREE.PointsMaterial({color,size:.035+Math.min(2.5,power)*.009,transparent:true,opacity:1,depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true,toneMapped:false});
  const pts=new THREE.Points(geo,mat);pts.frustumCulled=false;world.add(pts);FX.push({type:'sparkPoints',mesh:pts,velocities,life:.58,max:.58,particleCount:count});
}
function bloodBurst(pos,count=13,power=1){for(let i=0;i<count;i++){const m=sphere(.015+Math.random()*.025,MAT.blood.clone(),pos.clone(),7);world.add(m);FX.push({type:'blood',mesh:m,vel:new THREE.Vector3((Math.random()-.5)*2.0,Math.random()*2.25+.1,(Math.random()-.5)*2.0).multiplyScalar(power),life:.32+Math.random()*.45,max:.77});}}
function flashLight(pos,color=0xffffff,intensity=10){const l=new THREE.PointLight(color,intensity,4.5,2);l.position.copy(pos);scene.add(l);FX.push({type:'light',mesh:l,life:.08,max:.08});}
const FORCE_RING_GEO=new THREE.TorusGeometry(.25,.018,8,36);
function forceRing(pos,color=0x86ddff){const mat=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.65,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});const m=new THREE.Mesh(FORCE_RING_GEO,mat);m.position.copy(pos);m.rotation.x=Math.PI/2;m.castShadow=false;m.receiveShadow=false;world.add(m);m.scale.setScalar(.2);FX.push({type:'ring',mesh:m,life:.42,max:.42,sharedGeometry:true});}
function forceShockwave(pos,color=0x86ddff,power=1){
  forceRing(pos.clone(),color);later(()=>forceRing(pos.clone().add(new THREE.Vector3(0,.08,0)),color),70);later(()=>forceRing(pos.clone().add(new THREE.Vector3(0,.16,0)),color),140);
  sparkBurst(pos.clone().add(new THREE.Vector3(0,.2,0)),color,Math.round(16*power),.42*power);flashLight(pos.clone().add(new THREE.Vector3(0,.7,0)),color,12*power);game.cameraShake=Math.max(game.cameraShake,.16*power);
}
function updateFX(dt){for(let i=FX.length-1;i>=0;i--){const f=FX[i];f.life-=dt;if(f.type==='sparkPoints'){const attr=f.mesh.geometry.attributes.position,a=attr.array,v=f.velocities;for(let j=0;j<a.length;j+=3){v[j+1]-=5.6*dt;a[j]+=v[j]*dt;a[j+1]+=v[j+1]*dt;a[j+2]+=v[j+2]*dt;}attr.needsUpdate=true;f.mesh.material.opacity=Math.max(0,f.life/f.max);}else if(f.type==='spark'||f.type==='blood'){f.vel.y-=5.6*dt;f.mesh.position.addScaledVector(f.vel,dt);f.mesh.material.opacity=Math.max(0,f.life/f.max);}else if(f.type==='ring'){const t=1-f.life/f.max;f.mesh.scale.setScalar(.2+t*7);f.mesh.material.opacity=(1-t)*.65;}else if(f.type==='light'){f.mesh.intensity*=.55;}if(f.life<=0){f.mesh.parent?.remove(f.mesh);if(!f.sharedGeometry)f.mesh.geometry?.dispose?.();if(f.mesh.material&&!Array.isArray(f.mesh.material))f.mesh.material.dispose?.();FX.splice(i,1);}}}
function cloneDetached(group,point){group.updateWorldMatrix(true,false);const c=group.clone(true);c.position.copy(group.getWorldPosition(new THREE.Vector3()));c.quaternion.copy(group.getWorldQuaternion(new THREE.Quaternion()));c.scale.copy(group.getWorldScale(new THREE.Vector3()));scene.add(c);DEBRIS.push({mesh:c,vel:new THREE.Vector3((Math.random()-.5)*2.5,1.7+Math.random()*1.6,(Math.random()-.5)*2.5),spin:new THREE.Vector3(Math.random()*4,Math.random()*5,Math.random()*4),radius:.14});bloodBurst(point,20,1.15);}
function updateDebris(dt){for(const d of DEBRIS){d.vel.y-=5.2*dt;d.mesh.position.addScaledVector(d.vel,dt);d.mesh.rotation.x+=d.spin.x*dt;d.mesh.rotation.y+=d.spin.y*dt;d.mesh.rotation.z+=d.spin.z*dt;if(d.mesh.position.y<d.radius){d.mesh.position.y=d.radius;d.vel.y=Math.abs(d.vel.y)*.20;d.vel.x*=.86;d.vel.z*=.86;d.spin.multiplyScalar(.92);}d.vel.multiplyScalar(Math.pow(.988,dt*60));}}

const RAGDOLL_PIVOT_HEIGHT=1.02;
function ensureRagdollPivot(f){
  const r=f.ragdoll;if(r.pivot)return r.pivot;
  const pivot=new THREE.Group();pivot.position.set(0,RAGDOLL_PIVOT_HEIGHT,0);pivot.rotation.order='YXZ';f.root.add(pivot);pivot.add(f.body);f.body.position.set(0,-RAGDOLL_PIVOT_HEIGHT,0);r.pivot=pivot;return pivot;
}
function restoreRagdollRig(f){
  const r=f.ragdoll;if(r.pivot){f.root.add(f.body);f.body.position.set(0,0,0);f.body.rotation.set(0,0,0);r.pivot.parent?.remove(r.pivot);r.pivot=null;}
  f.root.position.y=0;f.root.rotation.x=0;f.root.rotation.z=0;
  for(const n of [f.leftArm,f.rightArm,f.leftForearm,f.rightForearm,f.leftLeg,f.rightLeg]){if(n)n.rotation.set(0,0,0);}
  r.active=false;r.phase='none';r.velocity.set(0,0,0);r.angular.set(0,0,0);r.jointVels=[];r.downJointTargets=[];r.bounces=0;r.strictLine=false;r.backFall=false;r.forcePushFall=null;r.lavaFall=false;r.lavaImpact=false;r.mustafarRollAt=0;r.mustafarRollFrom=null;r.mustafarRollTo=null;r.lineDir.set(0,0,0);r.settleYaw=0;r.getupStart=0;r.getupDuration=0;r.getupStartY=0;r.getupPose0=null;r.escapeBufferedUntil=0;r.queuedAction=null;r.evasive=false;r.escapeStart=null;r.escapeEnd=null;r.groundHits=0;if(f.physics){f.physics.velocity.set(0,0,0);f.physics.balance=.62;}if(f.tabs){f.tabs.tiltX=f.tabs.tiltZ=f.tabs.velX=f.tabs.velZ=f.tabs.kickX=f.tabs.kickZ=0;f.tabs.impact=0;f.tabs.jointOffsets?.clear?.();}
}
function forceEndRagdoll(f){if(f.ragdoll?.active||f.ragdoll?.pivot){anime.remove(f.ragdoll?.pivot?.rotation);anime.remove(f.root.position);restoreRagdollRig(f);}}
function beginRagdoll(f,impulse,opts={}){
  if(isAscendantSpecialEvaded(f)&&!opts.allowExecution)return;
  const now=performance.now(),r=f.ragdoll;if(game.execution&&!opts.allowExecution)return;if(f===anakin&&game.forceLeapActive)cancelForceLeap(false);
  if(game.assaultActive&&((game.assaultOwner==='player'&&f===anakin)||(game.assaultOwner==='enemy'&&f===obiwan))){
    game.assaultActive=false;game.assaultOwner=null;game.assaultTarget=null;game.assaultToken++;endCinematicCameraLock();
  }
  cancelAnimations(f);if(f.physics)f.physics.velocity.set(0,0,0);
  if(f===anakin){game.playerMove=null;game.playerActiveStart=game.playerActiveEnd=0;game.guard=false;game.playerStaggerUntil=now+1650;}
  else{stopRemoteManualSaber(true);game.enemyMove=null;game.enemyActiveStart=game.enemyActiveEnd=0;game.enemyGuard=false;game.enemyBusyUntil=now+1650;game.enemyStaggerUntil=now+1650;}
  const pivot=ensureRagdollPivot(f);
  if(!r.active){pivot.rotation.set(0,0,0);r.side=Math.random()<.5?-1:1;r.bounces=0;}
  r.active=true;r.phase='air';r.mustafarRollAt=0;r.mustafarRollFrom=null;r.mustafarRollTo=null;r.escapeBufferedUntil=0;r.queuedAction=null;r.evasive=false;r.escapeStart=null;r.escapeEnd=null;r.groundHits=0;r.groundProtectedUntil=0;r.velocity.copy(impulse);r.strictLine=!!opts.strictLine;r.backFall=!!opts.backFall;r.forcePushFall=null;
  r.bounceElasticity=.13+Math.random()*.13;
  r.limbDrag=.963+Math.random()*.020;
  r.settleYaw=(Math.random()-.5)*.34;
  r.getupVariant=Math.random()<.5?0:1;
  if(r.strictLine){
    r.lineDir.copy(opts.lineDir||impulse).setY(0);if(r.lineDir.lengthSq()<.0001)r.lineDir.set(0,0,1);r.lineDir.normalize();
    const horizontal=Math.max(0,new THREE.Vector2(r.velocity.x,r.velocity.z).length());r.velocity.x=r.lineDir.x*horizontal;r.velocity.z=r.lineDir.z*horizontal;
    // Perfect-parry knockdowns are intentionally clean: no yaw/roll, only a backward pitch.
    // The victim is faced toward the parrier before launch, so negative local X tips the body over its heels.
    if(r.backFall){
      r.side=1;r.settleYaw=0;r.bounceElasticity=.10;
      if(opts.forcePush){
        // World-space push momentum must translate into LOCAL body rotation.
        // A push from the front flips the victim backwards; from behind it
        // pitches them forward, while a side hit rolls them across a shoulder.
        const yaw=f.root.rotation.y,forwardX=Math.sin(yaw),forwardZ=Math.cos(yaw);
        const towardFront=r.lineDir.x*forwardX+r.lineDir.z*forwardZ;
        const towardRight=r.lineDir.x*forwardZ-r.lineDir.z*forwardX;
        r.forcePushFall={pitch:clamp(towardFront*1.46,-1.46,1.46),roll:clamp(-towardRight*1.42,-1.42,1.42)};
        r.angular.set(towardFront*2.65,0,-towardRight*2.55);
      }else r.angular.set(-2.65,0,0);
    }
    else r.angular.set(r.side*(1.05+Math.random()*1.00),(Math.random()-.5)*.20,(Math.random()-.5)*.42);
  }else{
    r.lineDir.set(0,0,0);
    const spinScale=.72+Math.random()*.72;
    r.angular.set((Math.random()-.5)*4.2*spinScale,(Math.random()-.5)*3.5*spinScale,r.side*(2.2+Math.random()*3.4));
    // Tiny launch variation makes repeated Force impacts feel organic without changing intent.
    const hs=Math.hypot(r.velocity.x,r.velocity.z);if(hs>.05){const yaw=(Math.random()-.5)*.16,cs=Math.cos(yaw),sn=Math.sin(yaw),x=r.velocity.x,z=r.velocity.z;r.velocity.x=(x*cs-z*sn);r.velocity.z=(x*sn+z*cs);}
    r.velocity.y*=.88+Math.random()*.24;
  }
  r.recoverDelay=opts.allowExecution?(opts.recoverDelay??1150):Math.max(280,(opts.recoverDelay??1150)*RAGDOLL_RECOVERY_SPEED+(Math.random()-.5)*100);r.downY=opts.downY??-.72;r.impactSpeed=0;
  const joints=[f.leftArm,f.rightArm,f.leftForearm,f.rightForearm,f.leftLeg,f.rightLeg].filter(Boolean);
  r.jointVels=joints.map((node,i)=>({node,vx:(Math.random()-.5)*(i<4?7.0:5.0),vy:(Math.random()-.5)*(i<4?4.2:2.8),vz:(Math.random()-.5)*(i<4?7.2:4.8)}));
  r.downJointTargets=[];
  f.root.position.y=Math.max(f.root.position.y,.04);game.cameraShake=Math.max(game.cameraShake,opts.shake??.16);
}
function settleRagdoll(f,now){
  const r=f.ragdoll;r.phase='down';r.velocity.set(0,0,0);r.recoverAt=now+r.recoverDelay;r.impactSpeed=Math.max(r.impactSpeed,0);
  if(r.backFall){
    // A parried fighter lands on the back, not on a random shoulder.
    r.targetX=r.forcePushFall?.pitch??-1.46;r.targetZ=r.forcePushFall?.roll??0;r.settleYaw=0;
    const targets=[
      [-.34,0,-.30],[-.34,0,.30],[-.48,0,-.18],[-.48,0,.18],[.24,0,-.08],[.24,0,.08]
    ];
    r.downJointTargets=r.jointVels.map((j,i)=>({node:j.node,x:targets[i]?.[0]??0,y:targets[i]?.[1]??0,z:targets[i]?.[2]??0}));
  }else{
    // Ordinary Force impacts retain varied side/back-biased landings.
    r.targetX=(Math.random()-.5)*.38;r.targetZ=r.side*(1.16+Math.random()*.36);r.settleYaw+=(Math.random()-.5)*.22;
    r.downJointTargets=r.jointVels.map((j,i)=>({node:j.node,x:clamp((Math.random()-.5)*(i<4?1.35:.82),-1.0,1.0),y:clamp((Math.random()-.5)*.52,-.42,.42),z:clamp((Math.random()-.5)*(i<4?1.20:.62),-.95,.95)}));
  }
  sparkBurst(f.root.position.clone().setY(.08),0xd37b4a,12,.42);game.cameraShake=Math.max(game.cameraShake,.15+Math.min(.10,r.impactSpeed*.012));sfx('break',.55);
}

function bufferRecoveryAction(f,action){
  if(!f?.ragdoll?.active||!['q','e','x','f','guard','dodge'].includes(action))return false;
  if(f.ragdoll.lavaFall||game.execution||game.over)return false;
  // One action at a time, replacing the earlier input rather than stacking a
  // multi-hit combo that would run without the player seeing it.
  f.ragdoll.queuedAction=action;
  return true;
}
// A knocked-down player can request a single evasive get-up. During flight,
// Shift is buffered, then the host resolves it on landing. The defender pays
// stamina and receives a short dodge window; the attacker retains one ground hit.
const GROUND_ESCAPE_COST=15;
function requestGroundRecovery(f,now=performance.now()){
  const r=f?.ragdoll;
  if(!r?.active||r.lavaFall||game.execution||game.over||game.assaultActive)return false;
  const isEnemy=f===obiwan,stamina=isEnemy?game.enemyStamina:game.stamina;
  if(r.evasive||stamina<GROUND_ESCAPE_COST)return false;
  if(r.phase==='getup'){bufferRecoveryAction(f,'dodge');return true;}
  if(r.phase==='air'){
    r.escapeBufferedUntil=now+1850;
    return true;
  }
  if(r.phase!=='down')return false;
  if(isEnemy){game.enemyStamina-=GROUND_ESCAPE_COST;game.enemyInvuln=Math.max(game.enemyInvuln,now+500);net.remoteCooldowns.dodge=Math.max(net.remoteCooldowns.dodge,now+620);}
  else{game.stamina-=GROUND_ESCAPE_COST;game.playerInvuln=Math.max(game.playerInvuln,now+500);game.dodgeCooldown=Math.max(game.dodgeCooldown,now+620);}
  r.escapeBufferedUntil=0;
  startGetUp(f,now,true);
  return true;
}
function groundTargetable(f){
  return !!(f?.ragdoll?.active&&!f.ragdoll.lavaFall&&
    (f.ragdoll.phase==='down'||f.ragdoll.phase==='getup'));
}
function groundFollowupAvailable(target,now=performance.now()){
  return groundTargetable(target)&&!target.ragdoll.evasive&&
    (target.ragdoll.groundHits||0)<1&&now>=(target.ragdoll.groundProtectedUntil||0);
}
function consumeGroundFollowup(target,now=performance.now()){
  if(!groundFollowupAvailable(target,now))return false;
  const r=target.ragdoll;
  r.groundHits=1;
  r.escapeBufferedUntil=0;
  // A follow-up is the end of this knockdown combo, never another launch.
  if(r.phase==='down'){r.recoverAt=Math.min(r.recoverAt,now+85);}
  r.groundProtectedUntil=now+1050;
  return true;
}
function groundedSpecialFollowup(isEnemy,kind='x'){
  const attacker=isEnemy?obiwan:anakin,target=isEnemy?anakin:obiwan;
  if(!target.ragdoll?.active)return false;
  const now=performance.now();
  if(game.execution||game.over||game.assaultActive||attacker.ragdoll.active)return true;
  const ascended=isEnemy?game.enemyAscended:game.playerAscended;
  const maxRange=kind==='push'||kind==='q'||kind==='e'?6.0:3.25;
  const dx=target.root.position.x-attacker.root.position.x,dz=target.root.position.z-attacker.root.position.z;
  if(Math.hypot(dx,dz)>maxRange){fighterStatusToast(isEnemy,'OUT OF RANGE','#a9dfff');return true;}
  if(!groundFollowupAvailable(target,now)){
    fighterStatusToast(isEnemy,'GROUND COMBO ENDED','#d6e4f7');return true;
  }
  let cost,expires;
  if(kind==='x'){cost=ascended?28:(isEnemy?18:24);expires=ascended?13000:11000;}
  else if(kind==='push'){cost=isEnemy?24:27;expires=isEnemy?4300:4700;}
  else {cost=kind==='q'?18:kind==='e'?26:20;expires=kind==='q'?3200:kind==='e'?5200:7000;}
  const forceResource=kind!=='x'||ascended||!isEnemy;
  const resource=forceResource?(isEnemy?game.enemyForce:game.force):game.enemyStamina;
  const cooldown=kind==='x'?(isEnemy?game.enemySpecialCooldown:game.cooldowns.x):kind==='push'?(isEnemy?net.remoteCooldowns.q:game.cooldowns.q):isEnemy?(kind==='q'?net.remoteCooldowns.q:kind==='e'?net.remoteCooldowns.e:net.remoteCooldowns.f):(kind==='f'?game.guardBreakCooldown:(game.cooldowns[kind]||0));
  if(now<cooldown){fighterStatusToast(isEnemy,'ABILITY RECHARGING','#d6e4f7');return true;}
  if(resource<cost){fighterStatusToast(isEnemy,forceResource?'LOW FORCE':'LOW STAMINA','#ffcf81');return true;}
  if(!consumeGroundFollowup(target,now))return true;
  if(forceResource){if(isEnemy)game.enemyForce-=cost;else game.force-=cost;}
  else game.enemyStamina-=cost;
  if(kind==='x'){if(isEnemy)game.enemySpecialCooldown=now+expires;else game.cooldowns.x=now+expires;}
  else if(kind==='push'){if(isEnemy)net.remoteCooldowns.q=now+expires;else game.cooldowns.q=now+expires;}
  else if(isEnemy){if(kind==='q')net.remoteCooldowns.q=now+expires;else if(kind==='e')net.remoteCooldowns.e=now+expires;else net.remoteCooldowns.f=now+expires;}
  else if(kind==='f')game.guardBreakCooldown=now+expires;
  else game.cooldowns[kind]=now+expires;
  if(isEnemy){game.enemyBusyUntil=Math.max(game.enemyBusyUntil,now+430);stopRemoteManualSaber(false);}else{game.playerStaggerUntil=Math.max(game.playerStaggerUntil,now+280);stopManualSaber(false);}
  // A short downward cut or Force palm: no standing-target cinematic, no
  // forced re-ragdoll, and the remaining recovery remains player-controlled.
  faceTarget(attacker,target,1);primeForceSaberSpecial(attacker,now,490);
  const arm=attacker.state.saberHand==='left'?attacker.leftArm:attacker.rightArm;
  if(arm&&!attacker.state.attackDisabled)anime({targets:arm.rotation,keyframes:[{x:-.95,duration:115},{x:-.35,duration:235}],easing:'easeOutCubic'});
  if(kind==='push'||kind==='q'||kind==='e'){forceRing(target.root.position.clone().add(new THREE.Vector3(0,.25,0)),isEnemy?0xff5173:0x8edaff);}
  const pt=worldPoint(target.markers.chest,new THREE.Vector3());pt.y=Math.max(.25,pt.y);
  const amount=kind==='x'?8.2:kind==='push'?4.0:6.8;
  if(isEnemy){game.playerInvuln=0;damagePlayer(amount,'chest',pt,'ground');}
  else{game.enemyInvuln=0;damageEnemy(amount,'chest',pt,'ground');}
  // The defender gets an immediate rise after the contact, not another knockdown.
  return true;
}
function startGetUp(f,now,evasive=false){
  const r=f.ragdoll;if(!r.active||r.phase==='getup')return;r.phase='getup';r.evasive=!!evasive;r.escapeBufferedUntil=0;const pivot=r.pivot;if(!pivot){restoreRagdollRig(f);return;}
  anime.remove(pivot.rotation);anime.remove(f.root.position);
  for(const n of [f.leftArm,f.rightArm,f.leftForearm,f.rightForearm,f.leftLeg,f.rightLeg])anime.remove(n.rotation);
  anime.remove(f.torsoRig.rotation);anime.remove(f.head.rotation);
  // Do not correct height at the first recovery frame: that is an immediate
  // snap. Capture the grounded root elevation and animate it deterministically.
  r.getupStartY=f.root.position.y;
  r.getupStart=now;r.getupDuration=evasive?565:(r.backFall?830:760);
  if(evasive){
    const opponent=f===anakin?obiwan:anakin;
    const away=f.root.position.clone().sub(opponent.root.position).setY(0);
    if(away.lengthSq()<.001)away.set(0,0,1);away.normalize();
    const keys=f===obiwan?net.remote.keys:game.keys;
    const lateral=new THREE.Vector3(-away.z,0,away.x);
    if(keys?.has('KeyA'))away.addScaledVector(lateral,-.9);
    else if(keys?.has('KeyD'))away.addScaledVector(lateral,.9);
    else if(keys?.has('KeyW'))away.multiplyScalar(-1);
    away.normalize();
    r.escapeStart=f.root.position.clone();r.escapeEnd=r.escapeStart.clone().addScaledVector(away,1.25);resolveArena(r.escapeEnd,.55);
  }else{r.escapeStart=null;r.escapeEnd=null;}
  // Snapshot the exact settled pose; the procedural recovery blends from this pose continuously,
  // avoiding the first-frame snap that made the old animation look mechanical.
  const snap=n=>({x:n.rotation.x,y:n.rotation.y,z:n.rotation.z});
  r.getupPose0={pivot:snap(pivot),la:snap(f.leftArm),ra:snap(f.rightArm),lf:snap(f.leftForearm),rf:snap(f.rightForearm),ll:snap(f.leftLeg),rl:snap(f.rightLeg),torso:snap(f.torsoRig),head:snap(f.head)};
  // Pick the support side once, then keep it consistent for the entire recovery.
  r.getupSide=r.backFall?(Math.random()<.5?-1:1):r.side;
}
function smooth01(t){t=clamp(t,0,1);return t*t*(3-2*t);}
function poseLerp(out,a,b,t){t=smooth01(t);out.x=lerp(a.x,b.x,t);out.y=lerp(a.y,b.y,t);out.z=lerp(a.z,b.z,t);}
function getupAnchor(side,stage,backFall){
  // Four weight-bearing anchors: roll/brace -> seated/knee -> crouch -> upright.
  const s=side;
  if(stage===0)return backFall?{
    pivot:{x:-.92,y:0,z:s*.34},la:{x:-.52,y:0,z:s<0?-.82:-.28},ra:{x:-.52,y:0,z:s>0?.82:.28},lf:{x:-.92,y:0,z:s<0?-.30:-.10},rf:{x:-.92,y:0,z:s>0?.30:.10},ll:{x:.62,y:0,z:-s*.10},rl:{x:.62,y:0,z:s*.10},torso:{x:-.14,y:s*.06,z:s*.10},head:{x:.08,y:-s*.08,z:-s*.05}
  }:{pivot:{x:-.38,y:0,z:s*.72},la:{x:-.44,y:0,z:-s*.58},ra:{x:-.32,y:0,z:s*.24},lf:{x:-.76,y:0,z:-s*.20},rf:{x:-.44,y:0,z:s*.10},ll:{x:.48,y:0,z:-s*.08},rl:{x:.30,y:0,z:s*.08},torso:{x:-.10,y:s*.06,z:s*.08},head:{x:.06,y:-s*.06,z:-s*.04}};
  if(stage===1)return {pivot:{x:-.46,y:0,z:s*.20},la:{x:-.76,y:0,z:-s*.26},ra:{x:-.38,y:0,z:s*.14},lf:{x:-.92,y:0,z:-s*.10},rf:{x:-.38,y:0,z:s*.06},ll:{x:.98,y:0,z:-s*.08},rl:{x:.42,y:0,z:s*.06},torso:{x:-.24,y:s*.05,z:s*.04},head:{x:-.04,y:-s*.04,z:0}};
  if(stage===2)return {pivot:{x:-.16,y:0,z:s*.06},la:{x:-.38,y:0,z:-s*.12},ra:{x:-.24,y:0,z:s*.08},lf:{x:-.52,y:0,z:-s*.05},rf:{x:-.30,y:0,z:s*.03},ll:{x:.36,y:0,z:-s*.03},rl:{x:.18,y:0,z:s*.02},torso:{x:-.12,y:0,z:s*.02},head:{x:-.03,y:0,z:0}};
  return {pivot:{x:0,y:0,z:0},la:{x:-.12,y:0,z:0},ra:{x:-.12,y:0,z:0},lf:{x:-.22,y:0,z:0},rf:{x:-.22,y:0,z:0},ll:{x:0,y:0,z:0},rl:{x:0,y:0,z:0},torso:{x:0,y:0,z:0},head:{x:0,y:0,z:0}};
}
function updateGetUpPose(f,now){
  const r=f.ragdoll,pivot=r.pivot,p0=r.getupPose0;if(!pivot||!p0){restoreRagdollRig(f);return;}
  const t=clamp((now-r.getupStart)/r.getupDuration,0,1),side=r.getupSide||1;
  if(r.evasive&&r.escapeStart&&r.escapeEnd){
    const travel=smooth01(clamp(t/.78,0,1));
    f.root.position.x=lerp(r.escapeStart.x,r.escapeEnd.x,travel);
    f.root.position.z=lerp(r.escapeStart.z,r.escapeEnd.z,travel);
    resolveArena(f.root.position,.55);
  }
  const bounds=r.backFall?[0,.26,.52,.79,1]:[0,.24,.50,.78,1];
  const nodes={pivot:pivot.rotation,la:f.leftArm.rotation,ra:f.rightArm.rotation,lf:f.leftForearm.rotation,rf:f.rightForearm.rotation,ll:f.leftLeg.rotation,rl:f.rightLeg.rotation,torso:f.torsoRig.rotation,head:f.head.rotation};
  let seg=0;while(seg<3&&t>bounds[seg+1])seg++;
  const lt=(t-bounds[seg])/(bounds[seg+1]-bounds[seg]);
  const a=seg===0?p0:getupAnchor(side,seg-1,r.backFall),b=getupAnchor(side,seg,r.backFall);
  for(const k of Object.keys(nodes))poseLerp(nodes[k],a[k],b[k],lt);
  // Body is still a child of the ragdoll pivot, whose centre sits at hip
  // height. Preserve the inverse pivot offset throughout the get-up. Writing
  // only the crouch compression here previously lifted the entire torso ~1m,
  // then dropped it when restoreRagdollRig() removed the pivot.
  const crouch=Math.sin(Math.PI*clamp((t-.28)/.60,0,1));
  f.body.position.y=-RAGDOLL_PIVOT_HEIGHT-.055*crouch;
  // One smooth, time-based vertical trajectory replaces the competing floor
  // bounding-box correction and frame-dependent late lerp. It is continuous,
  // independent of FPS, and reaches standing Y exactly as the pivot disappears.
  f.root.position.y=lerp(r.getupStartY,0,smooth01(t));
  if(t>=1){
    const queued=r.queuedAction;restoreRagdollRig(f);const ts=performance.now();
    const weaponArm=f.state.saberHand==='left'?f.leftArm:f.rightArm,weaponFore=f.state.saberHand==='left'?f.leftForearm:f.rightForearm;
    if(weaponArm&&weaponFore){weaponArm.rotation.x=-.18;weaponArm.rotation.z=(f.state.saberHand==='left'?-1:1)*.08;weaponFore.rotation.x=-.30;weaponFore.rotation.z=0;}
    if(f===anakin){game.playerStaggerUntil=Math.min(game.playerStaggerUntil,ts+110);game.playerInvuln=Math.max(game.playerInvuln,ts+125);}
    else{game.enemyStaggerUntil=Math.min(game.enemyStaggerUntil,ts+110);game.enemyBusyUntil=Math.min(game.enemyBusyUntil,ts+150);game.enemyInvuln=Math.max(game.enemyInvuln,ts+125);}faceEachOther(ts);
    if(queued&&!game.execution&&!game.over){
      later(()=>{
        if(!game.active||game.paused||game.over||game.execution||f.ragdoll.active)return;
        if(f===anakin){if(queued==='q')forcePush();else if(queued==='e')forceLeap();else if(queued==='x')djemSoAssault();else if(queued==='f')playerGuardBreak();else if(queued==='dodge')playerDodge();else if(queued==='guard'&&game.keys.has('Space'))beginPlayerGuard();}
        else handleRemoteAction(queued);
      },130);
    }
  }
}

function updateRagdoll(f,dt,now){
  const r=f.ragdoll;if(!r?.active)return false;const pivot=r.pivot;if(!pivot){restoreRagdollRig(f);return false;}
  // Authored Mustafar aftermath: once the back landing settles, rotate around
  // the prone body's LONG axis from back to stomach. The root stays anchored
  // to the bank and the pivot quaternion is captured by ordinary LAN snapshots.
  if(r.mustafarRollAt){
    const t=smooth01((now-r.mustafarRollAt)/2200),breathe=Math.sin(now*.0031)*.026;
    pivot.quaternion.copy(r.mustafarRollFrom).slerp(r.mustafarRollTo,t);
    r.phase='down';r.recoverAt=Infinity;r.velocity.set(0,0,0);
    f.root.position.y=lerp(r.mustafarRollY,-.68,t);
    f.torsoRig.rotation.z=lerp(r.mustafarTorsoZ||0,-.07,t)+breathe*t;
    f.head.rotation.z=lerp(r.mustafarHeadZ||0,.19,t);
    if(f.state.limbs.rightArm)f.rightArm.rotation.x=lerp(r.mustafarRightArmX||0,-.84,t);
    // After reaching the prone position he stays there; no get-up or bounce.
    return true;
  }
  if(r.lavaFall){
    r.velocity.y-=11.8*dt;f.root.position.addScaledVector(r.velocity,dt);r.velocity.x*=Math.pow(.992,dt*60);r.velocity.z*=Math.pow(.992,dt*60);
    pivot.rotation.x+=r.angular.x*dt;pivot.rotation.y+=r.angular.y*dt;pivot.rotation.z+=r.angular.z*dt;r.angular.multiplyScalar(Math.pow(.988,dt*60));
    for(const j of r.jointVels){j.node.rotation.x=clamp(j.node.rotation.x+j.vx*dt,-1.72,1.72);j.node.rotation.y=clamp(j.node.rotation.y+j.vy*dt,-1.25,1.25);j.node.rotation.z=clamp(j.node.rotation.z+j.vz*dt,-1.72,1.72);const drag=Math.pow(.972,dt*60);j.vx*=drag;j.vy*=drag;j.vz*=drag;}
    if(!r.lavaImpact&&f.root.position.y<=-1.12){r.lavaImpact=true;const hit=f.root.position.clone().setY(-1.30);sparkBurst(hit,0xff7b23,34,1.15);forceRing(hit,0xff4b16);flashLight(hit,0xff6a1f,24);sfx('break',1.0);game.cameraShake=Math.max(game.cameraShake,.28);}
    return true;
  }
  if(r.phase==='air'){
    r.velocity.y-=9.4*dt;const beforeX=f.root.position.x,beforeZ=f.root.position.z;
    if(r.strictLine){
      const horizontal=Math.hypot(r.velocity.x,r.velocity.z);r.velocity.x=r.lineDir.x*horizontal;r.velocity.z=r.lineDir.z*horizontal;
      f.root.position.addScaledVector(r.velocity,dt);resolveArena(f.root.position,.56);
      // A strict parry stays on the straight launch axis, but its body roll remains randomized.
      const actualX=f.root.position.x-beforeX,actualZ=f.root.position.z-beforeZ,along=actualX*r.lineDir.x+actualZ*r.lineDir.z;
      const lateralX=actualX-r.lineDir.x*along,lateralZ=actualZ-r.lineDir.z*along;
      if(Math.hypot(lateralX,lateralZ)>.018||along<-.005){f.root.position.x=beforeX;f.root.position.z=beforeZ;r.velocity.x=0;r.velocity.z=0;}
      else{f.root.position.x=beforeX+r.lineDir.x*Math.max(0,along);f.root.position.z=beforeZ+r.lineDir.z*Math.max(0,along);}
    }else{
      f.root.position.addScaledVector(r.velocity,dt);resolveArena(f.root.position,.56);
      if(Math.abs(f.root.position.x-beforeX-r.velocity.x*dt)>.02)r.velocity.x*=-.22-r.bounceElasticity*.25;
      if(Math.abs(f.root.position.z-beforeZ-r.velocity.z*dt)>.02)r.velocity.z*=-.22-r.bounceElasticity*.25;
    }
    pivot.rotation.x+=r.angular.x*dt;pivot.rotation.y+=r.angular.y*dt;pivot.rotation.z+=r.angular.z*dt;r.angular.multiplyScalar(Math.pow(.982,dt*60));
    for(const j of r.jointVels){j.node.rotation.x=clamp(j.node.rotation.x+j.vx*dt,-1.72,1.72);j.node.rotation.y=clamp(j.node.rotation.y+j.vy*dt,-1.25,1.25);j.node.rotation.z=clamp(j.node.rotation.z+j.vz*dt,-1.72,1.72);const drag=Math.pow(r.limbDrag,dt*60);j.vx*=drag;j.vy*=drag;j.vz*=drag;}
    if(f.root.position.y<=.02&&r.velocity.y<0){
      r.impactSpeed=-r.velocity.y;f.root.position.y=.02;
      const canBounce=!r.backFall&&r.impactSpeed>(3.15+Math.random()*.70)&&r.bounces<(Math.random()<.22?2:1);
      if(canBounce){
        r.velocity.y=r.impactSpeed*r.bounceElasticity;r.velocity.x*=.58+Math.random()*.16;r.velocity.z*=.58+Math.random()*.16;
        r.angular.x*=.42+Math.random()*.25;r.angular.y*=.42+Math.random()*.25;r.angular.z*=.42+Math.random()*.25;r.angular.x+=(Math.random()-.5)*.55;r.angular.z+=(Math.random()-.5)*.55;
        r.bounces++;sparkBurst(f.root.position.clone().setY(.1),0xe28a52,7+Math.floor(Math.random()*5),.28+.08*Math.random());game.cameraShake=Math.max(game.cameraShake,.10+.04*Math.random());
      }else settleRagdoll(f,now);
    }
  }else if(r.phase==='down'){
    f.root.position.y=lerp(f.root.position.y,r.downY,.10);pivot.rotation.x=lerp(pivot.rotation.x,r.targetX,.085);pivot.rotation.z=lerp(pivot.rotation.z,r.targetZ,.085);pivot.rotation.y=lerp(pivot.rotation.y,r.settleYaw,.075);
    for(const t of r.downJointTargets){t.node.rotation.x=lerp(t.node.rotation.x,t.x,.055);t.node.rotation.y=lerp(t.node.rotation.y,t.y,.05);t.node.rotation.z=lerp(t.node.rotation.z,t.z,.055);}
    if(r.escapeBufferedUntil>=now&&r.escapeBufferedUntil>0)requestGroundRecovery(f,now);
    if(r.phase==='down'&&now>=r.recoverAt)startGetUp(f,now);
  }else if(r.phase==='getup'){
    updateGetUpPose(f,now);
  }
  return true;
}
function staggerPush(victim,attacker,strength=.62,opts={}){
  if(victim.ragdoll?.active)return;
  const now=performance.now();cancelAnimations(victim);victim.reactionUntil=now+(opts.knockdown?760:620);
  const dir=V3A.copy(victim.root.position).sub(attacker.root.position).setY(0);if(dir.lengthSq()<.001)dir.set(0,0,1);dir.normalize();
  const sideDir=V3B.set(-dir.z,0,dir.x),dest=victim.root.position.clone().addScaledVector(dir,strength).addScaledVector(sideDir,(Math.random()-.5)*.10);resolveArena(dest);
  const sway=Math.sign(sideDir.dot(V3C.copy(attacker.root.position).sub(victim.root.position)))||1;
  anime({targets:victim.root.position,keyframes:[{x:dest.x,z:dest.z,y:.05,duration:145,easing:'easeOutQuart'},{x:dest.x-dir.x*.08,z:dest.z-dir.z*.08,y:0,duration:130,easing:'easeInOutSine'},{x:dest.x,z:dest.z,y:0,duration:220,easing:'easeOutQuad'}]});
  anime({targets:victim.body.rotation,keyframes:[{x:.16,z:sway*.13,duration:95},{x:-.09,z:-sway*.08,duration:130},{x:.03,z:sway*.025,duration:150},{x:0,z:0,duration:180}],easing:'easeOutQuad'});
  anime({targets:victim.torsoRig.rotation,keyframes:[{x:.42,y:-sway*.20,z:sway*.20,duration:90},{x:-.16,y:sway*.12,z:-sway*.10,duration:135},{x:.07,y:0,z:sway*.035,duration:150},{x:0,y:0,z:0,duration:190}],easing:'easeInOutQuad'});
  anime({targets:victim.head.rotation,keyframes:[{x:-.12,z:-sway*.18,duration:90},{x:.07,z:sway*.10,duration:135},{x:0,z:0,duration:230}],easing:'easeOutQuad'});
  anime({targets:victim.leftArm.rotation,keyframes:[{x:.50,y:-.18,z:.66,duration:100},{x:-.25,y:.08,z:.18,duration:170},{x:-.08,y:0,z:.02,duration:260}],easing:'easeOutQuad'});
  anime({targets:victim.rightArm.rotation,keyframes:[{x:.44,y:.18,z:-.64,duration:100},{x:-.28,y:-.08,z:-.16,duration:170},{x:-.10,y:0,z:-.02,duration:260}],easing:'easeOutQuad'});
  anime({targets:victim.leftForearm.rotation,keyframes:[{x:.42,z:.30,duration:100},{x:-.40,z:.08,duration:180},{x:-.18,z:0,duration:250}],easing:'easeOutQuad'});
  anime({targets:victim.rightForearm.rotation,keyframes:[{x:.38,z:-.30,duration:100},{x:-.44,z:-.08,duration:180},{x:-.20,z:0,duration:250}],easing:'easeOutQuad'});
  anime({targets:victim.leftLeg.rotation,keyframes:[{x:.32,duration:110},{x:-.20,duration:150},{x:0,duration:250}],easing:'easeOutQuad'});
  anime({targets:victim.rightLeg.rotation,keyframes:[{x:-.34,duration:110},{x:.18,duration:150},{x:0,duration:250}],easing:'easeOutQuad'});
  if(opts.knockdown)later(()=>beginRagdoll(victim,new THREE.Vector3(dir.x*3.6,2.7,dir.z*3.6),{recoverDelay:1450,shake:.12}),120);
}
function guardBreakGesture(attacker){
  if(attacker.ragdoll?.active)return;const offArm=attacker.state.saberHand==='right'?attacker.leftArm:attacker.rightArm,offFore=attacker.state.saberHand==='right'?attacker.leftForearm:attacker.rightForearm;
  anime({targets:attacker.torsoRig.rotation,keyframes:[{x:-.10,duration:70},{x:.20,duration:120},{x:0,duration:180}],easing:'easeOutQuad'});
  anime({targets:offArm.rotation,keyframes:[{x:-.35,duration:60},{x:-1.38,z:0,duration:120},{x:-.16,z:0,duration:190}],easing:'easeOutCubic'});
  anime({targets:offFore.rotation,keyframes:[{x:-.45,duration:60},{x:-.10,duration:120},{x:-.24,duration:190}],easing:'easeOutCubic'});
}
function guardBrokenReaction(victim,attacker,duration=1050){
  if(victim.ragdoll?.active)return;
  cancelAnimations(victim);victim.reactionUntil=performance.now()+duration;
  const side=Math.sign(victim.root.position.x-attacker.root.position.x)||1;
  const wArm=victim.state.saberHand==='left'?victim.leftArm:victim.rightArm,offArm=victim.state.saberHand==='left'?victim.rightArm:victim.leftArm;
  const wFore=victim.state.saberHand==='left'?victim.leftForearm:victim.rightForearm,offFore=victim.state.saberHand==='left'?victim.rightForearm:victim.leftForearm;
  anime({targets:victim.torsoRig.rotation,keyframes:[{x:.28,y:side*.18,z:-side*.12,duration:130},{x:-.10,y:-side*.10,z:side*.08,duration:260},{x:0,y:0,z:0,duration:duration-390}],easing:'easeOutQuad'});
  anime({targets:wArm.rotation,keyframes:[{x:-.20,z:side*.90,duration:150},{x:-.10,z:side*.56,duration:300},{x:-.26,z:side*.16,duration:duration-450}],easing:'easeOutCubic'});
  anime({targets:offArm.rotation,keyframes:[{x:-.08,z:-side*.86,duration:150},{x:-.18,z:-side*.50,duration:300},{x:-.10,z:-side*.12,duration:duration-450}],easing:'easeOutCubic'});
  anime({targets:wFore.rotation,keyframes:[{x:.42,z:side*.32,duration:150},{x:-.18,z:side*.16,duration:300},{x:-.40,z:0,duration:duration-450}],easing:'easeOutCubic'});
  anime({targets:offFore.rotation,keyframes:[{x:.34,z:-side*.28,duration:150},{x:-.12,z:-side*.12,duration:300},{x:-.22,z:0,duration:duration-450}],easing:'easeOutCubic'});
}
// A severed-hand fighter controls the hilt telekinetically. The weapon circles
// in a guided orbit when used, then completes its orbit on the way to the belt.
// Only attack/parry windows cost significant Force. Scripted specials never
// extinguish the blade midway, even if their activation cost left zero Force.
const FORCE_SABER_CUTOFF=10,FORCE_SABER_REIGNITE=38;
const FORCE_SABER_ATTACK_DRAIN=18,FORCE_SABER_PARRY_DRAIN=12;
const FORCE_SABER_GUARD_DRAIN=0;
function primeForceSaberSpecial(f,now,duration=650){
  if(f?.state?.saberHand!=='force')return;
  // Do not reject a committed special because its activation cost drained Force.
  f.forceSaberSpecialUntil=Math.max(f.forceSaberSpecialUntil||0,now+duration);
  f.state.forceSaberDropped=false;
  f.state.forceSaberEngaged=true;
  f.state.forceSaberReturning=false;
  f.state.attackDisabled=false;f.state.guardDisabled=false;
  syncSaberVisual(f);
}
function enableForceSaber(f){
  if(f.state.saberHand==='force')return;
  f.saberPivot.parent?.remove(f.saberPivot);f.body.add(f.saberPivot);
  f.state.saberHand='force';f.state.forceSaberDropped=false;f.state.forceSaberEngaged=false;
  f.state.forceSaberReturning=false;f.state.attackDisabled=false;f.state.guardDisabled=false;
  f.forceSaberBlend=0;f.forceSaberSpin=0;
  f.saberPivot.position.set(.28,1.02,-.27);f.saberPivot.rotation.set(-Math.PI/2,0,.28);
  syncSaberVisual(f);
  if((f===obiwan)===(typeof localObiWanControls==='function'?localObiWanControls():net.role==='p2')&&net.role!=='spectator')toast('FORCE-WIELDED SABER','#a7dfff','NO HANDS · SABER PARKED UNTIL ATTACK',false);
}
function forceSaberIntent(f,now,isEnemy){
  const specialOwner=game.assaultOwner||'';
  const scripted=now<(f.forceSaberSpecialUntil||0)||(game.assaultActive&&(
    isEnemy?(specialOwner==='enemy'||specialOwner==='ascendant-enemy-special'||specialOwner==='ascend-enemy'):
      (specialOwner==='player'||specialOwner==='ascendant-player-special'||specialOwner==='ascend-player')));
  if(scripted)return 'special';
  const move=isEnemy?game.enemyMove:game.playerMove;
  const recovery=isEnemy?game.enemyRecoveryEnd:game.playerRecoveryEnd;
  const manual=isEnemy?game.enemyManualSaber:game.manualSaber;
  const parry=isEnemy?game.enemyParryReadyUntil:game.parryWindowUntil;
  const guarding=isEnemy?game.enemyGuard:game.guard;
  if((manual?.active&&(manual.swingEnergy>.16||manual.strokeDistance>.015))||(move&&now<=recovery))return 'attack';
  if(now<=parry||(f.specialDefenseUntil||0)>now)return 'parry';
  if(guarding)return 'guard';
  return 'idle';
}
function forceSaberRequested(f,now,isEnemy){return forceSaberIntent(f,now,isEnemy)!=='idle';}
function forceSaberAim(f,isEnemy){
  // Aim is supplied by the owning player's mouse; the host already receives
  // P2 mouse coordinates and sends the resultant pivot transform to spectators.
  const manual=isEnemy?game.enemyManualSaber:game.manualSaber;
  const x=manual?.active?manual.controlX:(isEnemy?(net.remote?.mx||0):(game.mouseX||0));
  const y=manual?.active?manual.controlY:(isEnemy?(net.remote?.my||0):(game.mouseY||0));
  const out=f.forceSaberAimCache||(f.forceSaberAimCache={x:0,y:0});
  out.x=Math.max(-1,Math.min(1,Number(x)||0));out.y=Math.max(-1,Math.min(1,Number(y)||0));return out;
}
function tickForceSaber(f,dt,now,isEnemy=false,authoritative=true){
  if(f.state.saberHand!=='force')return;
  // The receiving client uses the interpolated host pose: never overwrite its
  // orientation with a second, different local orbit clock or mouse transform.
  if(!authoritative){syncSaberVisual(f);return;}
  let force=isEnemy?game.enemyForce:game.force;
  const intent=forceSaberIntent(f,now,isEnemy),protectedSpecial=intent==='special';
  if(f.state.forceSaberDropped&&(protectedSpecial||(force>=FORCE_SABER_REIGNITE&&now>=f.forceSaberWakeAt))){
    f.state.forceSaberDropped=false;
  }
  const engaged=protectedSpecial||(!f.state.forceSaberDropped&&intent!=='idle');
  f.state.forceSaberEngaged=engaged;
  if(engaged&&!protectedSpecial){
    const drain=intent==='attack'?FORCE_SABER_ATTACK_DRAIN:
      intent==='parry'?FORCE_SABER_PARRY_DRAIN:FORCE_SABER_GUARD_DRAIN;
    force=Math.max(0,force-dt*drain);
    if(isEnemy)game.enemyForce=force;else game.force=force;
    if(force<=FORCE_SABER_CUTOFF){
      f.state.forceSaberDropped=true;f.state.forceSaberEngaged=false;
      f.forceSaberWakeAt=now+350;
      if(f===anakin&&game.manualSaber?.active)stopManualSaber(false);
      else if(f===obiwan&&game.enemyManualSaber?.active)stopRemoteManualSaber(false);
      if(isEnemy)remoteFeedback('FORCE SABER EXHAUSTED','#a7dfff','RECOVER FORCE BEFORE ATTACKING');
      else if(!soloAsObiWan())toast('FORCE SABER EXHAUSTED','#a7dfff','RECOVER FORCE BEFORE ATTACKING',false);
    }
  }
  const active=!!f.state.forceSaberEngaged;
  const poseRate=active?9:4.8,poseAlpha=1-Math.exp(-Math.max(0,dt)*poseRate);
  f.forceSaberBlend=Math.max(0,Math.min(1,(f.forceSaberBlend||0)+(active?(1-(f.forceSaberBlend||0)):-(f.forceSaberBlend||0))*poseAlpha));
  const blend=f.forceSaberBlend;
  // On exhaustion the blade goes dark, but the hilt remains visible, rotating
  // as it returns toward the floor; ordinary release returns it to the belt.
  f.state.forceSaberReturning=!active&&blend>.018&&!f.state.forceSaberDropped;
  f.state.attackDisabled=!!f.state.forceSaberDropped&&!protectedSpecial;
  f.state.guardDisabled=!!f.state.forceSaberDropped&&!protectedSpecial;
  // Keep a continuous angular phase all the way through the docking motion.
  f.forceSaberSpin=(f.forceSaberSpin||0)+Math.max(0,dt)*(3.4+7.2*blend)*(isEnemy?-1:1);
  const spin=f.forceSaberSpin,aim=forceSaberAim(f,isEnemy);
  const dockY=f.state.forceSaberDropped?.24:1.02;
  const dockZ=f.state.forceSaberDropped?.45:-.27;
  const orbitX=Math.sin(spin)*.78+aim.x*.22;
  const orbitY=1.47+Math.sin(spin*1.25)*.12-aim.y*.16;
  const orbitZ=.98+Math.cos(spin)*.24;
  const x=.28*(1-blend)+orbitX*blend;
  const y=dockY*(1-blend)+orbitY*blend;
  const z=dockZ*(1-blend)+orbitZ*blend;
  const motionAlpha=1-Math.exp(-Math.max(0,dt)*19);
  f.saberPivot.position.x+=(x-f.saberPivot.position.x)*motionAlpha;
  f.saberPivot.position.y+=(y-f.saberPivot.position.y)*motionAlpha;
  f.saberPivot.position.z+=(z-f.saberPivot.position.z)*motionAlpha;
  // Preserve a clean, continuous axial spin while the pointing direction
  // tracks mouse motion. The native blade extends along local negative Y.
  const pitch=-2.33+aim.y*.26+Math.cos(spin)*.14;
  const yaw=aim.x*.54+Math.sin(spin)*.26;
  const roll=Math.sin(spin*1.4)*.30;
  const angleAlpha=1-Math.exp(-Math.max(0,dt)*13);
  if(!f.forceSaberQuatScratch&&typeof THREE!=='undefined'&&typeof THREE.Quaternion==='function'&&typeof f.saberPivot.quaternion?.slerp==='function'){
    f.forceSaberQuatScratch={base:new THREE.Vector3(0,-1,0),dir:new THREE.Vector3(),q:new THREE.Quaternion(),roll:new THREE.Quaternion(),rest:new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2,0,.28))};
  }
  if(f.forceSaberQuatScratch&&f.saberPivot.quaternion){
    const q=f.forceSaberQuatScratch;
    // Tilt the long axis as the circular orbit moves, but never point down.
    q.dir.set(aim.x*.43+Math.sin(spin)*.17,.82-aim.y*.19+Math.cos(spin)*.10,.79+Math.cos(spin)*.14).normalize();
    q.q.setFromUnitVectors(q.base,q.dir);
    q.roll.setFromAxisAngle(q.base,spin*1.75);
    q.q.multiply(q.roll);
    f.saberPivot.quaternion.slerp(q.q,angleAlpha*blend);
    if(blend<1){
      // Return to the belt smoothly rather than snapping to a parked angle.
      f.saberPivot.quaternion.slerp(q.rest,Math.min(1,angleAlpha*(1-blend)));
    }
  }else{
    // Minimal game-test rigs without quaternion support.
    f.saberPivot.rotation.set(pitch*blend+(-Math.PI/2)*(1-blend),yaw*blend,roll*blend+.28*(1-blend));
  }
  syncSaberVisual(f);
}
function setSaberHand(f,side,announce=true){const arm=side==='left'?f.leftForearm:f.rightForearm,key=side==='left'?'leftArm':'rightArm',hand=side==='left'?'leftHand':'rightHand';if(!f.state.limbs[key]||!f.state.hands[hand])return false;f.saberPivot.parent?.remove(f.saberPivot);arm.add(f.saberPivot);f.saberPivot.position.set(side==='left'?.025:0,-.39,.055);f.saberPivot.rotation.set(.08,0,side==='left'?.35:-.35);f.state.saberHand=side;f.state.forceSaberEngaged=false;f.state.forceSaberReturning=false;f.state.attackDisabled=false;f.state.guardDisabled=false;f.saberPivot.visible=true;if(announce&&f===anakin)toast(`SABER TRANSFER — ${side.toUpperCase()} HAND`,'#bcefff');return true;}
function hasUsableSaberGrip(f,side){const arm=side==='left'?'leftArm':'rightArm',hand=side==='left'?'leftHand':'rightHand';return !!(f.state.limbs[arm]&&f.state.hands[hand]);}
function reconcileLostSaberGrip(f){
  // Either TWO missing hands or TWO missing arms (or any combination which
  // leaves no arm + hand pair) must activate telekinetic wielding.
  if(!hasUsableSaberGrip(f,'left')&&!hasUsableSaberGrip(f,'right')){enableForceSaber(f);return;}
  if(f.state.saberHand==='force')return;
  if(!hasUsableSaberGrip(f,f.state.saberHand)){
    if(!setSaberHand(f,hasUsableSaberGrip(f,'left')?'left':'right',true)){
      f.state.attackDisabled=f.state.guardDisabled=true;syncSaberVisual(f);
    }
  }
}
function severHand(f,part,point){
  if(!f.state.hands[part])return;
  const grp=part==='rightHand'?f.rightHand:f.leftHand;
  cloneDetached(grp,point);grp.visible=false;f.state.hands[part]=false;
  reconcileLostSaberGrip(f);
}
function severLimb(f,part,point){
  if(!f.state.limbs[part])return;
  const map={leftArm:f.leftArm,rightArm:f.rightArm,leftLeg:f.leftLeg,rightLeg:f.rightLeg},grp=map[part];if(!grp)return;
  // Detach the live saber before duplicating the severed limb's mesh.
  f.state.limbs[part]=false;
  if(part==='leftArm'||part==='rightArm')reconcileLostSaberGrip(f);
  cloneDetached(grp,point);grp.visible=false;
  if(part.includes('Leg'))f.state.limp=999;
}
function applyZoneDamage(f,part,amount,point){if(part==='leftHand'||part==='rightHand'){severHand(f,part,point);return;}if(['leftArm','rightArm','leftLeg','rightLeg'].includes(part)){f.limbHp[part]-=amount;if(part.includes('Leg'))f.state.limp=Math.max(f.state.limp,4);bloodBurst(point,10,.8);if(f.limbHp[part]<=0)severLimb(f,part,point);}else if(part==='head')bloodBurst(point,8,.65);}

function resetDamage(f){f._headDetachedEffect=false;if(f.headRig)f.headRig.visible=true;f.saberInFlight=false;f.reactionUntil=0;f.specialDefenseUntil=0;f.state={hands:{leftHand:true,rightHand:true},limbs:{leftArm:true,rightArm:true,leftLeg:true,rightLeg:true},saberHand:'right',forceSaberDropped:false,forceSaberEngaged:false,forceSaberReturning:false,attackDisabled:false,guardDisabled:false,limp:0};f.limbHp={leftArm:28,rightArm:32,leftLeg:34,rightLeg:34};f.head.visible=true;f.root.visible=true;f.leftArm.visible=f.rightArm.visible=f.leftForearm.visible=f.rightForearm.visible=f.leftHand.visible=f.rightHand.visible=f.leftLeg.visible=f.rightLeg.visible=true;if(f.saberPivot.parent!==f.rightForearm){f.saberPivot.parent?.remove(f.saberPivot);f.rightForearm.add(f.saberPivot);}f.saberPivot.position.set(0,-.39,.055);f.saberPivot.rotation.set(.08,0,-.35);f.saberPivot.visible=true;f.forceSaberWakeAt=0;f.forceSaberSpecialUntil=0;f.forceSaberBlend=0;f.forceSaberSpin=0;f.forceSaberQuatScratch=null;syncSaberVisual(f);}

function resolveArena(pos,r=.52){const d=Math.hypot(pos.x,pos.z),max=ARENA_RADIUS-r;if(!arenaOptions.lethalLava&&d>max){pos.x*=max/d;pos.z*=max/d;}for(const c of arenaColliders){const dx=pos.x-c.x,dz=pos.z-c.z,dist=Math.hypot(dx,dz),need=r+c.r;if(dist<need&&dist>.0001){const k=(need-dist)/dist;pos.x+=dx*k;pos.z+=dz*k;}}}
function tabsTorque(f,dir,power=1){
  if(!f?.tabs||f.ragdoll?.active)return;const n=V3D.copy(dir).setY(0);if(n.lengthSq()<.0001)return;n.normalize();
  // local forward/right determine which way the active ragdoll tips.
  const yaw=f.root.rotation.y,fx=Math.sin(yaw),fz=Math.cos(yaw),rx=fz,rz=-fx;
  const forward=n.x*fx+n.z*fz,right=n.x*rx+n.z*rz;
  f.tabs.velX+=forward*power*.018;f.tabs.velZ-=right*power*.022;f.tabs.kickX+=forward*power*.0028;f.tabs.kickZ-=right*power*.0032;
  f.tabs.impact=Math.min(2.5,f.tabs.impact+power*.007);f.tabs.limbKick=Math.min(1.8,f.tabs.limbKick+power*.006);
}
function applyPhysicsImpulse(f,impulse){if(!f?.physics||f.ragdoll?.active)return;f.physics.velocity.addScaledVector(impulse,1/Math.max(1,f.physics.mass));tabsTorque(f,impulse,impulse.length());}
function applyHorizontalImpulse(f,dir,power){const n=V3E.copy(dir).setY(0);if(n.lengthSq()<.0001)return;n.normalize();applyPhysicsImpulse(f,n.multiplyScalar(power));}
function constrainFighterPhysics(f){
  const beforeX=f.root.position.x,beforeZ=f.root.position.z;resolveArena(f.root.position,f.physics?.radius||.53);
  if(!f.physics)return;const dx=f.root.position.x-beforeX,dz=f.root.position.z-beforeZ;
  if(Math.abs(dx)>.0001)f.physics.velocity.x*=-.22;if(Math.abs(dz)>.0001)f.physics.velocity.z*=-.22;
}
function fighterBeyondArenaEdge(f){return Math.hypot(f.root.position.x,f.root.position.z)>ARENA_RADIUS+.10;}
function beginLavaDeath(f,now=performance.now()){
  if(!arenaOptions.lethalLava||game.execution||f._lavaDeath||game.over)return false;
  f._lavaDeath=true;game.over=true;game.paused=false;game.cineVariant='MUSTAFAR — LAVA FALL';game.guard=false;game.enemyGuard=false;game.playerMove=null;game.enemyMove=null;game.playerActiveStart=game.playerActiveEnd=game.enemyActiveStart=game.enemyActiveEnd=0;
  stopManualSaber(true);stopRemoteManualSaber(true);clearTimers();clearSaberReaperFlights();
  if(f===anakin)game.playerHp=0;else game.enemyHp=0;
  const out=new THREE.Vector3(f.root.position.x,0,f.root.position.z);if(out.lengthSq()<.001)out.set(f===anakin?1:-1,0,0);out.normalize();
  beginRagdoll(f,new THREE.Vector3(out.x*1.55,-1.10,out.z*1.55),{recoverDelay:99999,shake:.30,allowExecution:true});
  if(f.ragdoll){f.ragdoll.lavaFall=true;f.ragdoll.lavaImpact=false;f.ragdoll.recoverAt=Infinity;f.ragdoll.angular.set((Math.random()-.5)*2.2,(Math.random()-.5)*1.3,(Math.random()<.5?-1:1)*(2.2+Math.random()*1.8));}
  toast('LAVA FALL','#ff8b4d',f===anakin?'ANAKIN HAS FALLEN':'OBI-WAN HAS FALLEN');
  later(()=>showEnd(f===obiwan),1150);return true;
}
function checkLavaFall(f,now=performance.now()){
  if(!arenaOptions.lethalLava||game.execution||f._lavaDeath||game.over)return false;
  if(fighterBeyondArenaEdge(f))return beginLavaDeath(f,now);return false;
}
function resolveFighterSeparation(){
  const pa=anakin.root.position,pb=obiwan.root.position,dx=pb.x-pa.x,dz=pb.z-pa.z,d=Math.hypot(dx,dz),need=(anakin.physics?.radius||.53)+(obiwan.physics?.radius||.53);
  if(d>=need||d<=.0001)return;
  const nx=dx/d,nz=dz/d,penetration=need-d,invA=1/anakin.physics.mass,invB=1/obiwan.physics.mass,invSum=invA+invB;
  const corr=Math.max(0,penetration-.01)*.86;pa.x-=nx*corr*(invA/invSum);pa.z-=nz*corr*(invA/invSum);pb.x+=nx*corr*(invB/invSum);pb.z+=nz*corr*(invB/invSum);
  const rvx=obiwan.physics.velocity.x-anakin.physics.velocity.x,rvz=obiwan.physics.velocity.z-anakin.physics.velocity.z,closing=rvx*nx+rvz*nz;
  if(closing<0){const restitution=.18,j=-(1+restitution)*closing/invSum;anakin.physics.velocity.x-=j*nx*invA;anakin.physics.velocity.z-=j*nz*invA;obiwan.physics.velocity.x+=j*nx*invB;obiwan.physics.velocity.z+=j*nz*invB;
    const shove=Math.min(72,Math.abs(closing)*38+penetration*80);tabsTorque(anakin,new THREE.Vector3(-nx,0,-nz),shove);tabsTorque(obiwan,new THREE.Vector3(nx,0,nz),shove);anakin.physics.balance=Math.max(0,anakin.physics.balance-shove*.0022);obiwan.physics.balance=Math.max(0,obiwan.physics.balance-shove*.0022);
  }
  constrainFighterPhysics(anakin);constrainFighterPhysics(obiwan);
}
function physicalHitImpulse(victim,attacker,amount,bladeVel=null,scale=1){
  if(victim.ragdoll?.active||!victim.physics)return;const away=V3F.copy(victim.root.position).sub(attacker.root.position).setY(0);if(away.lengthSq()<.001)away.set(0,0,1);away.normalize();
  let power=(55+amount*4.8)*scale;if(bladeVel){const tang=V3E.copy(bladeVel).setY(0);if(tang.lengthSq()>.01){tang.normalize();away.lerp(tang,.22).normalize();power+=Math.min(55,bladeVel.length()*1.2);}}
  applyHorizontalImpulse(victim,away,power);victim.physics.balance=Math.max(0,victim.physics.balance-amount*.030*scale);tabsTorque(victim,away,power*(.65+amount*.018));
  if(victim.tabs)victim.tabs.limbKick=Math.min(2,victim.tabs.limbKick+amount*.035);
}


// ---------------------------------------------------------------------------
// Experimental v1.39 active-ragdoll battle layer (TABS-style test)
// ---------------------------------------------------------------------------
function tabsBeginFall(f,now,reason='IMPACT'){
  if(f.ragdoll?.active||game.execution||game.assaultActive)return false;
  if(now-(f.tabs?.lastFall||0)<900)return false;
  const t=f.tabs||{};t.lastFall=now;
  const v=f.physics?.velocity||new THREE.Vector3();
  const planar=new THREE.Vector3(v.x,0,v.z);if(planar.length()<.25){const foe=f===anakin?obiwan:anakin;planar.copy(f.root.position).sub(foe.root.position).setY(0).normalize().multiplyScalar(1.0);} 
  const impulse=new THREE.Vector3(planar.x*1.15,.75+Math.random()*.45,planar.z*1.15);
  beginRagdoll(f,impulse,{recoverDelay:850+Math.random()*500,shake:.10,downY:-.72});
  if(f.ragdoll){f.ragdoll.angular.x+=(t.tiltX||0)*3.4;f.ragdoll.angular.z+=(t.tiltZ||0)*3.4;}
  if(f===anakin)ui.comboText.textContent='KNOCKED DOWN';else ui.enemyState.textContent='OFF BALANCE';
  return true;
}
function updateTabsPhysics(f,dt,now,isEnemy=false){
  // A scripted leap owns the root's altitude, tilt and limb poses until landing.
  // The balance layer previously wrote root.position.y every frame, flattening P2's arc.
  if(!f?.tabs||f.ragdoll?.active||game.execution||game.assaultActive||
     now<(f.specialDefenseUntil||0)||
     (f===anakin&&game.forceLeapActive)||(f===obiwan&&now<game.enemyForceLeapUntil))return;
  const t=f.tabs,p=f.physics;const foe=isEnemy?anakin:obiwan;
  const speed=Math.hypot(p.velocity.x,p.velocity.z),yaw=f.root.rotation.y;
  const fx=Math.sin(yaw),fz=Math.cos(yaw),rx=fz,rz=-fx;
  const forward=p.velocity.x*fx+p.velocity.z*fz,right=p.velocity.x*rx+p.velocity.z*rz;
  const instability=(1-clamp(p.balance,0,1));
  const wobble=Math.sin(now*.005+t.wobbleSeed)*(.018+instability*.095)+Math.sin(now*.011+t.wobbleSeed*2.1)*.012;
  const targetX=clamp(-forward*.055+t.kickX+wobble,-.58,.58);
  const targetZ=clamp(-right*.075+t.kickZ+Math.sin(now*.0067+t.wobbleSeed)*(.014+instability*.075),-.62,.62);
  // critically damped-ish active balance springs; low balance = softer controller.
  const stiffness=34*(.34+.66*p.balance),damping=8.2*(.45+.55*p.balance);
  t.velX+=(targetX-t.tiltX)*stiffness*dt;t.velZ+=(targetZ-t.tiltZ)*stiffness*dt;
  t.velX*=Math.exp(-damping*dt);t.velZ*=Math.exp(-damping*dt);
  t.tiltX+=t.velX*dt;t.tiltZ+=t.velZ*dt;
  t.kickX*=Math.exp(-5.4*dt);t.kickZ*=Math.exp(-5.4*dt);t.impact*=Math.exp(-2.8*dt);t.limbKick*=Math.exp(-4.0*dt);
  f.root.rotation.x=t.tiltX;f.root.rotation.z=t.tiltZ;
  // Keep the feet visually near the floor while the whole active ragdoll leans.
  f.root.position.y=Math.max(0,Math.min(.13,(Math.abs(t.tiltX)+Math.abs(t.tiltZ))*.085));
  // Loose-jointed secondary motion layered over attack/idle poses.
  const loose=.035+.12*instability+.055*t.limbKick;const nodes=[f.leftArm,f.rightArm,f.leftForearm,f.rightForearm,f.leftLeg,f.rightLeg,f.head];
  // Remove last frame's additive physics offsets before applying the new ones.
  for(const n of nodes){const o=t.jointOffsets.get(n);if(o){n.rotation.y-=o.y;n.rotation.z-=o.z;}}
  for(let i=0;i<nodes.length;i++){
    const n=nodes[i];if(!n||n.visible===false)continue;const amp=loose*(i<4?1:i<6?.65:.45);
    const oy=Math.sin(now*.010+i+t.wobbleSeed)*amp*.18,oz=Math.sin(now*.013+i*1.4+t.wobbleSeed)*amp*.16;
    n.rotation.y+=oy;n.rotation.z+=oz;t.jointOffsets.set(n,{y:oy,z:oz});
  }
  // Running, abrupt hits and low balance can topple the active ragdoll naturally.
  const tilt=Math.hypot(t.tiltX,t.tiltZ);const fallScore=tilt+instability*.52+Math.max(0,speed-2.5)*.09+t.impact*.10;
  if(fallScore>.72||p.balance<.055){tabsBeginFall(f,now,'BALANCE');return;}
  // Active balance slowly returns, but not instantly.
  p.balance=Math.min(1,p.balance+dt*(speed>.5?.075:.13));
}
function tabsSaberRecoil(attacker,defender,power=1){
  if(attacker?.tabs&&!attacker.ragdoll.active){const d=V3A.copy(attacker.root.position).sub(defender.root.position).setY(0);tabsTorque(attacker,d,18*power);attacker.physics.balance=Math.max(.05,attacker.physics.balance-.018*power);}
}

// ---------------------------------------------------------------------------
// Combat state + authored move library
// ---------------------------------------------------------------------------
const ui={
  intro:document.getElementById('intro'),startBtn:document.getElementById('startBtn'),qualityBtn:document.getElementById('qualityBtn'),arenaSizeBtn:document.getElementById('arenaSizeBtn'),saberFocusBtn:document.getElementById('saberFocusBtn'),focusLocalPressure:document.getElementById('focusLocalPressure'),focusEnemyPressure:document.getElementById('focusEnemyPressure'),focusStatus:document.getElementById('focusStatus'),lavaRuleBtn:document.getElementById('lavaRuleBtn'),
  playerName:document.getElementById('playerName'),playerTag:document.getElementById('playerTag'),playerHpText:document.getElementById('playerHpText'),playerHpBar:document.getElementById('playerHpBar'),playerHealthStack:document.getElementById('playerHealthStack'),playerStaminaLabel:document.getElementById('playerStaminaLabel'),playerForceLabel:document.getElementById('playerForceLabel'),playerDarkLabel:document.getElementById('playerDarkLabel'),staminaText:document.getElementById('staminaText'),staminaBar:document.getElementById('staminaBar'),forceText:document.getElementById('forceText'),forceBar:document.getElementById('forceBar'),darkText:document.getElementById('darkText'),darkBar:document.getElementById('darkBar'),
  enemyName:document.getElementById('enemyName'),enemyHpText:document.getElementById('enemyHpText'),enemyHpBar:document.getElementById('enemyHpBar'),enemyStaminaText:document.getElementById('enemyStaminaText'),enemyStaminaBar:document.getElementById('enemyStaminaBar'),enemyRageText:document.getElementById('enemyRageText'),enemyRageBar:document.getElementById('enemyRageBar'),enemyState:document.getElementById('enemyState'),
  bossHud:document.getElementById('bossHud'),bossOpponentLabel:document.getElementById('bossOpponentLabel'),bossName:document.getElementById('bossName'),bossStyle:document.getElementById('bossStyle'),bossState:document.getElementById('bossState'),bossHpText:document.getElementById('bossHpText'),bossHpBar:document.getElementById('bossHpBar'),bossHealthStack:document.getElementById('bossHealthStack'),bossStaminaBar:document.getElementById('bossStaminaBar'),bossRageBar:document.getElementById('bossRageBar'),bossResource1Label:document.getElementById('bossResource1Label'),bossResource2Label:document.getElementById('bossResource2Label'),
  moveName:document.getElementById('moveName'),comboText:document.getElementById('comboText'),roundLabel:document.getElementById('roundLabel'),
  guardCompass:document.getElementById('guardCompass'),guardLabel:document.getElementById('guardLabel'),attackDir:document.getElementById('attackDir'),guardDir:document.getElementById('guardDir'),combatCrosshair:document.getElementById('combatCrosshair'),crosshairStamina:document.getElementById('crosshairStamina'),crosshairStaminaFill:document.getElementById('crosshairStaminaFill'),
  qName:document.getElementById('qName'),eName:document.getElementById('eName'),xName:document.getElementById('xName'),qCd:document.getElementById('qCd'),eCd:document.getElementById('eCd'),xCd:document.getElementById('xCd'),fCd:document.getElementById('fCd'),vName:document.getElementById('vName'),vState:document.getElementById('vState'),abilityQ:document.getElementById('abilityQ'),abilityE:document.getElementById('abilityE'),abilityX:document.getElementById('abilityX'),abilityF:document.getElementById('abilityF'),abilityV:document.getElementById('abilityV'),
  toast:document.getElementById('toast'),cinematicCue:document.getElementById('cinematicCue'),damage:document.getElementById('damageFlash'),darkFlash:document.getElementById('darkFlash'),endPanel:document.getElementById('endPanel'),endTitle:document.getElementById('endTitle'),endText:document.getElementById('endText'),endKicker:document.getElementById('endKicker'),endHint:document.getElementById('endHint'),rematchBtn:document.getElementById('rematchBtn'),pauseBtn:document.getElementById('pauseBtn'),pausePanel:document.getElementById('pausePanel'),resumeBtn:document.getElementById('resumeBtn'),restartBtn:document.getElementById('restartBtn'),returnMenuBtn:document.getElementById('returnMenuBtn'),
  lanStatus:document.getElementById('lanStatus'),lanRole:document.getElementById('lanRole'),lanPeers:document.getElementById('lanPeers'),lanPing:document.getElementById('lanPing'),lanSnap:document.getElementById('lanSnap'),lanFps:document.getElementById('lanFps'),lobbyP1:document.getElementById('lobbyP1'),lobbyP2:document.getElementById('lobbyP2'),lanHint:document.getElementById('lanHint'),controllerStrip:document.getElementById('controllerStrip'),controllerTitle:document.getElementById('controllerTitle'),controllerStatus:document.getElementById('controllerStatus'),controllerPrompt:document.getElementById('controllerPrompt'),controllerMeta:document.getElementById('controllerMeta'),playerPanel:document.querySelector('.player-panel'),bossHud:document.getElementById('bossHud'),singleStartBtn:document.getElementById('singleStartBtn'),singleModeCard:document.getElementById('singleModeCard'),multiModeCard:document.getElementById('multiModeCard'),menuNetworkText:document.getElementById('menuNetworkText'),menuStatusLine:document.getElementById('menuStatusLine'),menuLobbyRole:document.getElementById('menuLobbyRole'),menuLobbyConnection:document.getElementById('menuLobbyConnection'),menuLobbyPing:document.getElementById('menuLobbyPing')
};

const X_SPECIAL_COOLDOWN_MS=11000;
const ASCEND_DURATION_MS=20000;
// Canonical fighters are fixed to simulation slots; solo player may control either slot.
const soloSelection={player:'anakin',computer:'obiwan'};
// Selection is independent for the two LAN seats; mirrors are valid.
const lanSelection={p1:'anakin',p2:'obiwan'};
function validCharacter(value){return value==='obiwan'?'obiwan':'anakin';}
function displayCharacter(value){return value==='obiwan'?'OBI-WAN KENOBI':'ANAKIN SKYWALKER';}
function seatCharacter(seat){
  return net.mode==='multiplayer'?validCharacter(lanSelection[seat]):(seat==='p2'?'obiwan':'anakin');
}
function seatCharacterName(seat,transformed=false){
  const character=seatCharacter(seat);
  return transformed?(character==='obiwan'?'DARTH KENOBI':'DARTH VADER'):displayCharacter(character);
}
function seatCharacterTag(seat,transformed=false){
  if(transformed)return seatCharacter(seat)==='obiwan'?'FALLEN MASTER':'SITH LORD';
  return seatCharacter(seat)==='obiwan'?'JEDI MASTER':'CHOSEN ONE';
}
function duelResultBody(winnerRole){
  const winner=winnerRole==='p2'?'p2':'p1',loser=winner==='p1'?'p2':'p1';
  const winnerName=seatCharacterName(winner,winner==='p1'?game.vader:game.enemySith),loserName=seatCharacterName(loser,loser==='p1'?game.vader:game.enemySith);
  if(net.mode==='single'){
    const humanRole=soloSelection.player==='obiwan'?'p2':'p1';
    return humanRole===winner?`You defeated ${loserName}.`:`${winnerName} defeated you.`;
  }
  return `PLAYER ${winner==='p1'?'1':'2'} (${winnerName}) defeated PLAYER ${loser==='p1'?'1':'2'} (${loserName}).`;
}
// Each seat has a stable mutable fighter object used throughout simulation, trails
// and snapshots. Cache alternate rig properties and swap them only between matches.
const characterRigCache={p1:{anakin:{...anakin}},p2:{obiwan:{...obiwan}}};
const FIGHTER_PRESETS={
 anakin:{name:'Anakin',mass:84,robe:0x3b3029,robe2:0x1f1b19,leather:0x4b3024,hair:0x4a3022,skin:0xc89878,saber:0x42bfff,hairStyle:'anakin',slimBody:true},
 obiwan:{name:'Obi-Wan',mass:80,robe:0xcbbda6,robe2:0x81684f,leather:0x6d4b32,hair:0x8d6444,skin:0xca9e82,saber:0x68c8ff,beard:true}
};
function applyLanFighterAppearances(){
 for(const [seat,fighter] of [['p1',anakin],['p2',obiwan]]){
  const character=net.mode==='multiplayer'?validCharacter(lanSelection[seat]):(seat==='p1'?'anakin':'obiwan');
  if(fighter.cfg?.name===FIGHTER_PRESETS[character].name)continue;
  let rig=characterRigCache[seat][character];
  if(!rig){const created=makeFighter(FIGHTER_PRESETS[character]);world.remove(created.root);rig={...created};characterRigCache[seat][character]=rig;}
  world.remove(fighter.root);Object.assign(fighter,rig);world.add(fighter.root);
  // Capture the current active rig into the cache (never cache the mutable slot).
  fighter.state.forceSaberEngaged=false;fighter.saberInFlight=false;
 }
}
function setLanChoices(p1,p2,relay=false){
  if(net.mode==='multiplayer'&&game.active)return;
  lanSelection.p1=validCharacter(p1);lanSelection.p2=validCharacter(p2);
  const h=document.getElementById('lanP1Character'),r=document.getElementById('lanP2Character');
  if(h)h.value=lanSelection.p1;if(r)r.value=lanSelection.p2;
  if(relay&&net.role==='p1')netSend({type:'character_roster',p1:lanSelection.p1,p2:lanSelection.p2});
  setLANStatus();
}

function soloAsObiWan(){return net.mode==='single'&&soloSelection.player==='obiwan'&&game.active;}
function localObiWanControls(){return net.role==='p2'||soloAsObiWan();}
function controlledObiWanHost(){return multiplayerActive()||soloAsObiWan();}

const ASCEND_REUSE_COOLDOWN_MS=40000;
const RAGDOLL_RECOVERY_SPEED=0.54;

const game={
  active:false,paused:false,over:false,execution:false,ascensionCinematic:false,vader:false,enemySith:false,playerAscended:false,enemyAscended:false,playerAscendUsed:false,enemyAscendUsed:false,playerAscendUntil:0,enemyAscendUntil:0,playerAscendCooldownUntil:0,enemyAscendCooldownUntil:0,playerTransformAt:0,enemyTransformAt:0,
  playerHp:100,playerMax:100,enemyHp:100,enemyMax:100,playerHealthBars:3,enemyHealthBars:3,playerHealthGatePending:false,enemyHealthGatePending:false,playerHealthGateUntil:0,enemyHealthGateUntil:0,playerHealthSwitches:0,enemyHealthSwitches:0,stamina:100,enemyStamina:100,force:100,enemyForce:100,dark:0,enemyRage:0,
  keys:new Set(),mouseX:.4,mouseY:0,queuedDir:null,attackDir:'right',guardDir:'right',enemyAttackDir:'left',enemyGuardDir:'left',guard:false,guardStarted:0,enemyGuard:false,enemyGuardUntil:0,
  manualSaber:{active:false,pointerId:null,prevX:.4,prevY:0,controlX:.25,controlY:0,vx:0,vy:0,pointerSpeed:0,swingEnergy:0,strokeDistance:0,prepUntil:0,lastMotion:0,lastSample:0,hitChain:0,hitChainUntil:0,blockedUntil:0,assistGain:1.85,hitReady:true,lastHitAt:0,lastHitVX:0,lastHitVY:0,resetTravel:0,fatigue:0,spinSpam:0,lastControlAngle:0,lastControlRadius:0,repetitionScore:0,motionHistory:[],patternTravel:0,lastPatternSample:0,dirBins:[],alternationStreak:0,repeatStreak:0,lastDirBin:-1,lateralDir:0,lateralTravel:0,lateralReversals:0,lastLateralReverseAt:0,hardRepeatUntil:0,hardRepeatConfidence:0,exhaustPressure:0,lowWarnedUntil:0},
  enemyManualSaber:{active:false,prevX:0,prevY:0,controlX:0,controlY:0,vx:0,vy:0,pointerSpeed:0,swingEnergy:0,strokeDistance:0,prepUntil:0,lastMotion:0,lastSample:0,hitChain:0,hitChainUntil:0,blockedUntil:0,assistGain:1.85,hitReady:true,lastHitAt:0,lastHitVX:0,lastHitVY:0,resetTravel:0,fatigue:0,spinSpam:0,lastControlAngle:0,lastControlRadius:0,repetitionScore:0,motionHistory:[],patternTravel:0,lastPatternSample:0,dirBins:[],alternationStreak:0,repeatStreak:0,lastDirBin:-1,lateralDir:0,lateralTravel:0,lateralReversals:0,lastLateralReverseAt:0,hardRepeatUntil:0,hardRepeatConfidence:0,exhaustPressure:0,lowWarnedUntil:0},
  playerMove:null,enemyMove:null,playerMoveStarted:0,enemyMoveStarted:0,playerActiveStart:0,playerActiveEnd:0,enemyActiveStart:0,enemyActiveEnd:0,playerRecoveryEnd:0,enemyRecoveryEnd:0,playerHitLock:0,enemyHitLock:0,
  playerStaggerUntil:0,enemyStaggerUntil:0,playerComboUntil:0,enemyComboUntil:0,playerComboKind:null,enemyComboKind:null,playerInvuln:0,enemyInvuln:0,playerExhaustUntil:0,enemyExhaustUntil:0,playerStaminaRegenDelayUntil:0,enemyStaminaRegenDelayUntil:0,localStaminaWarnUntil:0,clashCooldown:0,saberLockCooldown:0,guardBreakCooldown:0,dodgeCooldown:0,enemyBusyUntil:0,enemyNextAction:0,parryWindowUntil:0,parryCooldownUntil:0,enemyParryReadyUntil:0,enemyParryCooldownUntil:0,enemySpamRead:0,enemyGuardBrokenUntil:0,playerGuardBrokenUntil:0,enemyChokeUntil:0,enemyChokeRecoveryUntil:0,
  comboHistory:[],comboExpire:0,comboCount:0,score:0,cooldowns:{q:0,e:0,x:0},timers:[],freezeUntil:0,cameraShake:0,cameraRoll:0,assaultActive:false,assaultOwner:null,assaultUntil:0,assaultTarget:null,specialCounter:null,enemySpecialCooldown:0,
  assaultToken:0,specialCounter:null,cameraRecoverUntil:0,bladeSpeed:0,playerBladeVelocity:new THREE.Vector3(),enemyBladeVelocity:new THREE.Vector3(),playerBasePrev:new THREE.Vector3(),playerTipPrev:new THREE.Vector3(),enemyBasePrev:new THREE.Vector3(),enemyTipPrev:new THREE.Vector3(),quality:'cinematic',cineTarget:new THREE.Vector3(0,1.25,0),cineVariant:'',finisherPace:1,cineCameraLock:null,cinematicPerfUntil:0,forceLeapActive:false,forceLeapToken:0,forceLeapEnds:0,forceLeapBackward:false,enemyForceLeapUntil:0,leapCameraHold:null,padMoveX:0,padMoveY:0
};


// ---------------------------------------------------------------------------
// v1.42 LAN WebSocket layer — full two-player freeform saber parity
// Player 1 / Anakin owns the simulation. Player 2 / Obi-Wan sends input only.
// ---------------------------------------------------------------------------
const net={
  ws:null,role:'offline',requestedRole:'auto',id:null,connected:false,peerConnected:false,seq:0,lastInputSend:0,lastSnapshotSend:0,
  reconnectTimer:null,reconnectAttempts:0,reconnectPaused:false,pingTimer:null,
  ping:0,pingSent:0,targetSnapshot:null,targetSnapshotRecv:0,lastSnapshotAt:0,cinematic:false,visualVader:null,visualSith:null,
  snapshots:[],lastSnapshotSeq:0,snapshotHz:0,snapshotCount:0,snapshotWindowStart:performance.now(),clockOffset:null,stale:false,
  snapshotInterval:40,snapshotJitter:0,lastSnapshotRecv:0,renderDelay:72,
  renderFps:0,frameCount:0,frameWindowStart:performance.now(),
  // v1.76: acknowledgements ensure discrete combat inputs are not silently lost
  // behind lower-priority movement snapshots. Continuous movement is coalesced.
  pendingActions:new Map(),nextActionId:0,recentRemoteActions:new Set(),
  lastInputAck:0,inputRetries:0,lastActionLatency:0,
  local:{mx:0,my:0,lmb:false,rmb:false,moveX:0,moveY:0,keys:new Set()},
  p2Prediction:{initialized:false,px:0,py:0,pz:0,vx:0,vz:0,yaw:0,yawInit:false},
  p2Saber:{prevX:0,prevY:0,controlX:0,controlY:0,vx:0,vy:0,pointerSpeed:0,swingEnergy:0,lastSample:0,lastMotion:0},
  remote:{mx:0,my:0,lmb:false,rmb:false,moveX:0,moveY:0,keys:new Set(),lastRmb:false,lastGuard:false,lastLmb:false,viewQ:null},
  remoteCooldowns:{q:0,e:0,f:0,dodge:0,parry:0},
  eventSeq:0,lastRemoteEventSeq:0,lastHudUpdate:0,inputDirty:false,lastInputHeartbeat:0,mode:'menu'
};
const NET_NODES=['root','body','torsoRig','head','leftArm','rightArm','leftForearm','rightForearm','leftLeg','rightLeg','saberPivot'];
const NET_P0=new THREE.Vector3(),NET_P1=new THREE.Vector3(),NET_Q0=new THREE.Quaternion(),NET_Q1=new THREE.Quaternion(),NET_VIEW_Q=new THREE.Quaternion();
const P2_LOCAL_FREEFORM_NODES=new Set(['torsoRig','head','leftArm','rightArm','leftForearm','rightForearm','saberPivot']);
function netHost(){return net.role==='p1';}
function multiplayerActive(){return net.mode==='multiplayer'&&netHost()&&net.peerConnected;}
function netRemoteClient(){return net.role==='p2'||net.role==='spectator';}
function netSend(obj){if(net.ws&&net.ws.readyState===WebSocket.OPEN)net.ws.send(JSON.stringify(obj));}
function setLANStatus(){
  if(!ui.lanStatus)return;
  ui.lanStatus.dataset.role=net.role;
  document.body.classList.toggle('net-p1',net.role==='p1'&&!soloAsObiWan());
  const localCharacter=net.mode==='multiplayer'?(net.role==='p2'?lanSelection.p2:lanSelection.p1):(soloAsObiWan()?'obiwan':'anakin');
  document.body.classList.toggle('character-obiwan',localCharacter==='obiwan');
  document.body.classList.toggle('character-anakin',localCharacter==='anakin');
  document.body.classList.toggle('net-p2',localObiWanControls());
  // Keep diagnostics and tab title based on selected *appearance*, not seat abilities.
  const diag=document.querySelector('.telemetry-panel');
  if(diag)diag.dataset.fighterCaption=net.mode==='single'?`SOLO · ${displayCharacter(soloSelection.player)}`:`${net.role==='p2'?'PLAYER 2':net.role==='p1'?'PLAYER 1 · HOST':'SPECTATOR'} · ${displayCharacter(localCharacter)}`;
  if(net.mode==='multiplayer')document.title=`Duel of Mustafar · ${displayCharacter(lanSelection.p1)} vs ${displayCharacter(lanSelection.p2)}`;
  else document.title=`Duel of Mustafar · ${displayCharacter(soloSelection.player)} vs ${displayCharacter(soloSelection.computer)}`;
  ui.lanRole.textContent=soloAsObiWan()?'YOU · OBI-WAN · SOLO':net.role==='p1'?`YOU · P1 · ${displayCharacter(lanSelection.p1)}`:net.role==='p2'?`YOU · P2 · ${displayCharacter(lanSelection.p2)}`:net.role==='spectator'?'SPECTATOR':'CONNECTING';
  ui.lanPeers.textContent=net.connected?(net.peerConnected?'2 PLAYERS':'WAITING'):'OFFLINE';
  ui.lanPing.textContent=net.ping?`${Math.round(net.ping)} ms`:'-- ms';
  if(ui.lanSnap)ui.lanSnap.textContent=netRemoteClient()?`${Math.round(net.snapshotHz)} state/s${net.stale?' · STALE':''}`:'HOST';
  if(ui.lanFps){
    ui.lanFps.textContent=`${Math.round(net.renderFps)} fps`;
    const d=typeof renderDiagnostics!=='undefined'?renderDiagnostics:{pixelRatio:1,drawCalls:0,triangles:0,updateMs:0,renderMs:0};
    ui.lanFps.title=`Rendering ${d.pixelRatio.toFixed(2)}x · ${d.drawCalls} draw calls · ${d.triangles} triangles · JS simulation ${d.updateMs.toFixed(1)} ms · render submission ${d.renderMs.toFixed(1)} ms (excludes GPU time) · action ACK ${Math.round(net.lastActionLatency)} ms · ${net.inputRetries} retries`;
  }
  ui.lanStatus.classList.toggle('stale',!!net.stale);
  if(!net.connected&&net.reconnectAttempts>0&&ui.lanSnap)ui.lanSnap.textContent='RECONNECTING…';
  if(net.reconnectPaused&&ui.lanSnap)ui.lanSnap.textContent='WAITING FOR PLAYER 2';
  if(ui.menuNetworkText){ui.menuNetworkText.textContent=net.connected?(net.peerConnected?'LAN · 2 PLAYERS':'LAN · ONLINE'):'LAN · OFFLINE';ui.menuNetworkText.closest('.menu-network-chip')?.classList.toggle('online',!!net.connected);}
  if(ui.menuLobbyRole)ui.menuLobbyRole.textContent=net.role==='p1'?`PLAYER 1 · ${displayCharacter(lanSelection.p1)} · HOST`:net.role==='p2'?`PLAYER 2 · ${displayCharacter(lanSelection.p2)}`:net.role==='spectator'?'SPECTATOR':'CONNECTING';
  if(ui.menuLobbyConnection)ui.menuLobbyConnection.textContent=net.connected?(net.peerConnected?'2 PLAYERS CONNECTED':'WAITING FOR PLAYER 2'):'OFFLINE';
  if(ui.menuLobbyPing)ui.menuLobbyPing.textContent=net.ping?`${Math.round(net.ping)} ms`:'-- ms';
  if(ui.singleStartBtn){const canSolo=net.role==='p1'||net.role==='offline';ui.singleStartBtn.disabled=!canSolo;ui.singleStartBtn.textContent=canSolo?'START SINGLE PLAYER':'HOST ONLY';}
  const hostControls=net.role==='p1'||net.role==='offline';if(ui.arenaSizeBtn)ui.arenaSizeBtn.disabled=!hostControls;if(ui.lavaRuleBtn)ui.lavaRuleBtn.disabled=!hostControls;if(ui.saberFocusBtn)ui.saberFocusBtn.disabled=!hostControls;
  if(ui.lobbyP1){ui.lobbyP1.textContent=net.connected?`${displayCharacter(lanSelection.p1)} connected`:'Waiting…';ui.lobbyP1.classList.toggle('ready',net.connected);}
  if(ui.lobbyP2){ui.lobbyP2.textContent=net.peerConnected?`${displayCharacter(lanSelection.p2)} connected`:'Waiting…';ui.lobbyP2.classList.toggle('ready',net.peerConnected);}
  const lp1=document.getElementById('lanP1Character'),lp2=document.getElementById('lanP2Character');
  if(lp1){lp1.disabled=net.role!=='p1'||game.active;lp1.value=lanSelection.p1;}
  if(lp2){lp2.disabled=net.role!=='p2'||game.active;lp2.value=lanSelection.p2;}
  if(net.role==='p1'){
    ui.startBtn.disabled=!net.peerConnected;
    ui.startBtn.textContent=net.peerConnected?'START LAN DUEL':'WAITING FOR PLAYER 2';
    if(ui.lanHint)ui.lanHint.textContent='You are the physics host (P1). The LAN slots can choose appearances independently; movesets remain seat-specific.';
  }else if(net.role==='p2'){
    ui.startBtn.disabled=true;ui.startBtn.textContent='WAITING FOR HOST';
    if(ui.lanHint)ui.lanHint.textContent='You control P2. WASD move · LMB + mouse saber · RMB/Space guard & parry · Q/E/X/F abilities.';
  }else if(net.role==='spectator'){
    ui.startBtn.disabled=true;ui.startBtn.textContent='SPECTATING';
  }else{ui.startBtn.disabled=true;ui.startBtn.textContent='CONNECTING TO LAN';}
}
function connectLAN(){
  if(net.ws&&(net.ws.readyState===WebSocket.CONNECTING||net.ws.readyState===WebSocket.OPEN))return;
  if(net.reconnectTimer){clearTimeout(net.reconnectTimer);net.reconnectTimer=null;}
  if(location.protocol==='file:'){
    ui.startBtn.disabled=true;ui.startBtn.textContent='RUN START_LAN_GAME';
    if(ui.lanHint)ui.lanHint.textContent='This multiplayer build must be opened through START_LAN_GAME, not directly as a file.';
    return;
  }
  const proto=location.protocol==='https:'?'wss':'ws';
  const qs=new URLSearchParams(location.search);let requested=(qs.get('role')||'').toLowerCase();
  if(!requested){requested=['localhost','127.0.0.1','::1'].includes(location.hostname)?'p1':'p2';}
  if(requested==='host')requested='p1';if(requested==='player2')requested='p2';
  if(!['p1','p2','spectator'].includes(requested))requested='spectator';net.requestedRole=requested;
  let ws;
  try{ws=new WebSocket(`${proto}://${location.host}/ws?role=${encodeURIComponent(requested)}`);}catch{scheduleLANReconnect();return;}
  net.ws=ws;
  ws.addEventListener('open',()=>{
    if(net.ws!==ws)return;
    const returning=net.reconnectAttempts>0;net.connected=true;net.reconnectAttempts=0;net.stale=false;setLANStatus();net.pingSent=performance.now();netSend({type:'ping',t:net.pingSent});
    if(returning&&game.active)toast('LAN RECONNECTED','#b4ffd9');
  });
  ws.addEventListener('close',()=>{
    if(net.ws!==ws)return;
    net.ws=null;net.pendingActions.clear();net.connected=false;net.peerConnected=false;net.snapshots.length=0;net.targetSnapshot=null;net.lastSnapshotSeq=0;net.lastSnapshotRecv=0;resetP2Prediction();net.stale=true;
    net.local.keys.clear();net.local.lmb=false;net.local.rmb=false;net.local.moveX=0;net.local.moveY=0;
    if(game.active&&net.mode==='multiplayer'){
      if(netHost()&&!game.paused){game.paused=true;net.reconnectPaused=true;}
      else if(netRemoteClient())game.paused=true;
    }
    setLANStatus();if(game.active)toast('CONNECTION LOST','#ffb68f');scheduleLANReconnect();
  });
  ws.addEventListener('message',ev=>{
    if(net.ws!==ws)return;
    let msg;try{msg=JSON.parse(ev.data);}catch{return;}
    if(msg.type==='hello'){net.role=msg.role;net.id=msg.id;if(net.role==='p2')showMenuPanel('multiplayer');configureRemoteShadowBudget();applyRenderPipeline(false,true);if(net.role!==net.requestedRole&&net.requestedRole!=='spectator')toast('LAN ROLE BUSY','#ffb07a',`${net.requestedRole.toUpperCase()} ALREADY CONNECTED · SPECTATING`);setLANStatus();if(PAD.connected)updateControllerUI(getActiveGamepad());}
    else if(msg.type==='character_request'&&net.role==='p1'&&!game.active){setLanChoices(lanSelection.p1,msg.character,true);}
    else if(msg.type==='character_roster'&&net.role!=='p1'){setLanChoices(msg.p1,msg.p2,false);}
    else if(msg.type==='lobby'){
      const hadPeer=net.peerConnected;net.peerConnected=!!msg.p2;
      if(netHost()&&!hadPeer&&net.peerConnected){
        net.recentRemoteActions.clear();neutralizeRemotePlayer();
        if(net.reconnectPaused){game.paused=false;net.reconnectPaused=false;}
      }
      setLANStatus();
      if(netHost()&&net.peerConnected){sendArenaSettings();netSend({type:'character_roster',p1:lanSelection.p1,p2:lanSelection.p2});}
      if(multiplayerActive()&&game.active)netSend({type:'match',action:'start'});
    }
    else if(msg.type==='p2_left'&&netHost()){
      neutralizeRemotePlayer();net.peerConnected=false;
      if(game.active&&net.mode==='multiplayer'&&!game.paused){game.paused=true;net.reconnectPaused=true;}
      setLANStatus();if(game.active)toast('PLAYER 2 DISCONNECTED','#ffb68f');
    }
    else if(msg.type==='remote_input'&&netHost())receiveRemoteInput(msg.input||{});
    else if(msg.type==='snapshot'&&netRemoteClient()){receiveNetworkSnapshot(msg);if(!game.active)startRemoteGame();}
    else if(msg.type==='match'&&netRemoteClient()){if(msg.action==='start')startRemoteGame();else if(msg.action==='reset')resetRemoteGame();else if(msg.action==='menu')returnRemoteToMenu();}
    else if(msg.type==='combat_event'&&netRemoteClient()){
      const es=Number(msg.seq||0);if(es&&es<=net.lastRemoteEventSeq)return;if(es)net.lastRemoteEventSeq=es;
      const targetRole=String(msg.event?.targetRole||'');if(targetRole&&targetRole!==net.role)return;
      if(msg.event?.kind==='toast')toast(String(msg.event.text||''),String(msg.event.color||'#fff'),String(msg.event.sub||''),false);
      else if(msg.event?.kind==='end_screen')showEndForWinner(String(msg.event.winnerRole||'p1'),String(msg.event.kicker||'DUEL COMPLETE'),String(msg.event.body||'The duel is over.'));
      else if(msg.event?.kind==='arena_settings'){applyArenaSettings(!!msg.event.expanded,!!msg.event.lethalLava,msg.event.size);if(typeof msg.event.saberFocus==='boolean')applySaberFocus(msg.event.saberFocus);}
      else if(msg.event?.kind==='ascension_fx')playAscensionScreenFx(String(msg.event.side||'player')==='enemy');
      else if(msg.event?.kind==='ascendant_special_fx')playRemoteAscendantSpecialFx(String(msg.event.move||''),!!msg.event.isEnemy,!!msg.event.lethal,msg.event.projectile||null);
      else if(msg.event?.kind==='lava_finale_cut')remoteLavaFinaleCut(String(msg.event.part||''),msg.event.point,String(msg.event.victimSide||'player'));
      else if(msg.event?.kind==='saber_reaper_result'){
        const f=activeSaberReaperFlights.get(Number(msg.event.id));
        if(f?.remote)resolveSaberReaperFlight(f,String(msg.event.outcome||'missed'),performance.now());
      }
      else if(msg.event?.kind==='cinematic_cue')cinematicCue(String(msg.event.text||''),String(msg.event.sub||''),String(msg.event.color||'#fff'),Number(msg.event.duration||720),false);
    }
    else if(msg.type==='input_ack'&&net.role==='p2'){
      const id=Number(msg.actionId)||0,entry=net.pendingActions.get(id);
      if(entry){net.lastActionLatency=performance.now()-entry.started;net.pendingActions.delete(id);net.lastInputAck=id;}
    }
    else if(msg.type==='pong'){net.ping=Math.max(0,performance.now()-Number(msg.t||performance.now()));setLANStatus();}
    else if(msg.type==='host_left'){toast('HOST DISCONNECTED','#ffb68f');game.paused=true;net.stale=true;}
  });
  if(!net.pingTimer)net.pingTimer=setInterval(()=>{if(net.connected){net.pingSent=performance.now();netSend({type:'ping',t:net.pingSent});}},2000);
}
function scheduleLANReconnect(){
  if(net.reconnectTimer||net.connected)return;
  const delay=Math.min(6000,650*Math.pow(1.6,Math.min(6,net.reconnectAttempts++)));
  net.reconnectTimer=setTimeout(()=>{net.reconnectTimer=null;connectLAN();},delay);
  setLANStatus();
}
function beginRemoteManualSaber(now=performance.now()){
  const m=game.enemyManualSaber;
  if(!controlledObiWanHost()||!game.active||game.paused||game.over||game.execution||game.assaultActive||(typeof comboOpening==='function'&&comboOpening(obiwan,now))||obiwan.ragdoll.active||obiwan.state.attackDisabled||now<game.enemyStaggerUntil||now<game.enemyGuardBrokenUntil||now<m.blockedUntil||game.enemyMove)return false;
  if(game.enemyStamina<3)return false;
  const restSeconds=Math.max(0,now-m.lastHitAt-520)/1000;m.fatigue=Math.max(0,m.fatigue-restSeconds*.50);
  if(now>m.hitChainUntil){m.hitChain=0;m.fatigue=Math.max(0,m.fatigue-.18);}
  const freshStroke=(now-m.lastHitAt)>340||now>m.hitChainUntil;
  m.active=true;m.prevX=net.remote.mx;m.prevY=net.remote.my;m.controlX=clamp(net.remote.mx*.68,-.72,.72);m.controlY=clamp(net.remote.my*.68,-.72,.72);m.vx=m.vy=0;m.pointerSpeed=0;m.swingEnergy=0;m.strokeDistance=0;m.prepUntil=now+85;m.lastMotion=now;m.lastSample=now;m.hitChainUntil=Math.max(m.hitChainUntil,now+800);m.hitReady=freshStroke;m.resetTravel=0;m.lastControlAngle=Math.atan2(m.controlY,m.controlX);m.lastControlRadius=Math.hypot(m.controlX,m.controlY);
  game.enemyHitLock=0;game.enemyMove=null;game.enemyActiveStart=game.enemyActiveEnd=0;game.enemyGuard=false;game.enemyParryReadyUntil=0;
  return true;
}
function stopRemoteManualSaber(interrupted=false){
  const m=game.enemyManualSaber;if(!m.active)return;m.active=false;m.pointerSpeed=0;m.swingEnergy=0;m.strokeDistance=0;m.prepUntil=0;m.vx=m.vy=0;
  if(interrupted)m.blockedUntil=Math.max(m.blockedUntil,performance.now()+260);
}
function updateRemoteManualInput(mx,my,now=performance.now()){
  const m=game.enemyManualSaber,dt=Math.max(.008,(now-(m.lastSample||now))/1000),dx=mx-m.prevX,dy=my-m.prevY;
  m.vx=dx/dt;m.vy=dy/dt;m.pointerSpeed=Math.hypot(m.vx,m.vy);m.prevX=mx;m.prevY=my;m.lastSample=now;
  const travel=Math.hypot(dx,dy);if(travel>.0015)m.lastMotion=now;
  if(m.active){
    const gain=m.assistGain+clamp(m.pointerSpeed/16,0,.40);m.controlX=clamp(m.controlX+dx*gain,-1,1);m.controlY=clamp(m.controlY+dy*gain,-1,1);m.strokeDistance+=travel*gain;m.swingEnergy=Math.max(m.swingEnergy,m.pointerSpeed*1.20);
    updateRepetitionPattern(m,dx,dy,travel*gain,now);
    if(!m.hitReady){m.resetTravel+=travel*gain;const curLen=Math.hypot(m.vx,m.vy),lastLen=Math.hypot(m.lastHitVX,m.lastHitVY),dot=(curLen>.001&&lastLen>.001)?(m.vx*m.lastHitVX+m.vy*m.lastHitVY)/(curLen*lastLen):1;const reversed=dot<.28&&m.resetTravel>.105,fullyReset=(now-m.lastHitAt)>330&&m.resetTravel>.22;if((reversed||fullyReset)&&now-m.lastHitAt>215){m.hitReady=true;m.strokeDistance=0;m.swingEnergy*=.58;m.resetTravel=0;}}
    if(Math.abs(m.vy)>Math.abs(m.vx)*.82)game.enemyAttackDir='top';else game.enemyAttackDir=m.vx<0?'left':'right';
  }else{m.controlX=lerp(m.controlX,mx,.42);m.controlY=lerp(m.controlY,my,.42);}
}
// Stop sticky movement/guards after a lost connection or a newly joined client.
function neutralizeRemotePlayer(){
  net.remote.keys.clear();net.remote.lmb=false;net.remote.rmb=false;net.remote.moveX=0;net.remote.moveY=0;
  net.remote.lastLmb=false;net.remote.lastRmb=false;net.remote.lastGuard=false;
  game.enemyGuard=false;stopRemoteManualSaber(true);
}
function receiveRemoteInput(inp){
  const now=performance.now(),oldLmb=net.remote.lmb;
  // Ack commands independently from movement. A retransmitted command must
  // NEVER execute twice, even if a delayed ACK causes P2 to resend it.
  const commandId=Number(inp.actionId)||0;
  let newCommand=true;
  if(commandId>0&&netHost()){
    newCommand=!net.recentRemoteActions.has(commandId);
    if(newCommand){
      net.recentRemoteActions.add(commandId);
      if(net.recentRemoteActions.size>96){
        const oldest=net.recentRemoteActions.values().next().value;
        net.recentRemoteActions.delete(oldest);
      }
    }
    netSend({type:'input_ack',actionId:commandId});
  }
  const mx=clamp(Number(inp.mx)||0,-1,1),my=clamp(Number(inp.my)||0,-1,1);updateRemoteManualInput(mx,my,now);net.remote.mx=mx;net.remote.my=my;
  if(Array.isArray(inp.viewQ)&&inp.viewQ.length===4&&inp.viewQ.every(Number.isFinite))net.remote.viewQ=inp.viewQ.slice(0,4);
  net.remote.lmb=!!inp.lmb;net.remote.rmb=!!inp.rmb;net.remote.moveX=clamp(Number(inp.moveX)||0,-1,1);net.remote.moveY=clamp(Number(inp.moveY)||0,-1,1);net.remote.keys=new Set(Array.isArray(inp.keys)?inp.keys:[]);
  if(net.remote.lmb&&!oldLmb)beginRemoteManualSaber(now);else if(!net.remote.lmb&&oldLmb)stopRemoteManualSaber(false);
  net.remote.lastLmb=net.remote.lmb;
  if(inp.action&&newCommand)handleRemoteAction(inp.action);
}
function sendP2Input(action='',retryId=0){
  if(!localObiWanControls()||(net.role==='p2'&&!net.connected))return;
  if(action==='e'&&!retryId&&!game.enemyAscended)holdLeapCamera(1080);
  const now=performance.now(),solo=soloAsObiWan();
  // Never accumulate an unbounded queue of stale aim/movement packets behind
  // a critical dodge/parry input. Only the newest continuous state is useful.
  if(!solo&&!action&&(net.ws?.bufferedAmount||0)>16384){net.inputDirty=true;return;}
  net.lastInputSend=now;net.inputDirty=false;net.lastInputHeartbeat=now;
  const q=camera.quaternion;
  const msg={mx:net.local.mx,my:net.local.my,lmb:net.local.lmb,rmb:net.local.rmb,moveX:net.local.moveX,moveY:net.local.moveY,keys:[...net.local.keys],viewQ:[q.x,q.y,q.z,q.w],action};
  if(!solo&&action){
    net.pendingActions??=new Map();net.nextActionId??=0;
    const id=retryId||(++net.nextActionId);
    msg.actionId=id;
    if(!retryId)net.pendingActions.set(id,{action,started:now,lastSent:now,attempts:1});
    else {const pending=net.pendingActions.get(id);if(pending){pending.lastSent=now;pending.attempts++;net.inputRetries++;}}
  }
  if(solo)receiveRemoteInput(msg);else netSend({type:'input',seq:++net.seq,input:msg});
}
function markP2InputDirty(){if(localObiWanControls())net.inputDirty=true;}
function flushP2Input(now=performance.now()){
  if(!localObiWanControls()||(net.role==='p2'&&!net.connected))return;
  // High-priority command retry; deduplicated and ACK'd by the host.
  if(net.role==='p2')for(const [id,pending] of net.pendingActions){
    if(now-pending.started>1250||pending.attempts>7){net.pendingActions.delete(id);continue;}
    if(now-pending.lastSent>=135){sendP2Input(pending.action,id);break;}
  }
  // 30 Hz cap for continuous inputs; immediate event actions and button
  // releases still send synchronously from their own handlers.
  if((net.inputDirty&&now-net.lastInputSend>=33)||now-net.lastInputHeartbeat>=160)sendP2Input();
}
function startRemoteGame(){
  if(!netRemoteClient())return;const resuming=game.active&&net.mode==='multiplayer';net.mode='multiplayer';net.stale=false;
  ensureAudio();ui.intro.classList.remove('visible');document.body.classList.add('game-live');game.active=true;game.paused=false;ui.pauseBtn.style.display='none';applyLanFighterAppearances();
  if(net.role==='p2'){setLANStatus();ui.moveName.textContent='PLAYER 2 CONTROL';ui.roundLabel.textContent='LAN PLAYER 2';if(!resuming)toast('PLAYER 2','#ffd0bd',displayCharacter(lanSelection.p2));}
}
function resetRemoteGame(){clearFocusState();clearLavaFinaleFx();clearSaberReaperFlights();net.pendingActions.clear();net.snapshots.length=0;net.targetSnapshot=null;net.lastSnapshotAt=0;net.lastSnapshotSeq=0;resetP2Prediction();net.local.moveX=0;net.local.moveY=0;game.over=false;game.execution=false;ui.endPanel.classList.remove('visible');ui.endPanel.classList.remove('victory','defeat');if(ui.rematchBtn){ui.rematchBtn.disabled=false;ui.rematchBtn.textContent='REMATCH';}if(net.role==='p2')toast('DUEL RESET','#d9f4ff','WAIT FOR HOST STATE');}
function receiveNetworkSnapshot(msg){
  const snap=msg?.snapshot;if(!snap)return;const recv=performance.now(),seq=Number(msg.seq||0);
  if(seq&&seq<=net.lastSnapshotSeq)return;if(seq)net.lastSnapshotSeq=seq;
  if(snap?.g?.lanP1&&snap?.g?.lanP2){const changed=lanSelection.p1!==snap.g.lanP1||lanSelection.p2!==snap.g.lanP2;if(changed){lanSelection.p1=validCharacter(snap.g.lanP1);lanSelection.p2=validCharacter(snap.g.lanP2);if(net.mode==='multiplayer'){applyLanFighterAppearances();}}}
  net.targetSnapshot=snap;net.targetSnapshotRecv=recv;net.lastSnapshotAt=recv;net.stale=false;
  if(net.lastSnapshotRecv){const gap=recv-net.lastSnapshotRecv;net.snapshotInterval=lerp(net.snapshotInterval,gap,.12);net.snapshotJitter=lerp(net.snapshotJitter,Math.abs(gap-net.snapshotInterval),.10);}net.lastSnapshotRecv=recv;
  net.renderDelay=clamp(Math.max(58,net.snapshotInterval*1.70+net.snapshotJitter*1.75),58,110);
  const hostT=Number(snap.t);if(Number.isFinite(hostT)){const off=recv-hostT;net.clockOffset=net.clockOffset==null?off:lerp(net.clockOffset,off,.08);}
  net.snapshots.push({seq,recv,s:snap});if(net.snapshots.length>16)net.snapshots.splice(0,net.snapshots.length-16);
  net.snapshotCount++;const elapsed=recv-net.snapshotWindowStart;if(elapsed>=500){net.snapshotHz=net.snapshotCount*1000/elapsed;net.snapshotCount=0;net.snapshotWindowStart=recv;setLANStatus();}
}
function captureTransform(o){return [o.position.x,o.position.y,o.position.z,o.quaternion.x,o.quaternion.y,o.quaternion.z,o.quaternion.w];}
function captureFighter(f){
  const n={};for(const k of NET_NODES)n[k]=captureTransform(f[k]);
  const ragActive=!!f.ragdoll.active,ragPivot=(ragActive&&f.ragdoll.pivot)?captureTransform(f.ragdoll.pivot):null;
  return {n,vel:[f.physics.velocity.x,f.physics.velocity.y,f.physics.velocity.z],vis:{head:f.headRig?.visible??f.head?.visible??true,leftArm:f.leftArm.visible,rightArm:f.rightArm.visible,leftHand:f.leftHand.visible,rightHand:f.rightHand.visible,rightLeg:f.rightLeg.visible,leftLeg:f.leftLeg.visible,saber:f.saberPivot.visible,hair:f.hair.visible,vader:f.vader.visible,sith:f.sith.visible},state:{saberHand:f.state.saberHand,forceSaberDropped:!!f.state.forceSaberDropped,forceSaberEngaged:!!f.state.forceSaberEngaged,forceSaberReturning:!!f.state.forceSaberReturning,saberInFlight:!!f.saberInFlight,hands:{...f.state.hands},limbs:{...f.state.limbs}},rag:{active:ragActive,phase:f.ragdoll.phase||'',evasive:!!f.ragdoll.evasive,groundHits:f.ragdoll.groundHits||0,pivot:ragPivot}};
}
function makeSnapshot(now){
  return {t:now,a:captureFighter(anakin),o:captureFighter(obiwan),cam:{p:[camera.position.x,camera.position.y,camera.position.z],t:[game.cineTarget.x,game.cineTarget.y,game.cineTarget.z],f:camera.fov},g:{lanP1:lanSelection.p1,lanP2:lanSelection.p2,playerHp:game.playerHp,playerMax:game.playerMax,enemyHp:game.enemyHp,enemyMax:game.enemyMax,playerHealthBars:game.playerHealthBars,enemyHealthBars:game.enemyHealthBars,playerHealthGatePending:game.playerHealthGatePending,enemyHealthGatePending:game.enemyHealthGatePending,lavaFinale:!!game.lavaFinaleActive,lavaFinaleVictimSide:game.lavaFinaleVictimSide||'player',lavaBurnAge:game.lavaBurnAt?Math.max(1,now-game.lavaBurnAt):0,stamina:game.stamina,enemyStamina:game.enemyStamina,force:game.force,enemyForce:game.enemyForce,dark:game.dark,enemyRage:game.enemyRage,vader:game.vader,enemySith:game.enemySith,guard:game.guard,enemyGuard:game.enemyGuard,over:game.over,execution:game.execution,assaultActive:game.assaultActive,enemyState:ui.enemyState?.textContent||'',q:Math.max(0,game.cooldowns.q-now),e:Math.max(0,game.cooldowns.e-now),x:Math.max(0,game.cooldowns.x-now),f:Math.max(0,game.guardBreakCooldown-now),rq:Math.max(0,net.remoteCooldowns.q-now),re:Math.max(0,net.remoteCooldowns.e-now),rx:Math.max(0,game.enemySpecialCooldown-now),rf:Math.max(0,net.remoteCooldowns.f-now),rd:Math.max(0,net.remoteCooldowns.dodge-now),rp:Math.max(0,net.remoteCooldowns.parry-now),epr:Math.max(0,game.enemyParryReadyUntil-now),pgb:Math.max(0,game.playerGuardBrokenUntil-now),egb:Math.max(0,game.enemyGuardBrokenUntil-now),pcKind:comboOpening(anakin,now),ecKind:comboOpening(obiwan,now),pcRem:Math.max(0,game.playerComboUntil-now),ecRem:Math.max(0,game.enemyComboUntil-now),pst:Math.max(0,game.playerStaggerUntil-now),est:Math.max(0,game.enemyStaggerUntil-now),pex:Math.max(0,game.playerExhaustUntil-now),eex:Math.max(0,game.enemyExhaustUntil-now),ebusy:Math.max(0,game.enemyBusyUntil-now),arenaExpanded:arenaOptions.expanded,arenaSize:arenaOptions.size,lethalLava:arenaOptions.lethalLava,saberFocus:saberFocusEnabled,focusGuardP:focusState.guardP,focusGuardE:focusState.guardE,focusChainP:focusState.chainP,focusChainE:focusState.chainE,focusChainPUntil:Math.max(0,focusState.chainPUntil-now),focusChainEUntil:Math.max(0,focusState.chainEUntil-now),focusDodgeLockP:Math.max(0,focusState.dodgeLockP-now),focusDodgeLockE:Math.max(0,focusState.dodgeLockE-now),ascensionCinematic:game.ascensionCinematic,playerAscended:game.playerAscended,enemyAscended:game.enemyAscended,playerAscendUsed:game.playerAscendUsed,enemyAscendUsed:game.enemyAscendUsed,paRem:Math.max(0,game.playerAscendUntil-now),eaRem:Math.max(0,game.enemyAscendUntil-now),pAcRem:Math.max(0,game.playerAscendCooldownUntil-now),eAcRem:Math.max(0,game.enemyAscendCooldownUntil-now),eLeapRem:Math.max(0,game.enemyForceLeapUntil-now),pDefRem:Math.max(0,(anakin.specialDefenseUntil||0)-now),eDefRem:Math.max(0,(obiwan.specialDefenseUntil||0)-now),pTransformAge:Math.max(0,now-game.playerTransformAt),eTransformAge:Math.max(0,now-game.enemyTransformAt)}};
}
function sendSnapshot(now){if(!multiplayerActive()||now-net.lastSnapshotSend<33)return;if(net.ws?.bufferedAmount>131072)return;net.lastSnapshotSend=now;netSend({type:'snapshot',snapshot:makeSnapshot(now)});}
function applyTransform(o,a,k=1,b=null){
  if(!a)return;
  if(b){
    o.position.set(lerp(a[0],b[0],k),lerp(a[1],b[1],k),lerp(a[2],b[2],k));
    NET_Q0.set(a[3],a[4],a[5],a[6]);NET_Q1.set(b[3],b[4],b[5],b[6]);o.quaternion.slerpQuaternions(NET_Q0,NET_Q1,k);
  }else{
    o.position.set(a[0],a[1],a[2]);o.quaternion.set(a[3],a[4],a[5],a[6]);
  }
}
function applyFighterSnapshot(f,a,b=null,k=1,opts=null){
  if(!a)return;let early=a,late=b||a,blend=k;const skipRoot=!!opts?.skipRoot;
  // Never interpolate local transforms across a hierarchy change (upright <-> ragdoll).
  // Pick one side of the transition, then interpolate normally again once both snapshots
  // share the same hierarchy.
  if(!!early.rag?.active!==!!late.rag?.active){const chosen=blend<.5?early:late;early=chosen;late=chosen;blend=1;}
  const ragActive=!!late.rag?.active;
  // Host ragdolls temporarily re-parent body under a rotating pivot. Mirror that hierarchy
  // before applying local transforms; otherwise ragdoll-local coordinates make the remote
  // character sink through the floor.
  if(ragActive&&!f.ragdoll.pivot)ensureRagdollPivot(f);
  else if(!ragActive&&f.ragdoll.pivot)restoreRagdollRig(f);
  const skipNodes=opts?.skipNodes||null;
  // Limb ownership is authoritative: P2 must know about severed hands as well
  // as arms, or local blade/hand visibility and Force wielding diverge.
  for(const key of ['leftHand','rightHand'])if(typeof late.state?.hands?.[key]==='boolean')f.state.hands[key]=late.state.hands[key];
  for(const key of ['leftArm','rightArm','leftLeg','rightLeg'])if(typeof late.state?.limbs?.[key]==='boolean')f.state.limbs[key]=late.state.limbs[key];
  // Local transforms mean nothing if the saber changes from an arm to the body.
  if(late.state?.saberHand==='force')enableForceSaber(f);
  else if((late.state?.saberHand==='left'||late.state?.saberHand==='right')&&late.state.saberHand!==f.state.saberHand)setSaberHand(f,late.state.saberHand,false);
  if(typeof late.state?.forceSaberDropped==='boolean')f.state.forceSaberDropped=late.state.forceSaberDropped;
  if(typeof late.state?.forceSaberEngaged==='boolean')f.state.forceSaberEngaged=late.state.forceSaberEngaged;
  if(typeof late.state?.forceSaberReturning==='boolean')f.state.forceSaberReturning=late.state.forceSaberReturning;
  for(const key of NET_NODES){if((skipRoot&&key==='root')||(skipNodes&&skipNodes.has(key)))continue;applyTransform(f[key],early.n?.[key],blend,late.n?.[key]);}
  if(ragActive&&f.ragdoll.pivot){
    const ap=early.rag?.pivot,bp=late.rag?.pivot;
    if(ap&&bp)applyTransform(f.ragdoll.pivot,ap,blend,bp);else if(bp)applyTransform(f.ragdoll.pivot,bp);
  }
  if(!opts?.skipVelocity){
    if(early.vel&&late.vel){f.physics.velocity.set(lerp(early.vel[0]||0,late.vel[0]||0,blend),lerp(early.vel[1]||0,late.vel[1]||0,blend),lerp(early.vel[2]||0,late.vel[2]||0,blend));}
    else if(late.vel)f.physics.velocity.set(late.vel[0]||0,late.vel[1]||0,late.vel[2]||0);
  }
  // Saber parent/mode was reconciled before local transforms.
  if(typeof late.state?.saberInFlight==='boolean')f.saberInFlight=late.state.saberInFlight;
  const v=late.vis||{};for(const key of ['leftArm','rightArm','leftHand','rightHand','leftLeg','rightLeg'])if(typeof v[key]==='boolean')f[key].visible=v[key];
  if(typeof v.head==='boolean'){if(f.headRig)f.headRig.visible=v.head&&!f._headDetachedEffect;else if(f.head)f.head.visible=v.head&&!f._headDetachedEffect;}
  if(typeof v.saber==='boolean')f.saberPivot.visible=v.saber&&!f.saberInFlight;if(typeof v.hair==='boolean')f.hair.visible=v.hair;if(typeof v.vader==='boolean')f.vader.visible=v.vader;if(typeof v.sith==='boolean')f.sith.visible=v.sith;
  f.ragdoll.active=ragActive;f.ragdoll.phase=late.rag?.phase||'';f.ragdoll.evasive=!!late.rag?.evasive;f.ragdoll.groundHits=late.rag?.groundHits||0;
}

function resetP2Prediction(){
  const p=net.p2Prediction;p.initialized=false;p.vx=0;p.vz=0;p.yawInit=false;
}
function updateP2Facing(dt,hard=false){
  if(net.role!=='p2'||obiwan.ragdoll.active)return;
  const p=net.p2Prediction,dx=anakin.root.position.x-obiwan.root.position.x,dz=anakin.root.position.z-obiwan.root.position.z,dist=Math.hypot(dx,dz);
  if(!p.yawInit){p.yaw=dist>.001?Math.atan2(dx,dz):obiwan.root.rotation.y;p.yawInit=true;}
  // Very close positional jitter can make atan2 flip by 180 degrees. Keep the last
  // meaningful lock-on heading until the fighters have separated again.
  if(dist>.42){const desired=Math.atan2(dx,dz),k=1-Math.exp(-dt*(hard?30:20));p.yaw+=shortestAngle(p.yaw,desired)*k;}
  obiwan.root.rotation.y=p.yaw;obiwan.root.rotation.x=0;obiwan.root.rotation.z=0;
  // P2 receives body-local yaw from an older host snapshot. Freeform multiplayer combat
  // does not need body-spin yaw, so bleed it out quickly or the model can appear backwards
  // even while the root is correctly locked onto Anakin.
  if(!game.assaultActive&&!game.ascensionCinematic){const by=Math.atan2(Math.sin(obiwan.body.rotation.y),Math.cos(obiwan.body.rotation.y)),bk=1-Math.exp(-dt*18);obiwan.body.rotation.y=by*(1-bk);}
}
function updateP2Prediction(dt,now){
  if(net.role!=='p2')return;
  const latest=net.targetSnapshot,auth=latest?.o?.n?.root,p=net.p2Prediction;
  const authoritativeRagdoll=!!latest?.o?.rag?.active;
  const authoritativeCinematic=!!latest?.g?.execution||!!latest?.g?.assaultActive||!!latest?.g?.ascensionCinematic;
  if(!auth||authoritativeRagdoll||authoritativeCinematic||game.over){resetP2Prediction();return;}
  const hvx=latest?.o?.vel?.[0]||0,hvz=latest?.o?.vel?.[2]||0;
  // The snapshot position is one network trip old. Project it a short distance using the
  // host velocity before measuring prediction error, otherwise normal prediction lead is
  // mistaken for desync and the client continually drags Obi-Wan backwards.
  const age=clamp(((now-(net.targetSnapshotRecv||net.lastSnapshotAt))+Math.min(45,(net.ping||0)*.5))/1000,0,.10);
  const ax=auth[0]+hvx*age,ay=auth[1],az=auth[2]+hvz*age;
  if(!p.initialized){p.initialized=true;p.px=ax;p.py=ay;p.pz=az;p.vx=hvx;p.vz=hvz;}
  const ex=ax-p.px,ez=az-p.pz,err=Math.hypot(ex,ez);
  const rawInputX=clamp((net.local.keys.has('KeyD')?1:0)-(net.local.keys.has('KeyA')?1:0)+(net.local.moveX||0),-1,1),rawInputY=clamp((net.local.keys.has('KeyW')?1:0)-(net.local.keys.has('KeyS')?1:0)+(net.local.moveY||0),-1,1),hasMoveInput=Math.hypot(rawInputX,rawInputY)>.06;
  const hostMoveLocked=now<game.enemyStaggerUntil||now<game.enemyGuardBrokenUntil||now<game.enemyExhaustUntil||now<game.enemyBusyUntil-120;
  const predictMove=hasMoveInput&&!hostMoveLocked;
  if(err>3.6){
    // Severe divergence only: recover firmly but over several rendered frames instead of
    // performing the old visible one-frame teleport.
    const k=1-Math.exp(-dt*12);p.px=lerp(p.px,ax,k);p.pz=lerp(p.pz,az,k);p.py=lerp(p.py,ay,1-Math.exp(-dt*14));p.vx=lerp(p.vx,hvx,1-Math.exp(-dt*8));p.vz=lerp(p.vz,hvz,1-Math.exp(-dt*8));
  }else if(predictMove){
    // A generous dead-zone preserves responsive local WASD. Medium drift is corrected at
    // a capped world-space speed so reconciliation can never cancel movement input.
    if(err>.62){const corrSpeed=err>1.7?1.15:.58,maxCorrection=corrSpeed*dt,scale=Math.min(1,maxCorrection/Math.max(err,.0001));p.px+=ex*scale;p.pz+=ez*scale;}
    p.py=lerp(p.py,ay,1-Math.exp(-dt*9));
  }else{
    // Host-authoritative ability locks and released input converge briskly to the projected
    // host state, preventing Force Leap / stun / recovery from creating a later rubber-band.
    const reconcile=1-Math.exp(-dt*(hostMoveLocked?11:8.5));p.px=lerp(p.px,ax,reconcile);p.pz=lerp(p.pz,az,reconcile);p.py=lerp(p.py,ay,1-Math.exp(-dt*11));
    if(hostMoveLocked){p.vx=lerp(p.vx,hvx,1-Math.exp(-dt*12));p.vz=lerp(p.vz,hvz,1-Math.exp(-dt*12));}
  }
  let fx=anakin.root.position.x-p.px,fz=anakin.root.position.z-p.pz,fl=Math.hypot(fx,fz);if(fl<.001){fx=0;fz=-1;fl=1;}fx/=fl;fz/=fl;
  const rx=-fz,rz=fx,inputX=rawInputX,inputY=rawInputY,inputMag=Math.min(1,Math.hypot(inputX,inputY));let mx=fx*inputY+rx*inputX,mz=fz*inputY+rz*inputX;
  // Match the host's movement rules. Merely holding attack or guard no longer slows P2.
  // Only a genuinely high-energy saber swing gets the same 1.05 m/s / 55% accel penalty
  // used by the authoritative host simulation.
  const swingLocked=net.local.lmb&&(net.p2Saber.swingEnergy||0)>3.8;
  const legFactor=(obiwan.leftLeg.visible&&obiwan.rightLeg.visible)?1:(obiwan.leftLeg.visible||obiwan.rightLeg.visible)?.62:.28;
  const moving=predictMove,inputScale=moving?Math.max(.32,inputMag):1,maxSpeed=(swingLocked?1.05:obiwan.physics.maxSpeed)*(game.enemyAscended?1.16:1)*legFactor*inputScale,accel=obiwan.physics.accel*(swingLocked?.55:1);
  if(moving){const ml=Math.hypot(mx,mz);if(ml>.001){mx/=ml;mz/=ml;}p.vx+=mx*accel*inputMag*dt;p.vz+=mz*accel*inputMag*dt;const sp=Math.hypot(p.vx,p.vz);if(sp>maxSpeed){p.vx*=maxSpeed/sp;p.vz*=maxSpeed/sp;}}
  else{const d=Math.exp(-obiwan.physics.groundDrag*dt);if(!hostMoveLocked){p.vx*=d;p.vz*=d;}}
  p.px+=p.vx*dt;p.pz+=p.vz*dt;
  const pp=NET_P1.set(p.px,p.py,p.pz);resolveArena(pp,obiwan.physics.radius);p.px=pp.x;p.py=pp.y;p.pz=pp.z;
  const dx=p.px-anakin.root.position.x,dz=p.pz-anakin.root.position.z,dist=Math.hypot(dx,dz),need=anakin.physics.radius+obiwan.physics.radius;
  if(dist>0.001&&dist<need){const push=need-dist;p.px+=dx/dist*push;p.pz+=dz/dist*push;}
  obiwan.root.position.set(p.px,p.py,p.pz);obiwan.physics.velocity.x=p.vx;obiwan.physics.velocity.z=p.vz;
}
function updateP2VisualPointer(mx,my,now=performance.now()){
  const s=net.p2Saber,dt=Math.max(.008,(now-(s.lastSample||now))/1000),dx=mx-s.prevX,dy=my-s.prevY;s.vx=dx/dt;s.vy=dy/dt;s.pointerSpeed=Math.hypot(s.vx,s.vy);s.prevX=mx;s.prevY=my;s.lastSample=now;
  const travel=Math.hypot(dx,dy);if(travel>.0015)s.lastMotion=now;
  if(net.local.lmb){const gain=1.85+clamp(s.pointerSpeed/16,0,.40);s.controlX=clamp(s.controlX+dx*gain,-1,1);s.controlY=clamp(s.controlY+dy*gain,-1,1);s.swingEnergy=Math.max(s.swingEnergy||0,s.pointerSpeed*1.20);}else{s.controlX=lerp(s.controlX,mx,.42);s.controlY=lerp(s.controlY,my,.42);s.swingEnergy=Math.max(0,(s.swingEnergy||0)-dt*9);}
}
function freeformSaberViewBasis(fighter,opponent,viewQuat=null){
  const right=new THREE.Vector3(1,0,0),up=new THREE.Vector3(0,1,0),forward=new THREE.Vector3(0,0,-1);
  if(viewQuat){
    right.applyQuaternion(viewQuat);up.applyQuaternion(viewQuat);forward.applyQuaternion(viewQuat);
    return{right,up,forward};
  }
  // Fallback for a missed/old LAN input packet: approximate the same player-facing view
  // from the duel geometry instead of falling back to the host's P1 camera.
  forward.copy(opponent.root.position).sub(fighter.root.position).setY(0);
  if(forward.lengthSq()<.001)forward.set(0,0,1);forward.normalize();
  right.set(forward.z,0,-forward.x);up.set(0,1,0);
  return{right,up,forward};
}
function driveFreeformSaberPose(fighter,opponent,m,active,guard,mx,my,dt,now,viewQuat,incomingActive,perfectParry){
  const chest=worldPoint(fighter.markers.chest,new THREE.Vector3()),enemyChest=worldPoint(opponent.markers.chest,new THREE.Vector3());
  const basis=freeformSaberViewBasis(fighter,opponent,viewQuat),right=basis.right,up=basis.up,forward=basis.forward;
  // Canonical freeform blade model for both players. Obi-Wan no longer has separate
  // Soresu mouse/arm maths; character identity stays in idle/abilities/FX only.
  const attackCenter=enemyChest.clone().lerp(chest,.12).addScaledVector(forward,.05);
  const guardCenter=chest.clone().lerp(enemyChest,.38).addScaledVector(up,.05);
  const center=active?attackCenter:guardCenter;
  let targetWorld=center.clone().addScaledVector(right,mx*(active?1.00:.86)).addScaledVector(up,-my*(active?.94:.82));
  if(guard&&incomingActive&&perfectParry){
    const e0=new THREE.Vector3(),e1=new THREE.Vector3();saberSegment(opponent,e0,e1);
    targetWorld.lerp(e0.clone().lerp(e1,.58),.68);
  }
  const parent=fighter.saberPivot.parent;parent.updateWorldMatrix(true,false);const targetLocal=parent.worldToLocal(targetWorld.clone()),dir=targetLocal.sub(fighter.saberPivot.position);
  if(dir.lengthSq()>.0001){dir.normalize();const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,-1,0),dir),follow=1-Math.exp(-dt*(active?40:26));fighter.saberPivot.quaternion.slerp(q,follow);}
  const weaponArm=fighter.state.saberHand==='left'?fighter.leftArm:fighter.rightArm,weaponFore=fighter.state.saberHand==='left'?fighter.leftForearm:fighter.rightForearm,offArm=fighter.state.saberHand==='left'?fighter.rightArm:fighter.leftArm,offFore=fighter.state.saberHand==='left'?fighter.rightForearm:fighter.leftForearm,mirror=fighter.state.saberHand==='left'?-1:1;
  const fast=clamp(Math.max((m.swingEnergy||0)*1.08,(m.pointerSpeed||0)*.75)/5.0,0,1),k=1-Math.exp(-dt*20);
  weaponArm.rotation.x=lerp(weaponArm.rotation.x,-.46+my*.52-fast*.08,k);weaponArm.rotation.z=lerp(weaponArm.rotation.z,-mx*.70*mirror,k);weaponArm.rotation.y=lerp(weaponArm.rotation.y,mx*.22*mirror,k);
  weaponFore.rotation.x=lerp(weaponFore.rotation.x,-.60+my*.38+fast*.10,k);weaponFore.rotation.z=lerp(weaponFore.rotation.z,-mx*.42*mirror,k);weaponFore.rotation.y=lerp(weaponFore.rotation.y,-mx*.15*mirror,k);
  offArm.rotation.x=lerp(offArm.rotation.x,-.20-fast*.24,k*.68);offArm.rotation.z=lerp(offArm.rotation.z,(mx*.23-.13)*mirror,k*.68);offFore.rotation.x=lerp(offFore.rotation.x,-.32-fast*.20,k*.68);
  fighter.torsoRig.rotation.x=lerp(fighter.torsoRig.rotation.x,-.05+my*.09-fast*.05,k*.48);fighter.torsoRig.rotation.y=lerp(fighter.torsoRig.rotation.y,-mx*.20,k*.48);fighter.torsoRig.rotation.z=lerp(fighter.torsoRig.rotation.z,mx*.10,k*.48);
  fighter.head.rotation.y=lerp(fighter.head.rotation.y,mx*.10,k*.38);
  return fast;
}
function remoteViewQuaternion(){
  const q=net.remote.viewQ;if(!Array.isArray(q)||q.length!==4)return null;
  NET_VIEW_Q.set(q[0],q[1],q[2],q[3]);return NET_VIEW_Q.lengthSq()>.5?NET_VIEW_Q.normalize():null;
}
function p2VisualBladePose(dt,now){
  if(now<game.enemyForceLeapUntil)return;
  if(net.role!=='p2'||game.execution||game.assaultActive||obiwan.ragdoll.active||now<game.enemyExhaustUntil||now<game.enemyGuardBrokenUntil||now<game.enemyStaggerUntil||now<game.enemyBusyUntil-120)return;
  const attacking=net.local.lmb,guarding=net.local.rmb||net.local.keys.has('Space');if(!attacking&&!guarding)return;
  const s=net.p2Saber;if(now-(s.lastMotion||0)>48){s.pointerSpeed*=Math.exp(-dt*15);s.swingEnergy=Math.max(0,(s.swingEnergy||0)*Math.exp(-dt*10));}else s.swingEnergy=lerp(s.swingEnergy||0,s.pointerSpeed*1.12,1-Math.exp(-dt*15));
  const mx=attacking?s.controlX:net.local.mx,my=attacking?s.controlY:net.local.my;
  const playerActiveNow=(game.manualSaber.active&&game.manualSaber.swingEnergy>.34)||(now>=game.playerActiveStart&&now<=game.playerActiveEnd);
  driveFreeformSaberPose(obiwan,anakin,s,attacking,guarding,mx,my,dt,now,camera.quaternion,playerActiveNow,guarding&&now<=game.enemyParryReadyUntil);
  syncSaberVisual(obiwan);
}

function applyRemoteVisualModes(){
  document.body.classList.toggle('vader-mode',!!game.vader);document.body.classList.toggle('enemy-sith',!!game.enemySith);document.body.classList.toggle('player-ascendant',!!game.playerAscended);document.body.classList.toggle('enemy-ascendant',!!game.enemyAscended);
  if(net.visualVader!==game.vader){
    net.visualVader=game.vader;
    if(game.vader){(anakin.cfg.hairStyle==='anakin'?anakin.vader:anakin.sith).visible=true;anakin.hair.visible=false;anakin.torso.material=matStandard(0x090a0c,.28,.58);anakin.skirt.material=matStandard(0x101116,.45,.25);setBladeColor(anakin.saber,0xff3044);}
    else{anakin.vader.visible=false;anakin.torso.material=anakin.robe;anakin.skirt.material=anakin.robe2;setBladeColor(anakin.saber,0x42bfff);}
  }
  if(net.visualSith!==game.enemySith){
    net.visualSith=game.enemySith;
    if(game.enemySith){(obiwan.cfg.hairStyle==='anakin'?obiwan.vader:obiwan.sith).visible=true;obiwan.torso.material=matStandard(0x130d12,.31,.48);obiwan.skirt.material=matStandard(0x231018,.44,.22);setBladeColor(obiwan.saber,0xff2c40);}
    else{obiwan.sith.visible=false;obiwan.torso.material=obiwan.robe;obiwan.skirt.material=obiwan.robe2;setBladeColor(obiwan.saber,0x68c8ff);}
  }
  if(game.playerAscended)setBladeColor(anakin.saber,0xff1634);if(game.enemyAscended)setBladeColor(obiwan.saber,0xff1745);
}
function snapshotPair(now){
  const q=net.snapshots;if(!q.length)return null;if(q.length===1)return {a:q[0].s,b:q[0].s,k:1,extrapolate:0};
  // Keep enough buffered host history that packet jitter cannot make the remote fighter freeze at the newest sample.
  const offset=net.clockOffset??(q.at(-1).recv-(q.at(-1).s.t||0)),renderHost=now-offset-net.renderDelay,latest=q.at(-1);
  const latestT=Number(latest.s.t)||0;
  if(renderHost>latestT){return {a:latest.s,b:latest.s,k:1,extrapolate:clamp((renderHost-latestT)/1000,0,.065)};}
  while(q.length>3&&Number(q[1].s.t)<=renderHost)q.shift();
  let lo=q[0],hi=q[1]||q[0];
  for(let i=1;i<q.length;i++){if(Number(q[i].s.t)>=renderHost){hi=q[i];lo=q[i-1]||q[i];break;}lo=q[i];hi=q[i];}
  const t0=Number(lo.s.t),t1=Number(hi.s.t),k=t1>t0?clamp((renderHost-t0)/(t1-t0),0,1):1;
  return {a:lo.s,b:hi.s,k,extrapolate:0};
}
function applyNetworkSnapshot(dt,now){
  if(net.lastSnapshotAt&&now-net.lastSnapshotAt>650){if(!net.stale){net.stale=true;setLANStatus();}}
  const pair=snapshotPair(now);if(!pair)return;const s0=pair.a,s1=pair.b,k=pair.k,g=s1.g||{};
  const cinematic=!!g.execution||!!g.assaultActive||!!g.ascensionCinematic,localRagdoll=!!s1.o?.rag?.active;
  // The host authors the full leap path with Anime.js. P2 must display those
  // interpolated root/limb transforms, not run movement prediction over them.
  const leapRem=Number(net.targetSnapshot?.g?.eLeapRem)||0;
  const leapAge=now-(net.targetSnapshotRecv||now);
  const remoteLeaping=net.role==='p2'&&leapRem>Math.max(0,leapAge);
  const defenceAge=clamp(now-(net.targetSnapshotRecv||now),0,150);
  const remoteDefending=net.role==='p2'&&(Number(net.targetSnapshot?.g?.eDefRem)||0)>defenceAge;
  const predictLocal=net.role==='p2'&&!cinematic&&!localRagdoll&&!remoteLeaping&&!remoteDefending&&!g.over;
  applyFighterSnapshot(anakin,s0.a,s1.a,k);
  const p2FreeformOwned=predictLocal&&(s1.o?.state?.saberHand!=='force')&&(net.local.lmb||net.local.rmb||net.local.keys.has('Space'))&&!(Number(g.eex)>0||Number(g.egb)>0||Number(g.est)>0||Number(g.ebusy)>120);
  applyFighterSnapshot(obiwan,s0.o,s1.o,k,predictLocal?{skipRoot:true,skipVelocity:true,skipNodes:p2FreeformOwned?P2_LOCAL_FREEFORM_NODES:null}:null);
  if(pair.extrapolate>0){
    anakin.root.position.addScaledVector(anakin.physics.velocity,pair.extrapolate);
    if(net.role==='spectator')obiwan.root.position.addScaledVector(obiwan.physics.velocity,pair.extrapolate);
  }
  for(const key of ['playerHp','playerMax','enemyHp','enemyMax','playerHealthBars','enemyHealthBars','stamina','enemyStamina','force','enemyForce','dark','enemyRage'])if(Number.isFinite(g[key]))game[key]=g[key];game.playerHealthGatePending=!!g.playerHealthGatePending;game.enemyHealthGatePending=!!g.enemyHealthGatePending;game.lavaFinaleActive=!!g.lavaFinale;game.lavaFinaleVictimSide=g.lavaFinaleVictimSide==='enemy'?'enemy':'player';game.lavaBurnAt=game.lavaFinaleActive&&g.lavaBurnAge>0?now-g.lavaBurnAge:0;
  game.enemyForceLeapUntil=remoteLeaping?now+Math.max(0,leapRem-leapAge):0;
  game.remoteDefensePoseUntil=remoteDefending?now+Math.max(0,(Number(net.targetSnapshot?.g?.eDefRem)||0)-defenceAge):0;
  game.vader=!!g.vader;game.enemySith=!!g.enemySith;game.guard=!!g.guard;game.enemyGuard=!!g.enemyGuard;game.over=!!g.over;game.execution=!!g.execution;game.assaultActive=!!g.assaultActive;game.ascensionCinematic=!!g.ascensionCinematic;net.cinematic=cinematic;game.playerAscended=!!g.playerAscended;game.enemyAscended=!!g.enemyAscended;game.playerAscendUsed=!!g.playerAscendUsed;game.enemyAscendUsed=!!g.enemyAscendUsed;game.playerAscendUntil=now+(g.paRem||0);game.enemyAscendUntil=now+(g.eaRem||0);game.playerAscendCooldownUntil=now+(g.pAcRem||0);game.enemyAscendCooldownUntil=now+(g.eAcRem||0);if(Number.isFinite(g.pTransformAge)&&g.pTransformAge>0)game.playerTransformAt=now-g.pTransformAge;if(Number.isFinite(g.eTransformAge)&&g.eTransformAge>0)game.enemyTransformAt=now-g.eTransformAge;
  if(typeof g.arenaExpanded==='boolean'&&typeof g.lethalLava==='boolean'){
    const remoteSize=Number.isInteger(g.arenaSize)&&g.arenaSize>=0&&g.arenaSize<ARENA_SIZES.length?g.arenaSize:(g.arenaExpanded?1:0);
    if(remoteSize!==arenaOptions.size||g.lethalLava!==arenaOptions.lethalLava)applyArenaSettings(g.arenaExpanded,g.lethalLava,remoteSize);
  }
  if(typeof g.saberFocus==='boolean'&&typeof saberFocusEnabled==='boolean'&&g.saberFocus!==saberFocusEnabled)applySaberFocus(g.saberFocus);if(typeof focusState!=='undefined'&&typeof netRemoteClient==='function'&&netRemoteClient()){focusState.guardP=clamp(Number(g.focusGuardP)||0,0,100);focusState.guardE=clamp(Number(g.focusGuardE)||0,0,100);focusState.chainP=Number(g.focusChainP)||0;focusState.chainE=Number(g.focusChainE)||0;focusState.chainPUntil=now+Math.max(0,Number(g.focusChainPUntil)||0);focusState.chainEUntil=now+Math.max(0,Number(g.focusChainEUntil)||0);focusState.dodgeLockP=now+Math.max(0,Number(g.focusDodgeLockP)||0);focusState.dodgeLockE=now+Math.max(0,Number(g.focusDodgeLockE)||0);}
  const lockG=net.role==='p2'?(net.targetSnapshot?.g||g):g,lockAge=net.role==='p2'?clamp(now-(net.targetSnapshotRecv||now),0,150):0;game.playerGuardBrokenUntil=now+Math.max(0,(lockG.pgb||0)-lockAge);game.enemyGuardBrokenUntil=now+Math.max(0,(lockG.egb||0)-lockAge);game.playerComboUntil=now+Math.max(0,(lockG.pcRem||0)-lockAge);game.enemyComboUntil=now+Math.max(0,(lockG.ecRem||0)-lockAge);game.playerComboKind=lockG.pcKind||null;game.enemyComboKind=lockG.ecKind||null;game.playerStaggerUntil=now+Math.max(0,(lockG.pst||0)-lockAge);game.enemyStaggerUntil=now+Math.max(0,(lockG.est||0)-lockAge);game.playerExhaustUntil=now+Math.max(0,(lockG.pex||0)-lockAge);game.enemyExhaustUntil=now+Math.max(0,(lockG.eex||0)-lockAge);game.enemyBusyUntil=now+Math.max(0,(lockG.ebusy||0)-lockAge);game.enemyParryReadyUntil=now+Math.max(0,(lockG.epr||0)-lockAge);document.body.classList.toggle('execution',game.execution);
  if(predictLocal)updateP2Prediction(dt,now);else if(net.role==='p2')resetP2Prediction();
  if(net.cinematic&&s0.cam&&s1.cam){
    camera.position.set(lerp(s0.cam.p[0],s1.cam.p[0],k),lerp(s0.cam.p[1],s1.cam.p[1],k),lerp(s0.cam.p[2],s1.cam.p[2],k));
    game.cineTarget.set(lerp(s0.cam.t[0],s1.cam.t[0],k),lerp(s0.cam.t[1],s1.cam.t[1],k),lerp(s0.cam.t[2],s1.cam.t[2],k));
    camera.fov=lerp(s0.cam.f||47,s1.cam.f||47,k);camera.updateProjectionMatrix();camera.lookAt(game.cineTarget);
  }
  if(net.role==='p2'){
    // Host's P2 cooldowns are relative durations. Age the latest received sample
    // so an interrupted/countered X attack still greys out and counts down locally.
    const cg=net.targetSnapshot?.g||g,elapsed=Math.max(0,now-(net.targetSnapshotRecv||now));
    game.cooldowns.q=now+Math.max(0,(cg.rq||0)-elapsed);
    game.cooldowns.e=now+Math.max(0,(cg.re||0)-elapsed);
    game.cooldowns.x=now+Math.max(0,(cg.rx||0)-elapsed);
    game.guardBreakCooldown=now+Math.max(0,(cg.rf||0)-elapsed);
  }else{game.cooldowns.q=now+(g.q||0);game.cooldowns.e=now+(g.e||0);game.cooldowns.x=now+(g.x||0);game.guardBreakCooldown=now+(g.f||0);}
  if(ui.enemyState&&g.enemyState)ui.enemyState.textContent=g.enemyState;
  if(!game.over&&ui.endPanel.classList.contains('visible'))ui.endPanel.classList.remove('visible');
  applyRemoteVisualModes();syncSaberVisual(anakin);syncSaberVisual(obiwan);
}
function selectRemoteEnemyMove(){
  const x=net.remote.mx,y=net.remote.my;
  if(y<-.30)return game.enemySith?ENEMY_MOVES.sith:ENEMY_MOVES.precise;
  if(x<-.18)return ENEMY_MOVES.guardian;if(x>.55)return ENEMY_MOVES.wheel;return ENEMY_MOVES.riposte;
}
function remoteGuardBreak(){
  const now=performance.now();
  if(now<net.remoteCooldowns.f){remoteFeedback('GUARD BREAK RECHARGING','#ffc77d',`${((net.remoteCooldowns.f-now)/1000).toFixed(1)}s`);return;}
  if(game.enemyStamina<14){remoteFeedback('LOW STAMINA','#ffd36f','GUARD BREAK NEEDS 14 STAMINA');return;}
  if(obiwan.ragdoll.active||anakin.ragdoll.active){remoteFeedback('GUARD BREAK UNAVAILABLE','#ffad91','WAIT FOR BOTH FIGHTERS TO RECOVER');return;}
  if(obiwan.root.position.distanceTo(anakin.root.position)>1.82){remoteFeedback('GUARD BREAK MISSED','#ff9c79','OUT OF RANGE');return;}
  net.remoteCooldowns.f=now+7000;game.enemyStamina-=14;stopRemoteManualSaber(false);game.enemyGuard=false;
  const exhausted=game.stamina<=28;
  game.guard=false;game.parryWindowUntil=0;game.stamina=Math.max(0,game.stamina-30);
  const opening=game.vader?(exhausted?1080:900):(exhausted?1400:1160);
  game.playerGuardBrokenUntil=Math.max(game.playerGuardBrokenUntil,now+opening);game.playerStaggerUntil=Math.max(game.playerStaggerUntil,now+(game.vader?500:640));
  game.playerMove=null;game.playerActiveStart=game.playerActiveEnd=0;
  applyComboOpening(anakin,'exposed',Math.max(COMBO_EXPOSED_MS,opening),now);
  guardBreakGesture(obiwan);guardBrokenReaction(anakin,obiwan,opening);staggerPush(anakin,obiwan,exhausted?.62:.50,{knockdown:false});applyHorizontalImpulse(anakin,V3E.copy(anakin.root.position).sub(obiwan.root.position),exhausted?46:32);toast('GUARD BROKEN','#ffad91',exhausted?'SORESU LONG OPENING':'OBI-WAN OPENING');
}
function forcePushImpact(attacker,target,horizontal,lift,recoverDelay,shake){
  // Calculate separation when the gesture actually lands. No fixed X/Z axes
  // and no stale pre-animation direction; the host remains authoritative on LAN.
  const dir=target.root.position.clone().sub(attacker.root.position).setY(0);
  if(dir.lengthSq()<.0001){
    dir.set(Math.sin(attacker.root.rotation.y),0,Math.cos(attacker.root.rotation.y));
  }
  dir.normalize();
  const speed=horizontal+clamp((3.6-target.root.position.distanceTo(attacker.root.position))*.18,0,.35);
  const impulse=new THREE.Vector3(dir.x*speed,lift,dir.z*speed);
  beginRagdoll(target,impulse,{recoverDelay,shake,downY:-.70,strictLine:true,backFall:true,forcePush:true,lineDir:dir});
}
function remoteForcePush(){
  const now=performance.now();
  if(now<net.remoteCooldowns.q){remoteFeedback('FORCE PUSH RECHARGING','#aeeaff',`${((net.remoteCooldowns.q-now)/1000).toFixed(1)}s`);return;}
  if(game.enemyForce<24){remoteFeedback('LOW FORCE','#9edcff','FORCE PUSH NEEDS 24 FORCE');return;}
  if(obiwan.ragdoll.active)return;
  if(anakin.ragdoll.active){groundedSpecialFollowup(true,'push');return;}
  const dist=obiwan.root.position.distanceTo(anakin.root.position);if(dist>6.05){remoteFeedback('OUT OF RANGE','#9edcff','MOVE CLOSER FOR FORCE PUSH');return;}net.remoteCooldowns.q=now+4300;game.enemyForce-=24;stopRemoteManualSaber(false);game.enemyGuard=false;game.enemyBusyUntil=now+390;
  faceTarget(obiwan,anakin,1);cancelAnimations(obiwan);
  const offArm=obiwan.state.saberHand==='right'?obiwan.leftArm:obiwan.rightArm,offFore=obiwan.state.saberHand==='right'?obiwan.leftForearm:obiwan.rightForearm,weaponArm=obiwan.state.saberHand==='right'?obiwan.rightArm:obiwan.leftArm;
  // Obi-Wan's push is compact and defensive: free hand snaps forward while the saber stays close.
  anime({targets:offArm.rotation,keyframes:[{x:-.30,z:.10,duration:60},{x:-1.18,z:.02,duration:145},{x:-.28,z:.08,duration:190}],easing:'easeOutCubic'});
  anime({targets:offFore.rotation,keyframes:[{x:-.46,duration:60},{x:-.12,duration:145},{x:-.40,duration:190}],easing:'easeOutCubic'});
  anime({targets:weaponArm.rotation,keyframes:[{x:-.52,duration:110},{x:-.60,duration:150},{x:-.42,duration:150}],easing:'easeInOutSine'});
  anime({targets:obiwan.torsoRig.rotation,keyframes:[{x:-.08,duration:80},{x:-.18,duration:135},{x:-.04,duration:190}],easing:'easeOutCubic'});
  forceShockwave(obiwan.root.position.clone().add(new THREE.Vector3(0,1.1,0)),game.enemySith?0xff5060:0x91e6ff,1.15);sfx('force',1.15);toast('FORCE PUSH',game.enemySith?'#ff6a72':'#b9efff','OBI-WAN FORCE KNOCKDOWN');
  later(()=>{if(!game.execution&&!game.over&&!anakin.ragdoll.active)forcePushImpact(obiwan,anakin,5.45,.88,1080,.25);},95);
}
function maybeDashTumble(f,velocity,wantedDistance,actualDistance,now){
  // Only fast dodges can initiate this stumble, never scripted camera / finisher actions.
  if(!game.active||game.over||game.execution||game.assaultActive||f.ragdoll.active)return false;
  if(now-(f.tabs?.lastFall||0)<2600)return false;
  const other=f===anakin?obiwan:anakin;
  const toward=other.root.position.clone().sub(f.root.position).setY(0);
  if(toward.lengthSq()<.01)return false;toward.normalize();
  const sideLoad=Math.abs(velocity.x*toward.z-velocity.z*toward.x),balance=clamp(f.physics.balance,0,1);
  const blocked=clamp(1-actualDistance/Math.max(.1,wantedDistance),0,1);
  const landingRisk=clamp(.009+sideLoad*.020+(1-balance)*.09+blocked*.19,0,.26);
  if(Math.random()>=landingRisk)return false;
  f.tabs.lastFall=now;
  later(()=>{
    if(game.over||game.execution||game.assaultActive||f.ragdoll.active)return;
    const fallDirection=velocity.clone().setY(0).normalize();
    beginRagdoll(f,new THREE.Vector3(fallDirection.x*2.3,.65,fallDirection.z*2.3),{recoverDelay:400,shake:.08,downY:-.70});
    if(f.ragdoll){f.ragdoll.angular.x+=sideLoad*1.2;f.ragdoll.angular.z+=Math.sign(fallDirection.x*toward.z-fallDirection.z*toward.x)*1.5;}
    // The physical fall is its own feedback; no screen-obscuring stumble prompt.
  },115);
  return true;
}
function animateOrdinaryDodge(f,direction,destination,now){
  // LAN gameplay: the host owns the whole action, not just its destination.
  // Snapshots contain the root and every articulated joint, while the P2 client
  // suspends movement prediction until this authored motion has finished.
  const duration=370,lead=75,evade=170,recover=duration-lead-evade;
  cancelAnimations(f);
  f.specialDefenseUntil=now+duration+55;
  f.reactionUntil=Math.max(f.reactionUntil||0,now+duration+55);
  f.physics.velocity.set(0,0,0);
  const start=f.root.position.clone(),foe=f===anakin?obiwan:anakin;
  const toward=foe.root.position.clone().sub(start).setY(0).normalize();
  const side=toward.x*direction.z-toward.z*direction.x;
  const sign=Math.sign(side)||1;
  anime({targets:f.root.position,keyframes:[
    {x:start.x+.08*(destination.x-start.x),z:start.z+.08*(destination.z-start.z),duration:lead},
    {x:destination.x,z:destination.z,duration:evade},
    {x:destination.x,z:destination.z,duration:recover}],easing:'easeInOutCubic'});
  anime({targets:f.body.position,keyframes:[
    {y:-.14,duration:lead},{y:-.10,duration:evade},{y:0,duration:recover}],easing:'easeInOutSine'});
  anime({targets:f.torsoRig.rotation,keyframes:[
    {x:.15,y:-sign*.15,z:-sign*.13,duration:lead},
    {x:-.12,y:sign*.22,z:sign*.17,duration:evade},
    {x:0,y:0,z:0,duration:recover}],easing:'easeInOutCubic'});
  anime({targets:f.leftLeg.rotation,keyframes:[
    {x:sign>0?-.32:.28,duration:lead},{x:sign>0?.38:-.20,duration:evade},
    {x:0,duration:recover}],easing:'easeInOutQuad'});
  anime({targets:f.rightLeg.rotation,keyframes:[
    {x:sign>0?.28:-.32,duration:lead},{x:sign>0?-.20:.38,duration:evade},
    {x:0,duration:recover}],easing:'easeInOutQuad'});
  if(f.state.saberHand!=='force'){
    const arm=f.state.saberHand==='left'?f.leftArm:f.rightArm;
    const fore=f.state.saberHand==='left'?f.leftForearm:f.rightForearm;
    anime({targets:arm.rotation,keyframes:[
      {x:-.64,z:-sign*.25,duration:lead},{x:-.42,z:sign*.42,duration:evade},
      {x:-.32,z:0,duration:recover}],easing:'easeInOutQuad'});
    anime({targets:fore.rotation,keyframes:[
      {x:-.76,duration:lead},{x:-.55,duration:evade},
      {x:-.50,duration:recover}],easing:'easeInOutQuad'});
  }
}
function remoteDodge(){
  const now=performance.now();if(typeof comboReactionAllowed==='function'&&!comboReactionAllowed(obiwan,'dodge',now))return;if(trySpecialReaction(true,'dodge',now))return;if(game.assaultActive)return;if(obiwan.ragdoll.active){requestGroundRecovery(obiwan,now);return;}if(now<net.remoteCooldowns.dodge){remoteFeedback('DODGE RECHARGING','#d9f4ff',`${((net.remoteCooldowns.dodge-now)/1000).toFixed(1)}s`);return;}const focusDodge=typeof focusDodgeCost==='function'?focusDodgeCost(true,now):{cost:12,cooldown:460,stagger:0};if(!focusDodge){remoteFeedback('HIT CONFIRMED','#ffb88c','CLEAN OPENER · FOLLOW-UP WINDOW');return;}if(game.enemyStamina<focusDodge.cost){remoteFeedback('LOW STAMINA','#ffd36f',`DODGE NEEDS ${focusDodge.cost} STAMINA`);return;}net.remoteCooldowns.dodge=now+focusDodge.cooldown;game.enemyStamina-=focusDodge.cost;if(typeof focusCommitDodge==='function')focusCommitDodge(true,now,focusDodge);game.enemyStaggerUntil=Math.max(game.enemyStaggerUntil,now+focusDodge.stagger);game.enemyInvuln=now+340;stopRemoteManualSaber(false);game.enemyGuard=false;
  const to=V3A.copy(anakin.root.position).sub(obiwan.root.position).setY(0).normalize(),right=V3B.set(-to.z,0,to.x),v=V3C.set(0,0,0),keys=net.remote.keys;
  const dx=clamp((keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+(net.remote.moveX||0),-1,1),dy=clamp((keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0)+(net.remote.moveY||0),-1,1);if(Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>.18)v.addScaledVector(right,dx>0?1:-1);else if(Math.abs(dy)>.18)v.addScaledVector(to,dy>0?1:-1);else v.sub(to);v.normalize();
  const dest=obiwan.root.position.clone().addScaledVector(v,1.30);resolveArena(dest);
  animateOrdinaryDodge(obiwan,v,dest,now);
  maybeDashTumble(obiwan,v,1.30,obiwan.root.position.distanceTo(dest),now);
  remoteFeedback('DODGE','#d9f4ff','SORESU EVADE');
}
function computeForceLeapLanding(source,target,forward,backward){
  const dist=source.root.position.distanceTo(target.root.position);
  const landing=backward
    ?source.root.position.clone().addScaledVector(forward,-2.45)
    // At close range jump OVER the target, leaving a real 2.7m separation.
    :target.root.position.clone().addScaledVector(forward,dist<2.65?2.75:-1.18);
  resolveArena(landing,.54);
  return landing;
}
function holdLeapCamera(duration=1100){
  const actor=net.role==='p2'?obiwan:anakin,opponent=actor===anakin?obiwan:anakin;
  const back=actor.root.position.clone().sub(opponent.root.position).setY(0);
  if(back.lengthSq()<1e-4)back.set(0,0,1);back.normalize();
  const until=performance.now()+duration+150;
  game.leapCameraHold={back,until,releaseUntil:until+1250};
}
function remoteForceLeap(){
  if(game.assaultActive||game.execution||game.ascensionCinematic||game.over){remoteFeedback('FORCE LEAP UNAVAILABLE','#b9efff','WAIT FOR THE ACTIVE ATTACK TO END');return;}
  const now=performance.now();if(anakin.ragdoll?.active){groundedSpecialFollowup(true,'e');return;}if(now<net.remoteCooldowns.e){remoteFeedback('FORCE LEAP RECHARGING','#b9efff',`${((net.remoteCooldowns.e-now)/1000).toFixed(1)}s`);return;}if(game.enemyForce<18){remoteFeedback('LOW FORCE','#9edcff','FORCE LEAP NEEDS 18 FORCE');return;}if(obiwan.ragdoll.active){remoteFeedback('FORCE LEAP UNAVAILABLE','#b9efff','OBI-WAN IS DOWN');return;}net.remoteCooldowns.e=now+(game.enemySith?3500:4500);game.enemyForce-=18;game.enemyBusyUntil=now+760;game.enemyInvuln=Math.max(game.enemyInvuln,now+520);stopRemoteManualSaber(false);game.enemyGuard=false;
  // Remove pre-existing joint/root tweens and momentum that can fight the leap.
  cancelAnimations(obiwan);obiwan.physics.velocity.x=0;obiwan.physics.velocity.z=0;
  const to=V3A.copy(anakin.root.position).sub(obiwan.root.position).setY(0);if(to.lengthSq()<.001)to.set(0,0,1);to.normalize();const back=net.remote.keys.has('KeyS')||(net.remote.moveY||0)<-.55;
  const land=computeForceLeapLanding(obiwan,anakin,to,back);game.enemyForceLeapUntil=now+760;if(!game.cineCameraLock)holdLeapCamera(780);
  const start=obiwan.root.position.clone(),mid=start.clone().lerp(land,.5);mid.y=game.enemySith?2.05:1.8;
  const weaponArm=obiwan.state.saberHand==='right'?obiwan.rightArm:obiwan.leftArm,offArm=obiwan.state.saberHand==='right'?obiwan.leftArm:obiwan.rightArm;
  anime({targets:weaponArm.rotation,keyframes:[{x:-.86,z:.18,duration:150},{x:-.38,z:.42,duration:260},{x:-.48,z:.18,duration:270}],easing:'easeInOutSine'});
  anime({targets:offArm.rotation,keyframes:[{x:-.58,z:-.18,duration:150},{x:-.82,z:-.34,duration:260},{x:-.24,z:-.12,duration:270}],easing:'easeInOutSine'});
  anime({targets:obiwan.torsoRig.rotation,keyframes:[{x:.18,duration:125},{x:-.18,duration:275},{x:-.03,duration:300}],easing:'easeInOutQuad'});
  anime.timeline({easing:'easeInOutQuad',complete:()=>{
    obiwan.root.position.y=0;resolveArena(obiwan.root.position,.54);faceTarget(obiwan,anakin,1);
    if(!back&&!game.over&&!game.execution&&!obiwan.ragdoll.active){const t=performance.now();game.enemyGuard=true;game.enemyGuardUntil=Math.max(game.enemyGuardUntil,t+470);game.enemyParryReadyUntil=Math.max(game.enemyParryReadyUntil,t+470);game.enemyStamina=Math.min(100,game.enemyStamina+8);toast('SORESU LANDING','#cbefff','COUNTER STANCE READY');}
  }}).add({targets:obiwan.root.position,x:mid.x,z:mid.z,y:mid.y,duration:330,easing:'easeOutQuad'}).add({targets:obiwan.root.position,x:land.x,z:land.z,y:0,duration:310,easing:'easeInQuad'});
  forceShockwave(start.clone().add(new THREE.Vector3(0,.1,0)),game.enemySith?0xff5060:0xa4ebff,.55);toast(back?'EVASIVE FORCE LEAP':(game.enemySith?'SITH LEAP':'FORCE LEAP'),game.enemySith?'#ff6a72':'#b9efff',back?'BACKSTEP ARC':'TARGET LOCK LANDING');
}
function remoteSithDrain(){
  const now=performance.now();if(!game.enemySith){remoteFeedback('SITH DRAIN LOCKED','#ff737d','TRANSFORM FIRST');return false;}if(now<net.remoteCooldowns.q){remoteFeedback('SITH DRAIN RECHARGING','#ff737d',`${((net.remoteCooldowns.q-now)/1000).toFixed(1)}s`);return false;}if(game.enemyForce<27){remoteFeedback('LOW FORCE','#ff8a92','SITH DRAIN NEEDS 27 FORCE');return false;}if(obiwan.ragdoll.active||game.over||game.execution){remoteFeedback('SITH DRAIN UNAVAILABLE','#ff737d','WAIT FOR RECOVERY');return false;}
  if(anakin.ragdoll.active){groundedSpecialFollowup(true,'q');return false;}if(anakin.root.position.distanceTo(obiwan.root.position)>3.65){remoteFeedback('OUT OF RANGE','#ff8a92','MOVE CLOSER FOR SITH DRAIN');return false;}net.remoteCooldowns.q=now+5200;game.enemyForce-=27;game.enemyBusyUntil=now+980;stopRemoteManualSaber(false);game.enemyGuard=false;faceTarget(obiwan,anakin,1);
  const offArm=obiwan.state.saberHand==='right'?obiwan.leftArm:obiwan.rightArm,offFore=obiwan.state.saberHand==='right'?obiwan.leftForearm:obiwan.rightForearm;
  anime({targets:offArm.rotation,keyframes:[{x:-.34,z:-.08,duration:90},{x:-1.04,z:-.18,duration:220},{x:-.96,z:-.12,duration:430},{x:-.28,z:-.06,duration:250}],easing:'easeInOutCubic'});
  anime({targets:offFore.rotation,keyframes:[{x:-.46,duration:90},{x:-.18,duration:220},{x:-.22,duration:430},{x:-.38,duration:250}],easing:'easeInOutCubic'});
  anime({targets:obiwan.torsoRig.rotation,keyframes:[{x:-.06,duration:100},{x:-.15,y:.10,duration:220},{x:-.12,y:.08,duration:420},{x:-.03,y:0,duration:250}],easing:'easeInOutSine'});
  game.playerStaggerUntil=Math.max(game.playerStaggerUntil,now+680);applyComboOpening(anakin,'setup',COMBO_SETUP_MS,now);game.force=Math.max(0,game.force-28);game.stamina=Math.max(0,game.stamina-24);game.enemyHp=Math.min(game.enemyMax,game.enemyHp+11);game.enemyForce=Math.min(100,game.enemyForce+14);const drainPt=worldPoint(anakin.markers.chest,new THREE.Vector3());game.playerInvuln=0;damagePlayer(6.5,'chest',drainPt,'force');
  forceRing(anakin.root.position.clone().add(new THREE.Vector3(0,1.2,0)),0xff3749);forceRing(obiwan.root.position.clone().add(new THREE.Vector3(0,1.4,0)),0xa00024);sfx('force',1.1);toast('SITH DRAIN','#ff6673','FORCE & STAMINA STOLEN');return true;
}
// v1.89: punish windows are distinct from ordinary stagger. The host owns these
// absolute clocks; the local and remote fighter slots use exactly the same rule.
const COMBO_SETUP_MS=1250,COMBO_EXPOSED_MS=1450;
function comboOpening(f,now=performance.now()){
  const isEnemy=f===obiwan;
  return now<(isEnemy?game.enemyComboUntil:game.playerComboUntil)?(isEnemy?game.enemyComboKind:game.playerComboKind):null;
}
function applyComboOpening(f,kind,ms,now=performance.now()){
  if(!f||f.ragdoll?.active||game.execution||game.over)return;
  const isEnemy=f===obiwan,untilKey=isEnemy?'enemyComboUntil':'playerComboUntil',kindKey=isEnemy?'enemyComboKind':'playerComboKind';
  // An actual guard break or a missed super takes precedence over setup stun.
  if(comboOpening(f,now)==='exposed'&&kind==='setup')return;
  game[kindKey]=kind;game[untilKey]=Math.max(game[untilKey]||0,now+ms);
  // A fighter cannot keep an old mouse-held slash active throughout a stun.
  if(isEnemy){
    if(typeof stopRemoteManualSaber==='function')stopRemoteManualSaber(true);
    game.enemyMove=null;game.enemyActiveStart=game.enemyActiveEnd=0;
  }else{
    if(typeof stopManualSaber==='function')stopManualSaber(true);
    game.playerMove=null;game.playerActiveStart=game.playerActiveEnd=0;
  }
  if(kind==='exposed'){
    if(isEnemy){game.enemyGuard=false;game.enemyParryReadyUntil=0;game.enemyInvuln=Math.min(game.enemyInvuln,now);}
    else{game.guard=false;game.parryWindowUntil=0;game.playerInvuln=Math.min(game.playerInvuln,now);}
  }
}
function comboReactionAllowed(f,mode,now=performance.now(),opening=null){
  const kind=opening||comboOpening(f,now);
  return kind!=='exposed'&&(kind!=='setup'||mode!=='dodge');
}
function markSpecialLanded(owner){
  const sc=game.specialCounter;
  if(sc&&sc.kind==='x'&&sc.owner===owner)sc.landed=true;
}
function exposeMissedSpecial(owner,now=performance.now()){
  applyComboOpening(owner==='enemy'?obiwan:anakin,'exposed',COMBO_EXPOSED_MS,now);
}
function blockSetupSpecial(sc,defender,attacker,now){
  // A setup grants a standard block, NOT a perfect counter or a dodge.
  // The X cinematic is interrupted, but the attacker is not staggered.
  sc.countered=true;sc.blocked=true;
  if(sc.kind==='saber_projectile'){const flight=activeSaberReaperFlights.get(sc.flightId);if(flight)resolveSaberReaperFlight(flight,'blocked',now);}
  if(sc.kind==='x'){
    cancelAnimations(attacker);cancelAnimations(defender);
    game.assaultToken++;game.assaultActive=false;game.assaultOwner=null;game.assaultTarget=null;game.assaultUntil=0;
    attacker.forceSaberSpecialUntil=now;
    game.playerInvuln=Math.min(game.playerInvuln,now);game.enemyInvuln=Math.min(game.enemyInvuln,now);
    if(attacker===obiwan)game.enemyBusyUntil=Math.min(game.enemyBusyUntil,now+180);
    if(defender===obiwan){game.enemyBusyUntil=Math.min(game.enemyBusyUntil,now+130);game.enemyStaggerUntil=Math.min(game.enemyStaggerUntil,now+130);}
    else game.playerStaggerUntil=Math.min(game.playerStaggerUntil,now+130);
    defender.reactionUntil=now+130;attacker.reactionUntil=now+230;
    endCinematicCameraLock();
  }
  const at=worldPoint(defender.markers.chest,new THREE.Vector3());
  sparkBurst(at,0xaeeaff,12,.65);sfx('clash',.8);
  if(defender===obiwan)remoteFeedback('SPECIAL BLOCKED','#bfeeff');
  else toast('SPECIAL BLOCKED','#bfeeff',null,false);
  return true;
}
const SPECIAL_REACTION_COST={dodge:12,parry:18};
function openSpecialReaction(owner,kind,now,extraWindup=0){
  game.specialCounter={owner,kind,from:now,until:now+(kind==='x'?395+extraWindup:kind==='saber_projectile'?1800:285),countered:false,landed:false,defenderOpening:typeof comboOpening==='function'?comboOpening((owner==='player'||owner==='ascendant-player-special')?obiwan:anakin,now):null,defenderStamina:owner==='enemy'||owner==='ascendant-enemy-special'?game.stamina:game.enemyStamina};
  if(kind==='x')telegraphTarget(owner==='player'?obiwan:anakin,0xffd37c,Math.min(680,400+extraWindup));
  const hint=kind==='saber_projectile'?'WAIT FOR THE BLADE · SHIFT DODGE / SPACE PARRY':'SHIFT: DODGE  /  SPACE: PERFECT PARRY';
  if(owner==='player'||owner==='ascendant-player-special'){
    if(multiplayerActive())remoteFeedback('INCOMING SPECIAL','#ffd898',hint);
    else if(soloAsObiWan())toast('INCOMING SPECIAL','#ffd898',hint,false);
    else if(kind==='x'&&Math.random()<(game.specialCounter.defenderOpening==='setup'?.78:.24))later(()=>{
      if(game.assaultActive&&game.specialCounter?.owner==='player'&&!game.specialCounter.countered)
        trySpecialReaction(true,game.specialCounter?.defenderOpening==='setup'?'parry':Math.random()<.35?'parry':'dodge',performance.now());
    },205+Math.min(250,extraWindup*.35));
  }else{
    if(!soloAsObiWan())toast('INCOMING SPECIAL','#ffd898',hint,false);
    // In reversed solo mode Anakin is the AI defender, not Obi-Wan.
    if(kind==='x'&&soloAsObiWan()&&Math.random()<(game.specialCounter.defenderOpening==='setup'?.78:.24))later(()=>{
      if(game.assaultActive&&game.specialCounter?.owner==='enemy'&&!game.specialCounter.countered)
        trySpecialReaction(false,game.specialCounter?.defenderOpening==='setup'?'parry':Math.random()<.35?'parry':'dodge',performance.now());
    },205+Math.min(250,extraWindup*.35));
  }
}
function isAscendantSpecialEvaded(f){
  const sc=game.specialCounter;
  return !!(sc?.countered&&sc.kind==='ascendant'&&game.assaultActive&&
    ((f===anakin&&sc.owner==='ascendant-enemy-special')||(f===obiwan&&sc.owner==='ascendant-player-special')));
}
// v1.75: One lightweight, host-authored counter choreography for P1, P2 and solo.
// Every pose uses existing fighter joints; no new draw calls or per-frame allocations.
function animateSpecialCounterChoreography(defender,attacker,mode,now,kind){
  const parry=mode==='parry',mirror=defender.state.saberHand==='left'?-1:1;
  const forward=attacker.root.position.clone().sub(defender.root.position).setY(0);
  if(forward.lengthSq()<.0001)forward.set(0,0,1);
  forward.normalize();const lateral=new THREE.Vector3(-forward.z,0,forward.x);
  // Try both sides; take the one with enough physical arena clearance.
  const start=defender.root.position.clone(),distance=parry?.50:1.65;
  const sideA=start.clone().addScaledVector(lateral,distance).addScaledVector(forward,parry?-.10:-.38);
  const sideB=start.clone().addScaledVector(lateral,-distance).addScaledVector(forward,parry?-.10:-.38);
  resolveArena(sideA,.54);resolveArena(sideB,.54);
  const distA=start.distanceTo(sideA),distB=start.distanceTo(sideB);
  const sign=distA>=distB?1:-1,dest=sign>0?sideA:sideB;
  const body=defender.body,torso=defender.torsoRig,pivot=defender.saberPivot;
  const weapon=defender.state.saberHand==='left'?defender.leftArm:defender.rightArm;
  const weaponFore=defender.state.saberHand==='left'?defender.leftForearm:defender.rightForearm;
  const free=defender.state.saberHand==='left'?defender.rightArm:defender.leftArm;
  const left=defender.leftLeg,right=defender.rightLeg,head=defender.head;
  const duration=parry?480:475,enter=parry?115:90,action=parry?175:225,settle=duration-enter-action;
  // Move the root via one easing curve rather than teleporting at the hit frame.
  // Keep feet, torso and saber in phase with that motion.
  anime.remove(defender.root.position);
  if(defender.physics?.velocity?.multiplyScalar)defender.physics.velocity.multiplyScalar(.08);
  if(kind==='x'&&attacker.physics?.velocity?.multiplyScalar)attacker.physics.velocity.multiplyScalar(.08);
  anime({targets:defender.root.position,keyframes:[
    {x:start.x+(.10*(dest.x-start.x)),z:start.z+(.10*(dest.z-start.z)),duration:enter},
    {x:dest.x,z:dest.z,duration:action},
    {x:dest.x,z:dest.z,duration:settle}],easing:'easeInOutCubic'});
  anime({targets:body.position,keyframes:[
    {y:parry?-.09:-.16,duration:enter},
    {y:parry?-.055:.025,duration:action},
    {y:0,duration:settle}],easing:'easeInOutSine'});
  anime({targets:torso.rotation,keyframes:[
    {x:parry?-.15:.18,y:sign*(parry?-.15:-.28),z:-sign*.12,duration:enter},
    {x:parry?-.22:-.12,y:sign*(parry?.22:.24),z:sign*(parry?.10:.22),duration:action},
    {x:0,y:0,z:0,duration:settle}],easing:'easeInOutCubic'});
  anime({targets:left.rotation,keyframes:[
    {x:sign>0?-.32:.34,z:-.09*sign,duration:enter},
    {x:sign>0?.46:-.28,z:.10*sign,duration:action},
    {x:0,z:0,duration:settle}],easing:'easeInOutQuad'});
  anime({targets:right.rotation,keyframes:[
    {x:sign>0?.34:-.32,z:.09*sign,duration:enter},
    {x:sign>0?-.28:.46,z:-.10*sign,duration:action},
    {x:0,z:0,duration:settle}],easing:'easeInOutQuad'});
  anime({targets:head.rotation,keyframes:[
    {x:parry?-.04:.12,y:-sign*.16,duration:enter},
    {x:-.07,y:sign*.10,duration:action},
    {x:0,y:0,duration:settle}],easing:'easeInOutSine'});
  anime({targets:weapon.rotation,keyframes:[
    {x:parry?-1.04:-.52,z:mirror*(parry?.42:-.34*sign),duration:enter},
    {x:parry?-.47:-.64,z:mirror*(parry?-.68*sign:.26*sign),duration:action},
    {x:-.30,z:.14*mirror,duration:settle}],easing:'easeInOutQuart'});
  anime({targets:weaponFore.rotation,keyframes:[
    {x:parry?-1.12:-.64,z:mirror*(parry?.27:-.23*sign),duration:enter},
    {x:parry?-.54:-.77,z:mirror*(parry?-.45*sign:.18*sign),duration:action},
    {x:-.48,z:.07*mirror,duration:settle}],easing:'easeInOutQuart'});
  anime({targets:free.rotation,keyframes:[
    {x:parry?-.52:-.40,z:-.28*mirror,duration:enter},
    {x:parry?-.75:.12,z:-.40*mirror,duration:action},
    {x:-.12,z:-.12*mirror,duration:settle}],easing:'easeInOutQuad'});
  if(defender.state.saberHand!=='force'&&!defender.state.forceSaberDropped){
    anime({targets:pivot.rotation,keyframes:[
      {x:parry?-.90:-.35,z:mirror*(parry?.64:-.26*sign),duration:enter},
      {x:parry?-.25:-.55,z:mirror*(parry?-.83*sign:.40*sign),duration:action},
      {x:-.18,z:-.30*mirror,duration:settle}],easing:'easeInOutQuart'});
  }
  // Preserve the counter pose over the network after the X camera lock ends.
  defender.reactionUntil=Math.max(defender.reactionUntil||0,now+duration+80);
  defender.specialDefenseUntil=now+duration+80;
  if(kind==='x'){
    // The cancelled attacker visibly overcommits / recoils rather than snapping idle.
    const attackerBody=attacker.torsoRig,attackerWeapon=attacker.state.saberHand==='left'?attacker.leftArm:attacker.rightArm;
    const back=attacker.root.position.clone().addScaledVector(forward,.26);
    resolveArena(back,.54);
    anime({targets:attacker.root.position,x:back.x,z:back.z,duration:240,easing:'easeOutCubic'});
    anime({targets:attackerBody.rotation,keyframes:[
      {x:parry?.24:.18,y:sign*(parry?-.26:.18),duration:100},
      {x:-.13,y:-sign*.12,duration:195},
      {x:0,y:0,duration:190}],easing:'easeInOutCubic'});
    anime({targets:attackerWeapon.rotation,keyframes:[
      {x:parry?.44:-.20,z:sign*(parry?.42:.34),duration:105},
      {x:-.65,z:-sign*.22,duration:200},
      {x:-.32,z:0,duration:180}],easing:'easeInOutQuart'});
    attacker.reactionUntil=Math.max(attacker.reactionUntil||0,now+(parry?690:490));
    attacker.specialDefenseUntil=now+(parry?550:420);
  }
  if(parry){
    // One small, precise contact effect; no added lights, passes or particles per frame.
    const contact=defender.root.position.clone().lerp(attacker.root.position,.42);
    contact.y=1.35;sparkBurst(contact,0xd7f7ff,8,.48);sfx('clash',.70);
  }
}
function trySpecialReaction(isEnemy,mode,now=performance.now()){
  const sc=game.specialCounter;
  // Short LAN-only grace compensates for the P2 -> host network/frame boundary.
  // It does not grant an extra counter window to AI or local single player.
  const networkGrace=isEnemy&&multiplayerActive()?95:0;
  if(!sc||sc.countered||!game.assaultActive||game.execution||game.over||now<sc.from||now>sc.until+networkGrace)return false;
  // Reaper is a physical projectile. Reaction only succeeds as the blade closes,
  // not during a fixed timer at the beginning of Vader's casting animation.
  if(sc.kind==='saber_projectile'){
    const flight=activeSaberReaperFlights.get(sc.flightId);
    if(!flight||flight.remote||!['outbound','contactPending'].includes(flight.phase)||!flight.launched)return false;
    const defenderPoint=worldPoint(flight.target.markers.chest,new THREE.Vector3());
    if(flight.proj.position.distanceTo(defenderPoint)>2.65)return false;
  }
  if(isEnemy?!(sc.owner==='player'||sc.owner==='ascendant-player-special'):!(sc.owner==='enemy'||sc.owner==='ascendant-enemy-special'))return false;
  const defender=isEnemy?obiwan:anakin,attacker=isEnemy?anakin:obiwan;
  if(defender.ragdoll.active||(typeof comboReactionAllowed==='function'&&!comboReactionAllowed(defender,mode,now,sc.defenderOpening)))return false;
  if(mode==='parry'&&sc.defenderOpening==='setup')return blockSetupSpecial(sc,defender,attacker,now);
  const available=isEnemy?game.enemyStamina:game.stamina,cost=SPECIAL_REACTION_COST[mode];
  if((['ascendant','saber_projectile'].includes(sc.kind)?Math.max(available,sc.defenderStamina):available)<cost)return false;
  if(mode==='parry'&&(isEnemy?now<net.remoteCooldowns.parry:now<game.parryCooldownUntil))return false;
  if(isEnemy){game.enemyStamina-=cost;net.remoteCooldowns.dodge=now+580;if(mode==='parry')net.remoteCooldowns.parry=now+1150;}
  else{game.stamina-=cost;game.dodgeCooldown=now+580;if(mode==='parry')game.parryCooldownUntil=now+1150;}
  sc.countered=true;
  // Ascendant guard breakers sometimes impose costs before their first hit.
  // A successful read restores those setup penalties, not the attacker's ability cost.
  if(sc.kind==='ascendant'||sc.kind==='saber_projectile'){
    if(isEnemy){game.enemyStamina=Math.max(game.enemyStamina,sc.defenderStamina-cost);game.enemyGuardBrokenUntil=Math.min(game.enemyGuardBrokenUntil,now+120);game.enemyStaggerUntil=Math.min(game.enemyStaggerUntil,now+120);}
    else{game.stamina=Math.max(game.stamina,sc.defenderStamina-cost);game.playerGuardBrokenUntil=Math.min(game.playerGuardBrokenUntil,now+120);game.playerStaggerUntil=Math.min(game.playerStaggerUntil,now+120);}
  }
  if(sc.kind==='x'){cancelAnimations(attacker);cancelAnimations(defender);}
  // The counter is resolved on the authoritative host before the animation starts.
  animateSpecialCounterChoreography(defender,attacker,mode,now,sc.kind);
  // Projectile parries bounce the real blade off the guard; evades let it pass
  // the target and return. Neither outcome applies damage or knockdown.
  if(sc.kind==='saber_projectile'){
    const flight=activeSaberReaperFlights.get(sc.flightId);
    if(flight)resolveSaberReaperFlight(flight,mode==='parry'?'parried':'dodged',now);
  }
  // Other Ascendant sequences keep their authored visuals; their scripted
  // damage is suppressed for this defender until the move ends.
  if(sc.kind==='x'){
    attacker.forceSaberSpecialUntil=now;
    if(typeof exposeMissedSpecial==='function')exposeMissedSpecial(sc.owner,now);
    if(sc.owner==='player')game.playerInvuln=Math.min(game.playerInvuln,now);else game.enemyInvuln=Math.min(game.enemyInvuln,now);
    game.assaultToken++;game.assaultActive=false;game.assaultOwner=null;game.assaultTarget=null;
    game.assaultUntil=0;game.enemyBusyUntil=Math.min(game.enemyBusyUntil,now+200);
    game.playerStaggerUntil=Math.min(game.playerStaggerUntil,now+260);
    game.enemyStaggerUntil=Math.min(game.enemyStaggerUntil,now+260);
    // Do not truncate the recovery poses of the successful defender or attacker.
    anakin.reactionUntil=Math.max(now+260,anakin.specialDefenseUntil||0);
    obiwan.reactionUntil=Math.max(now+260,obiwan.specialDefenseUntil||0);
    endCinematicCameraLock();
    if(mode==='parry'){
      if(sc.owner==='enemy')game.enemyStaggerUntil=now+750;
      else game.playerStaggerUntil=now+750;
    }
  }
  if(isEnemy)remoteFeedback(mode==='parry'?'PERFECT COUNTER':'SPECIAL EVADED','#c6f7ff','THE OPENING WAS READ');
  else toast(mode==='parry'?'PERFECT COUNTER':'SPECIAL EVADED','#c6f7ff','THE OPENING WAS READ',false);
  return true;
}
function remoteBreakerAction(){
  const now=performance.now(),dist=anakin.root.position.distanceTo(obiwan.root.position);
  if(game.assaultActive||obiwan.ragdoll.active){remoteFeedback('BREAKER UNAVAILABLE','#cbefff');return;}
  if(anakin.ragdoll.active){groundedSpecialFollowup(true,'x');return;}
  if(now<game.enemySpecialCooldown){remoteFeedback(game.enemySith?'SITH BREAKER RECHARGING':'SORESU BREAKER RECHARGING',game.enemySith?'#ff7079':'#cbefff',`${((game.enemySpecialCooldown-now)/1000).toFixed(1)}s`);return;}
  if(game.enemyStamina<28){remoteFeedback('LOW STAMINA','#ffd36f','BREAKER NEEDS 28 STAMINA');return;}
  if(dist>3.15){remoteFeedback('OUT OF RANGE','#cbefff','MOVE CLOSER FOR BREAKER');return;}
  enemyKnockbackCombo();
}
function handleRemoteAction(action){
  if(!controlledObiWanHost()||!game.active||game.paused||game.over)return;
  if(comboOpening(obiwan)&&['q','e','x','f','v'].includes(action))return;
  if(obiwan.ragdoll.active&&['q','e','x','f'].includes(action)){bufferRecoveryAction(obiwan,action);return;}
  if(game.enemyAscended&&['q','e','x','f'].includes(action)){useEnemyAscendantAbility(action);return;}
  if(action==='q'){if(game.enemySith)remoteSithDrain();else remoteForcePush();}else if(action==='e')remoteForceLeap();else if(action==='x')remoteBreakerAction();else if(action==='f')remoteGuardBreak();else if(action==='dodge')remoteDodge();else if(action==='v'){if(game.enemySith){trySecondUltimate(true,true,false);}else if(game.enemyRage<100){remoteFeedback('ULTIMATE NOT READY','#ffb07a',`${Math.round(game.enemyRage)} / 100 FURY`);}else{stopRemoteManualSaber(false);becomeSithObiWan();}}
}
function updateRemotePlayerControl(dt,now){
  if(!controlledObiWanHost())return;const r=net.remote,guardHeld=r.rmb||r.keys.has('Space');
  if(guardHeld&&comboReactionAllowed(obiwan,'parry',now)&&(!r.lastGuard||game.specialCounter?.defenderOpening==='setup')&&trySpecialReaction(true,'parry',now)){r.lastGuard=true;r.lastRmb=r.rmb;return;}
  if(guardHeld&&comboReactionAllowed(obiwan,'parry',now)&&enemyCanDefend(now)&&game.enemyStamina>0){
    if(game.enemyManualSaber.active)stopRemoteManualSaber(false);
    if(!r.lastGuard&&now>=net.remoteCooldowns.parry){game.enemyParryReadyUntil=now+(game.enemySith?305:285);net.remoteCooldowns.parry=now+(game.enemySith?660:720);}
    game.enemyGuard=true;game.enemyGuardUntil=now+120;
  }else if(game.enemyGuard&&now>=game.enemyGuardBrokenUntil)game.enemyGuard=false;
  r.lastRmb=r.rmb;r.lastGuard=guardHeld;
}

// Keep the centre of the screen for decisions and meaningful combat outcomes,
// not routine move labels already evident from animation or the ability HUD.
const QUIET_TOAST_TITLES=new Set([
  'FORCE PUSH','SITH DRAIN','FORCE CHOKE','CHOKE RELEASE',
  'FORCE LEAP','SITH LEAP','EVASIVE FORCE LEAP','SORESU LANDING',
  'PLAYER 2','DUEL RESET','LAN DUEL','SINGLE PLAYER',
  'SITH LORD AWAKENS','SABER REAPER RECHARGING',
  'FORCE CATACLYSM RECHARGING','TYRANT RUPTURE RECHARGING'
]);
function shouldShowCombatToast(text){
  const title=String(text||'').trim();
  return !!title&&!QUIET_TOAST_TITLES.has(title)&&!title.startsWith('SABER TRANSFER —');
}
function toast(text,color='#fff',sub='',replicate=true){
  if(!shouldShowCombatToast(text))return;
  // One-line notice; secondary descriptions are redundant with the controls HUD.
  ui.toast.replaceChildren();
  const label=document.createElement('div');label.textContent=String(text);label.style.color=color;ui.toast.appendChild(label);
  anime.remove(ui.toast);ui.toast.style.opacity=0;
  anime({targets:ui.toast,keyframes:[{opacity:1,scale:[.94,1],duration:120},{opacity:1,duration:500},{opacity:0,scale:.98,duration:330}],easing:'easeOutQuad'});
  if(replicate&&multiplayerActive())netSend({type:'combat_event',seq:++net.eventSeq,event:{kind:'toast',text,color}});
}
// Fighter-scoped events must never be shown as the other player's personal status.
function fighterStatusToast(isEnemy,text,color='#fff'){
  if(multiplayerActive()){
    if(isEnemy)remoteFeedback(text,color);
    else if(netHost())toast(text,color,'',false);
  }else if(!!isEnemy===localObiWanControls())toast(text,color,'',false);
}
function remoteFeedback(text,color='#ffbe82',sub=''){if(soloAsObiWan()){toast(text,color,sub,false);return;}if(multiplayerActive())netSend({type:'combat_event',seq:++net.eventSeq,event:{kind:'toast',targetRole:'p2',text,color,sub}});}
function damageFlash(){anime.remove(ui.damage);ui.damage.style.opacity=0;anime({targets:ui.damage,keyframes:[{opacity:.75,duration:70},{opacity:0,duration:250}],easing:'easeOutQuad'});}
function hitStop(ms=55,shake=.16){game.freezeUntil=Math.max(game.freezeUntil,performance.now()+ms);game.cameraShake=Math.max(game.cameraShake,shake);}
function beginFinisherPacing(scale=1.45){
  const s=clamp(Number(scale)||1,1,2.25);game.finisherPace=s;anime.speed=1/s;
}
function endFinisherPacing(){game.finisherPace=1;anime.speed=1;}
function later(fn,ms){const scale=Math.max(1,Number(game.finisherPace)||1),t=setTimeout(fn,Math.max(0,ms)*scale);game.timers.push(t);return t;}
function clearTimers(){for(const t of game.timers)clearTimeout(t);game.timers.length=0;}

const HEALTH_BAR_COUNT=3;
function healthBarsRemaining(isEnemy=false){return isEnemy?game.enemyHealthBars:game.playerHealthBars;}
function healthCurrentHp(isEnemy=false){return isEnemy?game.enemyHp:game.playerHp;}
function healthCurrentMax(isEnemy=false){return isEnemy?game.enemyMax:game.playerMax;}
function healthTotalValue(isEnemy=false){const bars=Math.max(1,healthBarsRemaining(isEnemy)),hp=Math.max(0,healthCurrentHp(isEnemy)),max=Math.max(1,healthCurrentMax(isEnemy));return (bars-1)*max+hp;}
function healthTotalMax(isEnemy=false){return HEALTH_BAR_COUNT*Math.max(1,healthCurrentMax(isEnemy));}
function healthFractionTotal(isEnemy=false){return clamp(healthTotalValue(isEnemy)/healthTotalMax(isEnemy),0,1);}
function healthSwitchPending(isEnemy=false){return isEnemy?game.enemyHealthGatePending:game.playerHealthGatePending;}
function comboGateEndForDefender(isEnemy,now=performance.now()){
  let end=now+240;
  if(game.assaultActive)end=Math.max(end,game.assaultUntil+120);
  const attackerManual=isEnemy?game.manualSaber:game.enemyManualSaber;
  if(attackerManual?.hitChainUntil)end=Math.max(end,attackerManual.hitChainUntil+120);
  end=Math.max(end,isEnemy?game.playerRecoveryEnd:game.enemyRecoveryEnd);
  return end;
}
function pulseHealthHud(isEnemy){
  const localIsEnemy=localObiWanControls(),el=(isEnemy===localIsEnemy)?ui.playerPanel:ui.bossHud;if(!el)return;
  el.classList.remove('health-switch');void el.offsetWidth;el.classList.add('health-switch');later(()=>el.classList.remove('health-switch'),560);
}
function renderHealthStack(container,bars,hp,max){
  if(!container)return;bars=clamp(Math.round(Number(bars)||1),1,HEALTH_BAR_COUNT);const layers=[...container.querySelectorAll('[data-health-bar]')],consumed=HEALTH_BAR_COUNT-bars,frac=clamp((Number(hp)||0)/Math.max(1,Number(max)||1),0,1);
  for(let i=0;i<layers.length;i++){
    const layer=layers[i],fill=layer.querySelector('i');let width=100,state='reserve';
    if(i<consumed){width=0;state='exhausted';}
    else if(i===consumed){width=frac*100;state='active';}
    layer.classList.toggle('active',state==='active');layer.classList.toggle('reserve',state==='reserve');layer.classList.toggle('exhausted',state==='exhausted');if(fill)fill.style.width=`${width}%`;
  }
  container.setAttribute('aria-label',`${bars} health ${bars===1?'bar':'bars'} remaining; current bar ${Math.ceil(Math.max(0,hp))} of ${Math.ceil(max)}`);
}
function healthBarSwitchPushback(isEnemy){
  const fighter=isEnemy?obiwan:anakin,attacker=isEnemy?anakin:obiwan,dir=V3E.copy(fighter.root.position).sub(attacker.root.position).setY(0);if(dir.lengthSq()<.001)dir.set(0,0,isEnemy?-1:1);dir.normalize();
  const p=fighter.root.position.clone().addScaledVector(dir,.34);resolveArena(p,.54);forceRing(fighter.root.position.clone().add(new THREE.Vector3(0,.72,0)),isEnemy?0xff795f:0x7fd7ff,.55);sparkBurst(fighter.root.position.clone().add(new THREE.Vector3(0,.85,0)),isEnemy?0xffa080:0xaeeaff,18,.55);
  if(fighter.ragdoll?.active){fighter.ragdoll.velocity.addScaledVector(dir,1.25);fighter.ragdoll.velocity.y+=.18;}
  else{anime.remove(fighter.root.position);anime({targets:fighter.root.position,x:p.x,z:p.z,duration:190,easing:'easeOutQuad'});}
  game.cameraShake=Math.max(game.cameraShake,.11);sfx('clash',.48);
}
function queueHealthBarSwitch(isEnemy,now=performance.now()){
  const bars=healthBarsRemaining(isEnemy);if(bars<=1)return false;
  if(isEnemy){if(game.enemyHealthGatePending)return true;game.enemyHealthGatePending=true;game.enemyHp=0;game.enemyHealthGateUntil=comboGateEndForDefender(true,now);}
  else{if(game.playerHealthGatePending)return true;game.playerHealthGatePending=true;game.playerHp=0;game.playerHealthGateUntil=comboGateEndForDefender(false,now);}
  return true;
}
function resolveHealthBarSwitch(isEnemy,now=performance.now()){
  const pending=isEnemy?game.enemyHealthGatePending:game.playerHealthGatePending;if(!pending)return;
  let bars=healthBarsRemaining(isEnemy);if(bars<=1)return;
  bars--;
  if(isEnemy){game.enemyHealthBars=bars;game.enemyHp=game.enemyMax;game.enemyHealthGatePending=false;game.enemyHealthGateUntil=0;game.enemyInvuln=Math.max(game.enemyInvuln,now+520);game.enemyHealthSwitches++;game.enemyStaggerUntil=Math.max(game.enemyStaggerUntil,now+260);if(bars===2&&game.enemySith){game.enemyRage=100;game.enemyForce=Math.max(85,game.enemyForce);game.enemyStamina=Math.max(55,game.enemyStamina);game.enemyTransformAt=Math.min(game.enemyTransformAt||now,now-18000);}}
  else{game.playerHealthBars=bars;game.playerHp=game.playerMax;game.playerHealthGatePending=false;game.playerHealthGateUntil=0;game.playerInvuln=Math.max(game.playerInvuln,now+520);game.playerHealthSwitches++;game.playerStaggerUntil=Math.max(game.playerStaggerUntil,now+260);if(bars===2&&game.vader){game.dark=100;game.force=Math.max(85,game.force);game.stamina=Math.max(55,game.stamina);game.playerTransformAt=Math.min(game.playerTransformAt||now,now-18000);}}
  healthBarSwitchPushback(isEnemy);pulseHealthHud(isEnemy);const ascPrimed=bars===2&&((isEnemy&&game.enemySith)||(!isEnemy&&game.vader));fighterStatusToast(isEnemy,ascPrimed?'ASCENSION PRIMED':(bars===1?'FINAL HEALTH BAR':'2 HEALTH BARS LEFT'),isEnemy?'#ff9b7f':'#9edfff');
  game.comboHistory=[];game.comboCount=0;if(isEnemy){game.manualSaber.hitChain=0;game.manualSaber.hitChainUntil=0;}else{game.enemyManualSaber.hitChain=0;game.enemyManualSaber.hitChainUntil=0;}
}
function updateHealthGates(now=performance.now()){
  if(game.enemyHealthGatePending&&!game.assaultActive&&now>=game.enemyHealthGateUntil)resolveHealthBarSwitch(true,now);
  if(game.playerHealthGatePending&&!game.assaultActive&&now>=game.playerHealthGateUntil)resolveHealthBarSwitch(false,now);
}
const CINEMATIC_TITLES=new Set(['TIE EVACUATION','ORBITAL STRIKE','ZERO HOUR','NO DAWN']);
function cinematicCue(text,sub='',color='#fff',duration=720,replicate=true){
  if(!CINEMATIC_TITLES.has(text) && !/^(DEATH STAR PROTOCOL|ECLIPSE JUDGMENT)/.test(text))return;
  const el=ui.cinematicCue;if(!el)return;const b=el.querySelector('b'),sp=el.querySelector('span');if(b)b.textContent=text;if(sp)sp.textContent='';el.style.setProperty('--cue-color',color);anime.remove(el);el.style.opacity=0;anime({targets:el,keyframes:[{opacity:1,translateY:[8,0],duration:110},{opacity:1,duration:Math.max(180,duration-300)},{opacity:0,translateY:-5,duration:190}],easing:'easeOutQuad'});if(replicate&&multiplayerActive())netSend({type:'combat_event',seq:++net.eventSeq,event:{kind:'cinematic_cue',text,sub,color,duration:duration*Math.max(1,Number(game.finisherPace)||1)}});
}
function telegraphLine(from,to,color=0xff5570,duration=420){
  const geom=new THREE.BufferGeometry().setFromPoints([from.clone(),to.clone()]),mat=new THREE.LineBasicMaterial({color,transparent:true,opacity:.82,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}),line=new THREE.Line(geom,mat);world.add(line);anime({targets:mat,opacity:[.82,.08],duration,easing:'easeOutQuad'});later(()=>removeAscendantObject(line),duration+30);return line;
}
function telegraphTarget(target,color=0xff5570,duration=440){
  const p=worldPoint(target.markers.chest,new THREE.Vector3());forceRing(p.clone().add(new THREE.Vector3(0,-.42,0)),color,.78);flashLight(p,color,9);later(()=>forceRing(p.clone().add(new THREE.Vector3(0,-.42,0)),color,.50),Math.min(190,duration*.42));return p;
}
function readablePairShot(source,target,sideSign=1,distance=4.6,height=2.25,duration=320){
  const mid=source.root.position.clone().lerp(target.root.position,.5).add(new THREE.Vector3(0,1.05,0)),to=V3A.copy(target.root.position).sub(source.root.position).setY(0);if(to.lengthSq()<.001)to.set(0,0,-1);to.normalize();const right=V3B.set(to.z,0,-to.x);const pos=mid.clone().addScaledVector(right,distance*sideSign).add(new THREE.Vector3(0,height-1.05,0));cineShot(pos,mid,duration,'easeOutQuart');return{mid,to:to.clone(),right:right.clone()};
}


// Each move has a real wind-up, contact window, recovery, root motion and body choreography.
const MOVES={
  overhead:{name:'OVERHEAD BREAKER',dir:'top',dur:640,wind:205,active:[215,430],damage:12,stamina:13,reach:.46,root:.52,poses:[[-1.18,.02,-.08,.04],[.20,.05,.13,-.05],[.74,.12,.04,.02]]},
  leftDiag:{name:'SHIEN DIAGONAL',dir:'left',dur:520,wind:145,active:[150,345],damage:9.5,stamina:10,reach:.34,root:.28,poses:[[.22,-1.10,.07,-.10],[-.20,.42,-.10,.09],[-.34,1.02,-.04,.04]]},
  rightDiag:{name:'DJEM SO CROSS',dir:'right',dur:525,wind:145,active:[150,350],damage:9.5,stamina:10,reach:.34,root:.28,poses:[[-.18,1.08,-.08,.10],[.20,-.40,.10,-.08],[.40,-1.02,.05,-.03]]},
  rising:{name:'RISING CUT',dir:'top',dur:560,wind:160,active:[170,360],damage:10.5,stamina:11,reach:.38,root:.32,poses:[[.70,-.68,.10,-.12],[-.20,-.08,-.12,.05],[-1.03,.12,-.02,.03]]},
  backhandL:{name:'REVERSE BACKHAND',dir:'left',dur:500,wind:120,active:[130,330],damage:9,stamina:9,reach:.25,root:.18,poses:[[-.26,.94,.05,.11],[.05,-.18,-.11,-.08],[.30,-1.02,.04,-.03]]},
  backhandR:{name:'REVERSE CROSS',dir:'right',dur:500,wind:120,active:[130,330],damage:9,stamina:9,reach:.25,root:.18,poses:[[.28,-.94,-.05,-.11],[-.04,.18,.11,.08],[-.32,1.02,-.04,.03]]},
  thrust:{name:'CENTERLINE THRUST',dir:'top',dur:590,wind:200,active:[215,390],damage:13,stamina:14,reach:.80,root:.72,poses:[[-.38,-.05,.02,.02],[-.10,.02,0,0],[-.18,.04,.02,0]],thrust:true},
  spin:{name:'TEMPEST SPIN',dir:'right',dur:760,wind:160,active:[180,560],damage:13.5,stamina:17,reach:.52,root:.50,spin:Math.PI*1.65,poses:[[.18,1.12,-.10,.08],[-.18,-.90,.14,-.10],[.30,.72,-.05,.05]]},
  lowSweep:{name:'LOW SWEEP',dir:'left',dur:620,wind:180,active:[195,430],damage:11.5,stamina:13,reach:.44,root:.36,low:true,poses:[[.62,-1.0,.14,-.12],[.48,.10,-.16,.08],[.38,1.02,.04,.03]]},
  power:{name:'POWER CLEAVE',dir:'top',dur:760,wind:290,active:[305,520],damage:16.5,stamina:18,reach:.55,root:.58,heavy:true,poses:[[-1.30,0,-.12,.02],[-.08,.04,.20,-.05],[.82,.06,.05,.02]]},
  crossFinish:{name:'CROSS-CUT FINISHER',dir:'right',dur:720,wind:150,active:[165,520],damage:15,stamina:16,reach:.55,root:.48,spin:Math.PI*.8,poses:[[-.22,1.22,-.08,.10],[.20,-.62,.16,-.08],[-.30,.92,-.04,.04]]},
  sithHammer:{name:'SITH HAMMER',dir:'top',dur:660,wind:215,active:[230,470],damage:18.5,stamina:13,reach:.62,root:.68,heavy:true,poses:[[-1.34,0,-.18,.05],[-.12,.03,.25,-.06],[.88,.08,.05,.02]]}
};
const ENEMY_MOVES={
  riposte:{name:'SORESU RIPOSTE',dir:'right',dur:500,wind:125,active:[140,330],damage:9.5,stamina:9,reach:.25,root:.20,poses:[[-.20,1.02,-.04,.10],[.18,-.36,.10,-.06],[.35,-.96,.03,-.03]]},
  precise:{name:'PRECISE THRUST',dir:'top',dur:570,wind:190,active:[205,370],damage:11.5,stamina:11,reach:.66,root:.56,poses:[[-.35,.04,.02,.02],[-.10,.02,0,0],[-.14,.02,.02,0]],thrust:true},
  guardian:{name:'GUARDIAN CUT',dir:'left',dur:570,wind:175,active:[185,385],damage:10.5,stamina:10,reach:.33,root:.26,poses:[[.22,-1.05,.04,-.08],[-.16,.25,-.10,.08],[-.32,1.00,-.03,.03]]},
  wheel:{name:'DEFENSIVE WHEEL',dir:'right',dur:690,wind:160,active:[180,500],damage:12,stamina:14,reach:.46,root:.35,spin:-Math.PI*1.2,poses:[[-.18,1.05,-.07,.09],[.18,-.80,.12,-.08],[.28,.74,-.03,.04]]},
  sith:{name:'SITH EXECUTOR',dir:'top',dur:610,wind:170,active:[185,430],damage:15.5,stamina:10,reach:.58,root:.60,heavy:true,poses:[[-1.2,.04,-.13,.03],[-.04,.02,.20,-.04],[.78,.06,.04,.01]]}
};

function directionFromPointer(){if(game.mouseY<-.28)return'top';return game.mouseX<0?'left':'right';}
function updateRepetitionPattern(m,dx,dy,travel,now){
  if(!m.active||travel<.0020)return;
  m.patternTravel+=travel;
  if(now-(m.lastPatternSample||0)<34&&m.patternTravel<.022)return;
  const mag=Math.hypot(dx,dy);if(mag<.001)return;
  const nx=dx/mag,ny=dy/mag,ang=Math.atan2(ny,nx);
  const bin=((Math.round((ang+Math.PI)/(Math.PI/4)))%8+8)%8; // 8 directional families
  const cur={x:nx,y:ny,cx:m.controlX,cy:m.controlY,t:now,bin};
  const h=m.motionHistory;
  let inc=0;
  const dot=(a,b)=>a.x*b.x+a.y*b.y;
  const opp=(a,b)=>Math.abs(((a-b+8)%8)-4)<=1;

  if(h.length){
    const p=h[h.length-1],d1=dot(cur,p);
    // Direct reversal is the canonical left-right / up-down / diagonal sawing pattern.
    if(d1<-.58){inc+=.28+Math.min(.16,m.pointerSpeed*.008);m.alternationStreak=Math.min(12,(m.alternationStreak||0)+1);}else m.alternationStreak=Math.max(0,(m.alternationStreak||0)-.35);

    // Repeating the same stroke family is also predictable, even without reversal.
    if(bin===p.bin){m.repeatStreak=Math.min(12,(m.repeatStreak||0)+1);inc+=.10+.035*Math.min(5,m.repeatStreak);}else m.repeatStreak=Math.max(0,(m.repeatStreak||0)-.30);

    // Explicit ABAB detection. This is deliberately strong so horizontal sawing cannot bypass the read.
    if(h.length>=2){const p2=h[h.length-2];if(bin===p2.bin&&opp(bin,p.bin)){inc+=.38+.045*Math.min(6,m.alternationStreak||0);}}
    if(h.length>=3){const p2=h[h.length-2],p3=h[h.length-3];if(bin===p2.bin&&p.bin===p3.bin){inc+=.26;}}

    // Detect repetition of any 2-4 stroke phrase in the recent history.
    const bins=h.map(q=>q.bin).concat(bin);
    for(const L of [2,3,4]){
      if(bins.length>=L*2){let same=true;for(let i=0;i<L;i++)if(bins[bins.length-1-i]!==bins[bins.length-1-L-i]){same=false;break;}if(same){inc+=L===2?.32:L===3?.27:.22;break;}}
    }

    // Repeating any older direction / revisiting the same control region catches loops and arcs.
    let matches=0;
    for(let i=Math.max(0,h.length-8);i<h.length-2;i++)if(dot(cur,h[i])>.90)matches++;
    inc+=Math.min(.22,matches*.065);
    for(let i=Math.max(0,h.length-10);i<h.length-2;i++){
      const q=h[i],pd=Math.hypot(cur.cx-q.cx,cur.cy-q.cy);
      if(pd<.18&&now-q.t>120){inc+=.12;break;}
    }
  }

  // Continuous oscillation becomes a hard read after a few reversals.  This is
  // intentionally shape-agnostic: horizontal, vertical and diagonal sawing all count.
  if((m.alternationStreak||0)>=2){
    inc+=.10*Math.min(4,m.alternationStreak-1);
    m.hardRepeatUntil=Math.max(m.hardRepeatUntil||0,now+950);
    m.hardRepeatConfidence=Math.max(m.hardRepeatConfidence||0,clamp(.55+(m.alternationStreak-2)*.12,0,1));
  }
  if((m.repeatStreak||0)>=3){
    m.hardRepeatUntil=Math.max(m.hardRepeatUntil||0,now+850);
    m.hardRepeatConfidence=Math.max(m.hardRepeatConfidence||0,.62);
  }
  if(m.pointerSpeed>4.0)inc*=1.18;
  m.repetitionScore=clamp(m.repetitionScore+inc,0,4.2);
  if(m.repetitionScore>1.45){
    m.hardRepeatUntil=Math.max(m.hardRepeatUntil||0,now+820);
    m.hardRepeatConfidence=Math.max(m.hardRepeatConfidence||0,clamp(.58+(m.repetitionScore-1.45)*.20,0,1));
  }
  m.lastDirBin=bin;
  m.dirBins.push({bin,t:now});while(m.dirBins.length&&now-m.dirBins[0].t>1100)m.dirBins.shift();while(m.dirBins.length>24)m.dirBins.shift();
  h.push(cur);while(h.length&&now-h[0].t>1100)h.shift();while(h.length>20)h.shift();
  m.patternTravel=0;m.lastPatternSample=now;
}

function updatePlayerPointerNormalized(mx,my,now=performance.now()){
  game.mouseX=clamp(mx,-1,1);game.mouseY=clamp(my,-1,1);
  const m=game.manualSaber,dt=Math.max(.008,(now-(m.lastSample||now))/1000),dx=game.mouseX-m.prevX,dy=game.mouseY-m.prevY;
  m.vx=dx/dt;m.vy=dy/dt;m.pointerSpeed=Math.hypot(m.vx,m.vy);m.prevX=game.mouseX;m.prevY=game.mouseY;m.lastSample=now;
  const travel=Math.hypot(dx,dy);if(travel>.0015)m.lastMotion=now;
  if(m.active){
    const gain=m.assistGain+clamp(m.pointerSpeed/16,0,.40);
    m.controlX=clamp(m.controlX+dx*gain,-1,1);m.controlY=clamp(m.controlY+dy*gain,-1,1);
    m.strokeDistance+=travel*gain;updateRepetitionPattern(m,dx,dy,travel*gain,now);
    const ax=Math.abs(dx),ay=Math.abs(dy);
    if(ax>ay*1.22&&ax*gain>.0028){
      const dir=Math.sign(dx)||m.lateralDir||1;
      if(!m.lateralDir)m.lateralDir=dir;
      if(dir===m.lateralDir)m.lateralTravel+=ax*gain;
      else if(m.lateralTravel>.075){
        const gap=now-(m.lastLateralReverseAt||0);m.lateralReversals=gap<720?Math.min(9,(m.lateralReversals||0)+1):1;m.lastLateralReverseAt=now;m.lateralDir=dir;m.lateralTravel=ax*gain;
        if(m.lateralReversals>=2){m.hardRepeatUntil=Math.max(m.hardRepeatUntil||0,now+1100);m.hardRepeatConfidence=Math.max(m.hardRepeatConfidence||0,clamp(.64+(m.lateralReversals-2)*.11,0,1));m.repetitionScore=clamp(m.repetitionScore+.34,0,4.2);}
      }else{m.lateralDir=dir;m.lateralTravel=ax*gain;}
    }else if(now-(m.lastLateralReverseAt||0)>900){m.lateralReversals=Math.max(0,(m.lateralReversals||0)-.12);m.lateralTravel*=.92;}
    const radius=Math.hypot(m.controlX,m.controlY),ang=Math.atan2(m.controlY,m.controlX);
    if(radius>.22&&m.lastControlRadius>.20&&m.pointerSpeed>1.15){const da=Math.abs(shortestAngle(m.lastControlAngle,ang));if(da<1.35)m.spinSpam=clamp(m.spinSpam+da*.72+Math.max(0,m.pointerSpeed-5)*dt*.018,0,3.2);}
    m.lastControlAngle=ang;m.lastControlRadius=radius;
    if(!m.hitReady){m.resetTravel+=travel*gain;const curLen=Math.hypot(m.vx,m.vy),lastLen=Math.hypot(m.lastHitVX,m.lastHitVY),dot=(curLen>.001&&lastLen>.001)?(m.vx*m.lastHitVX+m.vy*m.lastHitVY)/(curLen*lastLen):1,reversed=dot<.28&&m.resetTravel>.105,fullyReset=(now-m.lastHitAt)>330&&m.resetTravel>.22;if((reversed||fullyReset)&&now-m.lastHitAt>215){m.hitReady=true;m.strokeDistance=0;m.swingEnergy*=.58;m.resetTravel=0;}}
    if(Math.abs(m.vy)>Math.abs(m.vx)*.82)game.attackDir='top';else game.attackDir=m.vx<0?'left':'right';
    m.swingEnergy=Math.max(m.swingEnergy,m.pointerSpeed*1.20);
  }else{m.controlX=lerp(m.controlX,game.mouseX,.42);m.controlY=lerp(m.controlY,game.mouseY,.42);}
  game.guardDir=directionFromPointer();
}
function updatePointerPosition(e){
  const r=renderer.domElement.getBoundingClientRect();
  updatePlayerPointerNormalized(((e.clientX-r.left)/Math.max(1,r.width))*2-1,((e.clientY-r.top)/Math.max(1,r.height))*2-1,performance.now());
}
function startManualSaber(e){
  const now=performance.now(),m=game.manualSaber;
  if(!game.active||game.paused||game.over||game.execution||game.assaultActive||(typeof comboOpening==='function'&&comboOpening(anakin,now))||anakin.ragdoll.active||playerActionLockedByLeap()||anakin.state.attackDisabled||now<game.playerStaggerUntil||now<m.blockedUntil||game.playerMove)return false;
  if(game.stamina<3){toast('OUT OF STAMINA','#ffc36b','',false);return false;}
  const restSeconds=Math.max(0,now-m.lastHitAt-520)/1000;m.fatigue=Math.max(0,m.fatigue-restSeconds*.50);
  if(now>m.hitChainUntil){m.hitChain=0;m.fatigue=Math.max(0,m.fatigue-.18);}
  const freshStroke=(now-m.lastHitAt)>340||now>m.hitChainUntil;
  m.active=true;m.pointerId=e.pointerId;m.prevX=game.mouseX;m.prevY=game.mouseY;m.controlX=clamp(game.mouseX*.68,-.72,.72);m.controlY=clamp(game.mouseY*.68,-.72,.72);m.vx=m.vy=0;m.pointerSpeed=0;m.swingEnergy=0;m.strokeDistance=0;m.prepUntil=now+85;m.lastMotion=now;m.lastSample=now;m.hitChainUntil=Math.max(m.hitChainUntil,now+800);m.hitReady=freshStroke;m.resetTravel=0;m.lastControlAngle=Math.atan2(m.controlY,m.controlX);m.lastControlRadius=Math.hypot(m.controlX,m.controlY);
  game.playerHitLock=0;game.comboCount=0;game.queuedDir=null;game.guard=false;document.body.classList.add('manual-swing');document.body.classList.remove('manual-guard');ui.moveName.textContent='ATTACK READY';ui.comboText.textContent='SWING';
  try{renderer.domElement.setPointerCapture(e.pointerId);}catch{}
  return true;
}
function stopManualSaber(interrupted=false){
  const m=game.manualSaber;if(!m.active&&!m.pointerId)return;
  const pid=m.pointerId;m.active=false;m.pointerId=null;m.pointerSpeed=0;m.swingEnergy=0;m.strokeDistance=0;m.prepUntil=0;m.vx=m.vy=0;document.body.classList.remove('manual-swing');
  if(pid!==null){try{renderer.domElement.releasePointerCapture(pid);}catch{}}
  if(interrupted)m.blockedUntil=Math.max(m.blockedUntil,performance.now()+260);
  if(!game.guard){ui.moveName.textContent=game.vader?'VADER STANCE':'DJEM SO';ui.comboText.textContent='READY';}
}
function manualBladePose(dt,now){
  const m=game.manualSaber,controlling=m.active||game.guard;
  if(!controlling||game.execution||game.assaultActive||anakin.ragdoll.active||game.playerMove)return;
  faceTarget(anakin,obiwan,.90);
  if(now-m.lastMotion>48){m.pointerSpeed*=Math.exp(-dt*15);m.swingEnergy*=Math.exp(-dt*10);}else m.swingEnergy=lerp(m.swingEnergy,m.pointerSpeed*1.12,1-Math.exp(-dt*15));
  if(now-m.lastHitAt>520)m.fatigue=Math.max(0,m.fatigue-dt*.42);else m.fatigue=Math.max(0,m.fatigue-dt*.05);
  const mx=m.active?m.controlX:game.mouseX,my=m.active?m.controlY:game.mouseY;
  const enemyActiveNow=now>=game.enemyActiveStart&&now<=game.enemyActiveEnd;
  const fast=driveFreeformSaberPose(anakin,obiwan,m,m.active,game.guard,mx,my,dt,now,camera.quaternion,enemyActiveNow,game.guard&&now<=game.parryWindowUntil);

  if(m.active){
    const drain=dt*(.85+clamp(m.pointerSpeed,0,10)*.42);game.stamina=Math.max(0,game.stamina-drain);
    if(game.stamina<=0){stopManualSaber(true);game.playerStaggerUntil=now+320;toast('SABER EXHAUSTION','#ffc36b','',false);return;}
    const prep=now<m.prepUntil||m.strokeDistance<.018;
    ui.moveName.textContent=!m.hitReady?'RECOVER':prep?'WIND-UP':fast>.72?'POWER SWING':fast>.26?'SLASH':'BLADE CONTROL';
    ui.comboText.textContent=!m.hitReady?'REVERSE OR PULL AWAY':prep?'MOVE MOUSE TO CUT':`BLADE SPEED ${Math.round(game.bladeSpeed*10)/10}`;
  }
}

function remoteManualBladePose(dt,now){
  if(!controlledObiWanHost())return;
  const m=game.enemyManualSaber,controlling=m.active||game.enemyGuard;
  if(!controlling||game.execution||game.assaultActive||obiwan.ragdoll.active||game.enemyMove)return;
  faceTarget(obiwan,anakin,.90);
  if(now-m.lastMotion>48){m.pointerSpeed*=Math.exp(-dt*15);m.swingEnergy*=Math.exp(-dt*10);}else m.swingEnergy=lerp(m.swingEnergy,m.pointerSpeed*1.12,1-Math.exp(-dt*15));
  if(now-m.lastHitAt>520)m.fatigue=Math.max(0,m.fatigue-dt*.42);else m.fatigue=Math.max(0,m.fatigue-dt*.05);
  const mx=m.active?m.controlX:net.remote.mx,my=m.active?m.controlY:net.remote.my;
  const playerActiveNow=(game.manualSaber.active&&game.manualSaber.swingEnergy>.34)||(now>=game.playerActiveStart&&now<=game.playerActiveEnd);
  driveFreeformSaberPose(obiwan,anakin,m,m.active,game.enemyGuard,mx,my,dt,now,remoteViewQuaternion(),playerActiveNow,game.enemyGuard&&now<=game.enemyParryReadyUntil);

  if(m.active){
    const drain=dt*(.85+clamp(m.pointerSpeed,0,10)*.42);game.enemyStamina=Math.max(0,game.enemyStamina-drain);
    if(game.enemyStamina<=0){stopRemoteManualSaber(true);game.enemyStaggerUntil=now+320;return;}
  }
}

function stancePose(dir){return dir==='top'?{x:-.48,z:.02}:dir==='left'?{x:-.18,z:.52}:{x:-.18,z:-.52};}
function selectPlayerMove(dir){
  const now=performance.now();if(now>game.comboExpire){game.comboHistory=[];game.comboCount=0;}
  const prev=game.comboHistory.at(-1),idx=game.comboHistory.length;
  let move;
  if(idx===0) move=dir==='top'?MOVES.overhead:dir==='left'?MOVES.leftDiag:MOVES.rightDiag;
  else if(idx===1){ if(prev===dir)move=dir==='top'?MOVES.rising:dir==='left'?MOVES.backhandL:MOVES.backhandR; else if(dir==='top')move=MOVES.thrust; else move=dir==='left'?MOVES.lowSweep:MOVES.crossFinish; }
  else if(idx===2){ if(dir==='top')move=game.vader?MOVES.sithHammer:MOVES.power; else if(prev!==dir)move=MOVES.spin; else move=dir==='left'?MOVES.backhandL:MOVES.backhandR; }
  else move=dir==='top'?MOVES.thrust:MOVES.crossFinish;
  game.comboHistory.push(dir);if(game.comboHistory.length>=4)game.comboHistory=[];game.comboExpire=now+920;game.comboCount=Math.min(9,game.comboCount+1);return move;
}

function cancelAnimations(f){anime.remove(f.saberPivot.rotation);anime.remove(f.body.position);anime.remove(f.body.rotation);anime.remove(f.torsoRig.rotation);anime.remove(f.head.rotation);anime.remove(f.leftArm.rotation);anime.remove(f.rightArm.rotation);anime.remove(f.leftForearm.rotation);anime.remove(f.rightForearm.rotation);anime.remove(f.leftLeg.rotation);anime.remove(f.rightLeg.rotation);anime.remove(f.root.position);anime.remove(f.root.rotation);}
function moveTowardOpponent(f,target,amount){const d=new THREE.Vector3().subVectors(target.root.position,f.root.position).setY(0);if(d.lengthSq()<.001)return;d.normalize();const p=f.root.position.clone().addScaledVector(d,amount);resolveArena(p);return p;}
function targetYaw(f,target){const dx=target.root.position.x-f.root.position.x,dz=target.root.position.z-f.root.position.z;return Math.atan2(dx,dz);}
function shortestAngle(a,b){return Math.atan2(Math.sin(b-a),Math.cos(b-a));}
function faceTarget(f,target,strength=1){const desired=targetYaw(f,target);f.root.rotation.y+=shortestAngle(f.root.rotation.y,desired)*strength;}

function animateMove(f,move,isEnemy=false){
  const now=performance.now();cancelAnimations(f);
  const target=isEnemy?anakin:obiwan;
  faceTarget(f,target,1);
  // Every authored move starts from the lock-on frame. Previous spins are never allowed
  // to leak their body yaw into the next attack.
  f.body.rotation.y=0;
  const p0=move.poses[0],p1=move.poses[1],p2=move.poses[2];
  const tl=anime.timeline({autoplay:true});
  if(f.state.saberHand!=='force'){
    f.saberPivot.rotation.y=0;f.saberPivot.rotation.x=p0[0];f.saberPivot.rotation.z=p0[1];
    tl.add({targets:f.saberPivot.rotation,x:p1[0],z:p1[1],duration:move.wind,easing:'easeInQuad'});
    tl.add({targets:f.saberPivot.rotation,x:p2[0],z:p2[1],duration:move.dur-move.wind-90,easing:move.heavy?'easeInOutQuart':'easeOutCubic'},0+move.wind);
    tl.add({targets:f.saberPivot.rotation,x:stancePose(move.dir).x*.55,z:stancePose(move.dir).z*.72,duration:90,easing:'easeOutQuad'},move.dur-90);
  }
  anime({targets:f.torsoRig.rotation,keyframes:[{y:p0[2]||0,z:p0[3]||0,duration:Math.max(70,move.wind*.62)},{y:p1[2]||0,z:p1[3]||0,duration:Math.max(100,(move.dur-move.wind)*.42)},{y:p2[2]||0,z:p2[3]||0,duration:Math.max(90,(move.dur-move.wind)*.58)}],easing:'easeInOutSine'});
  const weaponArm=f.state.saberHand==='left'?f.leftArm:f.rightArm,offArm=f.state.saberHand==='left'?f.rightArm:f.leftArm;
  const weaponFore=f.state.saberHand==='left'?f.leftForearm:f.rightForearm,offFore=f.state.saberHand==='left'?f.rightForearm:f.leftForearm,mirror=f.state.saberHand==='left'?-1:1;
  const sideSign=move.dir==='left'?1:move.dir==='right'?-1:0;
  // Soresu uses more visible hip/shoulder weight transfer and an open off-hand;
  // both fighters still share the same attack timing, hitboxes and recovery.
  if(isEnemy)anime({targets:f.body.position,keyframes:[
    {y:-.075,duration:Math.max(80,move.wind*.52)},
    {y:.045,duration:Math.max(105,(move.dur-move.wind)*.46)},
    {y:0,duration:Math.max(95,(move.dur-move.wind)*.54)}
  ],easing:'easeInOutQuad'});
  anime({targets:weaponArm.rotation,keyframes:[{x:move.dir==='top'?-1.02:-.48,y:sideSign*.24*mirror,z:(move.dir==='top'?.22:sideSign*(isEnemy?.77:.62))*mirror,duration:Math.max(80,move.wind*.58)},{x:move.low?.18:.38,y:-sideSign*.18*mirror,z:(move.dir==='top'?-.10:-sideSign*(isEnemy?.48:.38))*mirror,duration:Math.max(105,(move.dur-move.wind)*.48)},{x:-.20,y:0,z:.12*mirror,duration:Math.max(90,(move.dur-move.wind)*.52)}],easing:move.heavy?'easeInOutQuart':'easeInOutCubic'});
  anime({targets:weaponFore.rotation,keyframes:[{x:move.dir==='top'?-1.18:-.68,y:sideSign*.10*mirror,z:(move.dir==='top'?.05:sideSign*.38)*mirror,duration:Math.max(75,move.wind*.56)},{x:move.thrust?-.10:(move.low?.42:.62),y:-sideSign*.16*mirror,z:(move.dir==='top'?0:-sideSign*.48)*mirror,duration:Math.max(110,(move.dur-move.wind)*.50)},{x:-.42,y:0,z:.06*mirror,duration:Math.max(85,(move.dur-move.wind)*.50)}],easing:move.heavy?'easeInOutQuart':'easeOutCubic'});
  anime({targets:offArm.rotation,keyframes:[{x:-.18,z:-.12*mirror,duration:Math.max(70,move.wind*.55)},{x:move.heavy?-.72:(isEnemy?-.57:-.38),z:(move.heavy?-.56:(isEnemy?-.40:-.30))*mirror,duration:Math.max(100,(move.dur-move.wind)*.48)},{x:-.10,z:-.08*mirror,duration:Math.max(80,(move.dur-move.wind)*.52)}],easing:'easeInOutSine'});
  anime({targets:offFore.rotation,keyframes:[{x:-.25,z:.08*mirror,duration:Math.max(70,move.wind*.55)},{x:move.heavy?-.78:-.45,z:.18*mirror,duration:Math.max(100,(move.dur-move.wind)*.48)},{x:-.18,z:.04*mirror,duration:Math.max(80,(move.dur-move.wind)*.52)}],easing:'easeInOutSine'});
  anime({targets:f.body.rotation,keyframes:[{x:move.heavy?-.16:-.08,y:sideSign*(isEnemy?.18:.12),z:-sideSign*(isEnemy?.085:.06),duration:Math.max(80,move.wind*.60)},{x:move.heavy?.18:.11,y:-sideSign*.10,z:sideSign*.05,duration:Math.max(110,(move.dur-move.wind)*.45)},{x:0,y:0,z:0,duration:Math.max(85,(move.dur-move.wind)*.55)}],easing:'easeInOutSine'});
  anime({targets:f.leftLeg.rotation,keyframes:[{x:move.dir==='left'?.34:-.20,duration:Math.max(80,move.wind*.60)},{x:move.low?.52:-.32,duration:Math.max(110,(move.dur-move.wind)*.45)},{x:0,duration:Math.max(85,(move.dur-move.wind)*.55)}],easing:'easeInOutQuad'});
  anime({targets:f.rightLeg.rotation,keyframes:[{x:move.dir==='right'?.34:-.20,duration:Math.max(80,move.wind*.60)},{x:move.low?-.18:.28,duration:Math.max(110,(move.dur-move.wind)*.45)},{x:0,duration:Math.max(85,(move.dur-move.wind)*.55)}],easing:'easeInOutQuad'});
  anime({targets:f.head.rotation,keyframes:[{x:-.05,y:sideSign*(isEnemy?.13:.08),duration:Math.max(80,move.wind*.60)},{x:.04,y:-sideSign*.04,duration:Math.max(110,(move.dur-move.wind)*.45)},{x:0,y:0,duration:Math.max(85,(move.dur-move.wind)*.55)}],easing:'easeInOutSine'});
  if(move.spin){
    // Spin during the wind-up, then arrive back at the opponent-facing frame BEFORE
    // the blade becomes active. This keeps the flourish dramatic without letting
    // hit frames occur while the fighter is visually facing away.
    const spinSign=Math.sign(move.spin)||1;
    const spinEnd=Math.max(105,Math.min(move.active[0]-18,move.wind+20));
    anime({targets:f.body.rotation,y:spinSign*Math.PI*2,duration:spinEnd,easing:'easeInOutCubic',complete:()=>{f.body.rotation.y=0;faceTarget(f,target,1);}});
  }
  // AI normal attacks now close the gap during the wind-up, not after the active
  // hit window. LAN players continue to use their original authored movement.
  const aiAttack=isEnemy&&!multiplayerActive();
  const separation=f.root.position.distanceTo(target.root.position);
  const approach=aiAttack?Math.max(move.root||0,clamp(separation-1.40,0,.92)):(move.root||0);
  const dest=moveTowardOpponent(f,target,approach);
  if(dest)anime({targets:f.root.position,x:dest.x,z:dest.z,
    duration:aiAttack?Math.max(135,move.active[0]+35):move.dur*.56,
    delay:aiAttack?0:move.wind*.55,easing:aiAttack?'easeOutCubic':'easeOutQuad'});
  if(move.low)anime({targets:f.body.position,keyframes:[{y:-.17,duration:move.wind},{y:-.10,duration:move.dur-move.wind-100},{y:0,duration:100}],easing:'easeInOutSine'});else anime({targets:f.body.position,y:0,duration:120});
  if(move.thrust&&f.state.saberHand!=='force'){anime({targets:f.saberPivot.rotation,y:[0,.02,-.02,0],duration:move.dur,easing:'easeInOutSine'});}
  return now;
}

function startPlayerMove(move,power=1){
  const now=performance.now();if(!game.active||game.paused||game.over||game.execution||game.assaultActive||(typeof comboOpening==='function'&&comboOpening(anakin,now))||anakin.ragdoll.active||anakin.state.attackDisabled||now<game.playerStaggerUntil)return false;
  if(game.playerMove&&now<game.playerRecoveryEnd-190)return false;
  const cost=move.stamina*(game.vader?.78:1);if(game.stamina<cost){toast('OUT OF STAMINA','#ffc36b','',false);return false;}
  game.stamina-=cost;game.attackDir=move.dir;game.playerMove=move;game.playerMoveStarted=now;game.playerActiveStart=now+move.active[0];game.playerActiveEnd=now+move.active[1];game.playerRecoveryEnd=now+move.dur;game.playerHitLock=0;
  animateMove(anakin,move,false);ui.moveName.textContent=move.name;ui.comboText.textContent=game.comboCount>1?`CHAIN ×${game.comboCount}`:'ATTACK';sfx('swing',.5*power);
  // Defensive read — Obi-Wan may prepare an appropriate directional guard, but never blocks without physical blade contact.
  const read=soloAsObiWan()?0:(game.enemySith?.75:.52)+(game.enemyHp<40?.10:0);if(now>game.enemyStaggerUntil&&Math.random()<read&&game.enemyStamina>9){game.enemyGuard=true;game.enemyGuardDir=Math.random()<read?move.dir:['top','left','right'][Math.floor(Math.random()*3)];game.enemyGuardUntil=now+move.dur+120;}
  return true;
}
function playerAttack(){const dir=directionFromPointer();const move=selectPlayerMove(dir);startPlayerMove(move);}

function chooseEnemyMove(){
  const dist=anakin.root.position.distanceTo(obiwan.root.position),sith=game.enemySith;
  if(sith&&Math.random()<.42)return ENEMY_MOVES.sith;
  if(dist>2.05&&Math.random()<.72)return ENEMY_MOVES.precise;
  const r=Math.random();if(r<.28)return ENEMY_MOVES.riposte;if(r<.55)return ENEMY_MOVES.guardian;if(r<.76)return ENEMY_MOVES.precise;return ENEMY_MOVES.wheel;
}
function startEnemyMove(move){
  const now=performance.now();if(game.over||game.paused||game.execution||game.assaultActive||(typeof comboOpening==='function'&&comboOpening(obiwan,now))||obiwan.ragdoll.active||obiwan.state.attackDisabled||now<game.enemyStaggerUntil||now<game.enemyGuardBrokenUntil||now<game.enemyChokeUntil||now<game.enemyChokeRecoveryUntil)return false;if(game.enemyMove&&now<game.enemyRecoveryEnd-175)return false;
  const cost=move.stamina*(game.enemySith?.74:1);if(game.enemyStamina<cost)return false;game.enemyStamina-=cost;game.enemyGuard=false;game.enemyAttackDir=move.dir;game.enemyMove=move;game.enemyMoveStarted=now;game.enemyActiveStart=now+move.active[0];game.enemyActiveEnd=now+move.active[1];game.enemyRecoveryEnd=now+move.dur;game.enemyHitLock=0;game.enemyBusyUntil=game.enemyRecoveryEnd+(game.enemySith?140:260);animateMove(obiwan,move,true);sfx('swing',game.enemySith?.58:.40);return true;
}

// Narrow collision forgiveness for authored single-player AI attacks only.
// A near-miss counts only at close range, while the saber is visibly crossing
// the centre of its active strike, and the opponent is in front of Obi-Wan.
// Dodging out of range, sidestepping behind him, and LAN combat are unchanged.
function aiTimedStrikeContact(now,previousHit){
  if(controlledObiWanHost()||previousHit.hit||!game.enemyMove||anakin.ragdoll.active)return previousHit;
  const move=game.enemyMove,start=game.enemyActiveStart,end=game.enemyActiveEnd;
  if(now<start||now>end||end<=start)return previousHit;
  const progress=(now-start)/(end-start);
  if(progress<.22||progress>.83)return previousHit;
  const dx=anakin.root.position.x-obiwan.root.position.x;
  const dz=anakin.root.position.z-obiwan.root.position.z;
  const dist=Math.hypot(dx,dz),reach=move.thrust?1.94:1.78;
  if(dist<.65||dist>reach)return previousHit;
  const forward=(Math.sin(obiwan.root.rotation.y)*dx+Math.cos(obiwan.root.rotation.y)*dz)/dist;
  if(forward<.78)return previousHit;
  if(previousHit.distance>.34&&dist>1.48)return previousHit;
  return {hit:true,part:'chest',point:worldPoint(anakin.markers.chest,new THREE.Vector3()),distance:0,assisted:true};
}

function cameraImpact(amount=.13){game.cameraShake=Math.max(game.cameraShake,amount);}
function hitReaction(f,part,fromPoint,heavy=false){
  const wp=f.root.position,side=Math.sign(wp.x-fromPoint.x)||1;
  anime.remove(f.torsoRig.rotation);anime({targets:f.torsoRig.rotation,keyframes:[{z:side*(heavy?.22:.13),y:-side*(heavy?.16:.08),duration:80},{z:0,y:0,duration:heavy?240:180}],easing:'easeOutQuad'});
  if(part==='head')anime({targets:f.head.rotation,keyframes:[{z:side*.22,x:-.12,duration:70},{z:0,x:0,duration:190}],easing:'easeOutQuad'});
  if(part.includes('Leg'))anime({targets:f.body.position,keyframes:[{y:-.12,duration:80},{y:0,duration:190}],easing:'easeOutQuad'});
}
function saberLock(point){
  stopManualSaber(true);const now=performance.now();if(now<game.saberLockCooldown)return;game.saberLockCooldown=now+1100;cancelAnimations(anakin);cancelAnimations(obiwan);game.playerMove=null;game.enemyMove=null;game.playerStaggerUntil=game.enemyStaggerUntil=now+420;game.playerActiveStart=game.playerActiveEnd=game.enemyActiveStart=game.enemyActiveEnd=0;sparkBurst(point,0xffffff,44,1.25);flashLight(point,0xffffff,24);sfx('clash',1.35);hitStop(100,.27);toast('SABER LOCK','#ffffff','BREAKING CONTACT');
  later(()=>{const d=V3A.copy(obiwan.root.position).sub(anakin.root.position).setY(0).normalize();anakin.root.position.addScaledVector(d,-.28);obiwan.root.position.addScaledVector(d,.28);resolveArena(anakin.root.position);resolveArena(obiwan.root.position);},260);
}
function deflectWeapon(f,side=1,power=1){
  if(f.ragdoll?.active)return;const arm=f.state.saberHand==='left'?f.leftArm:f.rightArm,fore=f.state.saberHand==='left'?f.leftForearm:f.rightForearm,p=f.saberPivot.rotation;
  anime.remove(p);anime({targets:p,keyframes:[{x:p.x-.10*power,z:p.z+side*.30*power,duration:70},{x:p.x,z:p.z-side*.08*power,duration:130}],easing:'easeOutQuad'});
  anime({targets:arm.rotation,keyframes:[{z:arm.rotation.z+side*.12*power,duration:70},{z:arm.rotation.z,duration:140}],easing:'easeOutQuad'});
  anime({targets:fore.rotation,keyframes:[{z:fore.rotation.z+side*.16*power,duration:70},{z:fore.rotation.z,duration:140}],easing:'easeOutQuad'});
}
function enemyCanDefend(now=performance.now()){
  if(typeof comboOpening==='function'&&comboOpening(obiwan,now)==='exposed')return false;
  if(typeof saberFocusEnabled==='boolean'&&saberFocusEnabled&&now<focusState.dodgeLockE)return false;
  const r=obiwan.ragdoll;
  return !game.execution&&!game.assaultActive&&!r?.active&&r?.phase!=='down'&&r?.phase!=='getup'&&
    now>=game.enemyStaggerUntil&&now>=game.enemyGuardBrokenUntil&&now>=game.enemyChokeUntil&&now>=game.enemyChokeRecoveryUntil&&now>=(obiwan.reactionUntil||0)&&
    !obiwan.state.guardDisabled&&!obiwan.state.attackDisabled;
}
function playerCanDefend(now=performance.now()){
  if(typeof comboOpening==='function'&&comboOpening(anakin,now)==='exposed')return false;
  if(typeof saberFocusEnabled==='boolean'&&saberFocusEnabled&&now<focusState.dodgeLockP)return false;
  const r=anakin.ragdoll;
  return !game.execution&&!game.assaultActive&&!r?.active&&r?.phase!=='down'&&r?.phase!=='getup'&&
    now>=game.playerStaggerUntil&&now>=game.playerGuardBrokenUntil&&!anakin.state.guardDisabled;
}
function beginPlayerGuard(){
  const now=performance.now();if(typeof comboReactionAllowed==='function'&&!comboReactionAllowed(anakin,'parry',now))return false;if(trySpecialReaction(false,'parry',now))return true;
  if(game.guard||playerActionLockedByLeap()||!playerCanDefend(now)||game.stamina<=0||game.playerMove)return false;
  if(game.manualSaber.active)stopManualSaber(false);
  game.guard=true;game.guardStarted=now;game.manualSaber.lastMotion=now;
  // A tap opens one forgiving but finite perfect-parry window. Repeated taps
  // during cooldown are still normal guards, never another perfect window.
  if(now>=game.parryCooldownUntil&&game.stamina>=4){
    game.parryWindowUntil=now+245;game.parryCooldownUntil=now+820;
    ui.moveName.textContent='PARRY READY';
  }else{game.parryWindowUntil=0;ui.moveName.textContent='FREEFORM GUARD';}
  document.body.classList.add('manual-guard');document.body.classList.remove('manual-swing');
  return true;
}
function endPlayerGuard(){game.guard=false;game.parryWindowUntil=0;document.body.classList.remove('manual-guard');}
function perfectParryGuardBreak(parrier,victim,isPlayerParry=true){
  const now=performance.now();
  if(victim.ragdoll?.active)return;
  const victimIsEnemy=victim===obiwan;
  const openMs=victimIsEnemy ? 1120 : (game.vader ? 900 : 1120);
  if(victim.physics)victim.physics.velocity.set(0,0,0);
  faceTarget(victim,parrier,1);victim.body.rotation.y=0;

  // Perfect parries now break the defender's structure rather than launching them.
  // This creates a clear punish window but keeps both fighters on their feet.
  if(victimIsEnemy){
    game.enemyGuard=false;game.enemyParryReadyUntil=0;
    game.enemyParryCooldownUntil=Math.max(game.enemyParryCooldownUntil,now+1450);
    game.enemyGuardBrokenUntil=Math.max(game.enemyGuardBrokenUntil,now+openMs);
    game.enemyStaggerUntil=Math.max(game.enemyStaggerUntil,now+560);
    game.enemyBusyUntil=Math.max(game.enemyBusyUntil,now+openMs);
    game.enemyMove=null;game.enemyActiveStart=game.enemyActiveEnd=0;
    game.enemyStamina=Math.max(0,game.enemyStamina-30);
  }else{
    game.guard=false;game.parryWindowUntil=0;
    game.playerGuardBrokenUntil=Math.max(game.playerGuardBrokenUntil,now+openMs);
    game.playerStaggerUntil=Math.max(game.playerStaggerUntil,now+(game.vader?420:560));
    game.stamina=Math.max(0,game.stamina-26);
    game.playerMove=null;game.playerActiveStart=game.playerActiveEnd=0;
  }

  const away=V3E.copy(victim.root.position).sub(parrier.root.position).setY(0);
  if(away.lengthSq()<.001)away.set(0,0,1);away.normalize();
  if(typeof applyComboOpening==='function')applyComboOpening(victim,'exposed',Math.max(openMs+260,COMBO_EXPOSED_MS),now);
  guardBrokenReaction(victim,parrier,openMs);
  staggerPush(victim,parrier,.34,{knockdown:false});
  applyHorizontalImpulse(victim,away,victimIsEnemy?20:18);
  if(victimIsEnemy){ui.comboText.textContent='ATTACK NOW';ui.enemyState.textContent='OPENING';}
  else ui.comboText.textContent='GUARD BROKEN';
  const p=worldPoint(victim.markers.chest,new THREE.Vector3());
  sparkBurst(p,isPlayerParry?0xcaf5ff:(game.enemySith?0xff6973:0xe7f8ff),28,.92);
  flashLight(p,isPlayerParry?0xcaf5ff:0xffa08d,14);sfx('break',1.05);hitStop(78,.16);
}

function attackBladeClash(point,relativeSpeed=3){
  const now=performance.now(),energy=clamp((relativeSpeed-2.0)/7.0,0,1);
  sparkBurst(point,0xf4fbff,30+Math.round(18*energy),1.0+energy*.42);flashLight(point,0xeaf8ff,16+energy*12);sfx('clash',1.05+energy*.18);hitStop(48+energy*34,.16+energy*.06);
  // An attack-on-attack collision is a neutral blade clash, never a parry.
  // Both strokes lose momentum and cannot immediately convert the same contact into body damage.
  tabsSaberRecoil(anakin,obiwan,1.10+energy*.32);tabsSaberRecoil(obiwan,anakin,1.10+energy*.32);
  const sep=V3A.copy(obiwan.root.position).sub(anakin.root.position).setY(0);if(sep.lengthSq()<.001)sep.set(0,0,-1);sep.normalize();
  const impulse=clamp(14+relativeSpeed*2.25,17,34);applyHorizontalImpulse(anakin,sep,-impulse);applyHorizontalImpulse(obiwan,sep,impulse);
  const side=Math.sign(game.playerBladeVelocity.x-game.enemyBladeVelocity.x)||1;deflectWeapon(anakin,-side,.78+energy*.34);deflectWeapon(obiwan,side,.78+energy*.34);
  game.playerHitLock=Math.max(game.playerHitLock,now+185);game.enemyHitLock=Math.max(game.enemyHitLock,now+185);
  game.manualSaber.blockedUntil=Math.max(game.manualSaber.blockedUntil||0,now+125);game.enemyManualSaber.blockedUntil=Math.max(game.enemyManualSaber.blockedUntil||0,now+125);
  if(game.manualSaber.active){game.manualSaber.hitReady=false;game.manualSaber.resetTravel=0;game.manualSaber.swingEnergy*=.48;}
  if(game.enemyManualSaber.active){game.enemyManualSaber.hitReady=false;game.enemyManualSaber.resetTravel=0;game.enemyManualSaber.swingEnergy*=.48;}
  const staminaCost=3.5+energy*2.5;game.stamina=Math.max(0,game.stamina-staminaCost);game.enemyStamina=Math.max(0,game.enemyStamina-staminaCost);
  game.playerStaminaRegenDelayUntil=Math.max(game.playerStaminaRegenDelayUntil,now+430);game.enemyStaminaRegenDelayUntil=Math.max(game.enemyStaminaRegenDelayUntil,now+430);
}

// Focus mode is deliberately layered over the existing swept freeform sabers.
// A clean opener enables one assisted follow-up only at genuine blade range;
// the third strike remains freely blockable/parryable. No auto-damage is dealt.
function focusFollowupContact(attackerIsEnemy,hit,now,active){
  if(!saberFocusEnabled||hit.hit||!active)return hit;
  const chain=attackerIsEnemy?focusState.chainE:focusState.chainP;
  const expiry=attackerIsEnemy?focusState.chainEUntil:focusState.chainPUntil;
  if(chain!==1||now>expiry)return hit;
  const attacker=attackerIsEnemy?obiwan:anakin,defender=attackerIsEnemy?anakin:obiwan;
  if(attacker.ragdoll.active||defender.ragdoll.active)return hit;
  const dx=defender.root.position.x-attacker.root.position.x,dz=defender.root.position.z-attacker.root.position.z;
  const distance=Math.hypot(dx,dz);
  if(distance<.58||distance>1.72)return hit;
  const forward=(Math.sin(attacker.root.rotation.y)*dx+Math.cos(attacker.root.rotation.y)*dz)/distance;
  if(forward<.70)return hit;
  return {hit:true,part:'chest',point:worldPoint(defender.markers.chest,new THREE.Vector3()),distance:0,focusAssist:true};
}
function focusRecordHit(attackerIsEnemy,now,guarded){
  if(!saberFocusEnabled||guarded)return;
  const chainKey=attackerIsEnemy?'chainE':'chainP',timeKey=attackerIsEnemy?'chainEUntil':'chainPUntil';
  focusState[chainKey]=now<=focusState[timeKey]?Math.min(3,focusState[chainKey]+1):1;
  focusState[timeKey]=now+760;
  const step=focusState[chainKey];
  const lockKey=attackerIsEnemy?'dodgeLockP':'dodgeLockE';
  if(step===1){focusState[lockKey]=Math.max(focusState[lockKey],now+420);} // Confirm the second swing; later strikes are defendable.
  // Short hit-stun rewards hit confirmation without denying blocks or parries on
  // the third strike. Also applies symmetrically to AI and LAN P2.
  if(attackerIsEnemy){game.playerStaggerUntil=Math.max(game.playerStaggerUntil,now+(step===1?185:90));}
  else{game.enemyStaggerUntil=Math.max(game.enemyStaggerUntil,now+(step===1?185:90));}
  if(localFeedbackOwner(attackerIsEnemy)){
    if(step===1)ui.comboText.textContent='HIT CONFIRMED · FOLLOW UP';
    else if(step===2)ui.comboText.textContent='FINISHER READY · BLOCKABLE';
    else if(step===3)ui.comboText.textContent='THREE-HIT SABER CHAIN';
  }
}
function focusAddPressure(defenderIsEnemy,points,now=performance.now()){
  if(!saberFocusEnabled||game.over||game.execution)return;
  const k=defenderIsEnemy?'guardE':'guardP',at=defenderIsEnemy?'guardAtE':'guardAtP';
  const stun=defenderIsEnemy?'enemyGuardBrokenUntil':'playerGuardBrokenUntil';
  if(now<game[stun])return;
  focusState[k]=clamp(focusState[k]+points,0,100);focusState[at]=now;
  if(focusState[k]<100)return;
  focusState[k]=20;const f=defenderIsEnemy?obiwan:anakin,attacker=defenderIsEnemy?anakin:obiwan;
  if(defenderIsEnemy){game.enemyGuard=false;game.enemyParryReadyUntil=0;game.enemyGuardBrokenUntil=now+850;game.enemyStaggerUntil=Math.max(game.enemyStaggerUntil,now+285);game.enemyBusyUntil=Math.max(game.enemyBusyUntil,now+800);stopRemoteManualSaber(true);}
  else{game.guard=false;game.parryWindowUntil=0;game.playerGuardBrokenUntil=now+850;game.playerStaggerUntil=Math.max(game.playerStaggerUntil,now+285);stopManualSaber(true);}
  if(!f.ragdoll.active){guardBrokenReaction(f,attacker,730);staggerPush(f,attacker,.22,{knockdown:false});}
  sparkBurst(worldPoint(f.markers.chest,new THREE.Vector3()),0xffd39a,22,.7);sfx('break',.72);
  if(localFeedbackOwner(defenderIsEnemy))toast('GUARD BROKEN','#ffb98b','POSTURE OVERLOADED');
  else if(localFeedbackOwner(!defenderIsEnemy))toast('POSTURE BREAK','#caf0ff','PUNISH THE OPENING');
}
function focusParryRecovery(parrierIsEnemy){
  if(!saberFocusEnabled)return;
  const k=parrierIsEnemy?'guardE':'guardP';focusState[k]=Math.max(0,focusState[k]-38);
}
function updateFocusCombat(dt,now){
  if(!saberFocusEnabled)return;
  for(const [isEnemy,k,at] of [[false,'guardP','guardAtP'],[true,'guardE','guardAtE']]){
    if(now-focusState[at]>850){const isGuarding=isEnemy?game.enemyGuard:game.guard;focusState[k]=Math.max(0,focusState[k]-dt*(isGuarding?4:19));}
  }
  for(const side of ['P','E'])if(now-focusState['dodge'+side+'At']>1650)focusState['dodge'+side+'Count']=0;
}
function focusDodgeCost(isEnemy,now){
  if(!saberFocusEnabled)return {cost:isEnemy?12:15,cooldown:isEnemy?460:540,stagger:isEnemy?0:210};
  const side=isEnemy?'E':'P';
  if(now<focusState['dodgeLock'+side])return null;
  const at='dodge'+side+'At',count='dodge'+side+'Count';
  const stacks=now-focusState[at]<1650?Math.min(3,focusState[count]+1):1;
  return {cost:(isEnemy?12:15)+(stacks-1)*6,cooldown:(isEnemy?460:540)+(stacks-1)*180,stagger:(isEnemy?155:210)+(stacks-1)*75,stacks};
}
function focusCommitDodge(isEnemy,now,dodge){
  if(!saberFocusEnabled)return;const side=isEnemy?'E':'P';focusState['dodge'+side+'At']=now;focusState['dodge'+side+'Count']=dodge.stacks;
}
function updateFocusHud(now){
  if(!ui.focusLocalPressure||!ui.focusEnemyPressure)return;
  if(!saberFocusEnabled)return;
  const localEnemy=localObiWanControls(),local=localEnemy?focusState.guardE:focusState.guardP,other=localEnemy?focusState.guardP:focusState.guardE;
  ui.focusLocalPressure.style.width=local.toFixed(1)+'%';ui.focusEnemyPressure.style.width=other.toFixed(1)+'%';
  const localChain=localEnemy?focusState.chainE:focusState.chainP,expiry=localEnemy?focusState.chainEUntil:focusState.chainPUntil;
  if(ui.focusStatus)ui.focusStatus.textContent=now<=expiry&&localChain>0?(localChain===1?'OPENING HIT · FOLLOW UP':localChain===2?'THIRD STRIKE · BLOCKABLE':'THREE-HIT CHAIN'):(local>=80?'YOUR GUARD AT RISK':other>=80?'ENEMY GUARD NEAR BREAK':'PARRY RESTORES POSTURE');
}

function guardedSaberDamage(defenderIsEnemy,amount,zoneScale,now=performance.now()){
  const guarding=defenderIsEnemy?(game.enemyGuard&&enemyCanDefend(now)):(game.guard&&playerCanDefend(now));
  if(!guarding)return {amount,zoneScale,guarded:false,reduction:0};
  let stamina=defenderIsEnemy?game.enemyStamina:game.stamina;
  // Obi-Wan's Form III guard is intentionally a little more efficient; Vader is powerful
  // but less efficient at passively absorbing a missed physical block.
  let reduction=defenderIsEnemy?(game.enemySith?.35:.40):(game.vader?.28:.32);if(defenderIsEnemy&&game.enemyAscended)reduction+=.18;if(!defenderIsEnemy&&game.playerAscended)reduction+=.14;
  const guardCost=clamp(2.8+amount*.19,3.2,8.0),resourceScale=clamp(stamina/Math.max(guardCost,1),.28,1);
  reduction*=resourceScale;
  if(saberFocusEnabled){reduction=clamp(.82*resourceScale,.45,.90);focusAddPressure(defenderIsEnemy,clamp(9+amount*.92,10,32),now);}
  const spent=Math.min(stamina,guardCost);
  if(defenderIsEnemy){game.enemyStamina=Math.max(0,stamina-spent);game.enemyStaminaRegenDelayUntil=Math.max(game.enemyStaminaRegenDelayUntil,now+520);}
  else{game.stamina=Math.max(0,stamina-spent);game.playerStaminaRegenDelayUntil=Math.max(game.playerStaminaRegenDelayUntil,now+520);}
  // Health damage is reduced moderately. Limb/sever energy is reduced a little more so
  // holding a guard is useful without becoming equivalent to a true blade interception.
  amount*=1-reduction;zoneScale*=1-reduction*.82;
  if((defenderIsEnemy?game.enemyStamina:game.stamina)<=0){
    if(defenderIsEnemy){game.enemyGuard=false;game.enemyStaggerUntil=Math.max(game.enemyStaggerUntil,now+360);}
    else{game.guard=false;game.parryWindowUntil=0;game.playerStaggerUntil=Math.max(game.playerStaggerUntil,now+360);}
  }
  return {amount,zoneScale,guarded:true,reduction};
}

function blockClash(point,playerParry=false,enemyParry=false){
  sparkBurst(point,0xeafaff,26,1.1);flashLight(point,0xdff7ff,15);sfx('clash',1.0);hitStop(playerParry||enemyParry?80:45,.18);tabsSaberRecoil(anakin,obiwan,playerParry?1.0:1.35);tabsSaberRecoil(obiwan,anakin,enemyParry?1.0:1.35);
  // Normal clashes exchange momentum. Perfect parries skip this so their ragdoll
  // response remains a clean straight-back/on-the-spot reaction.
  if(!playerParry&&!enemyParry){
    const sep=V3A.copy(obiwan.root.position).sub(anakin.root.position).setY(0);if(sep.lengthSq()>.001){sep.normalize();applyHorizontalImpulse(anakin,sep,-18);applyHorizontalImpulse(obiwan,sep,18);const relative=V3F.copy(game.playerBladeVelocity).sub(game.enemyBladeVelocity),impact=Math.min(42,relative.length()*.42);applyHorizontalImpulse(anakin,sep,-impact);applyHorizontalImpulse(obiwan,sep,impact);}
    const side=Math.sign(game.playerBladeVelocity.x-game.enemyBladeVelocity.x)||1;deflectWeapon(anakin,-side,.85);deflectWeapon(obiwan,side,.85);
  }
  if(playerParry){
    focusParryRecovery(false);game.parryWindowUntil=0;game.parryCooldownUntil=Math.max(game.parryCooldownUntil,performance.now()+760);game.stamina=Math.max(0,game.stamina-4);
    game.enemyMove=null;game.enemyActiveStart=game.enemyActiveEnd=0;stopRemoteManualSaber(true);cancelAnimations(obiwan);
    toast('PERFECT PARRY','#c8f4ff','GUARD BROKEN · OPENING');game.dark=Math.min(100,game.dark+8);game.score+=800;
    perfectParryGuardBreak(anakin,obiwan,true);
  }
  else if(enemyParry){
    focusParryRecovery(true);stopManualSaber(true);game.playerMove=null;game.playerActiveStart=game.playerActiveEnd=0;cancelAnimations(anakin);
    const counterRead=game.manualSaber.repetitionScore>.65||game.manualSaber.spinSpam>1.0||game.enemySpamRead>.55;
    toast(counterRead?'PERFECT PARRY':'PARRIED','#ff9c86',game.enemySith?'SITH COUNTER · GUARD BREAK':'SORESU COUNTER · GUARD BREAK');
    game.enemyRage=Math.min(100,game.enemyRage+8);game.enemyStamina=Math.min(100,game.enemyStamina+12);game.enemyForce=Math.min(100,game.enemyForce+6);game.enemyParryReadyUntil=0;game.enemyParryCooldownUntil=performance.now()+720;
    game.manualSaber.spinSpam*=.20;game.manualSaber.repetitionScore*=.16;game.manualSaber.motionHistory.length=0;game.manualSaber.dirBins.length=0;game.manualSaber.alternationStreak=0;game.manualSaber.repeatStreak=0;game.manualSaber.lateralReversals=0;game.manualSaber.lateralTravel=0;game.manualSaber.hardRepeatUntil=0;game.manualSaber.hardRepeatConfidence=0;game.enemySpamRead*=.28;
    perfectParryGuardBreak(obiwan,anakin,false);
  }
  else{if(saberFocusEnabled){if(game.guard)focusAddPressure(false,13+clamp(game.enemyBladeVelocity.length(),0,8),performance.now());if(game.enemyGuard)focusAddPressure(true,13+clamp(game.playerBladeVelocity.length(),0,8),performance.now());}game.stamina=Math.max(0,game.stamina-5);game.enemyStamina=Math.max(0,game.enemyStamina-5);}
}

function damageEnemy(amount,part,point,source='saber',zoneScale=1){
  const now=performance.now();if(game.execution)return;
  if(isAscendantSpecialEvaded(obiwan)&&['ascendant_special','force','combo'].includes(source))return;
  const gateProtected=game.enemyHealthGatePending;
  if(now<game.enemyInvuln&&!gateProtected)return;
  if(game.playerAscended&&source!=='ascension'){amount*=1.58;zoneScale*=1.22;}
  let guarded=false;if(source==='saber'){const g=guardedSaberDamage(true,amount,zoneScale,now);amount=g.amount;zoneScale=g.zoneScale;guarded=g.guarded;}
  if(!gateProtected){game.enemyInvuln=now+190;if(multiplayerActive())stopRemoteManualSaber(true);game.enemyHp=Math.max(source==='ground'&&game.enemyHealthBars===1?1:0,game.enemyHp-amount);if(source==='saber')focusRecordHit(false,now,guarded);}
  game.dark=Math.min(100,game.dark+amount*1.35);game.enemyRage=Math.min(100,game.enemyRage+amount*(game.enemySith?.95:1.65));game.score+=amount*100*Math.max(1,game.comboCount);
  sparkBurst(point,guarded?0xd7f5ff:(game.vader?0xff6a55:0xaeeaff),guarded?18:12,guarded?.82:1.05);
  const saberLike=source==='saber'||source==='assault';
  if(saberLike&&!gateProtected){applyZoneDamage(obiwan,part,amount*Math.max(1,zoneScale),point);if(!obiwan.ragdoll.active&&!game.assaultActive)physicalHitImpulse(obiwan,anakin,amount,game.playerBladeVelocity,(game.playerMove?.heavy?1.18:1)*(guarded?.72:1));}
  if(!obiwan.ragdoll.active)hitReaction(obiwan,part,anakin.root.position,amount>14);if(amount>10&&!game.enemySith){game.enemyStaggerUntil=Math.max(game.enemyStaggerUntil,now+190);game.enemyMove=null;}sfx(guarded?'clash':'hit',guarded?.62:.85);hitStop(guarded?38:(amount>14?78:55),guarded?.10:(amount>14?.22:.16));
  if(gateProtected)return;
  if(game.enemyHp<=0&&game.enemyHealthBars>1){queueHealthBarSwitch(true,now);return;}
  if(source!=='ascension'&&!multiplayerActive()&&!game.enemySith&&(game.enemyRage>=100||healthFractionTotal(true)<=.38)){game.enemyHp=Math.max(1,game.enemyHp);becomeSithObiWan();}
  else if(game.enemyHp<=0){if(source==='assault'&&game.assaultOwner==='player')beginXExecution();else beginExecution();}
}
function damagePlayer(amount,part,point,source='saber',zoneScale=1){
  const now=performance.now();if(game.execution)return;
  if(isAscendantSpecialEvaded(anakin)&&['ascendant_special','force','combo'].includes(source))return;
  const gateProtected=game.playerHealthGatePending;
  if(now<game.playerInvuln&&!gateProtected)return;
  if(game.enemyAscended&&source!=='ascension'){amount*=1.52;zoneScale*=1.20;}
  let guarded=false;if(source==='saber'){const g=guardedSaberDamage(false,amount,zoneScale,now);amount=g.amount;zoneScale=g.zoneScale;guarded=g.guarded;}
  if(!gateProtected){game.playerInvuln=now+250;stopManualSaber(true);game.playerHp=Math.max(source==='ground'&&game.playerHealthBars===1?1:0,game.playerHp-amount);if(source==='saber')focusRecordHit(true,now,guarded);}
  game.dark=Math.min(100,game.dark+amount*.62);game.enemyRage=Math.min(100,game.enemyRage+amount*(game.enemySith?.85:.48));game.comboHistory=[];game.comboCount=0;game.queuedDir=null;game.playerMove=null;game.playerStaggerUntil=Math.max(game.playerStaggerUntil,now+(guarded?110:(game.vader?150:240)));if(!guarded)damageFlash();sparkBurst(point,guarded?0xe7f8ff:0xff8b71,guarded?17:10,guarded?.80:.9);
  if(source==='saber'&&!gateProtected){applyZoneDamage(anakin,part,amount*Math.max(1,zoneScale),point);physicalHitImpulse(anakin,obiwan,amount,game.enemyBladeVelocity,(game.enemyMove?.heavy?1.18:1)*(guarded?.72:1));}
  if(!anakin.ragdoll.active)hitReaction(anakin,part,obiwan.root.position,amount>13);sfx(guarded?'clash':'hit',guarded?.60:.8);hitStop(guarded?38:(amount>13?82:65),guarded?.10:.22);
  if(gateProtected)return;
  if(game.playerHp<=0&&game.playerHealthBars>1){queueHealthBarSwitch(false,now);return;}
  if(game.playerHp<=0)beginEnemyExecution();
}

function localHumanForEnemyState(){return localObiWanControls();}
// Human-facing feedback follows the controlled fighter, including reversed solo.
function localFeedbackOwner(isEnemy){return net.role!=='spectator' && (isEnemy===localObiWanControls());}
function staminaAttackTax(m){
  return clamp((Math.max(0,m.hitChain-1)*.18)+(m.fatigue*.82)+(m.repetitionScore*.22)+(m.spinSpam*.16)+((m.alternationStreak||0)*.07)+((m.repeatStreak||0)*.06),0,2.25);
}
function lowStaminaCue(isEnemy,now){
  const m=isEnemy?game.enemyManualSaber:game.manualSaber;
  if(now<=(m.lowWarnedUntil||0))return;
  m.lowWarnedUntil=now+1850;
  const localView=localFeedbackOwner(isEnemy);
  if(localView)toast('LOW STAMINA','#ffd36f','BACK OFF TO RECOVER');
}
function triggerSaberExhaustion(isEnemy,now){
  const localView=localFeedbackOwner(isEnemy);
  const fighter=isEnemy?obiwan:anakin,attacker=isEnemy?obiwan:anakin,opponent=isEnemy?anakin:obiwan,m=isEnemy?game.enemyManualSaber:game.manualSaber;
  if(isEnemy){
    game.enemyExhaustUntil=Math.max(game.enemyExhaustUntil,now+1450);
    game.enemyGuardBrokenUntil=Math.max(game.enemyGuardBrokenUntil,now+1450);
    game.enemyStaggerUntil=Math.max(game.enemyStaggerUntil,now+1180);
    game.enemyStaminaRegenDelayUntil=Math.max(game.enemyStaminaRegenDelayUntil,now+1200);
    game.enemyGuard=false;game.enemyMove=null;game.enemyActiveStart=game.enemyActiveEnd=0;game.enemyBusyUntil=Math.max(game.enemyBusyUntil,now+1050);
    if(multiplayerActive())stopRemoteManualSaber(true);
  }else{
    game.playerExhaustUntil=Math.max(game.playerExhaustUntil,now+1450);
    game.playerGuardBrokenUntil=Math.max(game.playerGuardBrokenUntil,now+1450);
    game.playerStaggerUntil=Math.max(game.playerStaggerUntil,now+1180);
    game.playerStaminaRegenDelayUntil=Math.max(game.playerStaminaRegenDelayUntil,now+1200);
    game.guard=false;game.playerMove=null;game.playerActiveStart=game.playerActiveEnd=0;stopManualSaber(true);
  }
  m.exhaustPressure=0;m.hitChain=0;m.hitChainUntil=0;m.blockedUntil=Math.max(m.blockedUntil||0,now+980);m.swingEnergy=0;m.strokeDistance=0;m.hitReady=false;fighter.reactionUntil=Math.max(fighter.reactionUntil||0,now+820);
  const dir=V3F.copy(attacker.root.position).sub(opponent.root.position).setY(0);if(dir.lengthSq()<.001)dir.set(isEnemy?1:-1,0,0);dir.normalize();
  staggerPush(fighter,opponent,.36,{knockdown:false});applyHorizontalImpulse(fighter,dir,24);sfx('break',.92);hitStop(42,.11);
  if(localView){ui.comboText.textContent='OVEREXTENDED';toast('OVEREXTENDED','#ff9c6f','OPEN TO COUNTERATTACK');}
}

function poseEnemyPredictiveIntercept(point){
  if(!enemyCanDefend(performance.now()))return;
  faceTarget(obiwan,anakin,.98);
  anime.remove(obiwan.saberPivot.rotation);
  const parent=obiwan.saberPivot.parent;parent.updateWorldMatrix(true,false);
  const local=parent.worldToLocal(point.clone()),dir=local.sub(obiwan.saberPivot.position);
  if(dir.lengthSq()>.0001){
    dir.normalize();
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,-1,0),dir);
    obiwan.saberPivot.quaternion.slerp(q,.92);
  }
  const arm=obiwan.state.saberHand==='left'?obiwan.leftArm:obiwan.rightArm;
  const fore=obiwan.state.saberHand==='left'?obiwan.leftForearm:obiwan.rightForearm;
  const mirror=obiwan.state.saberHand==='left'?-1:1;
  arm.rotation.x=lerp(arm.rotation.x,-.58,.72);arm.rotation.z=lerp(arm.rotation.z,.22*mirror,.72);
  fore.rotation.x=lerp(fore.rotation.x,-.78,.78);fore.rotation.z=lerp(fore.rotation.z,.10*mirror,.74);
  obiwan.torsoRig.rotation.x=lerp(obiwan.torsoRig.rotation.x,-.06,.55);
  obiwan.torsoRig.rotation.y=lerp(obiwan.torsoRig.rotation.y,.08*mirror,.55);
  obiwan.root.updateWorldMatrix(true,true);
}

function soloAnakinStrikeContact(now,previous){
  if(!soloAsObiWan()||previous.hit||!game.playerMove||obiwan.ragdoll.active)return previous;
  const start=game.playerActiveStart,end=game.playerActiveEnd;
  if(now<start||now>end||end<=start)return previous;
  const progress=(now-start)/(end-start);
  if(progress<.25||progress>.80)return previous;
  const dx=obiwan.root.position.x-anakin.root.position.x,dz=obiwan.root.position.z-anakin.root.position.z;
  const dist=Math.hypot(dx,dz);
  if(dist<.70||dist>1.77)return previous;
  const facing=new THREE.Vector3(0,0,1).applyQuaternion(anakin.root.quaternion);
  if((facing.x*dx+facing.z*dz)/dist<.70)return previous;
  return {hit:true,part:'chest',point:worldPoint(obiwan.markers.chest,new THREE.Vector3())};
}
function updateSaberCombat(now,dt){
  const pa=new THREE.Vector3(),pb=new THREE.Vector3(),ea=new THREE.Vector3(),eb=new THREE.Vector3();saberSegment(anakin,pa,pb);saberSegment(obiwan,ea,eb);
  if(game.assaultActive){game.playerBasePrev.copy(pa);game.playerTipPrev.copy(pb);game.enemyBasePrev.copy(ea);game.enemyTipPrev.copy(eb);return;}
  game.playerBladeVelocity.copy(pb).sub(game.playerTipPrev).divideScalar(Math.max(dt,.001));game.enemyBladeVelocity.copy(eb).sub(game.enemyTipPrev).divideScalar(Math.max(dt,.001));const v=game.playerBladeVelocity.length();game.bladeSpeed=lerp(game.bladeSpeed,v,.26);
  const clash=sweptClashInfo(game.playerBasePrev,game.playerTipPrev,pa,pb,game.enemyBasePrev,game.enemyTipPrev,ea,eb);
  const m=game.manualSaber,gestureReady=now>=m.prepUntil&&(m.strokeDistance>.026||m.swingEnergy>.42),manualSwinging=m.active&&gestureReady&&m.swingEnergy>.34&&game.bladeSpeed>.48&&now>=m.blockedUntil,manualCanDamage=manualSwinging&&m.hitReady;
  const remoteEnemyControlled=controlledObiWanHost(),rm=game.enemyManualSaber,enemyBladeSpeed=game.enemyBladeVelocity.length();
  const remoteGestureReady=now>=rm.prepUntil&&(rm.strokeDistance>.026||rm.swingEnergy>.42),remoteManualSwinging=remoteEnemyControlled&&rm.active&&remoteGestureReady&&rm.swingEnergy>.34&&enemyBladeSpeed>.48&&now>=rm.blockedUntil&&now>=game.enemyGuardBrokenUntil&&now>=game.enemyStaggerUntil,remoteManualCanDamage=remoteManualSwinging&&rm.hitReady;
  const timedPlayerActive=now>=game.playerActiveStart&&now<=game.playerActiveEnd,timedEnemyActive=now>=game.enemyActiveStart&&now<=game.enemyActiveEnd&&!obiwan.ragdoll.active&&!obiwan.state.attackDisabled&&(remoteEnemyControlled?(now>=game.enemyStaggerUntil&&now>=game.enemyGuardBrokenUntil):enemyCanDefend(now));
  const playerActive=manualSwinging||timedPlayerActive,enemyActive=remoteManualSwinging||timedEnemyActive;const playerDef=game.guard&&playerCanDefend(now),enemyDef=game.enemyGuard&&enemyCanDefend(now);
  const trueClash=(playerActive||playerDef)&&(enemyActive||enemyDef)&&clash.distance<.090;
  const relativeBladeSpeed=V3D.copy(game.playerBladeVelocity).sub(game.enemyBladeVelocity).length();
  const decentPlayerSwing=playerActive&&game.bladeSpeed>1.55&&(manualSwinging?m.swingEnergy>.72:true);
  const decentEnemySwing=enemyActive&&enemyBladeSpeed>1.55&&(remoteManualSwinging?rm.swingEnergy>.72:true);
  // This is deliberately attack-vs-attack only. Guard/parry contact continues through
  // the normal block/parry path below.
  const attackAttackClash=decentPlayerSwing&&decentEnemySwing&&!playerDef&&!enemyDef&&relativeBladeSpeed>2.35&&clash.distance<.145;
  const repetitionThreat=clamp(m.repetitionScore/.95+m.spinSpam/2.8+(m.alternationStreak||0)*.12+(m.repeatStreak||0)*.07+m.fatigue*.24+game.enemySpamRead*.34,0,1);
  const hardPattern=now<=(m.hardRepeatUntil||0)||(m.lateralReversals||0)>=2||(m.alternationStreak||0)>=2.1||(m.repeatStreak||0)>=3||m.repetitionScore>1.45||m.spinSpam>1.45;
  // If a predictable freeform stroke would actually hit Obi-Wan, his next read becomes
  // a guaranteed physical Soresu interception. This prevents repeated sawing from bypassing
  // defense merely because the procedural sabers missed each other by a few centimetres.
  const predictedManualHit=manualSwinging?sweptBladeHit(game.playerBasePrev,game.playerTipPrev,pa,pb,obiwan):null;
  const closeEnough=anakin.root.position.distanceTo(obiwan.root.position)<3.05;
  if(!remoteEnemyControlled&&hardPattern&&manualSwinging&&closeEnough&&now>=game.enemyParryCooldownUntil&&enemyCanDefend(now)){
    game.enemyGuard=true;game.enemyGuardUntil=Math.max(game.enemyGuardUntil,now+720);
    game.enemyParryReadyUntil=Math.max(game.enemyParryReadyUntil,now+720);
    game.enemyBusyUntil=Math.max(game.enemyBusyUntil,now+520);
  }
  // Small catch radius during a valid parry window. This is not a block at range: the blades
  // still have to come very close, but a few centimetres of procedural rig error are forgiven.
  const playerParryAssist=playerDef&&enemyActive&&now<=game.parryWindowUntil&&now>=game.guardStarted+10&&game.enemyBladeVelocity.length()>.75&&clash.distance<.285;
  const enemyReadWindow=game.enemyGuard&&enemyCanDefend(now)&&playerActive&&now<=game.enemyParryReadyUntil&&(remoteEnemyControlled||repetitionThreat>.22);
  const predictiveCatch=remoteEnemyControlled?.285:(.22+repetitionThreat*.30);
  const enemyParryAssist=enemyReadWindow&&game.playerBladeVelocity.length()>.55&&clash.distance<predictiveCatch;
  const hardCounter=!remoteEnemyControlled&&enemyReadWindow&&hardPattern&&manualSwinging&&predictedManualHit?.hit&&game.playerBladeVelocity.length()>.42;
  if(hardCounter)poseEnemyPredictiveIntercept(predictedManualHit.point);
  const clashEvent=attackAttackClash||trueClash||playerParryAssist||enemyParryAssist||hardCounter;
  if(clashEvent&&now>game.clashCooldown){
    game.clashCooldown=now+(attackAttackClash?145:110);
    if(attackAttackClash){
      attackBladeClash(clash.point,relativeBladeSpeed);
    }else{
      const pPerfect=playerParryAssist||(trueClash&&playerDef&&enemyActive&&now<=game.parryWindowUntil&&now>=game.guardStarted+10&&game.enemyBladeVelocity.length()>.75);
      const eChance=clamp((game.enemySith?.34:.24)+repetitionThreat*(game.enemySith?.62:.72)+(now<=game.enemyParryReadyUntil?.18:0),0,.98);
      const forcedRead=enemyReadWindow&&repetitionThreat>.72&&clash.distance<.52;
      const ePerfect=remoteEnemyControlled?(enemyParryAssist||(trueClash&&enemyDef&&playerActive&&now<=game.enemyParryReadyUntil&&game.playerBladeVelocity.length()>.65)):(hardCounter||enemyParryAssist||forcedRead||(trueClash&&enemyDef&&playerActive&&game.playerBladeVelocity.length()>.80&&Math.random()<eChance));
      const manualHeavy=manualSwinging&&(m.swingEnergy>5.8||game.bladeSpeed>7.0),remoteHeavy=remoteManualSwinging&&(rm.swingEnergy>5.8||enemyBladeSpeed>7.0),heavyLock=!ePerfect&&trueClash&&playerActive&&enemyActive&&(manualHeavy||remoteHeavy||game.playerMove?.heavy||game.enemyMove?.heavy)&&Math.random()<.36;
      const impactPoint=hardCounter&&predictedManualHit?.hit?predictedManualHit.point:clash.point;
      if(heavyLock)saberLock(impactPoint);else blockClash(impactPoint,pPerfect,ePerfect);
    }
  }
  if(playerActive&&now>game.playerHitLock&&!anakin.state.attackDisabled&&!clashEvent){
    const h=focusFollowupContact(false,soloAnakinStrikeContact(now,(manualSwinging&&predictedManualHit)?predictedManualHit:sweptBladeHit(game.playerBasePrev,game.playerTipPrev,pa,pb,obiwan)),now,manualCanDamage);
    if(groundTargetable(obiwan)&&playerActive&&groundFollowupAvailable(obiwan,now)&&Math.hypot(obiwan.root.position.x-anakin.root.position.x,obiwan.root.position.z-anakin.root.position.z)<1.60&&(manualSwinging?manualCanDamage:timedPlayerActive)){
      if(consumeGroundFollowup(obiwan,now)){game.playerHitLock=now+345;m.hitReady=false;m.strokeDistance=0;const pt=worldPoint(obiwan.markers.chest,new THREE.Vector3());pt.y=Math.max(.25,pt.y);damageEnemy(6.4,'chest',pt,'ground');}
    }else if(h.hit&&!obiwan.ragdoll.active){
      if(manualSwinging){
        if(manualCanDamage){
          game.playerHitLock=now+235;
          if(now>m.hitChainUntil){m.hitChain=0;m.fatigue=Math.max(0,m.fatigue-.15);}m.hitChain++;m.hitChainUntil=now+900;game.comboCount=Math.min(9,m.hitChain);
          const rapid=(now-m.lastHitAt)<520;m.fatigue=clamp(m.fatigue+(rapid?.16:.07),0,.62);
          const chainMult=saberFocusEnabled?(m.hitChain<=1?1:m.hitChain===2?1.08:m.hitChain===3?1.12:.62):(m.hitChain<=1?1:m.hitChain===2?.82:m.hitChain===3?.68:m.hitChain===4?.54:.42);
          const staminaBefore=game.stamina,spamTax=staminaAttackTax(m),staminaCost=7.8+Math.min(10.5,m.hitChain*1.55)+spamTax*6.2+(game.vader?.8:0);
          game.stamina=Math.max(0,game.stamina-staminaCost);game.playerStaminaRegenDelayUntil=Math.max(game.playerStaminaRegenDelayUntil,now+860);
          if(game.stamina<24)lowStaminaCue(false,now);
          if(game.stamina<=12)m.exhaustPressure=clamp(m.exhaustPressure+.58+spamTax*.22,0,2.1);else m.exhaustPressure=Math.max(0,m.exhaustPressure-.18);
          const staminaScale=staminaBefore>=26?1:staminaBefore>=12?lerp(.48,1,(staminaBefore-12)/14):Math.max(.10,staminaBefore/12*.18);
          const speedDamage=clamp(game.bladeSpeed*.66,0,7.3),gestureDamage=clamp(m.swingEnergy*.72,0,5.5),travelBonus=clamp(m.strokeDistance*4.2,0,1.8);
          const raw=3.8+speedDamage+gestureDamage+travelBonus+(game.vader?2.8:0),damage=Math.max(.9,raw*chainMult*(1-m.fatigue*.42)*staminaScale);
          // Dismemberment is evaluated separately from health damage. A clean, fast,
          // well-travelled swipe across a limb builds much more severing energy, while
          // rapid spam still loses effectiveness through fatigue + chain penalties.
          const limbPart=['leftArm','rightArm','leftLeg','rightLeg'].includes(h.part),handPart=h.part==='leftHand'||h.part==='rightHand';
          const cutQuality=clamp(((game.bladeSpeed-1.0)/5.5)*.48+(m.swingEnergy/7.5)*.34+(m.strokeDistance/.34)*.18,0,1);
          const chainCutPenalty=1/(1+Math.max(0,m.hitChain-1)*.20);
          const zoneScale=handPart?1:limbPart?(1.55+cutQuality*1.45)*chainCutPenalty*(1-m.fatigue*.16):1;
          const wasLimb=limbPart,qualityBeforeReset=cutQuality;
          m.hitReady=false;m.resetTravel=0;m.lastHitAt=now;m.lastHitVX=m.vx;m.lastHitVY=m.vy;m.strokeDistance=0;m.swingEnergy*=.42;
          damageEnemy(damage,h.part,h.point,'saber',zoneScale);
          if(game.stamina<=0&&(m.exhaustPressure>.95||m.hitChain>=3))triggerSaberExhaustion(false,now);
          if(wasLimb&&qualityBeforeReset>.58){ui.comboText.textContent=qualityBeforeReset>.82?'SEVERING CUT':'DEEP LIMB CUT';}
          else ui.comboText.textContent=m.hitChain>1?`CHAIN ×${m.hitChain} · ${Math.round(chainMult*100)}%`:'CLEAN HIT';
        }
      }else if(timedPlayerActive){
        game.playerHitLock=now+330;const move=game.playerMove||MOVES.rightDiag;const speedBoost=clamp(game.bladeSpeed*.14,0,3.5);damageEnemy(move.damage+speedBoost+(game.vader?3.5:0),h.part,h.point);
      }
    }
  }
  if(enemyActive&&now>game.enemyHitLock&&!obiwan.state.attackDisabled&&!clashEvent){
    const bladeHit=focusFollowupContact(true,sweptBladeHit(game.enemyBasePrev,game.enemyTipPrev,ea,eb,anakin),now,remoteManualCanDamage);
    const h=remoteManualSwinging?bladeHit:aiTimedStrikeContact(now,bladeHit);
    if(groundTargetable(anakin)&&enemyActive&&groundFollowupAvailable(anakin,now)&&Math.hypot(anakin.root.position.x-obiwan.root.position.x,anakin.root.position.z-obiwan.root.position.z)<1.60&&(remoteManualSwinging?remoteManualCanDamage:timedEnemyActive)){
      if(consumeGroundFollowup(anakin,now)){game.enemyHitLock=now+345;rm.hitReady=false;rm.strokeDistance=0;const pt=worldPoint(anakin.markers.chest,new THREE.Vector3());pt.y=Math.max(.25,pt.y);damagePlayer(6.4,'chest',pt,'ground');}
    }else if(h.hit&&!anakin.ragdoll.active){
      if(remoteManualSwinging){
        if(remoteManualCanDamage){
          game.enemyHitLock=now+235;if(now>rm.hitChainUntil){rm.hitChain=0;rm.fatigue=Math.max(0,rm.fatigue-.15);}rm.hitChain++;rm.hitChainUntil=now+900;
          const rapid=(now-rm.lastHitAt)<520;rm.fatigue=clamp(rm.fatigue+(rapid?.16:.07),0,.62);const chainMult=saberFocusEnabled?(rm.hitChain<=1?1:rm.hitChain===2?1.08:rm.hitChain===3?1.12:.62):(rm.hitChain<=1?1:rm.hitChain===2?.82:rm.hitChain===3?.68:rm.hitChain===4?.54:.42);
          const staminaBefore=game.enemyStamina,spamTax=staminaAttackTax(rm),staminaCost=7.8+Math.min(10.5,rm.hitChain*1.55)+spamTax*6.2+(game.enemySith?.8:0);
          game.enemyStamina=Math.max(0,game.enemyStamina-staminaCost);game.enemyStaminaRegenDelayUntil=Math.max(game.enemyStaminaRegenDelayUntil,now+860);
          if(game.enemyStamina<24)lowStaminaCue(true,now);
          if(game.enemyStamina<=12)rm.exhaustPressure=clamp(rm.exhaustPressure+.58+spamTax*.22,0,2.1);else rm.exhaustPressure=Math.max(0,rm.exhaustPressure-.18);
          const staminaScale=staminaBefore>=26?1:staminaBefore>=12?lerp(.48,1,(staminaBefore-12)/14):Math.max(.10,staminaBefore/12*.18);
          const speedDamage=clamp(enemyBladeSpeed*.66,0,7.3),gestureDamage=clamp(rm.swingEnergy*.72,0,5.5),travelBonus=clamp(rm.strokeDistance*4.2,0,1.8),raw=3.8+speedDamage+gestureDamage+travelBonus+(game.enemySith?2.8:0),damage=Math.max(.9,raw*chainMult*(1-rm.fatigue*.42)*staminaScale);
          const limbPart=['leftArm','rightArm','leftLeg','rightLeg'].includes(h.part),handPart=h.part==='leftHand'||h.part==='rightHand',cutQuality=clamp(((enemyBladeSpeed-1.0)/5.5)*.48+(rm.swingEnergy/7.5)*.34+(rm.strokeDistance/.34)*.18,0,1),chainCutPenalty=1/(1+Math.max(0,rm.hitChain-1)*.20),zoneScale=handPart?1:limbPart?(1.55+cutQuality*1.45)*chainCutPenalty*(1-rm.fatigue*.16):1;
          rm.hitReady=false;rm.resetTravel=0;rm.lastHitAt=now;rm.lastHitVX=rm.vx;rm.lastHitVY=rm.vy;rm.strokeDistance=0;rm.swingEnergy*=.42;
          damagePlayer(damage,h.part,h.point,'saber',zoneScale);
          if(game.enemyStamina<=0&&(rm.exhaustPressure>.95||rm.hitChain>=3))triggerSaberExhaustion(true,now);
        }
      }else{
        game.enemyHitLock=now+350;const move=game.enemyMove||ENEMY_MOVES.riposte;damagePlayer(move.damage+(game.enemySith?2.7:0),h.part,h.point);
      }
    }
  }
  game.playerBasePrev.copy(pa);game.playerTipPrev.copy(pb);game.enemyBasePrev.copy(ea);game.enemyTipPrev.copy(eb);
}

function playerGuardBreak(){
  if(game.playerAscended){usePlayerAscendantAbility('f');return;}
  const now=performance.now();if(!game.active||game.over||game.paused||anakin.ragdoll.active||obiwan.ragdoll.active||playerActionLockedByLeap()||now<game.guardBreakCooldown)return;
  if(game.stamina<16){toast('LOW STAMINA','#ffc36b');return;}
  stopManualSaber(false);const d=anakin.root.position.distanceTo(obiwan.root.position);game.stamina-=16;game.guardBreakCooldown=now+7000;
  if(d>1.75){toast('GUARD BREAK MISSED','#b8bdc4');return;}
  const exhausted=game.enemyStamina<=28;
  game.enemyGuard=false;game.enemyParryReadyUntil=0;game.enemyParryCooldownUntil=Math.max(game.enemyParryCooldownUntil,now+1350);game.enemyStamina=Math.max(0,game.enemyStamina-28);
  // A successful break creates a distinct punish window. During it Obi-Wan cannot
  // attack, guard, dodge, counter-read or perfect-parry.
  game.enemyGuardBrokenUntil=now+(exhausted?1320:1080);game.enemyStaggerUntil=Math.max(game.enemyStaggerUntil,now+520);game.enemyBusyUntil=Math.max(game.enemyBusyUntil,game.enemyGuardBrokenUntil);
  stopRemoteManualSaber(true);game.enemyMove=null;game.enemyActiveStart=game.enemyActiveEnd=0;
  applyComboOpening(obiwan,'exposed',Math.max(COMBO_EXPOSED_MS,exhausted?1470:1300),now);
  guardBreakGesture(anakin);staggerPush(obiwan,anakin,exhausted?.64:.46,{knockdown:false});
  guardBrokenReaction(obiwan,anakin,exhausted?1180:1050);
  applyHorizontalImpulse(obiwan,V3E.copy(obiwan.root.position).sub(anakin.root.position),exhausted?50:32);
  const p=worldPoint(obiwan.markers.chest,new THREE.Vector3());sparkBurst(p,0xffd08a,24,.90);flashLight(p,0xffc35f,12);forceRing(p.clone(),0xffc35f);sfx('break',1.05);hitStop(72,.15);
  ui.comboText.textContent='ATTACK NOW';ui.enemyState.textContent='OPENING';
  toast('GUARD BROKEN','#ffd27a',exhausted?'LONG OPENING':'ATTACK NOW');
}
function enemyGuardBreak(now){if(anakin.ragdoll.active||obiwan.ragdoll.active||anakin.root.position.distanceTo(obiwan.root.position)>1.72||game.enemyStamina<16||now<game.enemyGuardBrokenUntil)return false;game.enemyStamina-=16;game.guard=false;game.parryWindowUntil=0;game.stamina=Math.max(0,game.stamina-23);game.playerGuardBrokenUntil=now+(game.vader?760:920);game.playerStaggerUntil=Math.max(game.playerStaggerUntil,now+(game.vader?390:610));applyComboOpening(anakin,'exposed',COMBO_EXPOSED_MS,now);guardBreakGesture(obiwan);const exhausted=game.stamina<=4;staggerPush(anakin,obiwan,exhausted?.62:.46,{knockdown:false});guardBrokenReaction(anakin,obiwan,game.vader?760:920);applyHorizontalImpulse(anakin,V3E.copy(anakin.root.position).sub(obiwan.root.position),exhausted?48:30);toast(exhausted?'GUARD BROKEN':'GUARD BROKEN','#ff907e',game.enemySith?'SITH OPENING':'OBI-WAN OPENING');sfx('break',.95);return true;}
function playerDodge(){const now=performance.now();if(typeof comboReactionAllowed==='function'&&!comboReactionAllowed(anakin,'dodge',now))return;if(trySpecialReaction(false,'dodge',now))return;if(game.assaultActive)return;if(anakin.ragdoll.active){requestGroundRecovery(anakin,now);return;}if(!game.active||game.paused||game.over||playerActionLockedByLeap()||now<game.dodgeCooldown||game.execution)return;const focusDodge=typeof focusDodgeCost==='function'?focusDodgeCost(false,now):{cost:15,cooldown:540,stagger:210};if(!focusDodge){toast('HIT CONFIRMED','#ffb88c','CLEAN OPENER · FOLLOW-UP WINDOW');return;}if(game.stamina<focusDodge.cost){toast('LOW STAMINA','#ffc36b');return;}stopManualSaber(false);game.stamina-=focusDodge.cost;if(typeof focusCommitDodge==='function')focusCommitDodge(false,now,focusDodge);game.dodgeCooldown=now+focusDodge.cooldown;game.playerInvuln=now+300;game.playerStaggerUntil=now+focusDodge.stagger;const to=V3A.copy(obiwan.root.position).sub(anakin.root.position).setY(0).normalize(),right=V3B.set(-to.z,0,to.x),v=V3C.set(0,0,0),dx=clamp((game.keys.has('KeyD')?1:0)-(game.keys.has('KeyA')?1:0)+(game.padMoveX||0),-1,1),dy=clamp((game.keys.has('KeyW')?1:0)-(game.keys.has('KeyS')?1:0)+(game.padMoveY||0),-1,1);if(Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>.18)v.addScaledVector(right,dx>0?1:-1);else if(Math.abs(dy)>.18)v.addScaledVector(to,dy>0?1:-1);else v.sub(to);v.normalize();const dest=anakin.root.position.clone().addScaledVector(v,1.18);resolveArena(dest);maybeDashTumble(anakin,v,1.18,anakin.root.position.distanceTo(dest),now);anime({targets:anakin.root.position,x:dest.x,z:dest.z,duration:205,easing:'easeOutQuad',complete:()=>{anakin.physics.velocity.copy(v).multiplyScalar(1.15);}});anime({targets:anakin.body.rotation,z:[0,v.dot(right)*-.22,0],duration:260,easing:'easeInOutSine'});ui.moveName.textContent='DODGE';}

// ---------------------------------------------------------------------------
// Force powers and transformations
// ---------------------------------------------------------------------------
function cancelForceLeap(snapToGround=true){
  if(!game.forceLeapActive)return;
  game.forceLeapActive=false;game.forceLeapToken++;game.forceLeapEnds=0;game.forceLeapBackward=false;anime.remove(anakin.root.position);
  if(snapToGround&&!anakin.ragdoll.active){anakin.root.position.y=0;resolveArena(anakin.root.position,.54);anakin.physics.velocity.y=0;}
}
function finishForceLeap(token,backward){
  if(!game.forceLeapActive||token!==game.forceLeapToken)return;
  game.forceLeapActive=false;game.forceLeapEnds=0;game.forceLeapBackward=false;anakin.root.position.y=0;resolveArena(anakin.root.position,.54);
  game.playerStaggerUntil=performance.now()+90;faceTarget(anakin,obiwan,1);forceShockwave(anakin.root.position.clone().add(new THREE.Vector3(0,.10,0)),game.vader?0xff5967:0xa4ebff,.55);
  if(!backward&&!obiwan.ragdoll.active&&anakin.root.position.distanceTo(obiwan.root.position)<2.05){later(()=>{if(game.forceLeapActive||anakin.ragdoll.active||game.execution||game.assaultActive)return;game.playerMove=null;game.playerRecoveryEnd=0;startPlayerMove(game.vader?MOVES.sithHammer:MOVES.power,1.24);},70);}else ui.moveName.textContent=backward?'EVASIVE LEAP':'FORCE LEAP';
}
function playerActionLockedByLeap(){return game.forceLeapActive;}

function forcePush(){stopManualSaber(false);
  if(game.playerAscended){usePlayerAscendantAbility('q');return;}
  const now=performance.now();if(!game.active||game.paused||game.over||anakin.ragdoll.active||playerActionLockedByLeap()||now<game.cooldowns.q)return;if(game.vader&&!obiwan.ragdoll.active)return forceChoke();if(game.force<27){toast('LOW FORCE','#9edcff');return;}
  if(obiwan.ragdoll.active){groundedSpecialFollowup(false,'push');return;}
  const dist=anakin.root.position.distanceTo(obiwan.root.position);if(dist>5.8){toast('OUT OF RANGE','#9edcff','MOVE CLOSER FOR FORCE PUSH');return;}
  game.force-=27;game.cooldowns.q=now+4700;game.playerStaggerUntil=now+360;cancelAnimations(anakin);
  const offArm=anakin.state.saberHand==='right'?anakin.leftArm:anakin.rightArm,offFore=anakin.state.saberHand==='right'?anakin.leftForearm:anakin.rightForearm;
  anime({targets:offArm.rotation,keyframes:[{x:-.15,z:0,duration:70},{x:-1.32,z:0,duration:150},{x:-.15,z:0,duration:190}],easing:'easeOutCubic'});anime({targets:offFore.rotation,keyframes:[{x:-.2,duration:70},{x:-.12,duration:150},{x:-.25,duration:190}],easing:'easeOutCubic'});
  const origin=anakin.root.position.clone().add(new THREE.Vector3(0,1.15,0));forceShockwave(origin,0x91e6ff,1.25);later(()=>forceShockwave(obiwan.root.position.clone().add(new THREE.Vector3(0,.65,0)),0x73cfff,.72),110);sfx('force',1.35);toast('FORCE PUSH','#b9efff','FORCE KNOCKDOWN');
  later(()=>{if(!game.execution&&!game.over&&!obiwan.ragdoll.active)forcePushImpact(anakin,obiwan,5.2,.82,1120,.24);},105);
}
function forceChoke(){
  stopManualSaber(false);
  const now=performance.now();
  if(playerActionLockedByLeap()||game.force<34||now<game.cooldowns.q||obiwan.ragdoll.active||game.assaultActive||game.execution)return;
  const dist=anakin.root.position.distanceTo(obiwan.root.position);if(dist>4.1){toast('OUT OF RANGE','#ff8e88');return;}
  game.force-=34;game.cooldowns.q=now+6200;
  const holdEnd=now+1780,recoverEnd=now+2700;
  game.enemyChokeUntil=holdEnd;game.enemyChokeRecoveryUntil=recoverEnd;
  applyComboOpening(obiwan,'setup',recoverEnd-now+COMBO_SETUP_MS,now);
  game.enemyStaggerUntil=Math.max(game.enemyStaggerUntil,recoverEnd);game.enemyBusyUntil=Math.max(game.enemyBusyUntil,recoverEnd);
  game.enemyGuard=false;game.enemyParryReadyUntil=0;game.enemyMove=null;game.enemyActiveStart=game.enemyActiveEnd=0;obiwan.reactionUntil=recoverEnd;
  cancelAnimations(obiwan);cancelAnimations(anakin);faceTarget(anakin,obiwan,1);faceTarget(obiwan,anakin,1);
  const off=anakin.state.saberHand==='right'?anakin.leftArm:anakin.rightArm,offFore=anakin.state.saberHand==='right'?anakin.leftForearm:anakin.rightForearm;
  const weaponArm=anakin.state.saberHand==='right'?anakin.rightArm:anakin.leftArm,weaponFore=anakin.state.saberHand==='right'?anakin.rightForearm:anakin.leftForearm;
  // Vader's choke hand extends cleanly while the saber stays low and clear of his torso.
  anime({targets:off.rotation,keyframes:[{x:-.30,z:0,duration:110},{x:-1.08,z:.06,duration:260},{x:-1.05,z:.06,duration:1180},{x:-.18,z:0,duration:280}],easing:'easeInOutCubic'});
  anime({targets:offFore.rotation,keyframes:[{x:-.30,duration:110},{x:-.18,duration:260},{x:-.18,duration:1180},{x:-.24,duration:280}],easing:'easeInOutCubic'});
  anime({targets:weaponArm.rotation,keyframes:[{x:-.32,z:.18,duration:260},{x:-.42,z:.16,duration:1100},{x:-.24,z:.10,duration:300}],easing:'easeInOutSine'});
  anime({targets:weaponFore.rotation,keyframes:[{x:-.52,duration:260},{x:-.62,duration:1100},{x:-.40,duration:300}],easing:'easeInOutSine'});
  anime({targets:anakin.saberPivot.rotation,keyframes:[{x:-.22,z:-.30,duration:260},{x:-.30,z:-.34,duration:1100},{x:-.18,z:-.28,duration:300}],easing:'easeInOutSine'});
  // Obi-Wan is visibly lifted and reaches for his throat rather than merely freezing.
  anime({targets:obiwan.root.position,y:[0,.46,.46,0],duration:1780,easing:'easeInOutQuad'});
  anime({targets:obiwan.torsoRig.rotation,keyframes:[{x:-.06,duration:180},{x:.18,z:.04,duration:340},{x:.22,z:-.03,duration:900},{x:.08,z:0,duration:360}],easing:'easeInOutSine'});
  anime({targets:obiwan.leftArm.rotation,keyframes:[{x:-.35,z:-.15,duration:180},{x:-1.08,z:-.50,duration:300},{x:-1.02,z:-.44,duration:930},{x:-.25,z:-.08,duration:330}],easing:'easeInOutCubic'});
  anime({targets:obiwan.rightArm.rotation,keyframes:[{x:-.35,z:.15,duration:180},{x:-1.08,z:.50,duration:300},{x:-1.02,z:.44,duration:930},{x:-.25,z:.08,duration:330}],easing:'easeInOutCubic'});
  anime({targets:obiwan.leftForearm.rotation,keyframes:[{x:-.35,duration:180},{x:-1.18,z:.14,duration:300},{x:-1.12,z:.12,duration:930},{x:-.28,z:0,duration:330}],easing:'easeInOutCubic'});
  anime({targets:obiwan.rightForearm.rotation,keyframes:[{x:-.35,duration:180},{x:-1.18,z:-.14,duration:300},{x:-1.12,z:-.12,duration:930},{x:-.28,z:0,duration:330}],easing:'easeInOutCubic'});
  anime({targets:obiwan.leftLeg.rotation,x:.38,duration:420,easing:'easeOutCubic'});anime({targets:obiwan.rightLeg.rotation,x:-.28,duration:420,easing:'easeOutCubic'});
  const focus=obiwan.root.position.clone().add(new THREE.Vector3(0,1.38,0));forceRing(focus,0xff3345);later(()=>forceRing(focus.clone().add(new THREE.Vector3(0,.04,0)),0xff3345),420);sfx('force',1.35);toast('FORCE CHOKE','#ff5c66','STUN');ui.comboText.textContent='STUNNED';
  // Controlled damage ticks without allowing Obi-Wan to act between them.
  for(let i=1;i<=4;i++)later(()=>{if(!game.active||game.over||game.execution||obiwan.ragdoll.active)return;const pt=worldPoint(obiwan.markers.chest,new THREE.Vector3());game.enemyInvuln=0;damageEnemy(3.0,'chest',pt,'force');game.enemyChokeUntil=Math.max(game.enemyChokeUntil,holdEnd);game.enemyChokeRecoveryUntil=Math.max(game.enemyChokeRecoveryUntil,recoverEnd);},i*330);
  later(()=>{if(game.over||game.execution||obiwan.ragdoll.active)return;obiwan.root.position.y=0;resolveArena(obiwan.root.position,.54);forceShockwave(obiwan.root.position.clone().add(new THREE.Vector3(0,.25,0)),0xff3448,.42);anime({targets:obiwan.body.position,keyframes:[{y:-.13,duration:120},{y:0,duration:360}],easing:'easeOutQuad'});toast('CHOKE RELEASE','#ff8a8f','STUN WINDOW');ui.comboText.textContent='OPENING';},1785);
}
function forceLeap(){
  if(game.playerAscended){usePlayerAscendantAbility('e');return;}
  const now=performance.now();if(!game.active||game.paused||game.over||anakin.ragdoll.active||game.forceLeapActive||now<game.cooldowns.e)return;if(obiwan.ragdoll.active){groundedSpecialFollowup(false,'e');return;}if(game.force<22){toast('LOW FORCE','#9edcff');return;}
  stopManualSaber(false);endPlayerGuard();game.force-=22;game.cooldowns.e=now+(game.vader?3900:5100);cancelAnimations(anakin);game.playerMove=null;
  const backward=game.keys.has('KeyS')||(game.padMoveY||0)<-.55,toEnemy=V3A.copy(obiwan.root.position).sub(anakin.root.position).setY(0);if(toEnemy.lengthSq()<.001)toEnemy.set(0,0,-1);const dist=toEnemy.length();toEnemy.normalize();
  const land=computeForceLeapLanding(anakin,obiwan,toEnemy,backward);
  const travel=anakin.root.position.distanceTo(land),duration=backward?560:clamp(460+travel*82,600,1120),apex=backward?1.45:clamp(1.65+travel*.20,1.85,3.15);holdLeapCamera(duration);game.playerInvuln=now+duration*.72;game.playerStaggerUntil=now+duration+120;game.forceLeapActive=true;game.forceLeapToken++;const leapToken=game.forceLeapToken;game.forceLeapEnds=now+duration+220;game.forceLeapBackward=backward;
  const start=anakin.root.position.clone(),mid=start.clone().lerp(land,.5);mid.y=apex;forceShockwave(start.clone().add(new THREE.Vector3(0,.12,0)),game.vader?0xff5262:0x8de5ff,.72);
  const weaponArm=anakin.state.saberHand==='left'?anakin.leftArm:anakin.rightArm,weaponFore=anakin.state.saberHand==='left'?anakin.leftForearm:anakin.rightForearm,offArm=anakin.state.saberHand==='left'?anakin.rightArm:anakin.leftArm;
  anime({targets:anakin.torsoRig.rotation,keyframes:[{x:.22,duration:110},{x:-.20,duration:duration*.42},{x:.26,duration:duration*.25},{x:0,duration:150}],easing:'easeInOutQuad'});
  anime({targets:weaponArm.rotation,keyframes:[{x:-.55,z:.22,duration:120},{x:-1.35,z:.18,duration:duration*.48},{x:-.72,z:.06,duration:duration*.30},{x:-.25,z:.10,duration:160}],easing:'easeInOutCubic'});
  anime({targets:weaponFore.rotation,keyframes:[{x:-.70,duration:120},{x:-1.05,duration:duration*.45},{x:-.55,duration:duration*.33},{x:-.35,duration:160}],easing:'easeInOutCubic'});
  anime({targets:offArm.rotation,keyframes:[{x:-.28,duration:120},{x:.35,z:-.42,duration:duration*.48},{x:-.18,z:-.12,duration:duration*.33},{x:-.08,z:-.08,duration:160}],easing:'easeInOutCubic'});
  anime({targets:anakin.leftLeg.rotation,keyframes:[{x:-.65,duration:duration*.42},{x:.48,duration:duration*.34},{x:0,duration:180}],easing:'easeInOutQuad'});anime({targets:anakin.rightLeg.rotation,keyframes:[{x:.52,duration:duration*.42},{x:-.62,duration:duration*.34},{x:0,duration:180}],easing:'easeInOutQuad'});
  const tl=anime.timeline({easing:'easeInOutQuad',complete:()=>finishForceLeap(leapToken,backward)});
  tl.add({targets:anakin.root.position,x:mid.x,z:mid.z,y:mid.y,duration:duration*.52,easing:'easeOutQuad'}).add({targets:anakin.root.position,x:land.x,z:land.z,y:0,duration:duration*.48,easing:'easeInQuad'});
  sfx('force',1.0);toast(backward?'EVASIVE FORCE LEAP':(game.vader?'SITH LEAP':'FORCE LEAP'),game.vader?'#ff6a66':'#a9eaff',backward?'BACKSTEP ARC':'TARGET LOCK LANDING');
}
function assaultHit(index,amount,part='chest'){
  if(!game.assaultActive||game.assaultOwner!=='player'||game.over||game.execution||obiwan.ragdoll.active)return;
  const dx=anakin.root.position.x-obiwan.root.position.x,dz=anakin.root.position.z-obiwan.root.position.z;
  if(Math.hypot(dx,dz)>2.75)return;
  markSpecialLanded('player');
  const marker=obiwan.markers[part]||obiwan.markers.chest,pt=worldPoint(marker,new THREE.Vector3());
  sparkBurst(pt,game.vader?0xff7161:0xdff8ff,28+index*4,1.15+index*.12);flashLight(pt,game.vader?0xff7560:0xeaffff,16+index*3);sfx('clash',1.0+index*.08);hitStop(30+index*5,.09+index*.015);
  damageEnemy(amount,part,pt,'assault');
  const sign=index%2?1:-1;obiwan.reactionUntil=performance.now()+330;
  anime({targets:obiwan.torsoRig.rotation,keyframes:[{x:.18+index*.025,y:sign*.22,z:sign*.15,duration:75},{x:-.06,y:-sign*.08,z:-sign*.05,duration:95},{x:0,y:0,z:0,duration:130}],easing:'easeOutQuad'});
  anime({targets:obiwan.body.position,keyframes:[{y:-.06,duration:70},{y:0,duration:160}],easing:'easeOutQuad'});
}
// Standard X specials are close-range combos, NOT arena-wide homing attacks.
const STANDARD_X_MAX_DISTANCE=3.45;
function djemSoAssault(){
  if(game.playerAscended){usePlayerAscendantAbility('x');return;}
  const now=performance.now();if(!game.active||game.paused||game.over||game.execution||game.assaultActive||anakin.ragdoll.active||playerActionLockedByLeap()||now<game.cooldowns.x)return;
  if(obiwan.ragdoll.active){groundedSpecialFollowup(false,'x');return;}
  const xDx=anakin.root.position.x-obiwan.root.position.x,xDz=anakin.root.position.z-obiwan.root.position.z;
  if(Math.hypot(xDx,xDz)>STANDARD_X_MAX_DISTANCE){toast('OUT OF RANGE','#a9dfff');return;}
  if(game.force<38){toast('LOW FORCE','#9edcff');return;}
  stopManualSaber(false);game.force-=38;game.cooldowns.x=now+X_SPECIAL_COOLDOWN_MS;primeForceSaberSpecial(anakin,now,2050);game.assaultActive=true;const assaultToken=++game.assaultToken;game.assaultOwner='player';game.assaultUntil=now+2050;game.assaultTarget=obiwan;game.guard=false;game.enemyGuard=false;game.queuedDir=null;game.playerMove=null;game.enemyMove=null;game.playerActiveStart=game.playerActiveEnd=game.enemyActiveStart=game.enemyActiveEnd=0;game.enemyBusyUntil=now+1980;game.enemyStaggerUntil=now+1980;game.playerInvuln=now+1980;obiwan.reactionUntil=now+1950;
  cancelAnimations(anakin);cancelAnimations(obiwan);faceTarget(anakin,obiwan,1);faceTarget(obiwan,anakin,1);beginCinematicCameraLock(anakin,obiwan);
  const to=V3A.copy(obiwan.root.position).sub(anakin.root.position).setY(0);if(to.lengthSq()<.001)to.set(0,0,-1);to.normalize();const anchor=obiwan.root.position.clone().addScaledVector(to,-1.35);resolveArena(anchor,.54);
  // Distance-aware opener: the attack must not strike before the charging
  // fighter has actually reached the opponent. The tracked camera follows it.
  const approachDelay=clamp((anakin.root.position.distanceTo(anchor)-1.9)*110,0,520);
  openSpecialReaction('player','x',now,approachDelay);
  const assaultLater=(fn,ms)=>later(()=>{if(game.assaultActive&&game.assaultOwner==='player'&&game.assaultToken===assaultToken)fn();},ms+approachDelay);
  game.assaultUntil+=approachDelay;game.enemyBusyUntil+=approachDelay;
  game.enemyStaggerUntil+=approachDelay;game.playerInvuln+=approachDelay;obiwan.reactionUntil+=approachDelay;
  const side=V3B.set(-to.z,0,to.x),mid=anakin.root.position.clone().lerp(obiwan.root.position,.5),cam=mid.clone().addScaledVector(side,4.45);cam.y=3.0;
  cineCut(cam,mid.clone().add(new THREE.Vector3(0,1.0,0)));
  anime({targets:anakin.root.position,x:anchor.x,z:anchor.z,duration:250+approachDelay,easing:'easeOutQuart'});
  const weaponArm=anakin.state.saberHand==='left'?anakin.leftArm:anakin.rightArm,weaponFore=anakin.state.saberHand==='left'?anakin.leftForearm:anakin.rightForearm,offArm=anakin.state.saberHand==='left'?anakin.rightArm:anakin.leftArm,offFore=anakin.state.saberHand==='left'?anakin.rightForearm:anakin.leftForearm,mirror=anakin.state.saberHand==='left'?-1:1,p=anakin.saberPivot.rotation;
  toast(game.vader?'VADER ONSLAUGHT':'DJEM SO ASSAULT',game.vader?'#ff5a62':'#c4f1ff');cinematicCue('RANGE CLOSE','TRACK THE CHARGING FIGHTER','#d5f6ff',700);ui.moveName.textContent=game.vader?'VADER ONSLAUGHT':'DJEM SO ASSAULT';ui.comboText.textContent='DODGE / PARRY ×4';
  // Opening: coil and close range.
  anime({targets:anakin.torsoRig.rotation,keyframes:[{x:-.10,y:-.16,z:.06,duration:180},{x:.08,y:.10,z:-.04,duration:170}],easing:'easeInOutQuad'});
  anime({targets:offArm.rotation,keyframes:[{x:-.55,z:-.30*mirror,duration:180},{x:-.18,z:-.10*mirror,duration:180}],easing:'easeOutQuad'});
  // Strike 1 — diagonal forehand.
  assaultLater(()=>{faceTarget(anakin,obiwan,1);anime({targets:weaponArm.rotation,keyframes:[{x:-.62,y:.28*mirror,z:.82*mirror,duration:110},{x:.34,y:-.20*mirror,z:-.44*mirror,duration:180}],easing:'easeInOutCubic'});anime({targets:weaponFore.rotation,keyframes:[{x:-.92,z:.48*mirror,duration:110},{x:.48,z:-.50*mirror,duration:180}],easing:'easeInOutCubic'});anime({targets:p,keyframes:[{x:.12,z:1.02*mirror,duration:90},{x:-.34,z:-1.06*mirror,duration:190}],easing:'easeOutQuart'});},210);
  assaultLater(()=>assaultHit(0,game.vader?10.5:8.5,'chest'),430);
  assaultLater(()=>cinematicCue('CROSS-CUT','SECOND STRIKE','#d5f6ff',460),570);
  // Strike 2 — reverse cross with a short body turn.
  assaultLater(()=>{anime({targets:anakin.torsoRig.rotation,keyframes:[{y:.26*mirror,z:.08*mirror,duration:120},{y:-.20*mirror,z:-.06*mirror,duration:170}],easing:'easeInOutCubic'});anime({targets:weaponArm.rotation,keyframes:[{x:-.42,z:-.72*mirror,duration:110},{x:.26,z:.58*mirror,duration:170}],easing:'easeInOutCubic'});anime({targets:weaponFore.rotation,keyframes:[{x:-.62,z:-.38*mirror,duration:100},{x:.52,z:.44*mirror,duration:180}],easing:'easeInOutCubic'});anime({targets:p,keyframes:[{x:-.22,z:-1.02*mirror,duration:95},{x:.30,z:.94*mirror,duration:185}],easing:'easeOutQuart'});},570);
  assaultLater(()=>assaultHit(1,game.vader?11:9,'rightArm'),800);
  // Strike 3 — controlled full spin, ending front-facing before contact.
  assaultLater(()=>{anime({targets:anakin.body.rotation,keyframes:[{y:.28,duration:155},{y:-.12,duration:135},{y:0,duration:70}],easing:'easeInOutCubic',complete:()=>faceTarget(anakin,obiwan,1)});anime({targets:weaponArm.rotation,keyframes:[{x:-.50,z:.78*mirror,duration:160},{x:.36,z:-.52*mirror,duration:220}],easing:'easeInOutCubic'});anime({targets:weaponFore.rotation,keyframes:[{x:-.82,z:.42*mirror,duration:150},{x:.42,z:-.46*mirror,duration:230}],easing:'easeInOutCubic'});anime({targets:p,keyframes:[{x:.18,z:.98*mirror,duration:150},{x:-.28,z:-.96*mirror,duration:230}],easing:'easeInOutQuart'});},900);
  assaultLater(()=>assaultHit(2,game.vader?12:9.5,'leftArm'),1220);
  assaultLater(()=>cinematicCue('FINAL CLEAVE','IMPACT → KNOCKBACK','#fff1d9',580),1320);
  // Finisher — two-handed-feeling overhead power cleave.
  assaultLater(()=>{faceTarget(anakin,obiwan,1);anime({targets:offArm.rotation,keyframes:[{x:-1.05,z:-.20*mirror,duration:170},{x:-.52,z:-.08*mirror,duration:220}],easing:'easeInOutQuart'});anime({targets:offFore.rotation,keyframes:[{x:-.82,duration:170},{x:-.34,duration:220}],easing:'easeInOutQuart'});anime({targets:weaponArm.rotation,keyframes:[{x:-1.28,z:.12*mirror,duration:170},{x:.58,z:-.08*mirror,duration:240}],easing:'easeInOutQuart'});anime({targets:weaponFore.rotation,keyframes:[{x:-1.34,duration:170},{x:.64,duration:240}],easing:'easeInOutQuart'});anime({targets:p,keyframes:[{x:-1.26,z:.02,duration:165},{x:.76,z:.04,duration:245}],easing:'easeInQuart'});anime({targets:anakin.root.position,x:anakin.root.position.x+to.x*.30,z:anakin.root.position.z+to.z*.30,duration:260,easing:'easeOutQuad'});},1320);
  assaultLater(()=>assaultHit(3,game.vader?19:15.5,'chest'),1640);
  // Finisher transfers the cleave's momentum into a short knockback ragdoll.
  assaultLater(()=>{if(!game.assaultActive||game.over||game.execution||obiwan.ragdoll.active||!game.specialCounter?.landed)return;const dir=V3E.copy(obiwan.root.position).sub(anakin.root.position).setY(0);if(dir.lengthSq()<.001)dir.set(0,0,-1);dir.normalize();const impulse=new THREE.Vector3(dir.x*(game.vader?4.9:4.25),2.75,dir.z*(game.vader?4.9:4.25));forceShockwave(obiwan.root.position.clone().add(new THREE.Vector3(0,.72,0)),game.vader?0xff654e:0xdff8ff,.65);beginRagdoll(obiwan,impulse,{recoverDelay:720,shake:.20,downY:-.70});ui.comboText.textContent='FINISHER KNOCKDOWN';},1715);
  assaultLater(()=>{if(!game.assaultActive)return;if(game.specialCounter?.kind==='x'&&game.specialCounter?.owner==='player'&&!game.specialCounter.landed)exposeMissedSpecial('player',performance.now());anakin.forceSaberSpecialUntil=performance.now();game.assaultActive=false;game.assaultOwner=null;game.assaultTarget=null;game.playerStaggerUntil=performance.now()+45;anakin.body.rotation.y=0;anakin.torsoRig.rotation.set(0,0,0);faceTarget(anakin,obiwan,1);endCinematicCameraLock();ui.comboText.textContent=obiwan.ragdoll.active?'KNOCKDOWN':'ASSAULT COMPLETE';},1940);
}

function transformationShockwave(source,target,color=0xff4c4c,power=1){
  const origin=source.root.position.clone().add(new THREE.Vector3(0,1.0,0));
  forceShockwave(origin,color,1.25*power);later(()=>forceShockwave(origin.clone().add(new THREE.Vector3(0,.15,0)),color,.72*power),95);
  const dir=V3E.copy(target.root.position).sub(source.root.position).setY(0);if(dir.lengthSq()<.001)dir.set(0,0,-1);dir.normalize();
  const impulse=new THREE.Vector3(dir.x*(4.2*power),2.9*power,dir.z*(4.2*power));
  if(target.ragdoll?.active){target.ragdoll.velocity.add(impulse);target.ragdoll.angular.add(new THREE.Vector3(.7*power,.4*power,1.0*power));}
  else beginRagdoll(target,impulse,{recoverDelay:950,shake:.27*power,downY:-.72});
}

// ---------------------------------------------------------------------------
// v1.56 Ascendant Arsenal — temporary boss-phase ability replacements
// ---------------------------------------------------------------------------
function broadcastAscendantSpecialFx(move,isEnemy,lethal=false,projectile=null){if(multiplayerActive())netSend({type:'combat_event',seq:++net.eventSeq,event:{kind:'ascendant_special_fx',move,isEnemy,lethal,projectile}});}
function playRemoteAscendantSpecialFx(move,isEnemy,lethal=false,projectileInfo=null){
  const source=isEnemy?obiwan:anakin,target=isEnemy?anakin:obiwan,color=isEnemy?0xff2456:0xff263e,start=worldPoint(source.saberPivot,new THREE.Vector3()),chest=worldPoint(target.markers.chest,new THREE.Vector3()),head=worldPoint(target.markers.head,new THREE.Vector3()),remoteFinisherScale=lethal&&['death_star','eclipse','fallen_mirror','singularity','perfect_ruin'].includes(move)?1.65:1,rd=n=>n*remoteFinisherScale;
  if(move==='fallen_mirror'){
    const a=start.clone(),b=chest.clone();telegraphLine(a,b,0xa82b63,600);later(()=>{const hit=worldPoint(target.markers.chest,new THREE.Vector3());forceRing(hit,0xb02460);sparkBurst(hit,0xff7a9e,18,1.0);},rd(lethal?1030:805));
  }else if(move==='saber_reaper'){
    if(!lethal&&projectileInfo){
      // P2 only renders the replicated projectile. The host alone decides
      // collision, parry, dodge, damage, and the resulting return/deflection.
      launchSaberReaperFlight(source,target,{remote:true,info:projectileInfo});
    }else{
      // The committed final-health-bar execution retains its fatality animation.
      const proj=makeAscendantSaberProjectile(color);proj.position.copy(start);beginSaberFlight(source);anime({targets:proj.position,x:head.x,y:head.y,z:head.z,duration:480,easing:'easeInQuad',update:()=>{proj.rotation.x+=.24;proj.rotation.y+=.31;}});later(()=>{sparkBurst(lethal?head:chest,color,lethal?65:38,1.4);flashLight(lethal?head:chest,color,24);if(lethal)detachCompleteHead(target,head);},460);later(()=>{endSaberFlight(source);removeAscendantObject(proj);},1120);
    }
  }else if(move==='cataclysm'){
    for(let i=0;i<7;i++)later(()=>forceRing(chest.clone(),color),i*100);later(()=>ascendantForceDetonation(chest,color,lethal?2.7:1.7),780);
  }else if(move==='singularity'){
    for(let i=0;i<5;i++)later(()=>forceRing(worldPoint(target.markers.chest,new THREE.Vector3()),color),rd(320+i*190));later(()=>ascendantForceDetonation(worldPoint(target.markers.chest,new THREE.Vector3()),color,lethal?2.7:1.7),rd(lethal?2110:1740));if(lethal)later(()=>target.root.visible=false,rd(2110));
  }else if(move==='rupture'){
    later(()=>ascendantForceDetonation(chest,color,lethal?2.5:1.55),300);
  }else if(move==='perfect_ruin'){
    later(()=>ascendantForceDetonation(worldPoint(target.markers.chest,new THREE.Vector3()),color,lethal?2.1:1.25),rd(lethal?1940:1130));
  }else if(move==='death_star'){
    anime.remove(lavaMat.uniforms.uIntensity);
    if(lethal){requestCinematicPerformanceBoost(rd(11000));
      const arenaPoint=target.root.position.clone(),line=arenaPoint.clone().sub(source.root.position).setY(0).normalize(),right=new THREE.Vector3(line.z,0,-line.x),
        boarding=source.root.position.clone().setY(0),escape=right.clone().add(new THREE.Vector3(.2,0,-.65)).normalize(),tie=makeVaderEvacuationTIE(boarding.clone().normalize().multiplyScalar(ARENA_RADIUS+2.25).addScaledVector(right,.65).add(new THREE.Vector3(0,2.65,0)));
      anime({targets:lavaMat.uniforms.uIntensity,keyframes:[{value:1.8,duration:rd(700)},{value:2.8,duration:rd(1250)},{value:4.5,duration:rd(1300)},{value:6.8,duration:rd(650)},{value:2.6,duration:rd(1800)},{value:2,duration:rd(1300)}],easing:'easeInOutQuad'});
      later(()=>{source.root.visible=false;launchVaderEvacuationTIE(tie,tie.position.clone(),escape,rd(1150));},rd(1920));
      later(()=>spawnOrbitalBeam(arenaPoint,0x1a9541,rd(1650),.19),rd(3380));
      later(()=>{spawnOrbitalBeam(arenaPoint,0x45ff4d,rd(2850),2.05);anime({targets:platform.scale,x:.12,z:.12,duration:rd(2100),easing:'easeInExpo'});anime({targets:platformTop.scale,x:.12,z:.12,duration:rd(1950),easing:'easeInExpo'});},rd(5150));
      later(()=>{target.root.visible=false;setPlanetDestroyed(true);ui.darkFlash.style.background='radial-gradient(circle,rgba(240,255,240,1),rgba(60,255,94,.78),rgba(0,38,12,.36))';anime({targets:ui.darkFlash,keyframes:[{opacity:.93,duration:rd(130)},{opacity:.50,duration:rd(350)},{opacity:.10,duration:rd(900)},{opacity:0,duration:rd(950)}]});},rd(6560));
      later(()=>removeAscendantObject(tie),rd(9000));
    }else{
      anime({targets:lavaMat.uniforms.uIntensity,keyframes:[{value:1.8,duration:350},{value:4.4,duration:1100},{value:6.0,duration:420},{value:2.0,duration:1000}],easing:'easeInOutQuad'});later(()=>spawnOrbitalBeam(target.root.position.clone(),0x45ff4d,2050,1.55),1380);later(()=>{ui.darkFlash.style.background='white';anime({targets:ui.darkFlash,keyframes:[{opacity:1,duration:90},{opacity:.12,duration:650},{opacity:0,duration:550}]});},2070);
    }
  }else if(move==='eclipse'){
    ui.darkFlash.style.background='radial-gradient(circle,rgba(150,0,54,.10),rgba(0,0,0,.97))';
    if(lethal){requestCinematicPerformanceBoost(rd(7600));
      anime({targets:ui.darkFlash,keyframes:[{opacity:.26,duration:rd(500)},{opacity:.52,duration:rd(1000)},{opacity:.72,duration:rd(800)},{opacity:.22,duration:rd(900)},{opacity:0,duration:rd(1100)}]});const blades=[];
      for(let i=0;i<10;i++)later(()=>{const ang=(i%2?Math.PI:0)+Math.floor(i/2)*Math.PI*2/10,p=chest.clone().add(new THREE.Vector3(Math.cos(ang)*2.15,(i%3)*.28-.22,Math.sin(ang)*2.15)),proj=makeAscendantSaberProjectile(i%2?0xff204d:0x9c2d63);proj.scale.setScalar(.60);proj.position.copy(p);aimAscendantProjectile(proj,chest);blades[i]=proj;anime({targets:proj.position,x:chest.x+Math.cos(ang+.75)*2.2,z:chest.z+Math.sin(ang+.75)*2.2,y:p.y+.14,duration:rd(1450),easing:'easeInOutCubic',update:()=>aimAscendantProjectile(proj,chest)});},rd(630+i*105));
      later(()=>{for(const proj of blades){if(!proj)continue;anime({targets:proj.position,x:chest.x,y:chest.y,z:chest.z,duration:rd(1030),easing:'easeInExpo',update:()=>aimAscendantProjectile(proj,chest),complete:()=>removeAscendantObject(proj)});}},rd(3540));
      later(()=>{ascendantForceDetonation(chest,0x821040,3.0);target.root.visible=false;},rd(4820));
    }else{
      anime({targets:ui.darkFlash,keyframes:[{opacity:.35,duration:350},{opacity:.76,duration:620},{opacity:.12,duration:500},{opacity:0,duration:700}]});for(let i=0;i<10;i++)later(()=>{const ang=i*Math.PI*2/10,p=chest.clone().add(new THREE.Vector3(Math.cos(ang)*1.8,(i%2)*.55-.15,Math.sin(ang)*1.8)),proj=makeAscendantSaberProjectile(i%2?0xff1749:0x7f1648);proj.scale.setScalar(.58);proj.position.copy(p);anime({targets:proj.position,x:chest.x,y:chest.y,z:chest.z,duration:650,easing:'easeInExpo',complete:()=>removeAscendantObject(proj)});},650+i*70);later(()=>ascendantForceDetonation(chest,0x821040,2.35),1670);
    }
  }
}
function ascendantFeedback(isEnemy,text,color='#ff6a75',sub=''){
  // Private ability validation must never appear on the opponent's HUD.
  // In single player the enemy is AI, so its failed-input messages are silent.
  if(isEnemy){if(multiplayerActive())remoteFeedback(text,color,sub);return;}
  toast(text,color,sub,false);
}
const activeAscendantProjectiles=new Set();
const ASCENDANT_BLADE_AXIS=new THREE.Vector3(0,1,0);
function aimAscendantProjectile(blade,target){
  const dir=target.clone().sub(blade.position);if(dir.lengthSq()>1e-6)blade.quaternion.setFromUnitVectors(ASCENDANT_BLADE_AXIS,dir.normalize());
}
function makeAscendantSaberProjectile(color=0xff1836){
  const g=new THREE.Group();
  const hiltMat=matStandard(0x17191e,.24,.86),coreMat=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false}),glowMat=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.62,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
  const h=cyl(.055,.045,.36,14,hiltMat,[0,0,0]);const core=cyl(.025,.025,1.65,12,coreMat,[0,.96,0]);const glow=cyl(.082,.082,1.68,12,glowMat,[0,.96,0]);
  g.add(h,glow,core);g.rotation.z=Math.PI/2;world.add(g);activeAscendantProjectiles.add(g);return g;
}
function removeAscendantObject(o){if(!o)return;activeAscendantProjectiles.delete(o);anime.remove(o.position);anime.remove(o.rotation);anime.remove(o.quaternion);o.parent?.remove(o);o.traverse?.(n=>{n.geometry?.dispose?.();if(n.material&&!Array.isArray(n.material))n.material.dispose?.();});}

// v1.81: A real, host-authoritative Saber Reaper projectile. Flight is solved
// from elapsed time, not the number of frames, and segment/sphere sweeps avoid
// tunnelling even on slow clients. The remote client only renders the result.
const activeSaberReaperFlights=new Map();
let nextSaberReaperId=0;
const SABER_REAPER_SPEED=11.8;
const SABER_REAPER_HIT_RADIUS=.70;
const SABER_REAPER_LAN_CONTACT_GRACE_MS=115;
function reaperSegmentHit(a,b,p,radius){
  const segment=b.clone().sub(a),l2=segment.lengthSq();
  const t=l2>1e-8?Math.max(0,Math.min(1,p.clone().sub(a).dot(segment)/l2)):0;
  return a.clone().addScaledVector(segment,t).distanceToSquared(p)<=radius*radius;
}
function launchSaberReaperFlight(source,target,{remote=false,info=null}={}){
  const id=info?.id??++nextSaberReaperId;
  const start=info?.start?new THREE.Vector3(...info.start):worldPoint(source.saberPivot,new THREE.Vector3());
  const aim=info?.aim?new THREE.Vector3(...info.aim):worldPoint(target.markers.chest,new THREE.Vector3());
  const dir=aim.clone().sub(start);
  if(dir.lengthSq()<.01)dir.set(0,0,-1);
  dir.normalize();
  const distance=start.distanceTo(aim);
  const end=aim.clone().addScaledVector(dir,1.8);
  const flightMs=Math.max(300,Math.min(900,end.distanceTo(start)/SABER_REAPER_SPEED*1000));
  const proj=makeAscendantSaberProjectile(0xff1836);
  proj.position.copy(start);beginSaberFlight(source);
  const flight={id,proj,source,target,start,end,dir,remote,launched:true,phase:'outbound',launchedAt:performance.now(),flightMs,from:start.clone(),phaseAt:0,returnMs:420,finished:false};
  activeSaberReaperFlights.set(id,flight);
  if(!remote){
    openSpecialReaction(game.assaultOwner,'saber_projectile',flight.launchedAt);
    game.specialCounter.flightId=id;
    broadcastAscendantSpecialFx('saber_reaper',false,false,{id,start:start.toArray(),aim:aim.toArray()});
  }
  return flight;
}
function resolveSaberReaperFlight(flight,outcome,now=performance.now()){
  if(!flight||flight.finished||!['outbound','contactPending'].includes(flight.phase))return false;
  flight.outcome=outcome;flight.phase=outcome==='parried'?'deflected':'return';
  flight.phaseAt=now;flight.from.copy(flight.proj.position);
  if(!flight.remote){
    if(outcome==='hit'){
      const chest=worldPoint(flight.target.markers.chest,new THREE.Vector3());
      game.enemyInvuln=0;damageEnemy(22,'chest',chest,'ascendant_special',1.18);
      sparkBurst(chest,0xff3048,18,.9);forceShockwave(chest,0xff283e,.9);
      if(!flight.target.ragdoll.active&&!game.over&&!game.execution)
        beginRagdoll(flight.target,new THREE.Vector3(flight.dir.x*3.4,1.5,flight.dir.z*3.4),{recoverDelay:760,shake:.24,downY:-.70});
    }else if(outcome==='parried'){
      // A successful blade deflection really opens Vader to retaliation.
      game.playerStaggerUntil=Math.max(game.playerStaggerUntil,now+1150);
      game.playerInvuln=Math.min(game.playerInvuln,now+320);
      game.enemyBusyUntil=Math.min(game.enemyBusyUntil,now+510);
      sparkBurst(flight.proj.position,0xcaf4ff,9,.6);sfx('clash',.85);
    }else if(outcome==='dodged'){
      game.enemyBusyUntil=Math.min(game.enemyBusyUntil,now+510);
    }
    if(multiplayerActive())netSend({type:'combat_event',seq:++net.eventSeq,event:{kind:'saber_reaper_result',id:flight.id,outcome}});
  }
  return true;
}
function tickSaberReaperFlights(now){
  if(!activeSaberReaperFlights.size)return;
  for(const flight of activeSaberReaperFlights.values()){
    if(flight.finished)continue;
    const {proj,source,target}=flight;
    if(flight.phase==='outbound'){
      const previous=proj.position.clone(),t=Math.min(1,Math.max(0,(now-flight.launchedAt)/flight.flightMs));
      proj.position.copy(flight.start).lerp(flight.end,t);
      proj.rotation.set(now*.012,now*.016,now*.009);
      if(!flight.remote){
        const chest=worldPoint(target.markers.chest,new THREE.Vector3());
        if(reaperSegmentHit(previous,proj.position,chest,SABER_REAPER_HIT_RADIUS)){
          if(multiplayerActive()){
            // A delayed P2 dodge/parry packet can still defend against this
            // visually close contact; no damage is applied until grace expires.
            flight.phase='contactPending';flight.phaseAt=now;
            flight.proj.position.copy(chest);
          }else resolveSaberReaperFlight(flight,'hit',now);
        }
        else if(t>=1)resolveSaberReaperFlight(flight,'missed',now);
      }else if(t>=1&&now-flight.launchedAt>flight.flightMs+850){
        // Remote fallback only: normally an authoritative result arrives first.
        resolveSaberReaperFlight(flight,'missed',now);
      }
    }else if(flight.phase==='contactPending'){
      if(now-flight.phaseAt>=SABER_REAPER_LAN_CONTACT_GRACE_MS)
        resolveSaberReaperFlight(flight,'hit',now);
    }else if(flight.phase==='deflected'){
      const t=Math.min(1,(now-flight.phaseAt)/300);
      const side=new THREE.Vector3(-flight.dir.z,.48,flight.dir.x).normalize();
      proj.position.copy(flight.from).addScaledVector(side,t*2.7);
      proj.rotation.set(now*.015,now*.020,now*.015);
      if(t>=1){flight.phase='return';flight.phaseAt=now;flight.from.copy(proj.position);}
    }else if(flight.phase==='return'){
      const t=Math.min(1,Math.max(0,(now-flight.phaseAt)/flight.returnMs));
      const hand=worldPoint(source.saberPivot,new THREE.Vector3());
      proj.position.copy(flight.from).lerp(hand,1-Math.pow(1-t,2));
      proj.rotation.set(now*.01,now*.013,now*.008);
      if(t>=1){
        flight.finished=true;activeSaberReaperFlights.delete(flight.id);
        endSaberFlight(source);removeAscendantObject(proj);
        if(!flight.remote&&game.assaultActive&&game.assaultOwner==='ascendant-player-special'){if(['missed','dodged','parried'].includes(flight.outcome)&&typeof exposeMissedSpecial==='function')exposeMissedSpecial('player',performance.now());endAscendantAbility(false);}
      }
    }
  }
}
function clearSaberReaperFlights(){
  for(const flight of activeSaberReaperFlights.values()){
    flight.finished=true;endSaberFlight(flight.source);removeAscendantObject(flight.proj);
  }
  activeSaberReaperFlights.clear();
}

// Lightweight, recognisable TIE Advanced x1. Angular solar wings, cockpit
// framing and separated cross-bracing keep its silhouette readable at 3/4 angles.
function makeVaderEvacuationTIE(position){
  const tie=new THREE.Group();
  const hull=new THREE.MeshStandardMaterial({color:0x333f4d,metalness:.75,roughness:.38});
  const solar=new THREE.MeshStandardMaterial({color:0x101822,metalness:.32,roughness:.68,side:THREE.DoubleSide});
  const trim=new THREE.MeshStandardMaterial({color:0x93a1a9,metalness:.78,roughness:.35});
  const glass=new THREE.MeshStandardMaterial({color:0x071523,metalness:.63,roughness:.18,emissive:0x081524,emissiveIntensity:.24});
  const engine=new THREE.MeshBasicMaterial({color:0x55b7ee,toneMapped:false});
  const globe=new THREE.Mesh(new THREE.SphereGeometry(.69,20,14),hull);tie.add(globe);
  const windshield=new THREE.Mesh(new THREE.SphereGeometry(.48,16,12),glass);windshield.position.z=.38;windshield.scale.set(1,.85,.56);tie.add(windshield);
  const frame=new THREE.Mesh(new THREE.TorusGeometry(.49,.055,7,10),trim);frame.position.z=.58;tie.add(frame);
  const hatch=new THREE.Mesh(new THREE.CylinderGeometry(.38,.38,.09,10),trim);hatch.position.y=.69;tie.add(hatch);
  for(const sign of [-1,1]){
    const pylon=new THREE.Mesh(new THREE.CylinderGeometry(.13,.16,.96,10),trim);
    pylon.rotation.z=Math.PI/2;pylon.position.x=sign*.91;tie.add(pylon);
    const panelShape=new THREE.Shape();panelShape.moveTo(-.86,-1.07);panelShape.lineTo(-1.27,-.68);panelShape.lineTo(-1.27,.63);panelShape.lineTo(-.86,1.08);panelShape.lineTo(.86,1.08);panelShape.lineTo(1.27,.63);panelShape.lineTo(1.27,-.68);panelShape.lineTo(.86,-1.07);panelShape.closePath();
    const wing=new THREE.Group();wing.position.x=sign*1.55;wing.rotation.y=Math.PI/2;
    wing.add(new THREE.Mesh(new THREE.ExtrudeGeometry(panelShape,{depth:.10,bevelEnabled:false,curveSegments:1}),solar));
    const outline=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(panelShape.getPoints(8).map(v=>new THREE.Vector3(v.x,v.y,.15))),new THREE.LineBasicMaterial({color:0x80909c}));wing.add(outline);
    for(const y of [-.64,0,.64]){const bar=new THREE.Mesh(new THREE.BoxGeometry(2.3,.045,.045),trim);bar.position.set(0,y,.16);wing.add(bar);}
    for(const x of [-.67,0,.67]){const brace=new THREE.Mesh(new THREE.BoxGeometry(.035,2.05,.045),trim);brace.position.set(x,0,.16);wing.add(brace);}
    tie.add(wing);
    const accent=new THREE.Mesh(new THREE.BoxGeometry(.22,.15,1.04),hull);accent.position.x=sign*1.04;tie.add(accent);
  }
  for(const dx of [-.30,.30]){const exhaust=new THREE.Mesh(new THREE.SphereGeometry(.13,9,8),engine);exhaust.position.set(dx,-.05,-.67);tie.add(exhaust);}
  tie.scale.setScalar(1.18);tie.position.copy(position);world.add(tie);(game.cinematicCrafts??=[]).push(tie);return tie;
}
function launchVaderEvacuationTIE(tie,from,dir,duration=1100){
  const dest=from.clone().addScaledVector(dir,17).add(new THREE.Vector3(0,21,0));
  // Flight heads along the model's +Z canopy/forward axis.
  tie.rotation.y=Math.atan2(dir.x,dir.z);
  anime({targets:tie.position,x:dest.x,y:dest.y,z:dest.z,duration,easing:'easeInCubic'});
  anime({targets:tie.rotation,x:[0,-.23],z:[0,.11],duration:duration*.8,easing:'easeInOutCubic'});
}
// One small material animation per active beam. No extra particle system and no
// post-processing dependency: Player 2's direct-render Performance mode retains
// the green plasma ribbons, bright interior and an impact halo at native FPS.
const activePerformanceBeams=new Set();
const activeOrbitalBeamObjects=new Set();
let performanceBeamFlareTexture=null;
function getPerformanceBeamFlareTexture(){
  if(!performanceBeamFlareTexture){
    performanceBeamFlareTexture=canvasTexture(64,64,(ctx,w,h)=>{
      const gradient=ctx.createRadialGradient(w/2,h/2,1,w/2,h/2,w/2);
      gradient.addColorStop(0,'rgba(255,255,255,1)');
      gradient.addColorStop(.16,'rgba(205,255,205,.94)');
      gradient.addColorStop(.43,'rgba(70,255,92,.48)');
      gradient.addColorStop(1,'rgba(12,180,35,0)');
      ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
    });
    performanceBeamFlareTexture.wrapS=performanceBeamFlareTexture.wrapT=THREE.ClampToEdgeWrapping;
    performanceBeamFlareTexture.anisotropy=1;
    performanceBeamFlareTexture.generateMipmaps=false;
    performanceBeamFlareTexture.minFilter=THREE.LinearFilter;
  }
  return performanceBeamFlareTexture;
}
function tickPerformanceBeamFX(now){
  // Shared RAF update: only the active ShaderMaterial uniforms are touched.
  if(!activePerformanceBeams.size)return;
  const t=now*.001;
  for(const material of activePerformanceBeams)material.uniforms.uTime.value=t;
}
function spawnOrbitalBeam(pos,color=0xff3346,duration=1600,radius=1.25){
  // Keep performance-cap rendering during major impacts; do not reduce FPS.
  if(radius>=1.0)requestCinematicPerformanceBoost(duration*Math.max(1,Number(game.finisherPace)||1)+620);
  const performanceBeam=game.quality==='performance'||postProcessingFailed||useDirectRemoteRendering();
  let outerMat,outer,flare=null;
  if(performanceBeam){
    // Low-poly cylinder with procedural axial energy and moving filaments.
    // This substitutes for bloom and adds ZERO full-screen post-process passes.
    outerMat=new THREE.ShaderMaterial({
      uniforms:{uColor:{value:new THREE.Color(color)},uTime:{value:0},uAlpha:{value:0}},
      vertexShader:`varying vec2 vBeamUv;
        void main(){vBeamUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader:`uniform vec3 uColor;uniform float uTime;uniform float uAlpha;
        varying vec2 vBeamUv;
        void main(){
          float stream=.5+.5*sin(vBeamUv.y*43.0-uTime*12.0);
          float filament=smoothstep(.44,.92,sin(vBeamUv.x*30.0+vBeamUv.y*8.0+uTime*3.6));
          float energy=.28+.42*filament+.30*stream;
          vec3 plasma=uColor*(.57+.77*energy)+vec3(.10,.25,.09)*filament;
          gl_FragColor=vec4(plasma,uAlpha*(.24+.45*energy));
        }`,
      transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false
    });
    outer=cyl(radius,radius,86,16,outerMat,[pos.x,42,pos.z]);
    activePerformanceBeams.add(outerMat);
    // Radial glow imitates an impact bloom in the direct renderer using ONE
    // cached 64x64 sprite texture, without SSAO, post FX or burst particles.
    const glowMaterial=new THREE.SpriteMaterial({
      map:getPerformanceBeamFlareTexture(),color,transparent:true,opacity:0,
      blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false
    });
    flare=new THREE.Sprite(glowMaterial);
    flare.position.set(pos.x,.75,pos.z);
    flare.scale.set(radius*3.0,radius*3.0,1);
    flare.renderOrder=7;
    world.add(flare);
    anime({targets:glowMaterial,keyframes:[
      {opacity:0,duration:60},{opacity:.68,duration:200},
      {opacity:.42,duration:Math.max(1,duration-500)},{opacity:0,duration:240}
    ],easing:'linear'});
    anime({targets:flare.scale,x:[radius*1.6,radius*4.3],y:[radius*1.6,radius*4.3],duration,easing:'easeOutCubic'});
  }else{
    outerMat=new THREE.MeshBasicMaterial({color,transparent:true,opacity:0,
      blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
    outer=cyl(radius,radius,86,24,outerMat,[pos.x,42,pos.z]);
  }
  const coreMat=new THREE.MeshBasicMaterial({
    color:new THREE.Color(color).lerp(new THREE.Color(0xffffff),performanceBeam?.82:.68),
    transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false
  });
  const core=cyl(radius*(performanceBeam?.22:.24),radius*(performanceBeam?.22:.24),86,
    performanceBeam?12:20,coreMat,[pos.x,42,pos.z]);
  outer.castShadow=outer.receiveShadow=core.castShadow=core.receiveShadow=false;
  outer.frustumCulled=core.frustumCulled=false;
  world.add(outer,core);
  outer.scale.set(.12,1,.12);core.scale.set(.08,1,.08);
  anime({targets:outer.scale,x:[.12,1.55,.72],z:[.12,1.55,.72],duration,easing:'easeOutExpo'});
  anime({targets:core.scale,x:[.08,1,.48],z:[.08,1,.48],duration,easing:'easeOutExpo'});
  const outerOpacity=performanceBeam?outerMat.uniforms.uAlpha:outerMat;
  const key=performanceBeam?'value':'opacity';
  anime({targets:outerOpacity,keyframes:[
    {[key]:0,duration:80},{[key]:performanceBeam?.92:.72,duration:180},
    {[key]:performanceBeam?.70:.38,duration:Math.max(1,duration-520)},
    {[key]:0,duration:260}
  ],easing:'linear'});
  anime({targets:coreMat,keyframes:[
    {opacity:0,duration:60},{opacity:1,duration:130},
    {opacity:.92,duration:Math.max(1,duration-410)},{opacity:0,duration:220}
  ],easing:'linear'});
  const effect={outer,core,flare,outerMat,coreMat,outerOpacity,performanceBeam};
  activeOrbitalBeamObjects.add(effect);
  later(()=>disposeOrbitalBeam(effect),duration+80);
  return{outer,core,flare};
}
function disposeOrbitalBeam(effect){
  if(!activeOrbitalBeamObjects.delete(effect))return;
  activePerformanceBeams.delete(effect.outerMat);
  anime.remove(effect.outer.scale);anime.remove(effect.core.scale);
  anime.remove(effect.outerOpacity);anime.remove(effect.coreMat);
  removeAscendantObject(effect.outer);removeAscendantObject(effect.core);
  if(effect.flare){
    anime.remove(effect.flare.material);anime.remove(effect.flare.scale);
    world.remove(effect.flare);effect.flare.material.dispose();
  }
}
function clearOrbitalBeamFX(){
  // clearTimers() prevents scheduled cleanup from running on rematch/menu.
  // Explicit disposal avoids stale plasma shaders and leaked materials on reset.
  for(const effect of [...activeOrbitalBeamObjects])disposeOrbitalBeam(effect);
}

function beginAscendantAbility(isEnemy,label,duration=1700){
  const now=performance.now(),source=isEnemy?obiwan:anakin,target=isEnemy?anakin:obiwan;
  if(game.over||game.execution||game.assaultActive||source.ragdoll.active||target.ragdoll.active)return null;
  if(label!=='SABER REAPER')game.reaperCast=null;
  game.assaultActive=true;game.ascensionCinematic=true;game.assaultOwner=isEnemy?'ascendant-enemy-special':'ascendant-player-special';game.assaultTarget=target;game.assaultUntil=now+duration;
  primeForceSaberSpecial(source,now,duration);
  game.guard=false;game.enemyGuard=false;game.playerMove=game.enemyMove=null;game.playerActiveStart=game.playerActiveEnd=game.enemyActiveStart=game.enemyActiveEnd=0;
  if(isEnemy){stopRemoteManualSaber(true);game.enemyBusyUntil=Math.max(game.enemyBusyUntil,now+duration);game.enemyInvuln=Math.max(game.enemyInvuln,now+duration+160);game.playerStaggerUntil=Math.max(game.playerStaggerUntil,now+duration);}else{stopManualSaber(true);game.playerInvuln=Math.max(game.playerInvuln,now+duration+160);game.enemyBusyUntil=Math.max(game.enemyBusyUntil,now+duration);game.enemyStaggerUntil=Math.max(game.enemyStaggerUntil,now+duration);}
  if(label!=='SABER REAPER')openSpecialReaction(game.assaultOwner,'ascendant',now);cancelAnimations(source);cancelAnimations(target);faceTarget(source,target,1);faceTarget(target,source,1);beginCinematicCameraLock(source,target);source.physics.velocity.multiplyScalar(.05);target.physics.velocity.multiplyScalar(.05);
  const cueColor=isEnemy?'#ff6f95':'#ff735f',from=worldPoint(source.markers.chest,new THREE.Vector3()),to=worldPoint(target.markers.chest,new THREE.Vector3());toast(label,isEnemy?'#ff5278':'#ff5662','ASCENDANT ARSENAL');cinematicCue(label,'ANTICIPATION · TARGET LOCK',cueColor,620);telegraphTarget(target,isEnemy?0xb61a54:0xff3f4e,420);telegraphLine(from,to,isEnemy?0xc51d59:0xff4a50,360);return{now,source,target};
}
function endAscendantAbility(isEnemy){
  if(game.over||game.execution)return;const counter=game.specialCounter;const failed=counter?.countered&&!counter.blocked&&((isEnemy&&counter.owner==='ascendant-enemy-special')||(!isEnemy&&counter.owner==='ascendant-player-special'));(isEnemy?obiwan:anakin).forceSaberSpecialUntil=performance.now();game.reaperCast=null;game.assaultActive=false;game.ascensionCinematic=false;game.assaultOwner=null;game.assaultTarget=null;game.specialCounter=null;endCinematicCameraLock();const now=performance.now();if(failed)exposeMissedSpecial(isEnemy?'enemy':'player',now);if(isEnemy)game.enemyBusyUntil=now+180;else game.playerStaggerUntil=Math.max(game.playerStaggerUntil,now+100);faceEachOther(now);
}
function beginAscendantFatality(isEnemy,kicker,sub){
  const source=isEnemy?obiwan:anakin,target=isEnemy?anakin:obiwan,targetBars=isEnemy?game.playerHealthBars:game.enemyHealthBars,targetGate=isEnemy?game.playerHealthGatePending:game.enemyHealthGatePending;if(game.execution||game.over||targetBars>1||targetGate)return null;
  stopManualSaber(true);stopRemoteManualSaber(true);cancelForceLeap(true);primeForceSaberSpecial(source,performance.now(),60000);game.execution=true;game.over=true;game.assaultActive=false;game.ascensionCinematic=false;game.assaultOwner=null;game.assaultTarget=null;game.cineVariant=kicker;document.body.classList.add('execution');
  game.guard=game.enemyGuard=false;game.playerMove=game.enemyMove=null;if(isEnemy)game.playerHp=0;else game.enemyHp=0;beginFinisherPacing(1.65);cancelAnimations(source);cancelAnimations(target);faceTarget(source,target,1);faceTarget(target,source,1);beginCinematicCameraLock(source,target);toast(kicker,isEnemy?'#ff5179':'#ff4b55',sub||'ASCENDANT FATALITY');cinematicCue(kicker,'FINAL HEALTH BAR · FINISHER',isEnemy?'#ff6f95':'#ff735f',760);return{source,target};
}
function finishAscendantFatality(isEnemy,delay=2100){later(()=>showEnd(!isEnemy),delay);}
function syncHeadVisual(f){
  // These head-only costume parts are no longer children of the cape groups.
  f.vaderHead.visible=f.vader.visible;
  f.sithHead.visible=f.sith.visible;
}
function detachCompleteHead(target,headPt){
  // Idempotent when a LAN execution event and snapshots arrive in either order.
  if(target._headDetachedEffect)return false;
  target._headDetachedEffect=true;
  syncHeadVisual(target);
  // A visibility snapshot can precede the cosmetic projectile event on P2.
  // Temporarily restore only for cloning the detached model, never on screen.
  target.headRig.visible=true;
  cloneDetached(target.headRig,headPt);
  target.headRig.visible=false;
  target.head.visible=false;
  return true;
}
function ascendantDecapitate(target,dir,color=0xff3045){
  const headPt=worldPoint(target.markers.head,new THREE.Vector3());sparkBurst(headPt,color,72,1.8);bloodBurst(headPt,26,1.35);flashLight(headPt,color,38);detachCompleteHead(target,headPt);hitStop(135,.36);sfx('clash',1.55);if(dir){target.root.position.addScaledVector(dir,.10);}
}
function ascendantForceDetonation(point,color=0xff2648,power=2.2){
  if(power>=1.55)requestCinematicPerformanceBoost(950*Math.max(1,Number(game.finisherPace)||1));
  for(let i=0;i<4;i++)later(()=>forceShockwave(point.clone().add(new THREE.Vector3(0,i*.10,0)),color,power-i*.22),i*75);sparkBurst(point,color,88,power*.78);flashLight(point,color,48);game.cameraShake=Math.max(game.cameraShake,.58);
}
function ascendantReadyCommon(isEnemy,key,cost,range,name){
  const now=performance.now(),source=isEnemy?obiwan:anakin,target=isEnemy?anakin:obiwan,active=isEnemy?game.enemyAscended:game.playerAscended;
  if(!active){ascendantFeedback(isEnemy,'ASCENDANT POWER REQUIRED','#ff7885','SECOND FORM IS NOT ACTIVE');return null;}
  if(game.over||game.execution||game.assaultActive||source.ragdoll.active||target.ragdoll.active){ascendantFeedback(isEnemy,`${name} UNAVAILABLE`,'#ff8a82','WAIT FOR RECOVERY');return null;}
  const force=isEnemy?game.enemyForce:game.force;if(force<cost){ascendantFeedback(isEnemy,'LOW FORCE','#ff9a88',`${name} NEEDS ${cost} FORCE`);return null;}
  const dist=source.root.position.distanceTo(target.root.position);if(dist>range){ascendantFeedback(isEnemy,'OUT OF RANGE','#ff9a88',`${name} NEEDS ${range.toFixed(1)}m OR LESS`);return null;}
  return{now,source,target,dist};
}

function vaderAscendantSaberReaper(){
  const r=ascendantReadyCommon(false,'q',18,7.0,'SABER REAPER');if(!r)return;const{now,source,target}=r;if(now<game.cooldowns.q){toast('SABER REAPER RECHARGING','#ff7a70',`${((game.cooldowns.q-now)/1000).toFixed(1)}s`);return;}game.force-=18;game.cooldowns.q=now+2500;
  const lethal=game.enemyHealthBars===1&&!game.enemyHealthGatePending&&game.enemyHp/game.enemyMax<=.32;if(lethal)broadcastAscendantSpecialFx('saber_reaper',false,true);if(lethal){const f=beginAscendantFatality(false,'SABER REAPER — CROWNLESS','LIGHTSABER THROW FATALITY');if(!f)return;const s=f.source,t=f.target,start=worldPoint(s.saberPivot,new THREE.Vector3()),head=worldPoint(t.markers.head,new THREE.Vector3()),to=head.clone().sub(start).setY(0).normalize(),right=new THREE.Vector3(to.z,0,-to.x),proj=makeAscendantSaberProjectile(0xff1836);proj.position.copy(start);beginSaberFlight(s);cineCut(start.clone().addScaledVector(right,2.4).add(new THREE.Vector3(0,1.0,1.2)),head);
    anime({targets:proj.position,x:head.x,y:head.y,z:head.z,duration:560,easing:'easeInQuad',update:()=>{proj.rotation.x+=.23;proj.rotation.y+=.31;}});later(()=>{ascendantDecapitate(t,to,0xff263e);forceRing(head,0xff263e);},540);later(()=>{anime({targets:proj.position,x:start.x,y:start.y,z:start.z,duration:540,easing:'easeOutQuad',complete:()=>{endSaberFlight(s);removeAscendantObject(proj);}});cineShot(s.root.position.clone().addScaledVector(right,-3.0).add(new THREE.Vector3(0,2.0,1.3)),s.root.position.clone().lerp(t.root.position,.45).add(new THREE.Vector3(0,1.1,0)),520);},760);later(()=>beginRagdoll(t,new THREE.Vector3(to.x*2.0,1.0,to.z*2.0),{recoverDelay:99999,allowExecution:true,shake:.25,downY:-.82}),930);finishAscendantFatality(false,1900);return;}
  const a=beginAscendantAbility(false,'SABER REAPER',2300);if(!a)return;
  const cast=Symbol('saber-reaper-cast');game.reaperCast=cast;
  const start=worldPoint(source.saberPivot,new THREE.Vector3()),chest=worldPoint(target.markers.chest,new THREE.Vector3());
  const dir=chest.clone().sub(start).setY(0);if(dir.lengthSq()<.01)dir.set(0,0,-1);dir.normalize();
  const right=new THREE.Vector3(dir.z,0,-dir.x);
  cinematicCue('SABER REAPER','DODGE OR PARRY WHEN THE BLADE APPROACHES','#ff8a80',750);
  telegraphLine(start,chest,0xff3b47,330);
  cineShot(chest.clone().addScaledVector(right,3.3).add(new THREE.Vector3(0,1.5,1.2)),chest,390,'easeOutQuart');
  // Wind-up is a real, visible throw. The projectile only becomes dangerous
  // when its travelling blade reaches the defender, not at a fixed timestamp.
  anime({targets:source.torsoRig.rotation,keyframes:[{x:-.16,y:.28,duration:150},{x:.10,y:-.24,duration:165},{x:0,y:0,duration:260}],easing:'easeInOutCubic'});
  later(()=>{if(game.assaultActive&&game.reaperCast===cast&&!game.over)launchSaberReaperFlight(source,target);},285);
  // Safety net for a lost/interrupted projectile. Normal completion returns
  // the blade and unlocks the camera through tickSaberReaperFlights().
  later(()=>{if(game.assaultActive&&game.reaperCast===cast){clearSaberReaperFlights();endAscendantAbility(false);}},2200);
}
function vaderAscendantCataclysm(){
  const r=ascendantReadyCommon(false,'e',30,5.7,'FORCE CATACLYSM');if(!r)return;const{now,source,target}=r;if(now<game.cooldowns.e){toast('FORCE CATACLYSM RECHARGING','#ff7a70',`${((game.cooldowns.e-now)/1000).toFixed(1)}s`);return;}game.force-=30;game.cooldowns.e=now+3100;const lethal=game.enemyHealthBars===1&&!game.enemyHealthGatePending&&game.enemyHp/game.enemyMax<=.38;broadcastAscendantSpecialFx('cataclysm',false,lethal);if(lethal){const f=beginAscendantFatality(false,'FORCE CATACLYSM — FINAL CRUSH','ASCENDANT FORCE FATALITY');if(!f)return;const s=f.source,t=f.target,mid=t.root.position.clone().add(new THREE.Vector3(0,1.25,0)),to=t.root.position.clone().sub(s.root.position).setY(0).normalize(),right=new THREE.Vector3(to.z,0,-to.x);cineCut(mid.clone().addScaledVector(right,3.0).add(new THREE.Vector3(0,1.8,1.8)),mid);anime({targets:t.root.position,y:3.2,duration:620,easing:'easeOutQuart'});for(let i=0;i<5;i++)later(()=>{forceRing(t.root.position.clone().add(new THREE.Vector3(0,.7,0)),0xff1735);sparkBurst(t.root.position.clone().add(new THREE.Vector3(0,1.2,0)),0xff2745,18+i*5,1.0);},180+i*150);later(()=>{cineShot(mid.clone().addScaledVector(to,-4.2).add(new THREE.Vector3(0,4.4,0)),mid,430);anime({targets:t.root.position,y:0,duration:270,easing:'easeInExpo'});},900);later(()=>{const p=t.root.position.clone().add(new THREE.Vector3(0,.45,0));ascendantForceDetonation(p,0xff1538,2.75);beginRagdoll(t,new THREE.Vector3(to.x*1.2,2.4,to.z*1.2),{recoverDelay:99999,allowExecution:true,shake:.48,downY:-.82});},1160);finishAscendantFatality(false,2200);return;}
  const a=beginAscendantAbility(false,'FORCE CATACLYSM',1800);if(!a)return;const center=target.root.position.clone().add(new THREE.Vector3(0,1.15,0)),dir=target.root.position.clone().sub(source.root.position).setY(0).normalize(),right=new THREE.Vector3(dir.z,0,-dir.x),forceArm=source.state.saberHand==='left'?source.rightArm:source.leftArm;cinematicCue('LIFT','TARGET SUSPENDED','#ff8a80',620);cineShot(center.clone().addScaledVector(right,3.4).add(new THREE.Vector3(0,2.4,1.4)),center,440);anime({targets:forceArm.rotation,keyframes:[{x:-.36,y:.10,z:-.24,duration:130},{x:-1.08,y:.08,z:-.12,duration:300},{x:-.96,y:.05,z:-.08,duration:520}],easing:'easeInOutQuart'});anime({targets:target.root.position,y:2.15,duration:460,easing:'easeOutQuart'});for(let i=0;i<3;i++)later(()=>forceShockwave(target.root.position.clone().add(new THREE.Vector3(0,.35+i*.25,0)),0xff2445,1.05+i*.12),260+i*170);later(()=>{cinematicCue('SLAM','FORCE COMPRESSION → GROUND IMPACT','#ffb09d',600);anime({targets:forceArm.rotation,x:-.20,z:-.02,duration:230,easing:'easeInQuart'});anime({targets:target.root.position,y:0,duration:260,easing:'easeInExpo'});},920);later(()=>{const p=target.root.position.clone().add(new THREE.Vector3(0,.45,0));game.enemyInvuln=0;damageEnemy(24,'chest',p,'ascendant_special',1.16);ascendantForceDetonation(p,0xff2645,1.8);if(!target.ragdoll.active)beginRagdoll(target,new THREE.Vector3(dir.x*3.2,2.25,dir.z*3.2),{recoverDelay:880,shake:.31,downY:-.74});},1170);later(()=>endAscendantAbility(false),1510);
}
function vaderAscendantRupture(){
  const r=ascendantReadyCommon(false,'f',12,3.8,'TYRANT RUPTURE');if(!r)return;const{now,source,target}=r;if(now<game.guardBreakCooldown){toast('TYRANT RUPTURE RECHARGING','#ff9477',`${((game.guardBreakCooldown-now)/1000).toFixed(1)}s`);return;}game.force-=12;game.guardBreakCooldown=now+2800;const lethal=game.enemyHealthBars===1&&!game.enemyHealthGatePending&&game.enemyHp/game.enemyMax<=.27;broadcastAscendantSpecialFx('rupture',false,lethal);if(lethal){const f=beginAscendantFatality(false,'TYRANT RUPTURE — BROKEN WORLD','FORCE BREAK FATALITY');if(!f)return;const s=f.source,t=f.target,p=t.root.position.clone().add(new THREE.Vector3(0,.9,0)),dir=t.root.position.clone().sub(s.root.position).setY(0).normalize();cineCut(p.clone().add(new THREE.Vector3(3.1,1.4,2.0)),p);later(()=>ascendantForceDetonation(p,0xff203e,2.5),380);later(()=>beginRagdoll(t,new THREE.Vector3(dir.x*7.2,4.8,dir.z*7.2),{recoverDelay:99999,allowExecution:true,shake:.50,downY:-.82}),430);finishAscendantFatality(false,1750);return;}const a=beginAscendantAbility(false,'TYRANT RUPTURE',1050);if(!a)return;const p=target.root.position.clone().add(new THREE.Vector3(0,.95,0)),dir=target.root.position.clone().sub(source.root.position).setY(0).normalize(),forceArm=source.state.saberHand==='left'?source.rightArm:source.leftArm;cinematicCue('GUARD BREAK','FORCE HAND → RUPTURE','#ff9c89',650);readablePairShot(source,target,1,4.4,2.1,280);anime({targets:forceArm.rotation,keyframes:[{x:-.92,y:.12,z:-.32,duration:170},{x:-.16,y:0,z:-.06,duration:230}],easing:'easeInOutQuart'});game.enemyGuard=false;game.enemyStamina=Math.max(0,game.enemyStamina-48);game.enemyGuardBrokenUntil=Math.max(game.enemyGuardBrokenUntil,now+1500);later(()=>{game.enemyInvuln=0;damageEnemy(16,'chest',p,'ascendant_special',1.1);ascendantForceDetonation(p,0xff2a43,1.55);if(!isAscendantSpecialEvaded(target)){staggerPush(target,source,.75,{knockdown:false});applyHorizontalImpulse(target,dir,58);}},310);later(()=>endAscendantAbility(false),820);
}
function vaderAscendantDeathStar(){
  const r=ascendantReadyCommon(false,'x',50,7.5,'DEATH STAR PROTOCOL');if(!r)return;const{now,source,target}=r;if(now<game.cooldowns.x){toast('DEATH STAR PROTOCOL SPENT','#ff776a','ASCENDANT SUPERWEAPON IS NOT READY');return;}
  const finalBar=game.enemyHealthBars===1&&!game.enemyHealthGatePending,executeReady=finalBar&&(game.enemyHp/game.enemyMax)<=.45;if(!executeReady){toast('DEATH STAR LOCKED','#ffb08c','FINAL HEALTH BAR · TARGET MUST BE AT 45% HP OR LOWER');return;}
  game.force-=50;game.cooldowns.x=now+60000;broadcastAscendantSpecialFx('death_star',false,true);
  const center=target.root.position.clone(),mid=source.root.position.clone().lerp(target.root.position,.5).add(new THREE.Vector3(0,1.2,0));
  if(!finalBar){
    const a=beginAscendantAbility(false,'DEATH STAR PROTOCOL',3900);if(!a)return;cinematicCue('TARGET LOCK','ORBITAL BEACON · HEALTH GATE WILL HOLD', '#ffd5b8',780);cineCut(mid.clone().add(new THREE.Vector3(5.5,4.0,6.4)),mid);telegraphTarget(target,0xff7b45,760);
    anime.remove(bloom);anime({targets:bloom,keyframes:[{strength:1.0,duration:250},{strength:2.7,duration:1050},{strength:4.0,duration:190},{strength:.92,duration:950}],easing:'easeInOutQuad'});anime.remove(lavaMat.uniforms.uIntensity);anime({targets:lavaMat.uniforms.uIntensity,keyframes:[{value:1.8,duration:400},{value:4.6,duration:1150},{value:6.2,duration:360},{value:2.0,duration:1050}],easing:'easeInOutQuad'});
    later(()=>{cinematicCue('ORBITAL STRIKE','BEAM DESCENDING', '#fff0d8',700);cineShot(center.clone().add(new THREE.Vector3(-4.5,5.8,4.0)),center.clone().add(new THREE.Vector3(0,1.0,0)),620);for(let i=0;i<7;i++)later(()=>forceRing(center.clone().add(new THREE.Vector3(0,.10,0)),0xffbd82),i*90);},520);
    later(()=>{spawnOrbitalBeam(center,0x45ff4d,1750,1.55);for(let i=0;i<7;i++)later(()=>ascendantForceDetonation(center.clone().add(new THREE.Vector3((Math.random()-.5)*2.2,.25,(Math.random()-.5)*2.2)),0x4aff59,1.25+Math.random()*.55),i*120);},1370);
    later(()=>{cinematicCue('HEALTH BAR BREAK','NEXT BAR PROTECTED UNTIL THE CINEMATIC ENDS','#ffd8bd',820);const chest=worldPoint(target.markers.chest,new THREE.Vector3());game.enemyInvuln=0;damageEnemy(game.enemyHp+game.enemyMax+50,'chest',chest,'ascendant_special',1.0);ui.darkFlash.style.background='white';anime({targets:ui.darkFlash,keyframes:[{opacity:1,duration:80},{opacity:.10,duration:500},{opacity:0,duration:520}],easing:'easeOutQuad'});ascendantForceDetonation(chest,0xff6b3b,2.25);const dir=target.root.position.clone().sub(source.root.position).setY(0).normalize();if(!target.ragdoll.active)beginRagdoll(target,new THREE.Vector3(dir.x*4.2,2.2,dir.z*4.2),{recoverDelay:1150,shake:.36,downY:-.76});sfx('force',1.75);},2090);
    later(()=>{cineShot(source.root.position.clone().add(new THREE.Vector3(5.0,3.0,5.2)),source.root.position.clone().lerp(target.root.position,.35).add(new THREE.Vector3(0,1.1,0)),760);},2520);later(()=>endAscendantAbility(false),3480);return;
  }
  const f=beginAscendantFatality(false,'DEATH STAR PROTOCOL — ZERO HOUR','PLANETARY ANNIHILATION');if(!f)return;
  // The orbital weapon is green. Vader first boards and evacuates in a TIE;
  // the superlaser never fires while he is still standing on the planet.
  requestCinematicPerformanceBoost(19000);
  const dsRight=new THREE.Vector3(target.root.position.z-source.root.position.z,0,-(target.root.position.x-source.root.position.x)).normalize();
  if(dsRight.lengthSq()<.001)dsRight.set(1,0,0);
  const fleeDir=dsRight.clone().add(new THREE.Vector3(.2,0,-.65)).normalize();
  const outbound=source.root.position.clone().setY(0);
  if(outbound.lengthSq()<.001)outbound.copy(dsRight);
  outbound.normalize();
  // The TIE hovers just beyond the arena rim, regardless of arena size.
  const boarding=outbound.multiplyScalar(ARENA_RADIUS+2.25).addScaledVector(dsRight,.65);
  const tie=makeVaderEvacuationTIE(boarding.clone().add(new THREE.Vector3(0,2.65,0)));
  tie.rotation.y=Math.atan2(fleeDir.x,fleeDir.z);
  const lock=game.cineCameraLock;
  cineCut(mid.clone().addScaledVector(dsRight,6.1).add(new THREE.Vector3(0,3.6,4.9)),mid);
  anime.remove(bloom);anime({targets:bloom,keyframes:[{strength:1,duration:600},{strength:1.6,duration:1200},{strength:2.6,duration:1100},{strength:2.9,duration:500},{strength:1.35,duration:1300},{strength:.92,duration:1400}],easing:'easeInOutQuad'});
  anime.remove(lavaMat.uniforms.uIntensity);anime({targets:lavaMat.uniforms.uIntensity,keyframes:[{value:1.8,duration:700},{value:2.8,duration:1250},{value:4.5,duration:1300},{value:6.8,duration:650},{value:2.6,duration:1800},{value:2,duration:1300}],easing:'easeInOutQuad'});
  toast('DEATH STAR LOCKED','#acffb8','EVACUATION BEFORE PLANETARY FIRE');
  cinematicCue('TARGET ACQUIRED','VADER ORDERS PLANETARY ANNIHILATION','#c4ffba',1000);
  later(()=>{
    cinematicCue('TIE EVACUATION','VADER ESCAPES BEFORE THE STRIKE','#c6ecff',1000);
    lock.followMode='escape';lock.actor=tie;
    const focus=source.root.position.clone().lerp(tie.position,.52).add(new THREE.Vector3(0,.65,0));
    // 3/4 angle: show the cockpit AND side profiles of the distinct solar wings.
    cineShot(focus.clone().addScaledVector(dsRight,6.4).addScaledVector(fleeDir,4.5).add(new THREE.Vector3(0,3.0,0)),focus,680);
  },460);
  later(()=>{
    cinematicCue('FORCE LEAP','VADER BOARDS THE TIE','#d2f0ff',900);
    const from=source.root.position.clone(),first=from.clone().lerp(boarding,.40),last=boarding.clone();
    // A readable airborne arc and tuck: no more hovering/sudden disappearance.
    anime({targets:source.root.position,keyframes:[
      {x:first.x,y:2.15,z:first.z,duration:310},
      {x:last.x,y:1.62,z:last.z,duration:410}
    ],easing:'easeInOutQuad',complete:()=>{source.root.visible=false;}});
    anime({targets:source.body.rotation,keyframes:[{x:-.34,duration:250},{x:.30,duration:290},{x:0,duration:180}],easing:'easeInOutCubic'});
  },1010);
  later(()=>{
    source.root.visible=false;lock.followMode='actor';lock.actor=tie;
    // Keep a 3/4 tracking perspective during takeoff, not a square-on view.
    cineCut(tie.position.clone().addScaledVector(dsRight,5.2).addScaledVector(fleeDir,5.7).add(new THREE.Vector3(0,3.0,0)),tie.position.clone());
    cinematicCue('LIFTOFF','TIE CLEARS THE PLANET','#a8dbff',1100);
    launchVaderEvacuationTIE(tie,tie.position.clone(),fleeDir,1150);
  },1920);
  later(()=>{cinematicCue('ESCAPE CONFIRMED','VADER IS CLEAR · SUPERLASER ARMING','#b9ffbc',1100);
    lock.followMode='world';lock.actor=null;lock.origin.copy(center).add(new THREE.Vector3(0,1.0,0));
    cineCut(center.clone().addScaledVector(dsRight,-7.2).add(new THREE.Vector3(0,6.0,5.0)),center.clone().add(new THREE.Vector3(0,1.1,0)));
    telegraphTarget(target,0x68ff52,1200);spawnOrbitalBeam(center,0x1a9541,1650,.19);
  },3380);
  later(()=>{cinematicCue('SUPERLASER CHARGE','DEATH STAR WEAPON ONLINE','#bbffb0',1200);
    const focus=center.clone().add(new THREE.Vector3(0,1.1,0));
    cineShot(focus.clone().addScaledVector(dsRight,7.0).add(new THREE.Vector3(0,6.1,1.3)),focus,1200,'easeInOutCubic');
    flashLight(center.clone().add(new THREE.Vector3(0,6.0,0)),0x64ff68,15);
  },3850);
  // Ship is safely in orbit by this point; bright green beam does the destruction.
  later(()=>{cinematicCue('ORBITAL STRIKE','GREEN SUPERLASER · PLANETARY IMPACT','#aaff9a',1300);
    spawnOrbitalBeam(center,0x45ff4d,2850,2.05);
    anime({targets:platform.scale,x:.12,z:.12,duration:2100,easing:'easeInExpo'});
    anime({targets:platformTop.scale,x:.12,z:.12,duration:1950,easing:'easeInExpo'});
    const bursts=[[0,0],[.95,.55],[-1.05,.65],[.65,-.95],[-.72,-1.05]];
    bursts.forEach((offset,i)=>later(()=>ascendantForceDetonation(center.clone().add(new THREE.Vector3(offset[0],.25,offset[1])),0x4aff59,1.32+i*.10),i*285));
    cineShot(center.clone().addScaledVector(dsRight,-7.3).add(new THREE.Vector3(0,6.4,-3.5)),center.clone().add(new THREE.Vector3(0,.85,0)),1100,'easeInOutQuart');
  },5150);
  later(()=>{cinematicCue('ZERO HOUR','PLANETARY DESTRUCTION','#eaffeb',1050);
    ui.darkFlash.style.background='radial-gradient(circle,rgba(240,255,240,1),rgba(60,255,94,.78),rgba(0,38,12,.36))';
    anime({targets:ui.darkFlash,keyframes:[{opacity:0,duration:0},{opacity:.93,duration:130},{opacity:.50,duration:350},{opacity:.10,duration:900},{opacity:0,duration:950}],easing:'easeOutQuad'});
    target.root.visible=false;setPlanetDestroyed(true);game.cameraShake=.08;sfx('force',1.65);
  },6560);
  later(()=>{cinematicCue('AFTERMATH','MUSTAFAR IS GONE','#d3ffe0',1050);
    cineShot(center.clone().addScaledVector(dsRight,8.5).add(new THREE.Vector3(0,7.0,8.6)),center.clone().add(new THREE.Vector3(0,1.0,0)),1250,'easeInOutCubic');
  },7580);
  later(()=>removeAscendantObject(tie),9000);
  finishAscendantFatality(false,9450);

}

// Obi-Wan's second form: restrained Soresu footwork builds into violent, readable
// counterattacks. All consequential movement is authored by the host, with P2
// receiving the same poses in fighter snapshots; remote FX remain visual only.
function kenobiAscendantWard(f,duration=630,kind='cast'){
  const sign=f.state.saberHand==='left'?-1:1;
  const weapon=f.state.saberHand==='left'?f.leftArm:f.rightArm;
  const free=f.state.saberHand==='left'?f.rightArm:f.leftArm;
  const freeFore=f.state.saberHand==='left'?f.rightForearm:f.leftForearm;
  const d1=duration*.30,d2=duration*.43,d3=duration*.27;
  // A visibly planted first beat, an open-hand Force gesture, then a recovery.
  anime({targets:free.rotation,keyframes:[
    {x:-.45,z:-.22*sign,y:.10*sign,duration:d1},
    {x:kind==='parry'?-1.14:-1.37,z:-.34*sign,y:-.07*sign,duration:d2},
    {x:-.36,z:-.06*sign,y:0,duration:d3}],easing:'easeInOutCubic'});
  anime({targets:freeFore.rotation,keyframes:[{x:-.48,duration:d1},{x:-.14,duration:d2},{x:-.32,duration:d3}],easing:'easeInOutCubic'});
  anime({targets:weapon.rotation,keyframes:[{x:-.70,z:.25*sign,duration:d1},{x:-.94,z:.38*sign,duration:d2},{x:-.35,z:.08*sign,duration:d3}],easing:'easeInOutQuart'});
  anime({targets:f.torsoRig.rotation,keyframes:[
    {x:-.13,y:-.12*sign,duration:d1},{x:-.24,y:.15*sign,duration:d2},{x:0,y:0,duration:d3}],easing:'easeInOutSine'});
  anime({targets:f.body.position,keyframes:[{y:-.07,duration:d1},{y:-.12,duration:d2},{y:0,duration:d3}],easing:'easeInOutSine'});
  anime({targets:f.leftLeg.rotation,keyframes:[{x:.14,z:-.07,duration:d1},{x:.22,z:-.05,duration:d2},{x:0,z:0,duration:d3}],easing:'easeInOutSine'});
  anime({targets:f.rightLeg.rotation,keyframes:[{x:-.12,z:.05,duration:d1},{x:-.18,z:.04,duration:d2},{x:0,z:0,duration:d3}],easing:'easeInOutSine'});
}
function kenobiAscendantMirror(){
  const r=ascendantReadyCommon(true,'q',16,6.5,'FALLEN MIRROR');if(!r)return;
  const {now,source,target}=r;
  if(now<net.remoteCooldowns.q){ascendantFeedback(true,'FALLEN MIRROR RECHARGING','#ff6686',`${((net.remoteCooldowns.q-now)/1000).toFixed(1)}s`);return;}
  game.enemyForce-=16;net.remoteCooldowns.q=now+2300;
  const lethal=game.playerHealthBars===1&&!game.playerHealthGatePending&&game.playerHp/game.playerMax<=.32;
  broadcastAscendantSpecialFx('fallen_mirror',true,lethal);
  if(lethal){
    const f=beginAscendantFatality(true,'FALLEN MIRROR — LAST REFLECTION','PRECISION SABER FATALITY');if(!f)return;
    const s=f.source,t=f.target,to=t.root.position.clone().sub(s.root.position).setY(0).normalize();
    const behind=t.root.position.clone().addScaledVector(to,1.30);resolveArena(behind,.54);
    readablePairShot(s,t,-1,5.1,2.5,420);
    anime({targets:s.root.position,x:behind.x,z:behind.z,duration:570,easing:'easeInOutCubic'});
    anime({targets:s.torsoRig.rotation,keyframes:[{y:-.38,duration:260},{y:.26,duration:420},{y:0,duration:450}],easing:'easeInOutSine'});
    telegraphLine(s.root.position.clone().add(new THREE.Vector3(0,1.15,0)),behind.clone().add(new THREE.Vector3(0,1.15,0)),0xa1265e,550);
    later(()=>{faceTarget(s,t,1);animateExecutionWeapon(s,[{x:-.85,z:.95,duration:360},{x:.34,z:-.92,duration:450}],810);},510);
    later(()=>{const p=worldPoint(t.markers.chest,new THREE.Vector3());executionImpact(p,0xff4266,1.65,12);executionVictimRecoil(t,-1,true);},1030);
    later(()=>{readablePairShot(s,t,-1,5.6,2.8,650);animateExecutionWeapon(s,[{x:.32,z:-.72,duration:260},{x:-.28,z:.96,duration:480}],740);},1330);
    later(()=>{const cut=worldPoint(t.markers.head,new THREE.Vector3());ascendantDecapitate(t,to,0xff244b);forceRing(cut,0x9e235b);},1800);
    later(()=>beginRagdoll(t,new THREE.Vector3(to.x*1.8,1.1,to.z*1.8),{recoverDelay:99999,allowExecution:true,shake:.26,downY:-.82}),1980);
    finishAscendantFatality(true,2840);return;
  }
  const a=beginAscendantAbility(true,'FALLEN MIRROR',1690);if(!a)return;
  const to=target.root.position.clone().sub(source.root.position).setY(0);if(to.lengthSq()<.001)to.set(0,0,-1);to.normalize();
  const behind=target.root.position.clone().addScaledVector(to,1.30);
  resolveArena(behind,.54);const from=source.root.position.clone();
  readablePairShot(source,target,-1,5.0,2.5,440);
  telegraphLine(from.clone().add(new THREE.Vector3(0,1.0,0)),behind.clone().add(new THREE.Vector3(0,1.0,0)),0xb91d57,510);
  anime({targets:source.torsoRig.rotation,keyframes:[{x:-.22,y:-.26,duration:270},{x:.10,y:.36,duration:420},{x:0,y:0,duration:480}],easing:'easeInOutCubic'});
  anime({targets:source.root.position,x:behind.x,z:behind.z,duration:560,easing:'easeInOutCubic'});
  anime({targets:source.body.position,keyframes:[{y:-.10,duration:220},{y:-.17,duration:310},{y:0,duration:420}],easing:'easeInOutSine'});
  later(()=>{forceRing(from.clone().add(new THREE.Vector3(0,.9,0)),0xb52861);faceTarget(source,target,1);},500);
  later(()=>{animateExecutionWeapon(source,[{x:-.78,z:.96,duration:200},{x:.23,z:-1.02,duration:300},{x:-.22,z:.68,duration:340}],840);},570);
  later(()=>{const p=worldPoint(target.markers.chest,new THREE.Vector3());game.playerInvuln=0;damagePlayer(11,'chest',p,'ascendant_special',1.12);executionImpact(p,0xff456a,1.10,6);},805);
  later(()=>{const p=worldPoint(target.markers.chest,new THREE.Vector3());damagePlayer(10,'chest',p,'ascendant_special',1.12);flashLight(p,0xff659b,13);if(!isAscendantSpecialEvaded(target)&&!target.ragdoll.active)beginRagdoll(target,new THREE.Vector3(-to.x*2.8,1.45,-to.z*2.8),{recoverDelay:720,shake:.22,downY:-.70});},1140);
  later(()=>endAscendantAbility(true),1570);
}
function kenobiAscendantSingularity(){
  const r=ascendantReadyCommon(true,'e',28,5.8,'ABYSSAL SINGULARITY');if(!r)return;
  const {now,source,target}=r;if(now<net.remoteCooldowns.e){ascendantFeedback(true,'ABYSSAL SINGULARITY RECHARGING','#ff6686',`${((net.remoteCooldowns.e-now)/1000).toFixed(1)}s`);return;}
  game.enemyForce-=28;net.remoteCooldowns.e=now+3000;
  const lethal=game.playerHealthBars===1&&!game.playerHealthGatePending&&game.playerHp/game.playerMax<=.38;
  broadcastAscendantSpecialFx('singularity',true,lethal);
  if(lethal){
    const f=beginAscendantFatality(true,'ABYSSAL SINGULARITY — EVENT HORIZON','FORCE IMPLOSION FATALITY');if(!f)return;
    const s=f.source,t=f.target,baseY=t.root.position.y;
    readablePairShot(s,t,-1,5.8,3.0,580);kenobiAscendantWard(s,1250);
    anime({targets:t.root.position,y:baseY+2.45,duration:1050,easing:'easeOutCubic'});
    for(let i=0;i<5;i++)later(()=>{const p=t.root.position.clone().add(new THREE.Vector3(0,1.0,0));forceRing(p,0x9e1449);},420+i*260);
    later(()=>{const p=t.root.position.clone().add(new THREE.Vector3(0,1.0,0));cineShot(p.clone().add(new THREE.Vector3(-5,3.5,2.1)),p,640);anime({targets:t.torsoRig.rotation,x:.32,z:-.25,duration:500,easing:'easeInCubic'});},1360);
    later(()=>{anime({targets:t.root.position,y:baseY,duration:430,easing:'easeInExpo'});},1640);
    later(()=>{const p=t.root.position.clone().add(new THREE.Vector3(0,.45,0));ascendantForceDetonation(p,0x8f1241,2.9);t.root.visible=false;},2110);
    finishAscendantFatality(true,2980);return;
  }
  const a=beginAscendantAbility(true,'ABYSSAL SINGULARITY',2210);if(!a)return;
  const baseY=target.root.position.y;
  kenobiAscendantWard(source,1170);readablePairShot(source,target,-1,5.5,3.0,520);
  anime({targets:target.root.position,y:baseY+2.20,duration:640,easing:'easeOutCubic'});
  for(let i=0;i<5;i++)later(()=>{const p=target.root.position.clone().add(new THREE.Vector3(0,.82,0));forceRing(p,0x9b174e);},470+i*190);
  later(()=>{const p=target.root.position.clone().add(new THREE.Vector3(0,1.0,0));cineShot(p.clone().add(new THREE.Vector3(-4.8,3.8,2.6)),p,650);anime({targets:target.torsoRig.rotation,x:.20,z:-.15,duration:510,easing:'easeInOutSine'});},930);
  later(()=>{anime({targets:target.root.position,y:baseY,duration:390,easing:'easeInExpo'});anime({targets:source.rightArm.rotation,x:-.18,duration:280,easing:'easeInCubic'});},1370);
  later(()=>{const p=worldPoint(target.markers.chest,new THREE.Vector3());game.playerInvuln=0;damagePlayer(23,'chest',p,'ascendant_special',1.15);ascendantForceDetonation(target.root.position.clone().add(new THREE.Vector3(0,.42,0)),0x9b174e,1.7);},1740);
  later(()=>{if(!isAscendantSpecialEvaded(target)&&!target.ragdoll.active)beginRagdoll(target,new THREE.Vector3(0,2.6,0),{recoverDelay:860,shake:.32,downY:-.73});},1810);
  later(()=>endAscendantAbility(true),2060);
}
function kenobiAscendantPerfectRuin(){
  const r=ascendantReadyCommon(true,'f',10,3.6,'PERFECT RUIN');if(!r)return;
  const {now,source,target}=r;if(now<net.remoteCooldowns.f){ascendantFeedback(true,'PERFECT RUIN RECHARGING','#ff6686',`${((net.remoteCooldowns.f-now)/1000).toFixed(1)}s`);return;}
  game.enemyForce-=10;net.remoteCooldowns.f=now+2600;
  const lethal=game.playerHealthBars===1&&!game.playerHealthGatePending&&game.playerHp/game.playerMax<=.27;
  broadcastAscendantSpecialFx('perfect_ruin',true,lethal);
  if(lethal){
    const f=beginAscendantFatality(true,'PERFECT RUIN — ABSOLUTE FORM','SORESU EXECUTION');if(!f)return;
    const s=f.source,t=f.target;
    readablePairShot(s,t,-1,4.9,2.35,460);kenobiAscendantWard(s,820,'parry');
    later(()=>{animateExecutionWeapon(s,[{x:-1.06,z:.32,duration:290},{x:.22,z:-.83,duration:500}],790);},620);
    later(()=>{const p=worldPoint(t.markers.chest,new THREE.Vector3());executionVictimRecoil(t,1,true);executionImpact(p,0xff5c80,1.55,12);},1170);
    later(()=>{readablePairShot(s,t,-1,5.1,2.7,530);animateExecutionWeapon(s,[{x:.28,z:-.92,duration:230},{x:-.83,z:.85,duration:540}],770);},1430);
    later(()=>{const p=worldPoint(t.markers.chest,new THREE.Vector3());executionImpact(p,0xff5c80,2.2,18);ascendantForceDetonation(p,0xa21848,1.9);},1940);
    later(()=>beginRagdoll(t,new THREE.Vector3(0,2.4,5.2),{recoverDelay:99999,allowExecution:true,shake:.36,downY:-.82}),2080);
    finishAscendantFatality(true,2860);return;
  }
  const a=beginAscendantAbility(true,'PERFECT RUIN',1670);if(!a)return;
  readablePairShot(source,target,-1,4.7,2.15,450);kenobiAscendantWard(source,680,'parry');
  // Apply guard damage after the counter window, never at the opening frame.
  later(()=>{animateExecutionWeapon(source,[{x:-1.00,z:.28,duration:230},{x:.18,z:-.82,duration:340},{x:-.48,z:.75,duration:370}],940);},410);
  later(()=>{if(isAscendantSpecialEvaded(target))return;game.guard=false;game.parryWindowUntil=0;game.stamina=Math.max(0,game.stamina-55);game.playerGuardBrokenUntil=Math.max(game.playerGuardBrokenUntil,now+1700);game.playerStaggerUntil=Math.max(game.playerStaggerUntil,now+1350);const p=worldPoint(target.markers.chest,new THREE.Vector3());game.playerInvuln=0;damagePlayer(7,'chest',p,'ascendant_special',1.1);executionImpact(p,0xff5375,1.05,4);},750);
  later(()=>{if(isAscendantSpecialEvaded(target))return;const p=worldPoint(target.markers.chest,new THREE.Vector3());damagePlayer(8,'chest',p,'ascendant_special',1.1);flashLight(p,0xff5375,15);staggerPush(target,source,.72,{knockdown:false});},1130);
  later(()=>endAscendantAbility(true),1550);
}
function kenobiAscendantEclipse(){
  const r=ascendantReadyCommon(true,'x',48,7.0,'ECLIPSE JUDGMENT');if(!r)return;
  const {now,source,target}=r;if(now<game.enemySpecialCooldown){ascendantFeedback(true,'ECLIPSE JUDGMENT SPENT','#ff6686','ASCENDANT JUDGMENT IS NOT READY');return;}
  const executeReady=game.playerHealthBars===1&&!game.playerHealthGatePending&&(game.playerHp/game.playerMax)<=.45;
  if(!executeReady){ascendantFeedback(true,'ECLIPSE JUDGMENT LOCKED','#ff8aa6','FINAL HEALTH BAR · TARGET MUST BE AT 45% HP OR LOWER');return;}
  game.enemyForce-=48;game.enemySpecialCooldown=now+60000;broadcastAscendantSpecialFx('eclipse',true,true);
  const f=beginAscendantFatality(true,'ECLIPSE JUDGMENT — NO DAWN','FALLEN MASTER ANNIHILATION');if(!f)return;
  requestCinematicPerformanceBoost(12500);
  const s=f.source,t=f.target,m=s.state.saberHand==='left'?-1:1;
  const to=t.root.position.clone().sub(s.root.position).setY(0);if(to.lengthSq()<.001)to.set(0,0,-1);to.normalize();
  const right=new THREE.Vector3(to.z,0,-to.x),base=s.root.position.clone(),center=t.root.position.clone().add(new THREE.Vector3(0,1.15,0));
  const K=n=>n; // anime.speed and later() already apply finisher pacing
  const weapon=s.state.saberHand==='left'?s.leftArm:s.rightArm,off=s.state.saberHand==='left'?s.rightArm:s.leftArm;
  const step=t.root.position.clone().sub(base).setY(0),distance=step.length();
  if(distance>.001)step.multiplyScalar(Math.min(.70,Math.max(0,distance-1.55))/distance);
  // Move into a planted guard instead of sliding straight into an idle pose.
  anime({targets:s.root.position,x:base.x+step.x,z:base.z+step.z,duration:K(950),easing:'easeInOutCubic'});
  kenobiAscendantWard(s,K(1570),'cast');
  cineCut(center.clone().addScaledVector(right,-5.8).addScaledVector(to,-.9).add(new THREE.Vector3(0,3.0,0)),center);
  anime.remove(lavaMat.uniforms.uIntensity);anime({targets:lavaMat.uniforms.uIntensity,keyframes:[{value:.35,duration:K(920)},{value:2.2,duration:K(1150)},{value:3.5,duration:K(1160)},{value:5.0,duration:K(640)},{value:1.8,duration:K(1500)}],easing:'easeInOutQuad'});
  ui.darkFlash.style.background='radial-gradient(circle,rgba(124,0,50,.14),rgba(0,0,0,.92))';
  anime({targets:ui.darkFlash,keyframes:[{opacity:.25,duration:K(860)},{opacity:.51,duration:K(1200)},{opacity:.13,duration:K(950)},{opacity:.48,duration:K(940)},{opacity:0,duration:K(1000)}],easing:'easeInOutSine'});
  const blades=[];
  // 10 blades materialise as TWO opposed crescents, then rotate into one ring.
  for(let i=0;i<10;i++)later(()=>{
    const angle=(i%2?Math.PI:0)+Math.floor(i/2)*Math.PI*2/10;
    const p=center.clone().add(new THREE.Vector3(Math.cos(angle)*2.15,(i%3)*.28-.22,Math.sin(angle)*2.15));
    const blade=makeAscendantSaberProjectile(i%2?0xff204d:0x9c2d63);
    blade.scale.setScalar(.60);blade.position.copy(p);aimAscendantProjectile(blade,center);blades[i]=blade;
    anime({targets:blade.position,x:center.x+Math.cos(angle+.75)*2.2,y:p.y+.14,z:center.z+Math.sin(angle+.75)*2.2,duration:K(1450),easing:'easeInOutCubic',update:()=>aimAscendantProjectile(blade,center)});
  },630+i*105);
  later(()=>{const p=t.root.position.clone().add(new THREE.Vector3(0,.5,0));forceRing(p,0x9c2254);},1100);
  later(()=>{const p=t.root.position.clone().add(new THREE.Vector3(0,.9,0));forceRing(p,0xff5b92);},1860);
  later(()=>{
    anime({targets:t.root.position,y:.98,duration:K(980),easing:'easeOutCubic'});
    anime({targets:t.torsoRig.rotation,x:-.23,z:.16,duration:K(880),easing:'easeInOutSine'});
    cineShot(center.clone().addScaledVector(right,-6.0).addScaledVector(to,-2.2).add(new THREE.Vector3(0,4.4,0)),center,K(830));
    // Pull back his free arm for a distinct final cast, visible next to the suspended target.
    anime({targets:off.rotation,keyframes:[{x:-.75,z:-.35*m,duration:K(450)},{x:-1.42,z:-.22*m,duration:K(670)}],easing:'easeInOutQuart'});
  },2150);
  later(()=>{
    const p=t.root.position.clone().add(new THREE.Vector3(0,1.05,0));forceRing(p,0xff4c81);
    anime({targets:off.rotation,x:-1.72,z:0,duration:K(480),easing:'easeInQuart'});
    anime({targets:weapon.rotation,x:.28,z:-.86*m,duration:K(710),easing:'easeInQuart'});
    anime({targets:s.torsoRig.rotation,x:.17,y:-.22*m,duration:K(520),easing:'easeInQuart'});
    cineShot(center.clone().addScaledVector(right,-5.4).addScaledVector(to,-2.3).add(new THREE.Vector3(0,4.6,0)),center,K(930));
    for(const blade of blades){if(!blade)continue;
      anime({targets:blade.position,x:center.x,y:center.y,z:center.z,duration:K(1030),easing:'easeInExpo',update:()=>aimAscendantProjectile(blade,center),complete:()=>removeAscendantObject(blade)});
    }
  },3540);
  later(()=>{
    ascendantForceDetonation(center,0x821040,3.0);sparkBurst(center,0xffbfd7,52,1.65);
    ui.darkFlash.style.background='radial-gradient(circle,rgba(255,255,255,.95),rgba(255,90,162,.58),rgba(8,0,12,.15))';
    anime({targets:ui.darkFlash,keyframes:[{opacity:.88,duration:K(110)},{opacity:.20,duration:K(570)},{opacity:0,duration:K(810)}]});
    t.root.visible=false;game.cameraShake=Math.max(game.cameraShake,.43);sfx('clash',1.65);
  },4820);
  later(()=>{const focus=s.root.position.clone().add(new THREE.Vector3(0,1.2,0));
    cineShot(focus.clone().addScaledVector(right,-5.5).addScaledVector(to,-1.0).add(new THREE.Vector3(0,2.7,0)),focus,K(1250));
    anime({targets:weapon.rotation,x:-.32,z:.12*m,duration:K(650),easing:'easeOutCubic'});
    anime({targets:off.rotation,x:-.26,z:0,duration:K(650),easing:'easeOutCubic'});
  },5590);
  finishAscendantFatality(true,7120);
}
function usePlayerAscendantAbility(key){if(!game.playerAscended)return false;if(obiwan.ragdoll.active){groundedSpecialFollowup(false,key);return true;}if(key==='q')vaderAscendantSaberReaper();else if(key==='e')vaderAscendantCataclysm();else if(key==='f')vaderAscendantRupture();else if(key==='x')vaderAscendantDeathStar();else return false;return true;}
function useEnemyAscendantAbility(key){if(!game.enemyAscended)return false;if(anakin.ragdoll.active){groundedSpecialFollowup(true,key);return true;}if(key==='q')kenobiAscendantMirror();else if(key==='e')kenobiAscendantSingularity();else if(key==='f')kenobiAscendantPerfectRuin();else if(key==='x')kenobiAscendantEclipse();else return false;return true;}

function ascendantRequirements(isEnemy,now=performance.now()){
  const transformed=isEnemy?game.enemySith:game.vader,active=isEnemy?game.enemyAscended:game.playerAscended,cooldownUntil=isEnemy?game.enemyAscendCooldownUntil:game.playerAscendCooldownUntil;
  const hp=isEnemy?game.enemyHp:game.playerHp,maxHp=isEnemy?game.enemyMax:game.playerMax,meter=isEnemy?game.enemyRage:game.dark,force=isEnemy?game.enemyForce:game.force,stamina=isEnemy?game.enemyStamina:game.stamina;
  const fighter=isEnemy?obiwan:anakin,opponent=isEnemy?anakin:obiwan;
  const guardBroken=isEnemy?game.enemyGuardBrokenUntil:game.playerGuardBrokenUntil,staggered=isEnemy?game.enemyStaggerUntil:game.playerStaggerUntil;
  if(!transformed)return {ok:false,text:'SECOND FORM LOCKED',sub:'TRANSFORM FIRST'};
  if(active)return {ok:false,text:'ASCENDANT ACTIVE',sub:'POWER STATE ALREADY ENGAGED'};
  if(now<cooldownUntil)return {ok:false,text:'ASCENDANT RECHARGING',sub:`${((cooldownUntil-now)/1000).toFixed(1)}s UNTIL ASCENSION READY`};
  if(game.over||game.execution||game.assaultActive||fighter.ragdoll.active||opponent.ragdoll.active)return {ok:false,text:'ASCENDANT UNAVAILABLE',sub:'WAIT FOR BOTH FIGHTERS TO RECOVER'};
  if(healthBarsRemaining(isEnemy)>2)return {ok:false,text:'SECOND FORM LOCKED',sub:'LOSE THE FIRST HEALTH BAR TO UNLOCK ASCENSION'};
  if(meter<100)return {ok:false,text:'ULTIMATE NOT READY',sub:`${Math.round(meter)} / 100 ${isEnemy?'FURY':'DARK SIDE'}`};
  if(force<85)return {ok:false,text:'FORCE TOO LOW',sub:'SECOND FORM NEEDS 85 FORCE'};
  if(stamina<55)return {ok:false,text:'STAMINA TOO LOW',sub:'SECOND FORM NEEDS 55 STAMINA'};
  if(now<guardBroken||now<staggered)return {ok:false,text:'SECOND FORM UNSTABLE',sub:'RECOVER YOUR FOOTING FIRST'};
  if(fighter.root.position.distanceTo(opponent.root.position)>5.0)return {ok:false,text:'OUT OF RANGE',sub:'SECOND FORM REQUIRES THE RIVAL WITHIN 5m'};
  return {ok:true,text:isEnemy?'ABYSSAL SORESU':'WRATH OF MUSTAFAR',sub:'SECOND FORM READY'};
}
function playAscensionScreenFx(isEnemy){
  anime.remove(ui.darkFlash);ui.darkFlash.style.background=isEnemy?'radial-gradient(circle,rgba(255,36,70,.18),rgba(40,0,12,.88))':'radial-gradient(circle,rgba(255,38,54,.22),rgba(35,0,0,.90))';
  anime({targets:ui.darkFlash,keyframes:[{opacity:.92,duration:170},{opacity:.18,duration:220},{opacity:.78,duration:130},{opacity:.10,duration:260},{opacity:.70,duration:150},{opacity:0,duration:760}],easing:'easeInOutQuad'});
  const normalBloom=game.quality==='cinematic'?.92:.62;anime.remove(bloom);anime({targets:bloom,keyframes:[{strength:2.25,duration:240},{strength:1.35,duration:430},{strength:2.55,duration:180},{strength:normalBloom,duration:950}],easing:'easeInOutQuad'});
  anime.remove(renderer);anime({targets:renderer,keyframes:[{toneMappingExposure:1.18,duration:180},{toneMappingExposure:.76,duration:300},{toneMappingExposure:1.12,duration:180},{toneMappingExposure:.86,duration:900}],easing:'easeInOutQuad'});
  document.body.classList.add('ascension-flash');later(()=>document.body.classList.remove('ascension-flash'),1750);
}
function beginAscendantUltimate(isEnemy=false){
  const now=performance.now(),source=isEnemy?obiwan:anakin,target=isEnemy?anakin:obiwan,color=isEnemy?0xff2649:0xff2536,light=isEnemy?0xff6f95:0xff735f;
  if(isEnemy){stopRemoteManualSaber(true);game.enemyGuard=false;game.enemyBusyUntil=now+4200;game.enemyInvuln=Math.max(game.enemyInvuln,now+4200);game.enemyRage=0;game.enemyForce=0;game.enemyStamina=Math.max(0,game.enemyStamina-30);}
  else{stopManualSaber(true);game.guard=false;game.playerInvuln=Math.max(game.playerInvuln,now+4200);game.dark=0;game.force=0;game.stamina=Math.max(0,game.stamina-30);}
  game.assaultActive=true;game.ascensionCinematic=true;game.assaultOwner=isEnemy?'ascend-enemy':'ascend-player';game.assaultTarget=target;game.assaultUntil=now+3900;primeForceSaberSpecial(source,now,3900);game.playerMove=game.enemyMove=null;game.playerActiveStart=game.playerActiveEnd=game.enemyActiveStart=game.enemyActiveEnd=0;
  cancelAnimations(source);cancelAnimations(target);faceTarget(source,target,1);faceTarget(target,source,1);beginCinematicCameraLock(source,target);source.physics.velocity.multiplyScalar(0);target.physics.velocity.multiplyScalar(.1);
  playAscensionScreenFx(isEnemy);if(multiplayerActive())netSend({type:'combat_event',seq:++net.eventSeq,event:{kind:'ascension_fx',side:isEnemy?'enemy':'player'}});
  fighterStatusToast(isEnemy,isEnemy?'ABYSSAL SORESU':'WRATH OF MUSTAFAR',isEnemy?'#ff6f8a':'#ff6a62');cinematicCue('SECOND FORM AWAKENING',isEnemy?'ABYSSAL SORESU · POWER GATHERING':'WRATH OF MUSTAFAR · POWER GATHERING',light,760);
  const focus=source.root.position.clone().lerp(target.root.position,.36).add(new THREE.Vector3(0,1.15,0)),to=V3A.copy(target.root.position).sub(source.root.position).setY(0);if(to.lengthSq()<.001)to.set(0,0,-1);to.normalize();const right=V3B.set(to.z,0,-to.x);
  cineCut(source.root.position.clone().addScaledVector(right,2.2).addScaledVector(to,-1.5).add(new THREE.Vector3(0,1.15,0)),focus);
  anime.remove(lavaMat.uniforms.uIntensity);anime({targets:lavaMat.uniforms.uIntensity,keyframes:[{value:3.8,duration:620},{value:2.4,duration:900},{value:3.2,duration:420},{value:1.55,duration:1500}],easing:'easeInOutQuad'});
  anime.remove(source.root.position);const baseY=source.root.position.y;anime({targets:source.root.position,keyframes:[{y:baseY+.16,duration:450},{y:baseY+.48,duration:650},{y:baseY+.30,duration:760},{y:baseY,duration:680}],easing:'easeInOutSine'});
  anime({targets:source.torsoRig.rotation,keyframes:[{x:-.18,y:isEnemy?.16:-.16,duration:380},{x:.10,y:isEnemy?-.12:.12,duration:560},{x:-.06,y:0,duration:620},{x:0,y:0,duration:720}],easing:'easeInOutQuart'});
  for(let i=0;i<7;i++)later(()=>{const p=source.root.position.clone().add(new THREE.Vector3(0,.22+i*.18,0));forceRing(p,color);sparkBurst(p,light,12+i*2,.72+i*.04);flashLight(p,color,10+i*2);},180+i*170);
  later(()=>{const t=source.root.position.clone().add(new THREE.Vector3(0,1.25,0));cineShot(t.clone().addScaledVector(right,-3.2).addScaledVector(to,-1.1).add(new THREE.Vector3(0,.65,0)),t,520,'easeInOutQuart');forceShockwave(t,color,1.65);sfx('force',1.65);game.cameraShake=Math.max(game.cameraShake,.34);},620);
  later(()=>{cinematicCue('POWER SURGE','SHOCKWAVES BUILDING',light,650);const mid=source.root.position.clone().lerp(target.root.position,.5).add(new THREE.Vector3(0,1.35,0));cineShot(mid.clone().addScaledVector(to,-4.0).add(new THREE.Vector3(0,3.6,0)),mid,620,'easeInOutCubic');for(let i=0;i<3;i++)later(()=>forceShockwave(source.root.position.clone().add(new THREE.Vector3(0,.35+i*.25,0)),color,1.10-i*.12),i*110);},1320);
  later(()=>{cinematicCue('BREAKTHROUGH','IMPACT → KNOCKBACK',light,600);const chest=worldPoint(target.markers.chest,new THREE.Vector3());cineShot(chest.clone().addScaledVector(right,2.5).add(new THREE.Vector3(0,.55,2.0)),chest,460,'easeOutQuart');executionVictimRecoil(target,isEnemy?-1:1,true);sparkBurst(chest,light,50,1.65);flashLight(chest,color,34);hitStop(110,.32);},2150);
  later(()=>{
    if(game.over||game.execution)return;const chest=worldPoint(target.markers.chest,new THREE.Vector3());
    if(isEnemy)damagePlayer(14.5,'chest',chest,'ascension');else damageEnemy(14.5,'chest',chest,'ascension');
    const away=V3E.copy(target.root.position).sub(source.root.position).setY(0);if(away.lengthSq()<.001)away.copy(to);away.normalize();
    if(!target.ragdoll.active)beginRagdoll(target,new THREE.Vector3(away.x*4.8,2.65,away.z*4.8),{recoverDelay:1120,shake:.34,downY:-.76,strictLine:true,lineDir:away.clone(),backFall:true});
    forceShockwave(chest,color,1.85);sfx('break',1.35);game.cameraShake=Math.max(game.cameraShake,.46);
  },2760);
  later(()=>{
    if(game.over||game.execution)return;const t=performance.now();game.assaultActive=false;game.ascensionCinematic=false;game.assaultOwner=null;game.assaultTarget=null;endCinematicCameraLock();
    if(isEnemy){game.enemyAscended=true;game.enemyAscendUsed=true;game.enemyAscendUntil=t+ASCEND_DURATION_MS;game.enemyStamina=100;game.enemyForce=100;game.enemyHp=Math.min(game.enemyMax,game.enemyHp+12);game.enemyGuardBrokenUntil=0;game.enemyStaggerUntil=0;net.remoteCooldowns.q=net.remoteCooldowns.e=net.remoteCooldowns.f=net.remoteCooldowns.dodge=net.remoteCooldowns.parry=0;game.enemySpecialCooldown=0;setBladeColor(obiwan.saber,0xff1745);}
    else{game.playerAscended=true;game.playerAscendUsed=true;game.playerAscendUntil=t+ASCEND_DURATION_MS;game.stamina=100;game.force=100;game.playerHp=Math.min(game.playerMax,game.playerHp+12);game.playerGuardBrokenUntil=0;game.playerStaggerUntil=0;game.cooldowns.q=game.cooldowns.e=game.cooldowns.x=0;game.guardBreakCooldown=0;setBladeColor(anakin.saber,0xff1634);}
    document.body.classList.toggle('player-ascendant',game.playerAscended);document.body.classList.toggle('enemy-ascendant',game.enemyAscended);lavaMat.uniforms.uIntensity.value=Math.max(lavaMat.uniforms.uIntensity.value,1.55);
    fighterStatusToast(isEnemy,isEnemy?'FALLEN MASTER ASCENDANT':'VADER ASCENDANT',isEnemy?'#ff5779':'#ff4c5a');
  },3550);
}
function trySecondUltimate(isEnemy=false,remote=false,silent=false){
  const req=ascendantRequirements(isEnemy,performance.now());if(!req.ok){if(!silent){if(isEnemy&&remote)remoteFeedback(req.text,'#ff7284',req.sub);else toast(req.text,'#ff8b7d',req.sub);}return false;}beginAscendantUltimate(isEnemy);return true;
}
function updateAscendantState(now=performance.now()){
  if(game.playerAscended&&now>=game.playerAscendUntil&&!game.execution&&!game.assaultActive){game.playerAscended=false;game.playerAscendCooldownUntil=now+ASCEND_REUSE_COOLDOWN_MS;game.dark=0;document.body.classList.remove('player-ascendant');setBladeColor(anakin.saber,0xff3044);fighterStatusToast(false,'ASCENDANT POWER FADES','#ff8b82');}
  if(game.enemyAscended&&now>=game.enemyAscendUntil&&!game.execution&&!game.assaultActive){game.enemyAscended=false;game.enemyAscendCooldownUntil=now+ASCEND_REUSE_COOLDOWN_MS;game.enemyRage=0;document.body.classList.remove('enemy-ascendant');setBladeColor(obiwan.saber,0xff2c40);fighterStatusToast(true,'ASCENDANT POWER FADES','#ff7184');}
  // Once the 40-second rest finishes, meter is fully primed without an extra wait.
  // Check on the host (single-player/LAN host); remote clients use replicated state.
  if(!netRemoteClient()){
    if(!game.playerAscended&&game.playerAscendCooldownUntil>0&&now>=game.playerAscendCooldownUntil){game.playerAscendCooldownUntil=0;game.dark=100;}
    if(!game.enemyAscended&&game.enemyAscendCooldownUntil>0&&now>=game.enemyAscendCooldownUntil){game.enemyAscendCooldownUntil=0;game.enemyRage=100;}
  }
  if(!game.playerAscended&&!game.enemyAscended&&!game.assaultActive)lavaMat.uniforms.uIntensity.value=lerp(lavaMat.uniforms.uIntensity.value,1,.035);
}
function becomeVader(){
  stopManualSaber(false);if(!game.active||game.over||playerActionLockedByLeap())return;if(game.vader){trySecondUltimate(false,false,false);return;}if(game.dark<100){toast('DARK SIDE NOT READY','#ff948c',`${Math.round(game.dark)} / 100`);return;}
  const now=performance.now();game.vader=true;game.playerTransformAt=game.playerHealthBars<=2?now-18000:now;game.dark=game.playerHealthBars<=2?100:0;if(anakin.physics)anakin.physics.mass=112;game.playerMax=140;game.playerHp=Math.min(140,game.playerHp+42);game.stamina=100;game.force=100;(anakin.cfg.hairStyle==='anakin'?anakin.vader:anakin.sith).visible=true;anakin.hair.visible=false;anakin.torso.material=matStandard(0x090a0c,.28,.58);anakin.skirt.material=matStandard(0x101116,.45,.25);setBladeColor(anakin.saber,0xff3044);syncSaberVisual(anakin);document.body.classList.add('vader-mode');ui.playerName.textContent=anakin.cfg.hairStyle==='anakin'?'DARTH VADER':'DARTH KENOBI';if(ui.playerTag)ui.playerTag.textContent='SITH LORD';ui.qName.textContent='Force Choke';ui.eName.textContent='Sith Leap';ui.xName.textContent='Vader Onslaught · Counterable';ui.vName.textContent='Wrath of Mustafar';anime.remove(ui.darkFlash);anime({targets:ui.darkFlash,keyframes:[{opacity:.86,duration:170},{opacity:.28,duration:420},{opacity:0,duration:650}],easing:'easeInOutQuad'});sfx('force',1.5);if(!soloAsObiWan())toast(seatCharacterName('p1',true),'#ff5360',game.playerHealthBars<=2?'ASCENSION PRIMED · PRESS V AGAIN WHEN STABLE':'TRANSFORMATION SHOCKWAVE · SECOND FORM CAN NOW BE CHARGED');
  game.playerStaggerUntil=performance.now()+620;cancelAnimations(anakin);anime({targets:anakin.torsoRig.rotation,keyframes:[{x:-.24,duration:180},{x:.12,duration:220},{x:0,duration:250}],easing:'easeInOutQuart'});
  later(()=>transformationShockwave(anakin,obiwan,0xff3344,1.05),160);
}
function becomeSithObiWan(){
  if(game.enemySith){trySecondUltimate(true,multiplayerActive(),false);return;}if(game.execution||!game.active)return;
  const now=performance.now();game.enemySith=true;game.enemyTransformAt=game.enemyHealthBars<=2?now-18000:now;game.enemyRage=game.enemyHealthBars<=2?100:0;if(obiwan.physics)obiwan.physics.mass=88;game.enemyMax=140;game.enemyHp=Math.min(game.enemyMax,game.enemyHp+42);game.enemyStamina=100;game.enemyForce=100;(obiwan.cfg.hairStyle==='anakin'?obiwan.vader:obiwan.sith).visible=true;obiwan.torso.material=matStandard(0x130d12,.31,.48);obiwan.skirt.material=matStandard(0x231018,.44,.22);setBladeColor(obiwan.saber,0xff2c40);syncSaberVisual(obiwan);document.body.classList.add('enemy-sith');ui.enemyName.textContent=obiwan.cfg.hairStyle==='anakin'?'DARTH VADER':'DARTH KENOBI';
  if(game.assaultActive){game.assaultActive=false;game.assaultOwner=null;game.assaultTarget=null;game.assaultToken++;endCinematicCameraLock();cancelAnimations(anakin);cancelAnimations(obiwan);}
  game.enemyStaggerUntil=performance.now()+760;game.enemyBusyUntil=performance.now()+980;sfx('force',1.4);toast('SITH LORD AWAKENS','#ff5d67',game.enemyHealthBars<=2?'ASCENSION PRIMED · PRESS V AGAIN WHEN STABLE':'TRANSFORMATION SHOCKWAVE · SECOND FORM CAN NOW BE CHARGED');
  anime({targets:obiwan.torsoRig.rotation,keyframes:[{x:-.18,y:.14,duration:170},{x:.16,y:-.10,duration:210},{x:0,y:0,duration:260}],easing:'easeInOutQuart'});
  later(()=>transformationShockwave(obiwan,anakin,0xff263e,1.02),150);
}
function sithDrain(){const now=performance.now();if(!game.enemySith||game.over||anakin.root.position.distanceTo(obiwan.root.position)>3.3)return false;game.enemyBusyUntil=now+1000;game.playerStaggerUntil=now+440;applyComboOpening(anakin,'setup',COMBO_SETUP_MS,now);game.force=Math.max(0,game.force-22);game.stamina=Math.max(0,game.stamina-17);game.enemyHp=Math.min(game.enemyMax,game.enemyHp+8);forceRing(anakin.root.position.clone().add(new THREE.Vector3(0,1.2,0)),0xff3749);forceRing(obiwan.root.position.clone().add(new THREE.Vector3(0,1.4,0)),0xa00024);sfx('force',1.1);toast('SITH DRAIN','#ff6673','FORCE & STAMINA STOLEN');return true;}

// ---------------------------------------------------------------------------
// Locomotion, directional guard, AI
// ---------------------------------------------------------------------------
function faceEachOther(now=performance.now()){
  const pLocked=game.playerMove&&now<game.playerRecoveryEnd,eLocked=game.enemyMove&&now<game.enemyRecoveryEnd;
  for(const [f,target,locked] of [[anakin,obiwan,pLocked],[obiwan,anakin,eLocked]]){
    const phase=f.ragdoll?.phase;
    if(!f.ragdoll.active)faceTarget(f,target,target.ragdoll?.active ? .95 : (locked ? .82 : .48));
    else if(phase==='down'||phase==='getup')faceTarget(f,target,.055);
    // While flying/tumbling, the physics pivot has priority over lock-on.
  }
}
function updateLocomotion(dt,now){
  if(game.over||game.execution)return;
  if(game.assaultActive){anakin.physics.velocity.multiplyScalar(Math.exp(-12*dt));obiwan.physics.velocity.multiplyScalar(Math.exp(-12*dt));if(!anakin.ragdoll.active)faceTarget(anakin,obiwan,.95);if(!obiwan.ragdoll.active)faceTarget(obiwan,anakin,.95);return;}
  const p=anakin.root.position,e=obiwan.root.position,to=V3A.copy(e).sub(p).setY(0),dist=Math.max(.001,to.length());to.divideScalar(dist);const right=V3B.set(-to.z,0,to.x),move=V3C.set(0,0,0);
  if(!anakin.ragdoll.active&&now>=(anakin.specialDefenseUntil||0)){
    const cpu=soloAsObiWan(),inX=cpu?(dist<2.65?Math.sin(now*.0011)*.32:0):clamp((game.keys.has('KeyD')?1:0)-(game.keys.has('KeyA')?1:0)+(game.padMoveX||0),-1,1),inY=cpu?(dist>1.55?1:dist<1.10?-.62:0):clamp((game.keys.has('KeyW')?1:0)-(game.keys.has('KeyS')?1:0)+(game.padMoveY||0),-1,1),inputMag=Math.min(1,Math.hypot(inX,inY));
    move.addScaledVector(to,inY).addScaledVector(right,inX);
    const legFactor=(anakin.state.limbs.leftLeg&&anakin.state.limbs.rightLeg)?1:(anakin.state.limbs.leftLeg||anakin.state.limbs.rightLeg)?.58:.25,locked=(game.playerMove&&now<game.playerRecoveryEnd-100)||(game.manualSaber.active&&game.manualSaber.swingEnergy>3.8);
    const maxSpeed=(locked?1.05:anakin.physics.maxSpeed)*(game.playerAscended?1.18:1)*legFactor*(anakin.state.limp>0?.82:1)*(inputMag>.06?Math.max(.32,inputMag):1),accel=anakin.physics.accel*(locked?.55:1);
    if(move.lengthSq()>.0036&&now>game.playerStaggerUntil){move.normalize();anakin.physics.velocity.addScaledVector(move,accel*inputMag*dt);const hs=Math.hypot(anakin.physics.velocity.x,anakin.physics.velocity.z);if(hs>maxSpeed){anakin.physics.velocity.x*=maxSpeed/hs;anakin.physics.velocity.z*=maxSpeed/hs;}anakin.motion.stride+=dt*hs*4.1;}else{const drag=Math.exp(-anakin.physics.groundDrag*dt);anakin.physics.velocity.x*=drag;anakin.physics.velocity.z*=drag;anakin.motion.stride*=.9;}
    p.addScaledVector(anakin.physics.velocity,dt);constrainFighterPhysics(anakin);
  }
  // Keep locomotion and its velocity integration off the authored leap path.
  if(!obiwan.ragdoll.active&&now>=(obiwan.specialDefenseUntil||0)&&now>=game.enemyForceLeapUntil&&now>game.enemyStaggerUntil&&now>game.enemyBusyUntil-120){
    const remoteControlled=controlledObiWanHost(),v=V3D.set(0,0,0);
    let remoteInputMag=1;
    if(remoteControlled){
      const keys=net.remote.keys,inX=clamp((keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+(net.remote.moveX||0),-1,1),inY=clamp((keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0)+(net.remote.moveY||0),-1,1);remoteInputMag=Math.min(1,Math.hypot(inX,inY));
      v.addScaledVector(to,-inY).addScaledVector(right,-inX);
    }else{
      // Close to actual striking distance instead of circling just beyond reach.
      const desired=game.enemySith?1.45:1.55;
      if(dist>desired+.17)v.copy(to).multiplyScalar(-1);else if(dist<desired-.20)v.copy(to);else v.set(to.z,0,-to.x).multiplyScalar((Math.sin(now*.0013)>0?1:-1)*.42);
    }
    const lf=(obiwan.state.limbs.leftLeg&&obiwan.state.limbs.rightLeg)?1:(obiwan.state.limbs.leftLeg||obiwan.state.limbs.rightLeg)?.62:.28;
    const remoteLocked=remoteControlled&&game.enemyManualSaber.active&&game.enemyManualSaber.swingEnergy>3.8,maxSpeed=(remoteControlled?(remoteLocked?1.05:obiwan.physics.maxSpeed):(game.enemySith?1.88:1.68))*(game.enemyAscended?1.16:1)*lf*(remoteControlled&&remoteInputMag>.06?Math.max(.32,remoteInputMag):1);
    if(v.lengthSq()>.0036){
      v.normalize();obiwan.physics.velocity.addScaledVector(v,obiwan.physics.accel*(remoteControlled?(remoteLocked?.55:1):.72)*(remoteControlled?remoteInputMag:1)*dt);
      const hs=Math.hypot(obiwan.physics.velocity.x,obiwan.physics.velocity.z);if(hs>maxSpeed){obiwan.physics.velocity.x*=maxSpeed/hs;obiwan.physics.velocity.z*=maxSpeed/hs;}obiwan.motion.stride+=dt*hs*(remoteControlled?4.1:3.2);
    }else{const drag=Math.exp(-obiwan.physics.groundDrag*dt);obiwan.physics.velocity.x*=drag;obiwan.physics.velocity.z*=drag;obiwan.motion.stride*=.9;}
    e.addScaledVector(obiwan.physics.velocity,dt);constrainFighterPhysics(obiwan);
  }else if(!obiwan.ragdoll.active&&now>=(obiwan.specialDefenseUntil||0)&&now>=game.enemyForceLeapUntil){
    const drag=Math.exp(-obiwan.physics.groundDrag*dt);obiwan.physics.velocity.x*=drag;obiwan.physics.velocity.z*=drag;obiwan.motion.stride*=.9;e.addScaledVector(obiwan.physics.velocity,dt);constrainFighterPhysics(obiwan);
  }
  anakin.physics.balance=Math.min(1,anakin.physics.balance+dt*.16);obiwan.physics.balance=Math.min(1,obiwan.physics.balance+dt*.16);
  if(!anakin.ragdoll.active&&!obiwan.ragdoll.active)resolveFighterSeparation();
  // Lock-on must continue when ONE fighter is grounded. Keep airborne physics
  // free, but turn the upright opponent and gently align settled/getting-up poses.
  faceEachOther(now);if(anakin.state.limp>0&&anakin.state.limp<900)anakin.state.limp=Math.max(0,anakin.state.limp-dt);if(obiwan.state.limp>0&&obiwan.state.limp<900)obiwan.state.limp=Math.max(0,obiwan.state.limp-dt);
}

function updateIdleRig(f,now,isEnemy=false){
  if(game.assaultActive||f.ragdoll?.active||now<(f.reactionUntil||0)||(f===obiwan&&now<game.enemyForceLeapUntil))return;
  if(!isEnemy&&(game.manualSaber.active||game.guard)&&!game.playerMove)return;if(isEnemy&&controlledObiWanHost()&&(game.enemyManualSaber.active||game.enemyGuard)&&!game.enemyMove)return;
  const attacking=isEnemy?game.enemyMove&&now<game.enemyRecoveryEnd:game.playerMove&&now<game.playerRecoveryEnd;if(attacking)return;
  const guard=isEnemy?game.enemyGuard:game.guard,dir=isEnemy?game.enemyGuardDir:game.guardDir,s=stancePose(dir),p=f.saberPivot.rotation;
  // Force-wielded blades are not attached to the arm rig. Their orbit/aim is
  // owned by tickForceSaber, not the ordinary idle saber-stance solver.
  if(f.state.saberHand!=='force'){
    p.x=lerp(p.x,guard?s.x:s.x*.55,.11);p.y=lerp(p.y,0,.14);p.z=lerp(p.z,guard?s.z:s.z*.65,.11);
  }
  const target=isEnemy?anakin:obiwan;
  const breath=(Math.sin(now*.0026)+1)*.5, stride=f.motion.stride, step=Math.sin(stride),step2=Math.sin(stride+Math.PI*.5), limp=f.state.limp>0;
  const speed=Math.hypot(f.physics?.velocity?.x||0,f.physics?.velocity?.z||0), speedT=clamp(speed/Math.max(1.0,f.physics?.maxSpeed||2.5),0,1);
  const lean=guard?-.03:(-.05-.12*speedT), turn=clamp(shortestAngle(f.root.rotation.y,targetYaw(f,target)),-.35,.35)*.38;
  f.body.position.y=lerp(f.body.position.y,(guard?.015:0)+Math.sin(now*.0048)*.018+speedT*.03,.12);
  f.torsoRig.rotation.x=lerp(f.torsoRig.rotation.x,lean+.03*step2,.09);
  f.torsoRig.rotation.y=lerp(f.torsoRig.rotation.y,turn,.10);
  f.torsoRig.rotation.z=lerp(f.torsoRig.rotation.z,(limp?Math.sin(now*.011)*.05:0)+step*.035,.09);
  f.body.rotation.x=lerp(f.body.rotation.x,-speedT*.08,.09);
  f.body.rotation.y=lerp(f.body.rotation.y,turn*.45,.09);
  if(f!==anakin||!game.vader)f.body.rotation.z=lerp(f.body.rotation.z,limp?Math.sin(now*.011)*.05:0,.08);
  f.head.rotation.x=lerp(f.head.rotation.x,-.02+.015*step2,.08);
  f.head.rotation.y=lerp(f.head.rotation.y,turn*.75,.10);
  f.leftLeg.rotation.x=f.state.limbs.leftLeg?(limp?.10:.30)*step:-.9;
  f.rightLeg.rotation.x=f.state.limbs.rightLeg?(limp?.05:-.30)*step:-.9;
  f.leftLeg.rotation.z=lerp(f.leftLeg.rotation.z, speedT*.03,.08);
  f.rightLeg.rotation.z=lerp(f.rightLeg.rotation.z,-speedT*.03,.08);
  const weaponArm=f.state.saberHand==='left'?f.leftArm:f.rightArm,weaponFore=f.state.saberHand==='left'?f.leftForearm:f.rightForearm,offArm=f.state.saberHand==='left'?f.rightArm:f.leftArm,offFore=f.state.saberHand==='left'?f.rightForearm:f.leftForearm,mirror=f.state.saberHand==='left'?-1:1;
  let ax=-.22,az=.12*mirror,fx=-.42,fz=.06*mirror;if(guard){if(dir==='top'){ax=-.78;az=.18*mirror;fx=-.92;fz=.04*mirror;}else if(dir==='left'){ax=-.42;az=.48*mirror;fx=-.58;fz=.34*mirror;}else{ax=-.42;az=-.48*mirror;fx=-.58;fz=-.34*mirror;}}else{ax=-.32+.045*Math.sin(now*.0032);az=(.16+.03*Math.sin(now*.004))*mirror;fx=-.50;fz=.08*mirror;}
  weaponArm.rotation.x=lerp(weaponArm.rotation.x,ax-speedT*.04,.10);weaponArm.rotation.z=lerp(weaponArm.rotation.z,az+.05*step*mirror,.10);weaponArm.rotation.y=lerp(weaponArm.rotation.y,turn*.25,.12);
  weaponFore.rotation.x=lerp(weaponFore.rotation.x,fx-.03*step2,.11);weaponFore.rotation.z=lerp(weaponFore.rotation.z,fz+.04*step*mirror,.11);weaponFore.rotation.y=lerp(weaponFore.rotation.y,0,.12);
  const swing=Math.sin(stride+Math.PI)*(.10+.05*speedT);offArm.rotation.x=lerp(offArm.rotation.x,-.10+swing,.09);offArm.rotation.z=lerp(offArm.rotation.z,(-.12-.05*speedT)*mirror,.08);offArm.rotation.y=lerp(offArm.rotation.y,-turn*.18,.08);
  offFore.rotation.x=lerp(offFore.rotation.x,-.24-.04*speedT,.09);offFore.rotation.z=lerp(offFore.rotation.z,(.04+.03*step2)*mirror,.08);offFore.rotation.y=lerp(offFore.rotation.y,0,.10);
}

function enemyKnockbackCombo(){
  const now=performance.now();
  if(!game.active||game.over||game.execution||game.assaultActive||anakin.ragdoll.active||obiwan.ragdoll.active||now<game.enemySpecialCooldown||game.enemyStamina<28)return false;
  const dist=anakin.root.position.distanceTo(obiwan.root.position);if(dist>3.15)return false;if(multiplayerActive())stopRemoteManualSaber(false);
  game.enemyStamina-=28;game.enemySpecialCooldown=now+X_SPECIAL_COOLDOWN_MS;primeForceSaberSpecial(obiwan,now,2250);game.assaultActive=true;openSpecialReaction('enemy','x',now);const assaultToken=++game.assaultToken;game.assaultOwner='enemy';game.assaultTarget=anakin;game.assaultUntil=now+2250;game.guard=false;game.enemyGuard=false;game.playerMove=null;game.enemyMove=null;game.playerActiveStart=game.playerActiveEnd=game.enemyActiveStart=game.enemyActiveEnd=0;game.playerStaggerUntil=now+2110;game.enemyBusyUntil=now+2060;anakin.reactionUntil=now+2030;
  cancelAnimations(anakin);cancelAnimations(obiwan);faceTarget(obiwan,anakin,1);faceTarget(anakin,obiwan,1);beginCinematicCameraLock(obiwan,anakin);
  const to=V3A.copy(anakin.root.position).sub(obiwan.root.position).setY(0);if(to.lengthSq()<.001)to.set(0,0,1);to.normalize();const anchor=anakin.root.position.clone().addScaledVector(to,-1.32);resolveArena(anchor,.54);
  const side=V3B.set(-to.z,0,to.x),mid=anakin.root.position.clone().lerp(obiwan.root.position,.5),cam=mid.clone().addScaledVector(side,-4.45);cam.y=3.0;cineCut(cam,mid.clone().add(new THREE.Vector3(0,1.0,0)));anime({targets:obiwan.root.position,x:anchor.x,z:anchor.z,duration:250,easing:'easeOutQuart'});
  const weaponArm=obiwan.state.saberHand==='left'?obiwan.leftArm:obiwan.rightArm,weaponFore=obiwan.state.saberHand==='left'?obiwan.leftForearm:obiwan.rightForearm,offArm=obiwan.state.saberHand==='left'?obiwan.rightArm:obiwan.leftArm,offFore=obiwan.state.saberHand==='left'?obiwan.rightForearm:obiwan.leftForearm,mirror=obiwan.state.saberHand==='left'?-1:1,p=obiwan.saberPivot.rotation;
  anime({targets:obiwan.leftLeg.rotation,keyframes:[{x:.35,duration:220},{x:-.18,duration:360},{x:0,duration:450}],easing:'easeInOutCubic'});
  anime({targets:obiwan.rightLeg.rotation,keyframes:[{x:-.28,duration:220},{x:.32,duration:360},{x:0,duration:450}],easing:'easeInOutCubic'});
  anime({targets:obiwan.head.rotation,keyframes:[{x:-.08,y:-.12*mirror,duration:190},{x:.06,y:.09*mirror,duration:420},{x:0,y:0,duration:310}],easing:'easeInOutCubic'});
  ascendantFeedback(true,game.enemySith?'SITH BREAKER':'SORESU BREAKER',game.enemySith?'#ff6673':'#c8ecff','OBI-WAN KNOCKBACK COMBO');cinematicCue('SORESU COUNTER','CROSS-CUT → POMMEL → RIPOSTE','#e4f8ff',730);ui.comboText.textContent='ENEMY COMBO';
  const enemyLater=(fn,ms)=>later(()=>{if(game.assaultActive&&game.assaultOwner==='enemy'&&game.assaultToken===assaultToken)fn();},ms);
  // Beat 1: compact defensive cross-cut.
  enemyLater(()=>{faceTarget(obiwan,anakin,1);anime({targets:weaponArm.rotation,keyframes:[{x:-.48,z:.72*mirror,duration:100},{x:.30,z:-.48*mirror,duration:180}],easing:'easeOutQuart'});anime({targets:weaponFore.rotation,keyframes:[{x:-.72,z:.38*mirror,duration:100},{x:.42,z:-.42*mirror,duration:180}],easing:'easeOutQuart'});anime({targets:p,keyframes:[{x:.12,z:.92*mirror,duration:95},{x:-.30,z:-.96*mirror,duration:185}],easing:'easeOutQuart'});},180);
  enemyLater(()=>{if(!game.assaultActive||game.assaultOwner!=='enemy'||Math.hypot(anakin.root.position.x-obiwan.root.position.x,anakin.root.position.z-obiwan.root.position.z)>2.75)return;const pt=worldPoint(anakin.markers.chest,new THREE.Vector3());markSpecialLanded('enemy');damagePlayer(game.enemySith?8.8:6.8,'chest',pt,'combo');executionVictimRecoil(anakin,-1,false);},420);
  // Beat 2: shoulder/pommel drive that visibly staggers Anakin backward.
  enemyLater(()=>{const focus=anakin.root.position.clone().add(new THREE.Vector3(0,1.20,0));cineShot(focus.clone().addScaledVector(side,2.25).addScaledVector(to,-1.2).add(new THREE.Vector3(0,.35,0)),focus,290,'easeOutQuad');anime({targets:obiwan.torsoRig.rotation,keyframes:[{x:-.18,y:.18*mirror,duration:120},{x:.20,y:-.12*mirror,duration:190}],easing:'easeInOutCubic'});anime({targets:offArm.rotation,keyframes:[{x:-.72,z:-.18*mirror,duration:120},{x:.10,z:.08*mirror,duration:170}],easing:'easeOutQuart'});anime({targets:offFore.rotation,keyframes:[{x:-.65,duration:120},{x:.18,duration:170}],easing:'easeOutQuart'});},610);
  enemyLater(()=>{if(!game.assaultActive||game.assaultOwner!=='enemy'||!game.specialCounter?.landed)return;staggerPush(anakin,obiwan,.16,{knockdown:false});applyHorizontalImpulse(anakin,to,12);game.stamina=Math.max(0,game.stamina-14);sfx('break',.95);hitStop(50,.14);},830);
  // Beat 3: compact rising riposte. This is Obi-Wan's extra punish beat.
  enemyLater(()=>{if(!game.assaultActive||game.assaultOwner!=='enemy')return;faceTarget(obiwan,anakin,1);animateExecutionWeapon(obiwan,[{x:.46,z:-.58*mirror,duration:150},{x:-.70,z:.52*mirror,duration:260}],410);anime({targets:obiwan.torsoRig.rotation,keyframes:[{x:.12,y:-.14*mirror,duration:150},{x:-.12,y:.12*mirror,duration:260}],easing:'easeInOutQuart'});},980);
  enemyLater(()=>{if(!game.assaultActive||game.assaultOwner!=='enemy'||anakin.ragdoll.active||Math.hypot(anakin.root.position.x-obiwan.root.position.x,anakin.root.position.z-obiwan.root.position.z)>2.75)return;const pt=worldPoint(anakin.markers.chest,new THREE.Vector3()).add(new THREE.Vector3(0,.12,0));executionImpact(pt,game.enemySith?0xff6b72:0xdff7ff,1.05,6);markSpecialLanded('enemy');damagePlayer(game.enemySith?7.4:6.0,'chest',pt,'combo');executionVictimRecoil(anakin,1,false);},1260);
  enemyLater(()=>cinematicCue('FINAL RIPOSTE','OVERHEAD HIT → KNOCKBACK','#e1f7ff',650),1400);
  // Beat 4: overhead finisher into a short ragdoll launch.
  enemyLater(()=>{const focus=anakin.root.position.clone().lerp(obiwan.root.position,.35).add(new THREE.Vector3(0,1.18,0));cineShot(focus.clone().addScaledVector(side,-2.9).add(new THREE.Vector3(0,1.05,2.2)),focus,360);faceTarget(obiwan,anakin,1);anime({targets:weaponArm.rotation,keyframes:[{x:-1.24,z:.10*mirror,duration:160},{x:.62,z:-.06*mirror,duration:250}],easing:'easeInOutQuart'});anime({targets:weaponFore.rotation,keyframes:[{x:-1.30,duration:160},{x:.66,duration:250}],easing:'easeInOutQuart'});anime({targets:p,keyframes:[{x:-1.22,z:.02,duration:155},{x:.78,z:.04,duration:255}],easing:'easeInQuart'});},1420);
  enemyLater(()=>{if(!game.assaultActive||game.assaultOwner!=='enemy'||anakin.ragdoll.active||Math.hypot(anakin.root.position.x-obiwan.root.position.x,anakin.root.position.z-obiwan.root.position.z)>2.75||!game.specialCounter?.landed)return;const pt=worldPoint(anakin.markers.chest,new THREE.Vector3());markSpecialLanded('enemy');damagePlayer(game.enemySith?13.0:10.5,'chest',pt,'combo');forceShockwave(anakin.root.position.clone().add(new THREE.Vector3(0,.72,0)),game.enemySith?0xff3348:0xcdeeff,.68);const dir=V3E.copy(anakin.root.position).sub(obiwan.root.position).setY(0);if(dir.lengthSq()<.001)dir.set(0,0,1);dir.normalize();beginRagdoll(anakin,new THREE.Vector3(dir.x*(game.enemySith?4.9:4.25),2.55,dir.z*(game.enemySith?4.9:4.25)),{recoverDelay:920,shake:.21,downY:-.70});ui.comboText.textContent='KNOCKED DOWN';},1760);
  enemyLater(()=>{if(game.assaultOwner!=='enemy')return;if(game.specialCounter?.kind==='x'&&game.specialCounter.owner==='enemy'&&!game.specialCounter.landed)exposeMissedSpecial('enemy',performance.now());obiwan.forceSaberSpecialUntil=performance.now();game.assaultActive=false;game.assaultOwner=null;game.assaultTarget=null;endCinematicCameraLock();obiwan.body.rotation.y=0;obiwan.torsoRig.rotation.set(0,0,0);game.enemyNextAction=performance.now()+420;ui.comboText.textContent=anakin.ragdoll.active?'KNOCKDOWN':'RECOVER';},2040);
  return true;
}

function updateEnemyAI(now){
  if(multiplayerActive()||soloAsObiWan())return;
  if(game.over||game.execution||game.paused||game.assaultActive)return;
  if(obiwan.ragdoll.active){
    if(obiwan.ragdoll.phase==='down'&&game.enemyStamina>=GROUND_ESCAPE_COST&&Math.random()<.015)requestGroundRecovery(obiwan,now);
    return;
  }
  if(anakin.ragdoll.active){
    if(now>=game.enemyNextAction&&groundFollowupAvailable(anakin,now)&&Math.hypot(anakin.root.position.x-obiwan.root.position.x,anakin.root.position.z-obiwan.root.position.z)<3.15&&game.enemyStamina>=18){groundedSpecialFollowup(true,'x');game.enemyNextAction=now+1200;}
    return;
  }
  if(game.enemyGuard&&now>game.enemyGuardUntil)game.enemyGuard=false;
  if(!game.enemySith&&(game.enemyRage>=100||healthFractionTotal(true)<=.38))becomeSithObiWan();
  if(game.enemySith&&!game.enemyAscended&&ascendantRequirements(true,now).ok){beginAscendantUltimate(true);return;}
  if((typeof comboOpening==='function'&&comboOpening(obiwan,now))||now<game.enemyStaggerUntil||now<game.enemyBusyUntil||now<game.enemyGuardBrokenUntil||now<game.enemyChokeUntil||now<game.enemyChokeRecoveryUntil)return;
  const dist=anakin.root.position.distanceTo(obiwan.root.position),playerActive=(game.manualSaber.active&&game.manualSaber.swingEnergy>.72)||(now>=game.playerActiveStart&&now<=game.playerActiveEnd);
  if(game.enemyAscended&&now>=game.enemyNextAction){
    const hpFrac=game.playerHp/game.playerMax,r=Math.random();
    if(hpFrac<=.34&&game.enemyForce>=48&&dist<=7.0&&now>=game.enemySpecialCooldown)kenobiAscendantEclipse();
    else if(r<.30&&game.enemyForce>=16&&dist<=6.5&&now>=net.remoteCooldowns.q)kenobiAscendantMirror();
    else if(r<.58&&game.enemyForce>=28&&dist<=5.8&&now>=net.remoteCooldowns.e)kenobiAscendantSingularity();
    else if(r<.80&&game.enemyForce>=10&&dist<=3.6&&now>=net.remoteCooldowns.f)kenobiAscendantPerfectRuin();
    else if(dist<2.9){game.enemyGuard=true;game.enemyGuardUntil=now+520;game.enemyParryReadyUntil=now+520;}
    game.enemyNextAction=now+780+Math.random()*420;return;
  }
  // Obi-Wan reads predictability rather than one specific gesture shape. Alternating
  // side-to-side cuts, vertical sawing, repeated diagonals, loops and repeated short arcs
  // all build the same counter-read meter.
  const patternThreat=clamp(game.manualSaber.repetitionScore/.95+game.manualSaber.spinSpam/2.8+(game.manualSaber.alternationStreak||0)*.12+(game.manualSaber.repeatStreak||0)*.07+game.manualSaber.fatigue*.30,0,1);
  game.enemySpamRead=lerp(game.enemySpamRead,patternThreat,.20);
  if(playerActive&&dist<2.95&&patternThreat>.27&&now>=game.enemyParryCooldownUntil){
    game.enemyGuard=true;game.enemyGuardDir=game.attackDir;game.enemyGuardUntil=now+(game.enemySith?1120:980);game.enemyParryReadyUntil=now+(game.enemySith?980:860);game.enemyParryCooldownUntil=now+(game.enemySith?1080:1160);game.enemyBusyUntil=now+650;game.enemyNextAction=now+720;
    if(patternThreat>.42)ui.enemyState.textContent='COUNTER STANCE';
    return;
  }
  if(now<game.enemyNextAction)return;
  if(!game.guard&&!game.playerMove&&!game.manualSaber.active&&dist<3.0&&now>=game.enemySpecialCooldown&&Math.random()<(game.enemySith?.32:.20)&&enemyKnockbackCombo()){game.enemyNextAction=now+1500;return;}
  if(game.enemySith&&dist<3.3&&Math.random()<.16&&sithDrain()){game.enemyNextAction=now+1200;return;}
  if(game.guard&&dist<1.75&&Math.random()<(game.enemySith?.28:.12)&&enemyGuardBreak(now)){game.enemyNextAction=now+760;return;}
  // reactive defense / sidestep
  if(playerActive&&dist<2.4&&Math.random()<(game.enemySith?.42:.31)){
    if(Math.random()<.55){game.enemyGuard=true;game.enemyGuardDir=game.attackDir;game.enemyGuardUntil=now+520;game.enemyBusyUntil=now+360;}
    else{const d=V3A.copy(obiwan.root.position).sub(anakin.root.position).setY(0).normalize(),side=V3B.set(d.z,0,-d.x).multiplyScalar(Math.random()>.5?1:-1),dest=obiwan.root.position.clone().addScaledVector(side,.95);resolveArena(dest);anime({targets:obiwan.root.position,x:dest.x,z:dest.z,duration:190,easing:'easeOutQuad'});game.enemyBusyUntil=now+230;}
    game.enemyNextAction=now+330;return;
  }
  if(dist<2.48){const r=Math.random();if(r<(game.enemySith?.77:.72)){const first=chooseEnemyMove();if(startEnemyMove(first)&&Math.random()<(game.enemySith?.46:.26)){const follow=chooseEnemyMove(),delay=Math.max(350,first.dur-80);later(()=>{if(game.active&&!game.over&&!game.execution&&!obiwan.ragdoll.active&&anakin.root.position.distanceTo(obiwan.root.position)<2.5){game.enemyMove=null;game.enemyRecoveryEnd=0;startEnemyMove(follow);}},delay);}}else if(r<.90){game.enemyGuard=true;game.enemyGuardDir=game.attackDir;game.enemyGuardUntil=now+350+Math.random()*290;game.enemyBusyUntil=game.enemyGuardUntil;}else{const dest=obiwan.root.position.clone().addScaledVector(V3A.copy(obiwan.root.position).sub(anakin.root.position).setY(0).normalize(),-.32);resolveArena(dest);anime({targets:obiwan.root.position,x:dest.x,z:dest.z,duration:180,easing:'easeOutSine'});game.enemyBusyUntil=now+205;}}
  game.enemyNextAction=now+(game.enemySith?330:500)+Math.random()*(game.enemySith?380:620);
}

// v1.74: use the existing Anakin move engine for single-player CPU when
// the human selects Obi-Wan. Never activate this path during LAN gameplay.
function updateSoloAnakinAI(now){
  if(!soloAsObiWan()||game.paused||game.over||game.execution||game.assaultActive)return;
  if(anakin.ragdoll.active){
    if(anakin.ragdoll.phase==='down'&&game.stamina>=GROUND_ESCAPE_COST&&Math.random()<.015)requestGroundRecovery(anakin,now);
    return;
  }
  if(obiwan.ragdoll.active){
    const delta=Math.hypot(anakin.root.position.x-obiwan.root.position.x,anakin.root.position.z-obiwan.root.position.z);
    if(now>=game.soloAiNextAction&&groundFollowupAvailable(obiwan,now)&&delta<3.25&&game.force>=24){groundedSpecialFollowup(false,'x');game.soloAiNextAction=now+1200;}
    return;
  }
  const distance=anakin.root.position.distanceTo(obiwan.root.position);
  if(!game.vader&&game.dark>=100&&now>=(game.soloAiNextTransform||0)){
    becomeVader();game.soloAiNextTransform=now+3200;return;
  }
  if(game.vader&&!game.playerAscended&&ascendantRequirements(false,now).ok){beginAscendantUltimate(false);return;}
  if((typeof comboOpening==='function'&&comboOpening(anakin,now))||now<game.playerStaggerUntil||now<game.playerExhaustUntil||now<game.playerGuardBrokenUntil||game.playerMove&&now<game.playerRecoveryEnd-90)return;
  // Conserve cinematics. Most decisions remain standard saber exchanges.
  if(now<(game.soloAiNextAction||0))return;
  if(game.playerAscended){
    const finalTarget=game.enemyHealthBars===1&&game.enemyHp/game.enemyMax<=.45&&!game.enemyHealthGatePending;
    if(finalTarget&&game.force>=50&&distance<7.2)usePlayerAscendantAbility('x');
    else if(game.force>=26&&distance<5.0)usePlayerAscendantAbility(Math.random()<.56?'q':'e');
    game.soloAiNextAction=now+1350+Math.random()*450;return;
  }
  const roll=Math.random();
  if(game.vader&&game.force>=24&&distance<4.8&&roll<.08){forcePush();game.soloAiNextAction=now+1100;return;}
  if(distance<2.65){
    if(game.stamina>=34&&now>=game.cooldowns.x&&roll<.12)djemSoAssault();
    else{const opts=['left','right','top'],dir=opts[Math.floor(Math.random()*opts.length)];startPlayerMove(selectPlayerMove(dir));}
    game.soloAiNextAction=now+520+Math.random()*470;
  }else game.soloAiNextAction=now+170;
}
// ---------------------------------------------------------------------------
// Executions / duel end
// ---------------------------------------------------------------------------
function primeEndPanel(localWon,kicker,body){
  ui.endPanel.classList.remove('victory','defeat');
  if(net.role!=='spectator')ui.endPanel.classList.add(localWon?'victory':'defeat');
  ui.endKicker.textContent=kicker||'DUEL COMPLETE';
  ui.endTitle.textContent=net.role==='spectator'?'DUEL COMPLETE':(localWon?'VICTORY':'DEFEAT');
  ui.endText.textContent=body||'The duel is over.';
  if(ui.endHint){
    if(net.role==='p1'||(net.role==='offline'&&net.mode==='single')){
      ui.endHint.textContent=net.mode==='single'?'Start another round when ready.':'Host can restart the duel for both players.';
      ui.rematchBtn.disabled=false;ui.rematchBtn.textContent='REMATCH';
    }else if(net.role==='p2'){
      ui.endHint.textContent='Waiting for Player 1 to launch the rematch.';
      ui.rematchBtn.disabled=true;ui.rematchBtn.textContent='WAITING FOR HOST';
    }else{
      ui.endHint.textContent='Spectators remain synced to the next round automatically.';
      ui.rematchBtn.disabled=true;ui.rematchBtn.textContent='SPECTATING';
    }
  }
}
function showEndForWinner(winnerRole,kicker,body){
  endFinisherPacing();endCinematicCameraLock();primeEndPanel(net.role===winnerRole,kicker,duelResultBody(winnerRole));
  later(()=>ui.endPanel.classList.add('visible'),550);
}
function showEnd(win){
  endFinisherPacing();endCinematicCameraLock();const winnerRole=win?'p1':'p2';
  const kicker=game.cineVariant?game.cineVariant.toUpperCase():'DUEL COMPLETE';
  const soloReverse=soloAsObiWan(),humanWon=soloReverse?!win:win;
  const body=duelResultBody(winnerRole);
  primeEndPanel(humanWon,kicker,body);
  later(()=>ui.endPanel.classList.add('visible'),550);
  if(multiplayerActive())netSend({type:'combat_event',seq:++net.eventSeq,event:{kind:'end_screen',winnerRole,kicker,body}});
}
function beginCinematicCameraLock(source,target,preferredSide=0){
  // Reset the shot on every new attack: no previous ability offsets/tween survive.
  game._cineShotState=null;
  if(game._cineCamProxy)anime.remove(game._cineCamProxy);
  game._cineCamProxy=null;
  if(!source?.root||!target?.root)return;
  const mid=source.root.position.clone().lerp(target.root.position,.5).add(new THREE.Vector3(0,1.05,0));
  const forward=target.root.position.clone().sub(source.root.position).setY(0);if(forward.lengthSq()<1e-5)forward.set(0,0,-1);forward.normalize();
  const right=new THREE.Vector3(forward.z,0,-forward.x),rel=camera.position.clone().sub(mid),currentSide=Math.sign(rel.dot(right))||1;
  game.cineCameraLock={source,target,side:preferredSide?Math.sign(preferredSide):currentSide,origin:mid.clone(),forward:forward.clone(),right:right.clone(),followMode:'pair',actor:null};
  game.cameraRoll=0;camera.up.set(0,1,0);
}
function endCinematicCameraLock(){game.cameraRecoverUntil=typeof performance!=='undefined'?performance.now()+850:0;if(game._cineCamProxy){anime.remove(game._cineCamProxy);game._cineCamProxy=null;}game._cineShotState=null;game.cineCameraLock=null;game.cameraRoll=0;game.cameraShake=Math.min(game.cameraShake,.06);camera.up.set(0,1,0);}
function frameCineTarget(target){
  const out=target.clone();out.y=Math.max(.90,out.y);
  const lock=game.cineCameraLock;
  if(lock?.followMode==='pair'&&lock.source?.root&&lock.target?.root){
    const pair=lock.source.root.position.clone().lerp(lock.target.root.position,.5).add(new THREE.Vector3(0,1.08,0));
    const d=out.clone().sub(pair);if(d.length()>3.2)out.copy(pair).add(d.setLength(3.2));
  }
  return out;
}
function frameCinePosition(pos,target,minDist=3.9){
  const out=pos.clone(),lock=game.cineCameraLock;
  if(lock?.followMode==='pair'&&lock.source?.root&&lock.target?.root){
    const mid=lock.source.root.position.clone().lerp(lock.target.root.position,.5).add(new THREE.Vector3(0,1.05,0)),forward=lock.forward,right=lock.right,rel=out.clone().sub(mid),along=rel.dot(forward),lat=rel.dot(right),vertical=out.y-mid.y;
    const side=lock.side||1,latMag=Math.max(2.35,Math.abs(lat));
    // 180-degree rule: every authored shot stays on one consistent side of the duel axis.
    // This removes accidental side swaps, camera-through-body moves and disorienting reversals.
    out.copy(mid).addScaledVector(forward,along).addScaledVector(right,latMag*side);out.y=mid.y+vertical;
  }
  out.y=clamp(out.y,target.y+.72,target.y+5.6);
  const to=out.clone().sub(target);let d=to.length();
  const aspectBoost=camera.aspect<1.15?.65:(camera.aspect<1.45?.30:0),safeMin=minDist+aspectBoost;
  if(d<safeMin){if(d<.001)to.set(0,1,1);else to.normalize();out.copy(target).addScaledVector(to,safeMin);}
  return out;
}
// Camera director: authored poses live in a moving fighter-pair coordinate frame.
// A lunge, dash or ragdoll carries the view with the action instead of leaving
// the choreography near the edge of a static, pre-dash camera target.
function cinematicCameraAnchor(){
  const lock=game.cineCameraLock;
  if(!lock)return new THREE.Vector3();
  if(lock.followMode==='actor'&&lock.actor)return lock.actor.position.clone();
  if(lock.followMode==='escape'&&lock.actor&&lock.source?.root)return lock.source.root.position.clone().lerp(lock.actor.position,.52).add(new THREE.Vector3(0,.75,0));
  if(lock.followMode==='world')return lock.origin.clone();
  return lock.source.root.position.clone().lerp(lock.target.root.position,.5).add(new THREE.Vector3(0,1.10,0));
}
function cinematicCameraTarget(anchor,relative){
  const target=anchor.clone().add(relative),lock=game.cineCameraLock;
  if(lock?.followMode==='pair'){
    // Keep BOTH fighters around screen centre during attack choreography.
    const planar=new THREE.Vector2(target.x-anchor.x,target.z-anchor.z);
    const max=game.assaultActive?0.58:1.35;
    if(planar.length()>max){planar.setLength(max);target.x=anchor.x+planar.x;target.z=anchor.z+planar.y;}
    target.y=clamp(target.y,anchor.y-.45,anchor.y+1.0);
  }
  return target;
}
function updateCinematicCameraTracking(){
  const shot=game._cineShotState,lock=game.cineCameraLock;
  if(!shot||!lock||netRemoteClient())return;
  const a=cinematicCameraAnchor(),t=clamp(shot.proxy.t,0,1),u=t*t*(3-2*t);
  const relativePosition=shot.fromPos.clone().lerp(shot.toPos,u);
  const relativeTarget=shot.fromTarget.clone().lerp(shot.toTarget,u);
  const look=cinematicCameraTarget(a,relativeTarget);
  const pos=a.clone().add(relativePosition);
  const gap=lock.followMode==='pair'?lock.source.root.position.distanceTo(lock.target.root.position):0;
  // Pull back automatically as the fighters separate; never lose a lunging attacker.
  const minDistance=lock.followMode==='pair'?Math.max(4.5,3.7+gap*.82):3.9;
  const safe=frameCinePosition(pos,look,minDistance);
  camera.position.copy(safe);game.cineTarget.copy(look);
  const fovExtra=lock.followMode==='pair'?Math.max(0,gap-2)*1.85:0;
  camera.fov=clamp(lerp(shot.startFov,shot.endFov,u)+fovExtra,44,61);
  camera.updateProjectionMatrix();camera.up.set(0,1,0);camera.lookAt(game.cineTarget);
}
function cineShot(pos,target,duration=520,easing='easeInOutCubic'){
  const lock=game.cineCameraLock,anchor=cinematicCameraAnchor();
  const desired=frameCineTarget(target),to=frameCinePosition(pos,desired,4.15);
  if(game._cineCamProxy)anime.remove(game._cineCamProxy);
  const proxy={t:0},fromPos=camera.position.clone().sub(anchor),fromTarget=game.cineTarget.clone().sub(anchor);
  game._cineCamProxy=proxy;
  game._cineShotState={proxy,fromPos,fromTarget,toPos:to.sub(anchor),toTarget:desired.sub(anchor),startFov:camera.fov,endFov:46};
  if(!lock){game._cineShotState=null;}
  anime({targets:proxy,t:1,duration,easing,update:()=>{if(!lock){camera.position.lerpVectors(fromPos.clone().add(anchor),pos,proxy.t);game.cineTarget.lerpVectors(fromTarget.clone().add(anchor),target,proxy.t);camera.lookAt(game.cineTarget);}else updateCinematicCameraTracking();},complete:()=>{if(lock)updateCinematicCameraTracking();}});
}
function cineCut(pos,target){
  if(game._cineCamProxy)anime.remove(game._cineCamProxy);
  const desired=frameCineTarget(target),p=frameCinePosition(pos,desired,4.0),anchor=cinematicCameraAnchor(),proxy={t:1};
  game._cineCamProxy=proxy;
  game._cineShotState={proxy,fromPos:p.clone().sub(anchor),fromTarget:desired.clone().sub(anchor),toPos:p.clone().sub(anchor),toTarget:desired.clone().sub(anchor),startFov:46,endFov:46};
  if(game.cineCameraLock)updateCinematicCameraTracking();else{camera.position.copy(p);game.cineTarget.copy(desired);camera.fov=46;camera.updateProjectionMatrix();camera.up.set(0,1,0);camera.lookAt(game.cineTarget);}
}
function executionImpact(point,color=0xffe6cf,power=1.25,blood=10){
  sparkBurst(point,color,36,power); if(blood)bloodBurst(point,blood,power*.72); flashLight(point,color,26); sfx('clash',1.35); hitStop(88,.26);
}
function enforceCinematicWeaponClearance(f){
  if(!f||f.ragdoll?.active||!syncSaberVisual(f)||f.state.saberHand==='force')return;
  const arm=f.state.saberHand==='left'?f.leftArm:f.rightArm,fore=f.state.saberHand==='left'?f.leftForearm:f.rightForearm,outward=f.state.saberHand==='left'?1:-1;
  arm.rotation.x=clamp(arm.rotation.x,-1.14,.58);arm.rotation.y=clamp(arm.rotation.y,-.56,.56);arm.rotation.z=clamp(arm.rotation.z,-.96,.96);
  fore.rotation.x=clamp(fore.rotation.x,-1.18,.64);fore.rotation.y=clamp(fore.rotation.y,-.52,.52);fore.rotation.z=clamp(fore.rotation.z,-.98,.98);
  // Do not clamp saberPivot Euler angles here. Cinematic strikes aim the blade in
  // world space, and Euler clamping can twist a correctly aimed blade onto the wrong plane.
  const a=new THREE.Vector3(),b=new THREE.Vector3(),chest=worldPoint(f.markers.chest,new THREE.Vector3()),pelvis=worldPoint(f.markers.pelvis,new THREE.Vector3());saberSegment(f,a,b);
  const dc=pointSegmentDistance(a,b,chest),dp=pointSegmentDistance(a,b,pelvis),danger=Math.max(0,.35-Math.min(dc,dp));
  const hand=f.state.saberHand==='left'?f.leftHand:f.rightHand,hp=worldPoint(hand,new THREE.Vector3()),handDanger=Math.max(0,.30-hp.distanceTo(chest)),correction=clamp(danger*2.8+handDanger*2.0,0,.38);
  if(correction>0){
    arm.rotation.z=lerp(arm.rotation.z,outward*Math.max(.34,Math.abs(arm.rotation.z)),correction);
    arm.rotation.y=lerp(arm.rotation.y,outward*.10,correction*.35);
    fore.rotation.z=lerp(fore.rotation.z,outward*Math.max(.25,Math.abs(fore.rotation.z)),correction*.90);
  }
}

function resetExecutionPose(f){
  cancelAnimations(f); f.root.rotation.x=f.root.rotation.z=0; f.body.rotation.set(0,0,0); f.body.position.y=0;
  f.torsoRig.rotation.set(0,0,0); f.leftArm.rotation.set(0,0,0); f.rightArm.rotation.set(0,0,0);
  f.leftForearm.rotation.set(0,0,0); f.rightForearm.rotation.set(0,0,0); f.leftLeg.rotation.set(0,0,0); f.rightLeg.rotation.set(0,0,0);
}
function cinematicBladeAim(f,targetWorld,strength=.56){
  if(!f?.saberPivot?.parent)return;
  const parent=f.saberPivot.parent;parent.updateWorldMatrix(true,false);
  const local=parent.worldToLocal(targetWorld.clone()),dir=local.sub(f.saberPivot.position);
  if(dir.lengthSq()<1e-5)return;
  dir.normalize();
  // The blade extends along local -Y from the hilt mount.
  const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,-1,0),dir);
  f.saberPivot.quaternion.slerp(q,clamp(strength,.05,1));
}
function cinematicBladeTargetPoint(f,raw,target){
  const attacker=f.root.position,targetPos=target.root.position;
  const forward=new THREE.Vector3().subVectors(targetPos,attacker).setY(0);if(forward.lengthSq()<1e-5)forward.set(0,0,-1);forward.normalize();
  const right=new THREE.Vector3(forward.z,0,-forward.x),chest=worldPoint(target.markers.chest,new THREE.Vector3());
  // raw.z defines the lateral cutting side; raw.x defines high/low blade presentation.
  const lateral=clamp((raw.z??0)*.68,-.78,.78),vertical=clamp(-(raw.x??0)*.72,-.62,.98),depth=clamp((raw.y??0)*.14,-.10,.10);
  return chest.clone().addScaledVector(right,lateral).add(new THREE.Vector3(0,vertical,0)).addScaledVector(forward,depth);
}
function cinematicBladeRawFromCurrent(f,target){
  const tip=worldPoint(f.saber.userData.tip,new THREE.Vector3()),chest=worldPoint(target.markers.chest,new THREE.Vector3());
  const forward=new THREE.Vector3().subVectors(target.root.position,f.root.position).setY(0);if(forward.lengthSq()<1e-5)forward.set(0,0,-1);forward.normalize();
  const right=new THREE.Vector3(forward.z,0,-forward.x),d=tip.sub(chest);
  return {x:clamp(-d.y/.72,-1.34,.82),z:clamp(d.dot(right)/.68,-1.08,1.08),y:clamp(d.dot(forward)/.14,-.55,.55)};
}
function animateExecutionWeapon(f,keyframes,total=850){
  const target=f===anakin?obiwan:anakin,
        arm=f.state.saberHand==='left'?f.leftArm:f.rightArm,
        fore=f.state.saberHand==='left'?f.leftForearm:f.rightForearm,
        off=f.state.saberHand==='left'?f.rightArm:f.leftArm,
        offFore=f.state.saberHand==='left'?f.rightForearm:f.leftForearm,
        mirror=f.state.saberHand==='left'?-1:1;
  const raw=(keyframes||[
    {x:-.62,z:-.72*mirror,duration:total*.30},{x:.25,z:.55*mirror,duration:total*.28},{x:-.15,z:-.92*mirror,duration:total*.42}
  ]).map(v=>({x:clamp(v.x??0,-1.34,.82),z:clamp(v.z??0,-1.08,1.08),y:clamp(v.y??0,-.55,.55),duration:v.duration}));
  const first=raw[0],last=raw[raw.length-1],swingSide=Math.sign((last.z-first.z)*mirror)||1;
  const intensity=clamp((Math.abs(last.x-first.x)+Math.abs(last.z-first.z))*.55,.45,1.35);
  for(const node of [arm,fore,off,offFore])anime.remove(node.rotation);anime.remove(f.saberPivot.rotation);anime.remove(f.saberPivot.quaternion);anime.remove(f.body.position);anime.remove(f.head.rotation);anime.remove(f.leftLeg.rotation);anime.remove(f.rightLeg.rotation);

  // Articulated body motion provides weight; the blade path itself is independently
  // constrained through real points around the opponent so cuts remain correctly oriented.
  anime({targets:arm.rotation,keyframes:raw.map(v=>({x:clamp(v.x*.42-.10,-.74,.32),y:v.y*.18,z:clamp(v.z*.38,-.62,.62),duration:v.duration})),easing:'easeInOutSine'});
  anime({targets:fore.rotation,keyframes:raw.map(v=>({x:clamp(v.x*.63-.18,-.98,.40),y:v.y*.12,z:clamp(v.z*.48,-.72,.72),duration:v.duration})),easing:'easeInOutCubic'});
  anime({targets:off.rotation,keyframes:raw.map(v=>({x:-.18-Math.abs(v.x)*.10,y:-v.y*.08,z:clamp(-Math.sign(v.z||swingSide)*(.10+.065*Math.abs(v.z))*mirror,-.32,.32),duration:v.duration})),easing:'easeInOutSine'});
  anime({targets:offFore.rotation,keyframes:raw.map(v=>({x:-.30-Math.abs(v.x)*.065,y:0,z:clamp(Math.sign(v.z||swingSide)*.07*mirror,-.18,.18),duration:v.duration})),easing:'easeInOutSine'});

  const current=cinematicBladeRawFromCurrent(f,target),proxy={x:current.x,z:current.z,y:current.y};
  f._cineBladeProxy=proxy;
  anime({targets:proxy,keyframes:raw.map(v=>({x:v.x,z:v.z,y:v.y,duration:v.duration,easing:'easeInOutQuart'})),easing:'linear',update:()=>{
    if(f.ragdoll?.active)return;
    cinematicBladeAim(f,cinematicBladeTargetPoint(f,proxy,target),.52);
  },complete:()=>{cinematicBladeAim(f,cinematicBladeTargetPoint(f,last,target),.72);}});

  const d1=Math.max(90,total*.32),d2=Math.max(120,total*.40),d3=Math.max(90,total-d1-d2),lead=swingSide*mirror;
  anime({targets:f.body.position,keyframes:[{y:-.020*intensity,duration:d1},{y:-.050*intensity,duration:d2},{y:0,duration:d3}],easing:'easeInOutSine'});
  anime({targets:f.leftLeg.rotation,keyframes:[{x:lead>0?.14:-.08,z:-lead*.020,duration:d1},{x:lead>0?.22:-.14,z:-lead*.030,duration:d2},{x:0,z:0,duration:d3}],easing:'easeInOutSine'});
  anime({targets:f.rightLeg.rotation,keyframes:[{x:lead<0?.14:-.08,z:lead*.020,duration:d1},{x:lead<0?.22:-.14,z:lead*.030,duration:d2},{x:0,z:0,duration:d3}],easing:'easeInOutSine'});
  anime({targets:f.head.rotation,keyframes:[{x:-.02,y:swingSide*.030,duration:d1},{x:.015,y:-swingSide*.020,duration:d2},{x:0,y:0,duration:d3}],easing:'easeInOutSine'});
}

function executionVictimRecoil(f,side=1,heavy=false){
  const total=heavy?720:470,impact=heavy?130:95,recover=total-impact;
  f.reactionUntil=performance.now()+total;
  for(const node of [f.torsoRig,f.body,f.head,f.leftArm,f.rightArm,f.leftForearm,f.rightForearm,f.leftLeg,f.rightLeg])anime.remove(node.rotation);
  anime.remove(f.body.position);
  anime({targets:f.torsoRig.rotation,keyframes:[
    {x:heavy?.30:.17,y:side*(heavy?.28:.16),z:side*(heavy?.18:.10),duration:impact,easing:'easeOutQuart'},
    {x:heavy?-.10:-.05,y:-side*.07,z:-side*.045,duration:recover*.44,easing:'easeOutCubic'},
    {x:0,y:0,z:0,duration:recover*.56,easing:'easeInOutSine'}
  ]});
  anime({targets:f.body.rotation,keyframes:[{x:-.04,z:side*(heavy?.105:.055),duration:impact},{x:0,z:0,duration:recover}],easing:'easeOutCubic'});
  anime({targets:f.body.position,keyframes:[{y:heavy?-.095:-.045,duration:impact},{y:0,duration:recover}],easing:'easeOutCubic'});
  anime({targets:f.head.rotation,keyframes:[{x:heavy?.14:.08,y:-side*(heavy?.18:.10),z:side*.08,duration:impact},{x:0,y:0,z:0,duration:recover}],easing:'easeOutQuart'});
  // Arms lag behind the torso at impact, then recover separately.
  anime({targets:f.leftArm.rotation,keyframes:[{x:heavy?-.55:-.34,z:-side*(heavy?.42:.25),duration:impact+30},{x:-.12,z:0,duration:recover-30}],easing:'easeOutCubic'});
  anime({targets:f.rightArm.rotation,keyframes:[{x:heavy?-.55:-.34,z:-side*(heavy?.42:.25),duration:impact+30},{x:-.12,z:0,duration:recover-30}],easing:'easeOutCubic'});
  anime({targets:f.leftForearm.rotation,keyframes:[{x:heavy?-.72:-.46,z:-side*.16,duration:impact+45},{x:-.20,z:0,duration:recover-45}],easing:'easeOutCubic'});
  anime({targets:f.rightForearm.rotation,keyframes:[{x:heavy?-.72:-.46,z:-side*.16,duration:impact+45},{x:-.20,z:0,duration:recover-45}],easing:'easeOutCubic'});
  anime({targets:f.leftLeg.rotation,keyframes:[{x:heavy?.28:.14,z:-side*.03,duration:impact+35},{x:0,z:0,duration:recover-35}],easing:'easeOutQuad'});
  anime({targets:f.rightLeg.rotation,keyframes:[{x:heavy?-.18:-.08,z:side*.03,duration:impact+35},{x:0,z:0,duration:recover-35}],easing:'easeOutQuad'});
}
function finishExecutionFall(victim,dir,win,delay=900){
  victim.reactionUntil=performance.now()+2200;
  const away=dir.clone().setY(0);if(away.lengthSq()<.001)away.set(0,0,1);away.normalize();
  // Brief authored collapse creates readable anticipation; physics handles the actual fall.
  anime({targets:victim.torsoRig.rotation,keyframes:[{x:.22,duration:120},{x:.42,duration:180}],easing:'easeInQuad'});
  anime({targets:victim.leftLeg.rotation,x:.24,duration:260,easing:'easeInQuad'});
  anime({targets:victim.rightLeg.rotation,x:-.16,duration:260,easing:'easeInQuad'});
  anime({targets:victim.leftArm.rotation,x:-.48,z:-.20,duration:260,easing:'easeOutQuad'});
  anime({targets:victim.rightArm.rotation,x:-.48,z:.20,duration:260,easing:'easeOutQuad'});
  later(()=>{
    victim.root.position.y=0;
    beginRagdoll(victim,new THREE.Vector3(away.x*1.65,1.15,away.z*1.65),{recoverDelay:99999,shake:.24,downY:-.82,allowExecution:true,strictLine:true,lineDir:away,backFall:true});
  },230);
  later(()=>{const mid=victim.root.position.clone().add(new THREE.Vector3(0,.72,0));const right=new THREE.Vector3(away.z,0,-away.x);const p=mid.clone().addScaledVector(right,3.8).addScaledVector(away,-2.0).add(new THREE.Vector3(0,2.35,0));cineShot(p,mid,680,'easeInOutCubic');},300);
  later(()=>showEnd(win),delay);
}


function beginAnakinExecution(){
  game.cineVariant='ANAKIN — CHOSEN ONE EXECUTION';
  toast('CHOSEN ONE EXECUTION','#ffd8bd','NO MERCY');
  const to=V3A.copy(obiwan.root.position).sub(anakin.root.position).setY(0).normalize(),right=V3B.set(to.z,0,-to.x);
  const startMid=anakin.root.position.clone().lerp(obiwan.root.position,.5).add(new THREE.Vector3(0,1.2,0));
  // Shot 1: low tracking approach.
  cineCut(anakin.root.position.clone().addScaledVector(right,4.0).add(new THREE.Vector3(0,1.20,2.2)),startMid);
  const close=obiwan.root.position.clone().addScaledVector(to,-1.02); resolveArena(close);
  anime({targets:anakin.root.position,x:close.x,z:close.z,duration:520,easing:'easeOutCubic'});
  anime({targets:anakin.torsoRig.rotation,keyframes:[{x:-.12,y:-.18,duration:220},{x:.06,y:.08,duration:300}],easing:'easeInOutQuad'});
  // Saber bind and shoulder shove.
  later(()=>{
    const lock=obiwan.root.position.clone().lerp(anakin.root.position,.5).add(new THREE.Vector3(0,1.52,0));
    cineShot(lock.clone().addScaledVector(right,-2.15).add(new THREE.Vector3(0,.55,1.55)),lock,380);
    animateExecutionWeapon(anakin,[{x:-.35,z:-.32,duration:170},{x:-.72,z:.12,duration:240}],410);
    animateExecutionWeapon(obiwan,[{x:-.42,z:.30,duration:180},{x:-.72,z:-.10,duration:230}],410);
  },430);
  later(()=>{const pt=anakin.root.position.clone().lerp(obiwan.root.position,.5).add(new THREE.Vector3(0,1.5,0));sparkBurst(pt,0xe8fbff,28,1.0);sfx('clash',1.15);hitStop(75,.20);},650);
  later(()=>{
    // Physical off-hand shove into a stagger.
    const off=anakin.state.saberHand==='right'?anakin.leftArm:anakin.rightArm,offFore=anakin.state.saberHand==='right'?anakin.leftForearm:anakin.rightForearm;
    anime({targets:off.rotation,keyframes:[{x:-.50,z:.18,duration:110},{x:.08,z:-.12,duration:140},{x:-.12,z:0,duration:160}],easing:'easeOutQuart'});
    anime({targets:offFore.rotation,keyframes:[{x:-.65,duration:110},{x:.20,duration:140},{x:-.15,duration:160}],easing:'easeOutQuart'});
    executionVictimRecoil(obiwan,1,true);obiwan.root.position.addScaledVector(to,.28);
  },770);
  // Shot 2: reverse cut across frame.
  later(()=>{
    const chest=worldPoint(obiwan.markers.chest,new THREE.Vector3());cineShot(chest.clone().addScaledVector(right,2.65).add(new THREE.Vector3(0,.32,1.75)),chest,320,'easeOutQuad');
    animateExecutionWeapon(anakin,[{x:-1.05,z:-1.02,duration:180},{x:.28,z:.96,duration:280}],460);
    anime({targets:anakin.torsoRig.rotation,keyframes:[{y:-.38,z:-.12,duration:180},{y:.34,z:.10,duration:280}],easing:'easeInOutQuart'});
  },1110);
  later(()=>{const pt=worldPoint(obiwan.markers.chest,new THREE.Vector3());executionImpact(pt,0xfff2e8,1.25,12);executionVictimRecoil(obiwan,-1,false);},1450);
  later(()=>{const focus=worldPoint(obiwan.markers.head,new THREE.Vector3()).add(new THREE.Vector3(0,-.10,0));cineShot(focus.clone().addScaledVector(right,-1.85).addScaledVector(to,-.55).add(new THREE.Vector3(0,.18,0)),focus,230,'easeOutQuad');},1545);
  // Shot 3: spin into overhead finisher.
  later(()=>{
    const mid=anakin.root.position.clone().lerp(obiwan.root.position,.5);mid.y=1.35;cineShot(mid.clone().addScaledVector(right,-3.0).add(new THREE.Vector3(0,1.05,2.8)),mid,430);
    anime({targets:anakin.body.rotation,keyframes:[{y:Math.PI*.55,duration:280},{y:Math.PI*1.35,duration:380},{y:Math.PI*2,duration:300}],easing:'easeInOutSine',complete:()=>{anakin.body.rotation.y=0;faceTarget(anakin,obiwan,1);}});
    animateExecutionWeapon(anakin,[{x:-.42,z:.80,duration:330},{x:-1.28,z:-.15,duration:310},{x:.74,z:.08,duration:320}],960);
    anime({targets:anakin.torsoRig.rotation,keyframes:[{x:-.18,duration:420},{x:.34,duration:300},{x:.06,duration:240}],easing:'easeInOutQuart'});
  },1740);
  later(()=>{const pt=worldPoint(obiwan.markers.chest,new THREE.Vector3()).add(new THREE.Vector3(0,.13,0));executionImpact(pt,0xffd7bd,1.55,18);executionVictimRecoil(obiwan,1,true);},2450);
  later(()=>{const focus=anakin.root.position.clone().lerp(obiwan.root.position,.58).add(new THREE.Vector3(0,.85,0));cineShot(focus.clone().addScaledVector(right,1.8).addScaledVector(to,-1.0).add(new THREE.Vector3(0,2.45,0)),focus,260,'easeOutCubic');},2505);
  later(()=>{forceShockwave(obiwan.root.position.clone().add(new THREE.Vector3(0,.75,0)),0xffc58e,.75);finishExecutionFall(obiwan,to,true,1180);},2580);
}

function beginVaderExecution(){
  game.cineVariant='DARTH VADER — DARK LORD EXECUTION';
  toast('DARK LORD EXECUTION','#ff4d53','INEVITABLE');
  const to=V3A.copy(obiwan.root.position).sub(anakin.root.position).setY(0);if(to.lengthSq()<.001)to.set(0,0,-1);to.normalize();
  const right=V3B.set(to.z,0,-to.x),focus=anakin.root.position.clone().lerp(obiwan.root.position,.5).add(new THREE.Vector3(0,1.28,0));
  const off=anakin.state.saberHand==='right'?anakin.leftArm:anakin.rightArm,offFore=anakin.state.saberHand==='right'?anakin.leftForearm:anakin.rightForearm;
  // Shot 1 — calm approach and controlled Force restraint.
  cineCut(focus.clone().addScaledVector(right,-3.8).addScaledVector(to,-2.6).add(new THREE.Vector3(0,1.05,0)),focus);
  const stand=obiwan.root.position.clone().addScaledVector(to,-1.28);resolveArena(stand,.54);anime({targets:anakin.root.position,x:stand.x,z:stand.z,duration:620,easing:'easeInOutQuad'});
  anime({targets:off.rotation,keyframes:[{x:-.24,duration:160},{x:-1.02,z:.06,duration:330}],easing:'easeOutQuart'});anime({targets:offFore.rotation,x:-.22,duration:460,easing:'easeOutQuart'});
  later(()=>{
    const neck=worldPoint(obiwan.markers.head,new THREE.Vector3()).add(new THREE.Vector3(0,-.12,0));forceRing(neck,0xff3345);sfx('force',1.25);
    anime({targets:obiwan.root.position,y:.36,duration:390,easing:'easeOutCubic'});
    anime({targets:obiwan.leftArm.rotation,x:-.96,z:-.44,duration:320,easing:'easeOutCubic'});anime({targets:obiwan.rightArm.rotation,x:-.96,z:.44,duration:320,easing:'easeOutCubic'});
    anime({targets:obiwan.leftForearm.rotation,x:-1.12,duration:320,easing:'easeOutCubic'});anime({targets:obiwan.rightForearm.rotation,x:-1.12,duration:320,easing:'easeOutCubic'});
    cineShot(focus.clone().addScaledVector(right,3.3).add(new THREE.Vector3(0,1.55,2.2)),focus,430);
  },520);
  later(()=>{const mask=anakin.root.position.clone().add(new THREE.Vector3(0,1.58,0));cineShot(mask.clone().addScaledVector(right,-1.72).addScaledVector(to,-.48).add(new THREE.Vector3(0,.10,0)),mask,250,'easeOutQuad');},900);
  // Shot 2 — release onto one knee, then one clean diagonal cut.
  later(()=>{
    anime({targets:obiwan.root.position,y:0,duration:210,easing:'easeInQuad'});anime({targets:obiwan.body.position,y:-.10,duration:220,easing:'easeOutQuad'});
    anime({targets:obiwan.leftArm.rotation,x:-.35,z:-.12,duration:240});anime({targets:obiwan.rightArm.rotation,x:-.35,z:.12,duration:240});
    cineShot(anakin.root.position.clone().addScaledVector(right,-3.0).addScaledVector(to,.25).add(new THREE.Vector3(0,1.55,0)),focus,380);
    animateExecutionWeapon(anakin,[{x:-.78,z:-.62,duration:230},{x:.32,z:.72,duration:330}],560);
    anime({targets:anakin.torsoRig.rotation,keyframes:[{y:-.18,duration:230},{y:.22,duration:330}],easing:'easeInOutCubic'});
  },1160);
  later(()=>{const pt=worldPoint(obiwan.markers.chest,new THREE.Vector3());executionImpact(pt,0xff705f,1.55,16);executionVictimRecoil(obiwan,-1,true);anime({targets:obiwan.torsoRig.rotation,keyframes:[{y:-.20,z:-.12,duration:110},{y:0,z:0,duration:300}],easing:'easeOutQuad'});},1580);
  later(()=>{const focus=worldPoint(obiwan.markers.chest,new THREE.Vector3());cineShot(focus.clone().addScaledVector(right,1.75).addScaledVector(to,-.85).add(new THREE.Vector3(0,.28,0)),focus,230,'easeOutQuad');},1730);
  // Shot 3 — short backhand, no full-body spin.
  later(()=>{
    cineShot(focus.clone().addScaledVector(right,2.9).addScaledVector(to,-1.2).add(new THREE.Vector3(0,1.9,0)),focus,380);
    animateExecutionWeapon(anakin,[{x:-.28,z:.62,duration:170},{x:.38,z:-.66,duration:300}],470);
    anime({targets:anakin.torsoRig.rotation,keyframes:[{y:.16,duration:170},{y:-.18,duration:300}],easing:'easeInOutCubic'});
  },2020);
  later(()=>{const pt=worldPoint(obiwan.markers.chest,new THREE.Vector3()).add(new THREE.Vector3(0,.08,0));executionImpact(pt,0xff8a72,1.65,18);executionVictimRecoil(obiwan,1,true);},2370);
  later(()=>{const focus=anakin.root.position.clone().add(new THREE.Vector3(0,1.34,0));cineShot(focus.clone().addScaledVector(right,-2.15).addScaledVector(to,-1.15).add(new THREE.Vector3(0,.38,0)),focus,260,'easeInOutCubic');},2580);
  // Shot 4 — Vader simply extends the Force hand and throws Obi-Wan straight away.
  later(()=>{
    anime({targets:off.rotation,x:-1.10,z:.02,duration:230,easing:'easeOutQuart'});anime({targets:offFore.rotation,x:-.16,duration:230,easing:'easeOutQuart'});
    const pt=obiwan.root.position.clone().add(new THREE.Vector3(0,.85,0));forceShockwave(pt,0xff3040,1.0);sfx('force',1.5);
    obiwan.root.position.y=0;beginRagdoll(obiwan,new THREE.Vector3(to.x*4.4,2.25,to.z*4.4),{recoverDelay:99999,shake:.34,downY:-.82,allowExecution:true});
    const wide=anakin.root.position.clone().lerp(obiwan.root.position,.55).add(new THREE.Vector3(0,.85,0));cineShot(wide.clone().addScaledVector(right,-4.6).addScaledVector(to,-2.0).add(new THREE.Vector3(0,3.7,0)),wide,720);
  },2740);
  later(()=>showEnd(true),4050);
}

// v1.92: Character identity, not seat or transformation state, selects the
// special Mustafar ending. Both LAN seat assignments use the same cinematic.
function mustafarFinaleActors(winningSlot){
  const winner=winningSlot==='player'?anakin:obiwan,loser=winningSlot==='player'?obiwan:anakin;
  return winner.cfg?.name==='Obi-Wan'&&loser.cfg?.name==='Anakin'?{winner,loser}:null;
}

// v1.91 — Obi-Wan's Mustafar-bank finale: lightweight sustained flames, separate
// from the short-lived FX pool. Reconstructed from host snapshots on LAN.
const lavaFinaleFx={group:null,sprites:[],smoke:[],embers:[],texture:null,smokeTexture:null,light:null};
function ensureLavaFinaleFx(){
  if(lavaFinaleFx.group)return;
  if(!lavaFinaleFx.texture){
    lavaFinaleFx.texture=canvasTexture(64,96,(ctx,w,h)=>{
      const g=ctx.createRadialGradient(w*.50,h*.69,2,w*.50,h*.55,w*.61);
      g.addColorStop(0,'rgba(255,245,185,.99)');g.addColorStop(.21,'rgba(255,174,44,.94)');
      g.addColorStop(.47,'rgba(252,74,10,.76)');g.addColorStop(.72,'rgba(133,23,6,.36)');
      g.addColorStop(1,'rgba(50,6,5,0)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    });
    lavaFinaleFx.smokeTexture=canvasTexture(64,64,(ctx,w,h)=>{
      const g=ctx.createRadialGradient(32,34,3,32,32,31);
      g.addColorStop(0,'rgba(65,54,51,.67)');g.addColorStop(.5,'rgba(45,38,39,.39)');
      g.addColorStop(1,'rgba(30,24,26,0)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    });
  }
  const group=new THREE.Group();world.add(group);group.visible=false;
  // More than one flame at the pelvis: 18 distributed across the body's
  // remaining visible segments. Fixed materials/sprites avoid an FX pool leak.
  for(let i=0;i<18;i++){
    const mat=new THREE.SpriteMaterial({map:lavaFinaleFx.texture,color:i%4===0?0xffd070:(i%3===0?0xff862d:0xff581c),transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:true,toneMapped:false});
    const sprite=new THREE.Sprite(mat);sprite.center.set(.5,.18);sprite.scale.set(.3,.6,1);group.add(sprite);lavaFinaleFx.sprites.push(sprite);
  }
  for(let i=0;i<4;i++){
    const mat=new THREE.SpriteMaterial({map:lavaFinaleFx.smokeTexture,color:0x71645f,transparent:true,opacity:0,depthWrite:false,depthTest:true,toneMapped:false});
    const sprite=new THREE.Sprite(mat);sprite.scale.set(.6,.8,1);group.add(sprite);lavaFinaleFx.smoke.push(sprite);
  }
  for(let i=0;i<6;i++){
    const mat=new THREE.SpriteMaterial({map:lavaFinaleFx.texture,color:0xffbe61,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:true,toneMapped:false});
    const sprite=new THREE.Sprite(mat);sprite.center.set(.5,.5);sprite.scale.set(.09,.13,1);group.add(sprite);lavaFinaleFx.embers.push(sprite);
  }
  lavaFinaleFx.light=new THREE.PointLight(0xff6c1d,0,3.2,2);group.add(lavaFinaleFx.light);
  lavaFinaleFx.group=group;
}
function clearLavaFinaleFx(){
  if(lavaFinaleFx.group){lavaFinaleFx.group.parent?.remove(lavaFinaleFx.group);
    for(const sprite of [...lavaFinaleFx.sprites,...lavaFinaleFx.smoke,...lavaFinaleFx.embers])sprite.material.dispose();
    lavaFinaleFx.light?.dispose?.();
  }
  lavaFinaleFx.group=null;lavaFinaleFx.light=null;lavaFinaleFx.sprites.length=0;lavaFinaleFx.smoke.length=0;lavaFinaleFx.embers.length=0;
  game.lavaFinaleActive=false;game.lavaBurnAt=0;game.lavaFinaleVictimSide='player';
}
function updateLavaFinaleFx(now){
  if(!game.lavaFinaleActive||!game.lavaBurnAt){if(lavaFinaleFx.group)lavaFinaleFx.group.visible=false;return;}
  ensureLavaFinaleFx();const group=lavaFinaleFx.group;
  const victim=game.lavaFinaleVictimSide==='enemy'?obiwan:anakin;
  group.visible=!!victim.root.visible;if(!group.visible)return;
  const elapsed=Math.max(0,now-game.lavaBurnAt),pelvis=worldPoint(victim.markers.pelvis,new THREE.Vector3()),chest=worldPoint(victim.markers.chest,new THREE.Vector3()),head=worldPoint(victim.markers.head,new THREE.Vector3());
  // Both the character and fire move together throughout the back-to-front
  // roll. Lower torso catches first, then the upper body and head ignite.
  const bodyAxis=head.clone().sub(pelvis),across=new THREE.Vector3(bodyAxis.z,0,-bodyAxis.x);
  if(across.lengthSq()<.001)across.set(Math.cos(victim.root.rotation.y),0,-Math.sin(victim.root.rotation.y));across.normalize();
  const flameMix=[.03,.20,.38,.58,.76,.96];
  for(let i=0;i<lavaFinaleFx.sprites.length;i++){
    const spr=lavaFinaleFx.sprites[i],section=i%6,lane=Math.floor(i/6)-1;
    const spread=smooth(clamp((elapsed-(section*340+Math.abs(lane)*190))/2280,0,1));
    const base=pelvis.clone().lerp(head,flameMix[section]);
    const wave=Math.sin(now*.009+i*2.17),drift=Math.sin(now*.0028+i*2.41)*.10;
    spr.position.copy(base).addScaledVector(across,lane*.22+drift).add(new THREE.Vector3(0,.03+Math.abs(wave)*.10,0));
    const pulse=.88+.12*Math.sin(now*.0105+i*1.87);
    spr.scale.set((.38+(i%3)*.06)*pulse,(.66+(i%4)*.16)*(.45+.55*spread)*pulse,1);
    spr.material.opacity=spread*(.56+.16*wave);
  }
  const full=smooth(clamp((elapsed-1300)/2900,0,1));
  for(let i=0;i<lavaFinaleFx.smoke.length;i++){
    const spr=lavaFinaleFx.smoke[i],drift=Math.sin(now*.0018+i*2.2);
    spr.position.copy(pelvis).lerp(head,(i+.5)/5).add(new THREE.Vector3(drift*.24,.36+(elapsed*.00016+i*.27)%1.15,Math.cos(now*.002+i)*.19));
    spr.scale.set(.62+i*.18, .86+i*.24,1);spr.material.opacity=full*(.14+.045*Math.sin(now*.003+i));
  }
  for(let i=0;i<lavaFinaleFx.embers.length;i++){
    const spr=lavaFinaleFx.embers[i],progress=((elapsed*.00045+i*.1667)%1),phase=now*.002+i*2.4;
    spr.position.copy(chest).add(new THREE.Vector3(Math.cos(phase)*(.17+progress*.48),progress*1.15,Math.sin(phase)*(.14+progress*.38)));
    spr.material.opacity=full*(1-progress)*.64;
  }
  lavaFinaleFx.light.position.copy(chest).add(new THREE.Vector3(0,.25,0));
  lavaFinaleFx.light.intensity=2.0*full*(.91+.09*Math.sin(now*.014));
}
function broadcastLavaFinaleCut(part,point){
  if(multiplayerActive())netSend({type:'combat_event',seq:++net.eventSeq,event:{kind:'lava_finale_cut',part,point:[point.x,point.y,point.z],victimSide:game.lavaFinaleVictimSide||'player'}});
}
function remoteLavaFinaleCut(part,coords,victimSide='player'){
  if(!['leftArm','leftLeg','rightLeg'].includes(part))return;
  const victim=victimSide==='enemy'?obiwan:anakin;
  const limb=victim[part];if(!limb)return;
  const point=Array.isArray(coords)&&coords.length===3&&coords.every(Number.isFinite)?new THREE.Vector3(...coords):worldPoint(victim.markers[part],new THREE.Vector3());
  // A snapshot may already have hidden this limb. Clone it visibly without
  // changing authoritative damage state or duplicating any combat damage.
  const old=limb.visible;limb.visible=true;cloneDetached(limb,point);limb.visible=old;
  sparkBurst(point,0xffd4aa,15,.65);sfx('clash',.7);
}
function lavaFinaleCut(part){
  const f=game.lavaFinaleVictimSide==='enemy'?obiwan:anakin;if(!f.state.limbs[part])return;
  const point=worldPoint(f.markers[part],new THREE.Vector3());
  broadcastLavaFinaleCut(part,point);severLimb(f,part,point);
  sparkBurst(point,0xffe8bf,20,.75);sfx('clash',.9);
}
// Continuous eased arc: starts/ends with a planted foot, but keeps nearly
// uniform horizontal momentum during flight. Unlike four independently eased
// keyframes, it has no interior pauses or sudden velocity discontinuities.
function mustafarFlightDistance(time){
  const t=clamp(time,0,1),launch=.10,brake=.11,total=1-(launch+brake)*.5;
  if(t<launch){const u=t/launch;return launch*(u*u*u-.5*u*u*u*u)/total;}
  if(t>1-brake){const u=(1-t)/brake;return 1-brake*(u*u*u-.5*u*u*u*u)/total;}
  return (launch*.5+t-launch)/total;
}
function mustafarLeapAt(start,controlA,controlB,end,t){
  const s=mustafarFlightDistance(t),inv=1-s;
  const pos=start.clone().multiplyScalar(inv*inv*inv);
  pos.addScaledVector(controlA,3*inv*inv*s);
  pos.addScaledVector(controlB,3*inv*s*s);
  pos.addScaledVector(end,s*s*s);
  pos.y=4*1.48*s*(1-s)+end.y*s;
  return pos;
}
function beginMustafarBankExecution(winnerFighter,defeatedFighter,victimSide){
  // Local aliases let the authored choreography work for either LAN seat.
  const obiwan=winnerFighter,anakin=defeatedFighter;
  game.lavaFinaleVictimSide=victimSide==='enemy'?'enemy':'player';
  game.cineVariant='THE HIGH GROUND — MUSTAFAR FINALE';
  // This is the pre-armour Mustafar encounter: if Anakin had entered the
  // playable Vader form, use his original character rig for the finale.
  // The appearance change is replicated through the existing fighter state.
  // A transformed combatant returns to the original film-era appearance for
  // this specific cinematic, independent of which multiplayer seat they used.
  for(const fighter of [obiwan,anakin]){
    fighter.vader.visible=false;fighter.sith.visible=false;fighter.hair.visible=true;
    fighter.torso.material=fighter.robe;fighter.skirt.material=fighter.robe2;
    setBladeColor(fighter.saber,fighter.cfg.saber);
  }
  if(game.lavaFinaleVictimSide==='enemy'){game.enemySith=false;game.enemyAscended=false;game.vader=false;game.playerAscended=false;}
  else{game.vader=false;game.playerAscended=false;game.enemySith=false;game.enemyAscended=false;}
  document.body.classList.remove('vader-mode','enemy-sith','player-ascendant','enemy-ascendant');
  game.lavaFinaleActive=true;game.lavaBurnAt=0;
  beginFinisherPacing(1);
  forceEndRagdoll(anakin);forceEndRagdoll(obiwan);
  resetExecutionPose(anakin);resetExecutionPose(obiwan);
  const radial=anakin.root.position.clone().add(obiwan.root.position).multiplyScalar(.5).setY(0);
  if(radial.lengthSq()<.05)radial.set(.85,0,.53);radial.normalize();
  const sideways=new THREE.Vector3(radial.z,0,-radial.x);
  const edge=Math.min(ARENA_RADIUS-.55,5.52);
  const at=(r,side=0,y=0)=>new THREE.Vector3(radial.x*r+sideways.x*side,y,radial.z*r+sideways.z*side);
  // A ~3.8m run-up and a sweeping lateral arc. The airborne character never
  // passes through Obi-Wan's 1.06m combined collision envelope. The closest
  // strike positions remain inside plausible lightsaber reach (~1.50–1.75m).
  const obiStaging=at(edge-1.10,.24),anakinStaging=at(edge-4.55,-1.10);
  const launchControl=at(edge-3.22,0.0,0),flightControl=at(edge-1.82,2.50,0),landing=at(edge-.52,2.05,.04);
  const view=(r,side,height)=>at(r,side,height);
  const focus=at(edge-1.95,0,1.35);
  cineCut(view(edge-2.65,5.2,3.0),focus);
  cinematicCue('THE HIGH GROUND','', '#f6c795',1500);
  // First crane shot: establish the lava bank and both fighters, then settle
  // into a profile that shows the jump rather than hiding it behind the camera.
  anime({targets:obiwan.root.position,x:obiStaging.x,z:obiStaging.z,y:.18,duration:680,easing:'easeInOutQuart'});
  anime({targets:anakin.root.position,x:anakinStaging.x,z:anakinStaging.z,y:0,duration:680,easing:'easeInOutQuart'});
  later(()=>{
    faceTarget(anakin,obiwan,1);faceTarget(obiwan,anakin,1);
    cineShot(view(edge-2.7,-4.8,2.18),at(edge-2.35,0,1.30),550);
    anime({targets:obiwan.leftArm.rotation,x:-.15,z:-.14,duration:450,easing:'easeOutCubic'});
    animateExecutionWeapon(obiwan,[{x:-.34,z:.16,duration:210},{x:-.98,z:.20,duration:410}],620);
  },700);
  later(()=>{
    const a=worldPoint(anakin.markers.head,new THREE.Vector3()),b=worldPoint(obiwan.markers.head,new THREE.Vector3());
    cineShot(a.clone().lerp(b,.50).addScaledVector(sideways,3.6).add(new THREE.Vector3(0,.25,0)),a.clone().lerp(b,.5),470);
    anime({targets:anakin.torsoRig.rotation,x:-.35,duration:430,easing:'easeInQuart'});
    anime({targets:anakin.leftLeg.rotation,x:-.72,duration:400});anime({targets:anakin.rightLeg.rotation,x:.38,duration:400});
  },1530);
  // Anakin vaults past Obi-Wan's right shoulder. A single clock drives
  // position AND posture: anticipation → leg tuck → airborne extension →
  // controlled landing. No eased waypoint can interrupt his forward momentum.
  later(()=>{
    const flightStart=anakin.root.position.clone(),startYaw=anakin.root.rotation.y;
    const pose={bodyX:anakin.body.rotation.x,bodyZ:anakin.body.rotation.z,
      leftArm:anakin.leftArm.rotation.x,rightArm:anakin.rightArm.rotation.x,
      leftLeg:anakin.leftLeg.rotation.x,rightLeg:anakin.rightLeg.rotation.x};
    const flight={t:0};game.mustafarLeapProxy=flight;
    cineShot(view(edge-2.28,-4.65,2.5),at(edge-1.48,0,1.70),690);
    anime({targets:flight,t:1,duration:2870,easing:'linear',update:()=>{
      if(game.mustafarLeapProxy!==flight)return;
      const t=clamp(flight.t,0,1);
      const p=mustafarLeapAt(flightStart,launchControl,flightControl,landing,t);
      anakin.root.position.copy(p);
      const takeoff=smooth01(t/.18),tuck=smooth01(t/.32)*(1-smooth01((t-.48)/.43));
      const extend=smooth01((t-.65)/.34),settle=1-smooth01((t-.81)/.19);
      // The jump direction is its path tangent, not a suddenly snapped yaw.
      const next=mustafarLeapAt(flightStart,launchControl,flightControl,landing,Math.min(1,t+.008));
      const prev=mustafarLeapAt(flightStart,launchControl,flightControl,landing,Math.max(0,t-.008));
      const heading=Math.atan2(next.x-prev.x,next.z-prev.z);
      anakin.root.rotation.y=startYaw+shortestAngle(startYaw,heading)*smooth01(t/.28);
      anakin.body.rotation.x=(lerp(pose.bodyX,-.28,takeoff)-.26*tuck+.36*extend)*settle;
      anakin.body.rotation.z=(lerp(pose.bodyZ,.06,takeoff)+.13*Math.sin(Math.PI*t))*settle;
      anakin.leftLeg.rotation.x=lerp(lerp(pose.leftLeg,-1.00,tuck),.20,extend);
      anakin.rightLeg.rotation.x=lerp(lerp(pose.rightLeg,.76,tuck),-.18,extend);
      anakin.leftArm.rotation.x=lerp(lerp(pose.leftArm,-1.03,takeoff),-.38,extend);
      anakin.rightArm.rotation.x=lerp(lerp(pose.rightArm,-1.27,takeoff),-.46,extend);
    },complete:()=>{if(game.mustafarLeapProxy===flight)game.mustafarLeapProxy=null;}});
    sfx('force',1.05);
  },2200);
  // Three deliberately separated cuts during the jump. Once a limb has been
  // removed it is NEVER duplicated by subsequent beats or snapshots.
  later(()=>{
    cineShot(view(edge-1.85,3.85,2.95),at(edge-.95,0,1.95),350);
    animateExecutionWeapon(obiwan,[{x:-1.28,z:.72,duration:240},{x:.38,z:-.94,duration:470}],710);
    anime({targets:obiwan.torsoRig.rotation,keyframes:[{y:-.30,duration:250},{y:.34,duration:430},{y:0,duration:280}],easing:'easeInOutQuart'});
  },2820);
  later(()=>{lavaFinaleCut('leftArm');game.cameraShake=Math.max(game.cameraShake,.16);},3390);
  later(()=>{
    animateExecutionWeapon(obiwan,[{x:-.82,z:-.82,duration:170},{x:.47,z:.88,duration:430}],600);
    cineShot(view(edge-1.0,-3.75,2.05),at(edge-.62,0,1.35),460);
  },3530);
  later(()=>lavaFinaleCut('rightLeg'),3970);
  later(()=>{animateExecutionWeapon(obiwan,[{x:-.92,z:.48,duration:180},{x:.55,z:-.73,duration:360}],540);},4130);
  later(()=>lavaFinaleCut('leftLeg'),4530);
  // Hold on the end of the fall. Begin a single permanent execution ragdoll,
  // rather than flipping between authored and simulated heights repeatedly.
  later(()=>{
    if(game.mustafarLeapProxy){anime.remove(game.mustafarLeapProxy);game.mustafarLeapProxy=null;}
    anime.remove(anakin.body.rotation);
    anakin.root.position.copy(landing);anakin.root.position.y=.04;
    anakin.body.rotation.set(0,0,0);
    beginRagdoll(anakin,new THREE.Vector3(radial.x*.32,.28,radial.z*.32),{recoverDelay:99999,shake:.19,downY:-.71,allowExecution:true,strictLine:true,lineDir:radial,backFall:true});
    cineShot(view(edge-1.2,4.45,3.15),at(edge-.50,0,.85),920);
  },5190);
  later(()=>{
    cineShot(view(edge-1.05,-3.8,1.75),at(edge-.60,.55,.69),960);
    cinematicCue('ASHES OF MUSTAFAR','', '#ff8f49',1350);
  },6630);
  // Hold a recognisable back-down landing before the deliberate two-second
  // turn over the shoulder and onto the stomach. Never play a get-up.
  later(()=>{
    const r=anakin.ragdoll;
    if(!r.active||!r.pivot)return;
    r.mustafarRollAt=performance.now();r.mustafarRollY=anakin.root.position.y;
    r.mustafarRollFrom=r.pivot.quaternion.clone();
    r.mustafarRollTo=r.mustafarRollFrom.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI));
    r.mustafarTorsoZ=anakin.torsoRig.rotation.z;r.mustafarHeadZ=anakin.head.rotation.z;r.mustafarRightArmX=anakin.rightArm.rotation.x;
    r.recoverAt=Infinity;
    cineShot(view(edge-1.15,3.75,1.80),at(edge-.45,1.0,.46),1300);
  },7040);
  // The bank ignites while Anakin is rolling over, and flames climb from his
  // waist to his head over the following three-to-four seconds.
  later(()=>{
    game.lavaBurnAt=performance.now();ensureLavaFinaleFx();
    const p=worldPoint(anakin.markers.pelvis,new THREE.Vector3());
    sparkBurst(p,0xff952b,22,.70);sfx('force',.48);
  },8380);
  later(()=>{
    cineShot(view(edge-2.65,5.30,3.90),at(edge-1.2,.60,.84),1150);
    anime({targets:obiwan.head.rotation,x:.20,y:-.08,duration:900,easing:'easeInOutSine'});
    anime({targets:obiwan.torsoRig.rotation,y:-.12,duration:840,easing:'easeInOutSine'});
  },9200);
  later(()=>{
    // Let Obi-Wan look back once, then TURN before walking. Animated strides
    // prevent his previous rigid sliding movement across the lava bank.
    const away=at(edge-2.82,-1.70,.02),direction=away.clone().sub(obiwan.root.position).setY(0);
    const desiredYaw=Math.atan2(direction.x,direction.z);
    anime({targets:obiwan.root.rotation,y:obiwan.root.rotation.y+shortestAngle(obiwan.root.rotation.y,desiredYaw),duration:540,easing:'easeInOutSine'});
    later(()=>{
      anime({targets:obiwan.root.position,x:away.x,z:away.z,y:0,duration:2360,easing:'easeInOutSine'});
      anime({targets:obiwan.leftLeg.rotation,keyframes:[{x:.29,duration:300},{x:-.30,duration:450},{x:.30,duration:450},{x:-.26,duration:440},{x:.20,duration:400},{x:0,duration:320}],easing:'easeInOutSine'});
      anime({targets:obiwan.rightLeg.rotation,keyframes:[{x:-.29,duration:300},{x:.30,duration:450},{x:-.30,duration:450},{x:.26,duration:440},{x:-.20,duration:400},{x:0,duration:320}],easing:'easeInOutSine'});
      anime({targets:obiwan.leftArm.rotation,x:-.08,z:-.05,duration:550,easing:'easeInOutSine'});
    },560);
    cineShot(view(edge-2.15,-5.10,3.55),at(edge-1.35,.40,.88),2310);
  },10100);
  // Keep both the prone victim and Obi-Wan in shot after the flames reach
  // full-body coverage. Both sides see the same final frames on LAN.
  later(()=>cineShot(view(edge-2.8,5.25,4.4),at(edge-1.2,.30,.85),1080),13700);
  later(()=>showEnd(game.lavaFinaleVictimSide==='enemy'),15500);
}

function beginObiWanExecution(){
  game.cineVariant='OBI-WAN — MASTER EXECUTION';
  toast('MASTER EXECUTION','#c8ecff','SORESU COUNTER');
  const to=V3A.copy(anakin.root.position).sub(obiwan.root.position).setY(0).normalize(),right=V3B.set(to.z,0,-to.x),mid=anakin.root.position.clone().lerp(obiwan.root.position,.5).add(new THREE.Vector3(0,1.28,0));
  cineCut(mid.clone().addScaledVector(right,-3.8).add(new THREE.Vector3(0,.7,2.8)),mid);
  // Beat 1: tight defensive bind.
  anime({targets:obiwan.root.position,x:anakin.root.position.x-to.x*1.05,z:anakin.root.position.z-to.z*1.05,duration:440,easing:'easeOutQuad'});
  later(()=>{animateExecutionWeapon(obiwan,[{x:-.65,z:.55,duration:220},{x:-.25,z:-.30,duration:250}],470);animateExecutionWeapon(anakin,[{x:-.40,z:-.48,duration:220},{x:-.45,z:.22,duration:250}],470);},260);
  later(()=>{const pt=mid.clone().add(new THREE.Vector3(0,.20,0));sparkBurst(pt,0xe5f6ff,34,1.1);sfx('clash',1.25);hitStop(82,.24);cineShot(pt.clone().addScaledVector(right,2.2).add(new THREE.Vector3(0,.25,1.5)),pt,300);},520);
  later(()=>{const bind=anakin.root.position.clone().lerp(obiwan.root.position,.5).add(new THREE.Vector3(0,1.48,0));cineShot(bind.clone().addScaledVector(right,-1.62).add(new THREE.Vector3(0,.06,.72)),bind,220,'easeOutQuad');},690);
  // Beat 2: disarm-style wrist cut / recoil.
  later(()=>{animateExecutionWeapon(obiwan,[{x:-.22,z:-.38,duration:140},{x:.36,z:.92,duration:270}],410);anime({targets:obiwan.torsoRig.rotation,keyframes:[{y:.18,duration:150},{y:-.30,duration:260}],easing:'easeOutQuart'});},790);
  later(()=>{const pt=worldPoint(anakin.markers.rightArm,new THREE.Vector3());executionImpact(pt,0xe7f7ff,1.15,8);executionVictimRecoil(anakin,1,false);},1080);
  later(()=>{const focus=anakin.root.position.clone().add(new THREE.Vector3(0,1.08,0));cineShot(focus.clone().addScaledVector(right,2.25).add(new THREE.Vector3(0,1.7,.25)),focus,260,'easeInOutCubic');},1170);
  // Beat 3: pivot behind and finishing diagonal.
  later(()=>{
    const sidePos=anakin.root.position.clone().addScaledVector(right,-.72).addScaledVector(to,-.16);anime({targets:obiwan.root.position,x:sidePos.x,z:sidePos.z,duration:360,easing:'easeInOutQuad'});
    const focus=anakin.root.position.clone().add(new THREE.Vector3(0,1.35,0));cineShot(focus.clone().addScaledVector(right,-2.7).addScaledVector(to,-2.2).add(new THREE.Vector3(0,.65,0)),focus,420);
    animateExecutionWeapon(obiwan,[{x:-1.10,z:.72,duration:240},{x:.55,z:-.86,duration:350}],590);
  },1280);
  later(()=>{const pt=worldPoint(anakin.markers.chest,new THREE.Vector3());executionImpact(pt,0xffffff,1.45,15);executionVictimRecoil(anakin,-1,true);},1740);
  later(()=>{const focus=obiwan.root.position.clone().lerp(anakin.root.position,.60).add(new THREE.Vector3(0,1.08,0));cineShot(focus.clone().addScaledVector(right,-1.95).addScaledVector(to,-.80).add(new THREE.Vector3(0,.40,0)),focus,240,'easeOutQuad');},1810);
  later(()=>finishExecutionFall(anakin,to,false,1250),1900);
}

function beginSithExecution(){
  game.cineVariant='DARTH KENOBI — SITH EXECUTION';
  toast('SITH EXECUTION','#ff5961','DARTH KENOBI');
  const to=V3A.copy(anakin.root.position).sub(obiwan.root.position).setY(0).normalize(),right=V3B.set(to.z,0,-to.x),mid=anakin.root.position.clone().lerp(obiwan.root.position,.5);mid.y=1.30;
  cineCut(mid.clone().addScaledVector(right,3.7).addScaledVector(to,-2.5).add(new THREE.Vector3(0,.85,0)),mid);
  // Sith Force stagger.
  const off=obiwan.state.saberHand==='right'?obiwan.leftArm:obiwan.rightArm,offFore=obiwan.state.saberHand==='right'?obiwan.leftForearm:obiwan.rightForearm;
  anime({targets:off.rotation,keyframes:[{x:-.22,duration:180},{x:-.88,z:-.16,duration:290}],easing:'easeOutQuart'});anime({targets:offFore.rotation,x:-.36,duration:420});
  later(()=>{forceShockwave(anakin.root.position.clone().add(new THREE.Vector3(0,1.0,0)),0xff263e,.65);executionVictimRecoil(anakin,1,true);anakin.root.position.addScaledVector(to,.45);sfx('force',1.15);},430);
  later(()=>{const focus=obiwan.root.position.clone().add(new THREE.Vector3(0,1.36,0));cineShot(focus.clone().addScaledVector(right,2.0).addScaledVector(to,-1.1).add(new THREE.Vector3(0,.22,0)),focus,240,'easeOutQuad');},590);
  // Aggressive two-cut chain.
  later(()=>{cineShot(mid.clone().addScaledVector(right,-2.6).add(new THREE.Vector3(0,.45,2.1)),mid,360);animateExecutionWeapon(obiwan,[{x:-.88,z:.92,duration:190},{x:.32,z:-.94,duration:300}],490);},720);
  later(()=>{const pt=worldPoint(anakin.markers.chest,new THREE.Vector3());executionImpact(pt,0xff9d8d,1.30,14);executionVictimRecoil(anakin,-1,false);},1070);
  later(()=>{const focus=worldPoint(anakin.markers.head,new THREE.Vector3()).add(new THREE.Vector3(0,-.12,0));cineShot(focus.clone().addScaledVector(right,-1.70).addScaledVector(to,-.65),focus,220,'easeOutQuad');},1160);
  later(()=>{animateExecutionWeapon(obiwan,[{x:-.24,z:-1.02,duration:170},{x:.58,z:.88,duration:310}],480);anime({targets:obiwan.torsoRig.rotation,keyframes:[{y:-.42,z:-.08,duration:220},{y:.34,z:.06,duration:260},{y:0,z:0,duration:140}],easing:'easeInOutCubic'});},1270);
  later(()=>{const pt=worldPoint(anakin.markers.pelvis,new THREE.Vector3()).add(new THREE.Vector3(0,.30,0));executionImpact(pt,0xff5b60,1.45,16);executionVictimRecoil(anakin,1,true);},1620);
  later(()=>{const focus=anakin.root.position.clone().lerp(obiwan.root.position,.48).add(new THREE.Vector3(0,1.0,0));cineShot(focus.clone().addScaledVector(right,2.75).add(new THREE.Vector3(0,2.35,1.2)),focus,300,'easeInOutCubic');},1710);
  // Lift and slam finish.
  later(()=>{const target=anakin.root.position.clone().add(new THREE.Vector3(0,1.5,0));cineShot(target.clone().addScaledVector(right,2.9).add(new THREE.Vector3(0,.8,2.5)),target,420);anime({targets:anakin.root.position,y:.82,duration:390,easing:'easeOutCubic'});forceRing(target,0xff263e);},1840);
  later(()=>{anakin.root.position.y=0;beginRagdoll(anakin,new THREE.Vector3(to.x*2.1,1.8,to.z*2.1),{recoverDelay:99999,shake:.36,downY:-.82,allowExecution:true});forceShockwave(anakin.root.position.clone().add(new THREE.Vector3(0,.28,0)),0xff263e,1.0);sfx('force',1.5);},2330);
  later(()=>showEnd(false),3450);
}


function xFatalitySetup(title,sub){
  if(game.execution)return false;
  stopManualSaber(true);cancelForceLeap(true);game.execution=true;game.over=true;clearTimers();document.body.classList.add('execution');ui.roundLabel.textContent='SPECIAL EXECUTION';
  game.guard=game.enemyGuard=false;game.playerMove=game.enemyMove=null;game.assaultActive=false;game.assaultOwner=null;game.assaultTarget=null;game.freezeUntil=0;
  beginFinisherPacing(1.35);cancelAnimations(anakin);cancelAnimations(obiwan);forceEndRagdoll(obiwan);resetExecutionPose(anakin);resetExecutionPose(obiwan);faceTarget(anakin,obiwan,1);faceTarget(obiwan,anakin,1);beginCinematicCameraLock(anakin,obiwan);
  obiwan.reactionUntil=performance.now()+9000;game.enemyBusyUntil=performance.now()+9000;
  toast(title,game.vader?'#ff625f':'#dff7ff',sub);return true;
}

function xVictimDropToKnee(f,side=1){
  anime({targets:f.body.position,keyframes:[{y:-.08,duration:120},{y:-.39,duration:340}],easing:'easeInQuart'});
  anime({targets:f.leftLeg.rotation,keyframes:[{x:.12,duration:120},{x:side*.12+.72,duration:340}],easing:'easeInOutQuad'});
  anime({targets:f.rightLeg.rotation,keyframes:[{x:-.08,duration:120},{x:-.62,duration:340}],easing:'easeInOutQuad'});
  anime({targets:f.torsoRig.rotation,keyframes:[{x:.10,z:side*.08,duration:120},{x:.31,z:side*.14,duration:340}],easing:'easeInQuad'});
}

function xVictimKneelingRecoil(f,side=1,heavy=true){
  // Preserve the kneeling lower-body pose. Only the upper body recoils from the hit.
  f.reactionUntil=performance.now()+(heavy?650:460);
  anime.remove(f.body.position);anime.remove(f.leftLeg.rotation);anime.remove(f.rightLeg.rotation);
  f.body.position.y=-.39;
  f.leftLeg.rotation.x=side*.12+.72;f.leftLeg.rotation.y=0;f.leftLeg.rotation.z=0;
  f.rightLeg.rotation.x=-.62;f.rightLeg.rotation.y=0;f.rightLeg.rotation.z=0;
  anime.remove(f.torsoRig.rotation);anime.remove(f.head.rotation);anime.remove(f.leftArm.rotation);anime.remove(f.rightArm.rotation);anime.remove(f.leftForearm.rotation);anime.remove(f.rightForearm.rotation);
  anime({targets:f.torsoRig.rotation,keyframes:[{x:.38,y:side*.16,z:side*.13,duration:120},{x:.31,y:0,z:side*.10,duration:260}],easing:'easeOutQuart'});
  anime({targets:f.head.rotation,keyframes:[{x:.12,y:-side*.16,z:side*.07,duration:105},{x:.04,y:0,z:0,duration:255}],easing:'easeOutQuart'});
  anime({targets:f.leftArm.rotation,keyframes:[{x:-.48,z:-side*.34,duration:120},{x:-.24,z:-side*.10,duration:260}],easing:'easeOutCubic'});
  anime({targets:f.rightArm.rotation,keyframes:[{x:-.48,z:-side*.34,duration:120},{x:-.24,z:-side*.10,duration:260}],easing:'easeOutCubic'});
  anime({targets:f.leftForearm.rotation,keyframes:[{x:-.68,z:-side*.12,duration:130},{x:-.28,z:0,duration:250}],easing:'easeOutCubic'});
  anime({targets:f.rightForearm.rotation,keyframes:[{x:-.68,z:-side*.12,duration:130},{x:-.28,z:0,duration:250}],easing:'easeOutCubic'});
}

function beginAnakinAssaultExecution(){
  game.cineVariant='DJEM SO — FINAL JUDGEMENT';
  const to=V3A.copy(obiwan.root.position).sub(anakin.root.position).setY(0);if(to.lengthSq()<.001)to.set(0,0,-1);to.normalize();
  const right=V3B.set(to.z,0,-to.x),mid=anakin.root.position.clone().lerp(obiwan.root.position,.5);mid.y=1.28;
  const close=obiwan.root.position.clone().addScaledVector(to,-1.12);resolveArena(close,.54);
  anime({targets:anakin.root.position,x:close.x,z:close.z,duration:420,easing:'easeOutQuart'});
  cineCut(mid.clone().addScaledVector(right,-4.2).addScaledVector(to,-2.4).add(new THREE.Vector3(0,1.65,0)),mid);
  // Beat 1 — oppressive saber bind, shown from a high three-quarter camera.
  later(()=>{
    faceTarget(anakin,obiwan,1);faceTarget(obiwan,anakin,1);
    animateExecutionWeapon(anakin,[{x:-.52,z:.62,duration:210},{x:-.28,z:-.18,duration:300}],510);
    animateExecutionWeapon(obiwan,[{x:-.44,z:-.52,duration:210},{x:-.31,z:.20,duration:300}],510);
    const clash=mid.clone().add(new THREE.Vector3(0,.35,0));sparkBurst(clash,0xf0fbff,46,1.25);flashLight(clash,0xffffff,30);sfx('clash',1.45);hitStop(105,.28);
  },300);
  later(()=>cineShot(mid.clone().addScaledVector(right,3.55).addScaledVector(to,-1.5).add(new THREE.Vector3(0,1.85,0)),mid,520),620);
  // Beat 2 — break the bind with the off-hand and force Obi-Wan backwards without ragdolling yet.
  later(()=>{
    const off=anakin.state.saberHand==='right'?anakin.leftArm:anakin.rightArm,offFore=anakin.state.saberHand==='right'?anakin.leftForearm:anakin.rightForearm;
    anime({targets:off.rotation,keyframes:[{x:-.36,z:-.22,duration:130},{x:-1.03,z:.05,duration:250}],easing:'easeOutQuart'});
    anime({targets:offFore.rotation,keyframes:[{x:-.28,duration:130},{x:-.48,duration:250}],easing:'easeOutQuart'});
    forceShockwave(obiwan.root.position.clone().add(new THREE.Vector3(0,1.0,0)),0xbbefff,.42);sfx('force',.95);
    const stagger=obiwan.root.position.clone().addScaledVector(to,1.0);resolveArena(stagger,.54);anime({targets:obiwan.root.position,x:stagger.x,z:stagger.z,duration:360,easing:'easeOutCubic'});executionVictimRecoil(obiwan,1,true);
  },1120);
  // Beat 3 — low cross cut drops the defender to one knee.
  later(()=>{
    const focus=obiwan.root.position.clone().add(new THREE.Vector3(0,1.05,0));cineShot(focus.clone().addScaledVector(right,-3.15).addScaledVector(to,.8).add(new THREE.Vector3(0,.85,0)),focus,430);
    animateExecutionWeapon(anakin,[{x:.42,z:-1.05,duration:190},{x:.20,z:1.06,duration:360}],550);
    anime({targets:anakin.torsoRig.rotation,keyframes:[{y:-.28,duration:190},{y:.34,duration:360}],easing:'easeInOutQuart'});
  },1690);
  later(()=>{
    const pt=worldPoint(obiwan.markers.pelvis,new THREE.Vector3()).add(new THREE.Vector3(0,.20,0));executionImpact(pt,0xe7fbff,1.4,12);xVictimDropToKnee(obiwan,-1);
  },2110);
  // Beat 4 — Anakin circles into an over-the-shoulder setup while Obi-Wan remains kneeling.
  later(()=>{
    const flank=obiwan.root.position.clone().addScaledVector(right,.65).addScaledVector(to,-.72);resolveArena(flank,.54);anime({targets:anakin.root.position,x:flank.x,z:flank.z,duration:520,easing:'easeInOutCubic'});
    const focus=obiwan.root.position.clone().add(new THREE.Vector3(0,.9,0));cineShot(anakin.root.position.clone().addScaledVector(to,-3.2).addScaledVector(right,-1.4).add(new THREE.Vector3(0,2.35,0)),focus,560);
    const prepTarget=worldPoint(obiwan.markers.head,new THREE.Vector3()).add(new THREE.Vector3(0,.28,0));cinematicBladeAim(anakin,prepTarget,.78);
  },2560);
  // Beat 5 — rising reversal into a final overhead cleave, with two camera beats.
  later(()=>{
    faceTarget(anakin,obiwan,1);cineShot(mid.clone().addScaledVector(right,3.5).addScaledVector(to,1.15).add(new THREE.Vector3(0,1.35,0)),obiwan.root.position.clone().add(new THREE.Vector3(0,1.05,0)),380);
    animateExecutionWeapon(anakin,[{x:-1.10,z:.18,duration:160},{x:.48,z:-.84,duration:300},{x:-1.30,z:.02,duration:260}],720);
  },3270);
  later(()=>{
    const pt=worldPoint(obiwan.markers.chest,new THREE.Vector3());executionImpact(pt,0xffffff,1.55,14);xVictimKneelingRecoil(obiwan,-1,true);
  },3630);
  later(()=>{
    const focus=obiwan.root.position.clone().add(new THREE.Vector3(0,1.05,0));cineShot(focus.clone().addScaledVector(to,-3.9).add(new THREE.Vector3(0,3.0,0)),focus,420);
    animateExecutionWeapon(anakin,[{x:-1.32,z:.02,duration:210},{x:.78,z:.04,duration:350}],560);
  },3990);
  later(()=>{
    // He never rises from the kneel; the final hit transitions directly from kneeling into physics.
    anime.remove(obiwan.body.position);anime.remove(obiwan.leftLeg.rotation);anime.remove(obiwan.rightLeg.rotation);
    obiwan.body.position.y=-.39;obiwan.leftLeg.rotation.x=.60;obiwan.rightLeg.rotation.x=-.62;
    const pt=worldPoint(obiwan.markers.chest,new THREE.Vector3()).add(new THREE.Vector3(0,.14,0));executionImpact(pt,0xfff3da,1.9,20);forceShockwave(pt.clone(),0xe8f8ff,.72);
    const launch=new THREE.Vector3(to.x*4.0,2.2,to.z*4.0);obiwan.root.position.y=0;beginRagdoll(obiwan,launch,{recoverDelay:99999,shake:.35,downY:-.82,allowExecution:true});
  },4440);
  // Final crane shot keeps both fighters and landing point in frame.
  later(()=>{
    const focus=anakin.root.position.clone().lerp(obiwan.root.position,.52).add(new THREE.Vector3(0,.75,0));cineShot(focus.clone().addScaledVector(right,-4.9).addScaledVector(to,-1.8).add(new THREE.Vector3(0,4.3,0)),focus,820);
  },4720);
  later(()=>showEnd(true),5900);
}

function beginVaderAssaultExecution(){
  game.cineVariant='VADER ONSLAUGHT — DARK VERDICT';
  const to=V3A.copy(obiwan.root.position).sub(anakin.root.position).setY(0);if(to.lengthSq()<.001)to.set(0,0,-1);to.normalize();
  const right=V3B.set(to.z,0,-to.x),mid=anakin.root.position.clone().lerp(obiwan.root.position,.5);mid.y=1.30;
  const off=anakin.state.saberHand==='right'?anakin.leftArm:anakin.rightArm,offFore=anakin.state.saberHand==='right'?anakin.leftForearm:anakin.rightForearm;
  cineCut(mid.clone().addScaledVector(right,-4.2).addScaledVector(to,-2.6).add(new THREE.Vector3(0,1.15,0)),mid);
  // Beat 1 — Force choke suspension gives the sequence a stable visual anchor.
  anime({targets:off.rotation,keyframes:[{x:-.25,duration:170},{x:-1.06,z:.05,duration:320}],easing:'easeOutQuart'});anime({targets:offFore.rotation,x:-.20,duration:450,easing:'easeOutQuart'});
  later(()=>{
    const neck=worldPoint(obiwan.markers.head,new THREE.Vector3()).add(new THREE.Vector3(0,-.10,0));forceRing(neck,0xff3044);anime({targets:obiwan.root.position,y:.46,duration:420,easing:'easeOutCubic'});
    anime({targets:obiwan.leftArm.rotation,x:-1.04,z:-.46,duration:340});anime({targets:obiwan.rightArm.rotation,x:-1.04,z:.46,duration:340});anime({targets:obiwan.leftForearm.rotation,x:-1.15,duration:340});anime({targets:obiwan.rightForearm.rotation,x:-1.15,duration:340});sfx('force',1.25);
    cineShot(mid.clone().addScaledVector(right,3.5).add(new THREE.Vector3(0,1.7,2.3)),mid,470);
  },460);
  // Beat 2 — controlled pull to striking distance and deliberate diagonal.
  later(()=>{
    const close=anakin.root.position.clone().addScaledVector(to,1.18);anime({targets:obiwan.root.position,x:close.x,z:close.z,y:.20,duration:360,easing:'easeInOutQuad'});
    animateExecutionWeapon(anakin,[{x:-.72,z:-.58,duration:220},{x:.30,z:.70,duration:320}],540);
    anime({targets:anakin.torsoRig.rotation,keyframes:[{y:-.16,duration:220},{y:.20,duration:320}],easing:'easeInOutCubic'});
    cineShot(anakin.root.position.clone().addScaledVector(right,-2.9).add(new THREE.Vector3(0,1.65,1.2)),mid,390);
  },1160);
  later(()=>{const pt=worldPoint(obiwan.markers.chest,new THREE.Vector3());executionImpact(pt,0xff725f,1.7,18);executionVictimRecoil(obiwan,-1,true);},1570);
  // Beat 3 — let Obi-Wan fall naturally, then a restrained backhand.
  later(()=>{anime({targets:obiwan.root.position,y:0,duration:220,easing:'easeInQuad'});anime({targets:obiwan.body.position,y:-.10,duration:220,easing:'easeOutQuad'});animateExecutionWeapon(anakin,[{x:-.22,z:.62,duration:180},{x:.34,z:-.68,duration:310}],490);},1930);
  later(()=>{const pt=worldPoint(obiwan.markers.chest,new THREE.Vector3()).add(new THREE.Vector3(0,.05,0));executionImpact(pt,0xff9a7b,1.55,15);executionVictimRecoil(obiwan,1,true);},2300);
  // Beat 4 — overhead finisher with both bodies facing one another; no walk-through or spin.
  later(()=>{
    faceTarget(anakin,obiwan,1);faceTarget(obiwan,anakin,1);cineShot(mid.clone().addScaledVector(right,3.7).addScaledVector(to,-1.2).add(new THREE.Vector3(0,2.5,0)),mid,440);
    animateExecutionWeapon(anakin,[{x:-1.12,z:.04,duration:280},{x:.58,z:.02,duration:390}],670);anime({targets:anakin.torsoRig.rotation,keyframes:[{x:-.16,duration:280},{x:.25,duration:390}],easing:'easeInOutQuart'});
  },2820);
  later(()=>{const pt=worldPoint(obiwan.markers.chest,new THREE.Vector3());executionImpact(pt,0xff4d4e,2.0,22);forceShockwave(pt.clone(),0xff3040,.72);},3350);
  // Beat 5 — final clean Force throw.
  later(()=>{
    anime({targets:off.rotation,x:-1.08,z:.02,duration:220,easing:'easeOutQuart'});const launch=new THREE.Vector3(to.x*4.9,2.35,to.z*4.9);obiwan.root.position.y=0;beginRagdoll(obiwan,launch,{recoverDelay:99999,shake:.38,downY:-.82,allowExecution:true});sfx('force',1.55);
    const focus=anakin.root.position.clone().lerp(obiwan.root.position,.52).add(new THREE.Vector3(0,.85,0));cineShot(focus.clone().addScaledVector(right,-5.0).addScaledVector(to,-2.0).add(new THREE.Vector3(0,4.3,0)),focus,850);
  },3600);
  later(()=>showEnd(true),5150);
}

function beginXExecution(){
  const actors=mustafarFinaleActors('player');
  if(actors){
    if(game.execution)return;
    stopManualSaber(true);cancelForceLeap(true);game.execution=true;game.over=true;clearTimers();
    document.body.classList.add('execution');ui.roundLabel.textContent='EXECUTION';
    game.guard=game.enemyGuard=false;game.playerMove=game.enemyMove=null;game.assaultActive=false;game.freezeUntil=0;
    cancelAnimations(anakin);cancelAnimations(obiwan);resetExecutionPose(anakin);resetExecutionPose(obiwan);beginCinematicCameraLock(actors.winner,actors.loser);
    beginMustafarBankExecution(actors.winner,actors.loser,'enemy');return;
  }
  if(!xFatalitySetup(game.vader?'VADER ONSLAUGHT':'DJEM SO FINISHER',game.vader?'DARK VERDICT':'FINAL JUDGEMENT'))return;
  if(game.vader)beginVaderAssaultExecution();else beginAnakinAssaultExecution();
}

function beginExecution(){
  if(game.execution)return;stopManualSaber(true);cancelForceLeap(true);game.execution=true;game.over=true;clearTimers();document.body.classList.add('execution');ui.roundLabel.textContent='EXECUTION';
  game.guard=game.enemyGuard=false;game.playerMove=game.enemyMove=null;game.assaultActive=false;game.freezeUntil=0;
  beginFinisherPacing(1.35);cancelAnimations(anakin);cancelAnimations(obiwan);resetExecutionPose(anakin);resetExecutionPose(obiwan);faceTarget(anakin,obiwan,1);faceTarget(obiwan,anakin,1);beginCinematicCameraLock(anakin,obiwan);
  const actors=mustafarFinaleActors('player');
  if(actors)beginMustafarBankExecution(actors.winner,actors.loser,'enemy');
  else if(game.vader)beginVaderExecution();else beginAnakinExecution();
}
function beginEnemyExecution(){
  if(game.execution)return;stopManualSaber(true);cancelForceLeap(true);game.execution=true;game.over=true;clearTimers();document.body.classList.add('execution');ui.roundLabel.textContent='EXECUTION';
  game.guard=game.enemyGuard=false;game.playerMove=game.enemyMove=null;game.assaultActive=false;game.freezeUntil=0;
  beginFinisherPacing(1.35);cancelAnimations(anakin);cancelAnimations(obiwan);resetExecutionPose(anakin);resetExecutionPose(obiwan);faceTarget(anakin,obiwan,1);faceTarget(obiwan,anakin,1);beginCinematicCameraLock(obiwan,anakin);
  const actors=mustafarFinaleActors('enemy');
  if(actors)beginMustafarBankExecution(actors.winner,actors.loser,'player');
  else if(game.enemySith)beginSithExecution();else beginObiWanExecution();
}
function finishDuel(win){if(game.over)return;if(win)beginExecution();else beginEnemyExecution();}

// ---------------------------------------------------------------------------
// HUD, reset, pause and input
// ---------------------------------------------------------------------------
function updateGuardUI(now=performance.now()){
  for(const b of ui.guardCompass.querySelectorAll('button')){b.classList.toggle('active',false);b.classList.toggle('enemy',false);}
  if(localObiWanControls()){
    const attacking=net.local.lmb,cx=attacking?net.p2Saber.controlX:net.local.mx,cy=attacking?net.p2Saber.controlY:net.local.my,dot=ui.guardCompass.querySelector('.freeform-ring i');if(dot){dot.style.left=`${50+cx*34}%`;dot.style.top=`${50+cy*34}%`;}
    const guarding=net.local.rmb||net.local.keys.has('Space'),state=guarding?'guard':attacking?'attack':'idle';
    if(ui.combatCrosshair){ui.combatCrosshair.dataset.state=state;ui.combatCrosshair.style.setProperty('--reticle-progress',attacking?'1':guarding?'.85':'.5');}
    ui.guardLabel.textContent=attacking?'ATTACK':guarding?'GUARD / PARRY':'SABER POSITION';ui.attackDir.textContent=attacking?'FREEFORM':'FREEFORM';ui.guardDir.textContent=guarding?'BLADE CONTACT':'PHYSICAL';return;
  }
  const m=game.manualSaber,cx=m.active?m.controlX:game.mouseX,cy=m.active?m.controlY:game.mouseY;
  const dot=ui.guardCompass.querySelector('.freeform-ring i');if(dot){dot.style.left=`${50+cx*34}%`;dot.style.top=`${50+cy*34}%`;}
  const parryReady=game.guard&&now<=game.parryWindowUntil;
  const prep=m.active&&(now<m.prepUntil||m.strokeDistance<.018);
  const recovering=m.active&&!m.hitReady&&!prep;
  const state=parryReady?'parry':game.guard?'guard':recovering?'recover':m.active?(prep?'prep':'attack'):'idle';
  if(ui.combatCrosshair){ui.combatCrosshair.dataset.state=state;let progress=1;if(prep){progress=clamp(1-(m.prepUntil-now)/85,0,1);}else if(recovering){const timeReady=clamp((now-m.lastHitAt-215)/115,0,1),travelReady=clamp(m.resetTravel/.22,0,1);progress=Math.max(timeReady*.55,travelReady);}else if(parryReady){progress=clamp((game.parryWindowUntil-now)/245,0,1);}else if(m.active){progress=clamp(m.swingEnergy/1.45,.25,1);}ui.combatCrosshair.style.setProperty('--reticle-progress',progress.toFixed(3));}
  ui.guardLabel.textContent=m.active?'ATTACK':parryReady?'PARRY WINDOW':game.guard?'GUARD':'SABER POSITION';ui.attackDir.textContent=m.active?'GESTURE ASSIST':'FREEFORM';ui.guardDir.textContent=game.guard?'BLADE CONTACT':'PHYSICAL';
}
function syncLocalAscendantHud(p2=localObiWanControls()){
  // An ascended opponent changes their world model, not your own ability icons.
  const local=net.role!=='spectator'&&(p2?game.enemyAscended:game.playerAscended);
  document.body.classList.toggle('local-ascendant',!!local);
  document.body.classList.toggle('opponent-ascendant',!!(p2?game.playerAscended:game.enemyAscended));
  document.body.classList.toggle('local-transformed',!!(p2?game.enemySith:game.vader));
}
function updateHUD(now=performance.now()){
  const p2=localObiWanControls();
  syncLocalAscendantHud(p2);
  // The bottom-left card is always the local human fighter.
  const localHp=p2?game.enemyHp:game.playerHp,localMax=p2?game.enemyMax:game.playerMax,localBars=p2?game.enemyHealthBars:game.playerHealthBars,localStamina=p2?game.enemyStamina:game.stamina,localForce=p2?game.enemyForce:game.force,localUltimate=p2?game.enemyRage:game.dark;
  if(ui.bossOpponentLabel)ui.bossOpponentLabel.textContent=net.mode==='single'?'OPPONENT · COMPUTER':p2?'OPPONENT · PLAYER 1':'OPPONENT · PLAYER 2';
  if(ui.enemyName)ui.enemyName.textContent=seatCharacterName('p2',game.enemySith);
  ui.playerHpText.textContent=Math.ceil(localHp);renderHealthStack(ui.playerHealthStack,localBars,localHp,localMax);ui.staminaText.textContent=Math.round(localStamina);ui.staminaBar.style.width=`${localStamina}%`;ui.forceText.textContent=Math.round(localForce);ui.forceBar.style.width=`${localForce}%`;ui.darkText.textContent=Math.round(localUltimate);ui.darkBar.style.width=`${localUltimate}%`;
  const localExhausted=p2?now<game.enemyExhaustUntil:now<game.playerExhaustUntil,lowLocalStamina=localStamina<24,crosshairLow=localStamina<36;
  if(ui.crosshairStaminaFill)ui.crosshairStaminaFill.style.width=`${clamp(localStamina,0,100)}%`;
  ui.crosshairStamina?.classList.toggle('visible',crosshairLow&&!game.execution);ui.crosshairStamina?.classList.toggle('critical',localStamina<15||localExhausted);
  if(ui.playerStaminaLabel)ui.playerStaminaLabel.textContent=localExhausted?'OVEREXTENDED':(lowLocalStamina?'LOW STAMINA':'STAMINA');if(ui.playerForceLabel)ui.playerForceLabel.textContent='FORCE';if(ui.playerDarkLabel)ui.playerDarkLabel.textContent=p2?'FURY':'DARK SIDE';
  ui.playerPanel?.classList.toggle('low-stamina',lowLocalStamina&&!localExhausted);ui.playerPanel?.classList.toggle('overextended',localExhausted);ui.bossHud?.classList.toggle('enemy-opening',p2?now<game.playerGuardBrokenUntil:now<game.enemyGuardBrokenUntil);
  if(lowLocalStamina&&now>game.localStaminaWarnUntil&&!localExhausted){game.localStaminaWarnUntil=now+1850;toast('LOW STAMINA','#ffd36f','',false);}

  // Preserve/update the hidden top-right enemy panel for future team-battle use.
  ui.enemyHpText.textContent=Math.ceil(game.enemyHp);ui.enemyHpBar.style.width=`${100*game.enemyHp/game.enemyMax}%`;ui.enemyStaminaText.textContent=Math.round(game.enemyStamina);ui.enemyStaminaBar.style.width=`${game.enemyStamina}%`;ui.enemyRageText.textContent=Math.round(game.enemyRage);ui.enemyRageBar.style.width=`${game.enemyRage}%`;
  ui.enemyState.textContent=game.assaultActive?(game.assaultOwner==='enemy'?'KNOCKBACK COMBO':'ASSAULT LOCK'):now<game.enemyChokeUntil?'FORCE CHOKE':now<game.enemyChokeRecoveryUntil?'STUNNED':now<game.enemyComboUntil&&game.enemyComboKind==='exposed'?'PUNISH OPEN':now<game.enemyComboUntil&&game.enemyComboKind==='setup'?'BLOCK ONLY':now<game.enemyGuardBrokenUntil?'OPENING':obiwan.ragdoll.active?(obiwan.ragdoll.phase==='getup'?'RECOVERING':'DOWN'):now<(obiwan.reactionUntil||0)?'STAGGERED':now<=game.enemyParryReadyUntil?'COUNTER STANCE':game.enemySith?'SITH LORD':game.enemyGuard?'SORESU GUARD':'SORESU';

  if(p2){
    ui.playerName.textContent=seatCharacterName('p2',game.enemySith);if(ui.playerTag)ui.playerTag.textContent=seatCharacterTag('p2',game.enemySith);
    ui.qName.textContent=game.enemyAscended?'Fallen Mirror':(game.enemySith?'Sith Drain':'Force Push');ui.eName.textContent=game.enemyAscended?'Abyssal Singularity':(game.enemySith?'Sith Leap':'Force Leap');ui.xName.textContent=game.enemyAscended?'Eclipse Judgment · Final ≤45%':(game.enemySith?'Sith Breaker':'Soresu Breaker');if(ui.abilityF?.querySelector('.ability-name'))ui.abilityF.querySelector('.ability-name').textContent=game.enemyAscended?'Perfect Ruin':'Guard Break';ui.vName.textContent=game.enemySith?'Abyssal Soresu':(seatCharacter('p2')==='anakin'?'Become Vader':'Become Darth Kenobi');
    if(ui.bossName){const aState=anakin.ragdoll.active?(anakin.ragdoll.phase==='getup'?'RECOVERING':'DOWN'):now<game.playerComboUntil&&game.playerComboKind==='exposed'?'PUNISH OPEN':now<game.playerComboUntil&&game.playerComboKind==='setup'?'BLOCK ONLY':now<game.playerGuardBrokenUntil?'OPENING':now<game.playerStaggerUntil?'STAGGERED':game.vader?'SITH LORD':game.guard?'GUARD':'DJEM SO';ui.bossName.textContent=seatCharacterName('p1',game.vader);ui.bossStyle.textContent=seatCharacter('p1')==='obiwan'?(game.vader?'P1 COMBAT · DARK FORM V':'P1 COMBAT · FORM V'):(game.vader?'DARK LORD · FORM V':'FORM V · DJEM SO');ui.bossState.textContent=aState;ui.bossHpText.textContent=Math.ceil(game.playerHp);renderHealthStack(ui.bossHealthStack,game.playerHealthBars,game.playerHp,game.playerMax);ui.bossStaminaBar.style.width=`${game.stamina}%`;ui.bossRageBar.style.width=`${game.dark}%`;if(ui.bossResource1Label)ui.bossResource1Label.textContent='STAMINA';if(ui.bossResource2Label)ui.bossResource2Label.textContent='DARK SIDE';}
  }else{
    ui.playerName.textContent=seatCharacterName('p1',game.vader);if(ui.playerTag)ui.playerTag.textContent=seatCharacterTag('p1',game.vader);ui.qName.textContent=game.playerAscended?'Saber Reaper':(game.vader?'Force Choke':'Force Push');ui.eName.textContent=game.playerAscended?'Force Cataclysm':(game.vader?'Sith Leap':'Force Leap');ui.xName.textContent=game.playerAscended?'Death Star Protocol · Final ≤45%':(game.vader?'Vader Onslaught':'Djem So Assault');if(ui.abilityF?.querySelector('.ability-name'))ui.abilityF.querySelector('.ability-name').textContent=game.playerAscended?'Tyrant Rupture':'Guard Break';ui.vName.textContent=game.vader?'Wrath of Mustafar':(seatCharacter('p1')==='obiwan'?'Become Darth Kenobi':'Become Vader');
    if(ui.bossName){ui.bossName.textContent=seatCharacterName('p2',game.enemySith);ui.bossStyle.textContent=seatCharacter('p2')==='anakin'?(game.enemySith?'P2 COMBAT · DARK FORM III':'P2 COMBAT · FORM III'):(game.enemySith?'SITH DOMINION':'FORM III · SORESU');ui.bossState.textContent=ui.enemyState.textContent;ui.bossHpText.textContent=Math.ceil(game.enemyHp);renderHealthStack(ui.bossHealthStack,game.enemyHealthBars,game.enemyHp,game.enemyMax);ui.bossStaminaBar.style.width=`${game.enemyStamina}%`;ui.bossRageBar.style.width=`${game.enemyRage}%`;if(ui.bossResource1Label)ui.bossResource1Label.textContent='STAMINA';if(ui.bossResource2Label)ui.bossResource2Label.textContent='FURY';}
  }

  // Read ascension state BEFORE ability locks use it. Accessing a later const here
  // previously threw `Cannot access 'ascActive' before initialization` on boot.
  const ultValue=p2?game.enemyRage:game.dark,transformed=p2?game.enemySith:game.vader,ascActive=p2?game.enemyAscended:game.playerAscended,ascUsed=p2?game.enemyAscendUsed:game.playerAscendUsed;
  const abilityDur=p2?(game.enemyAscended?{q:2300,e:3000,x:60000}:{q:game.enemySith?5200:4300,e:game.enemySith?3500:4500,x:X_SPECIAL_COOLDOWN_MS}):(game.playerAscended?{q:2500,e:3100,x:60000}:{q:game.vader?6200:4700,e:game.vader?3900:5100,x:X_SPECIAL_COOLDOWN_MS});
  // Both host and remote HUD read the locally reconstructed cooldown deadlines.
  // net.remoteCooldowns belongs to the host simulation and is empty on P2.
  const visibleCooldowns=game.cooldowns;
  for(const [k,el,tile] of [['q',ui.qCd,ui.abilityQ],['e',ui.eCd,ui.abilityE],['x',ui.xCd,ui.abilityX]]){const remMs=Math.max(0,visibleCooldowns[k]-now),rem=remMs/1000,frac=clamp(remMs/abilityDur[k],0,1);el.textContent=rem?`${rem.toFixed(1)}`:'READY';tile?.style.setProperty('--cd',frac.toFixed(3));tile?.classList.toggle('cooling',remMs>0);tile?.classList.toggle('ready',remMs<=0);tile?.classList.remove('locked');}
  if(ascActive){const executeReady=p2?(game.playerHealthBars===1&&!game.playerHealthGatePending&&game.playerHp/game.playerMax<=.45):(game.enemyHealthBars===1&&!game.enemyHealthGatePending&&game.enemyHp/game.enemyMax<=.45);const enoughForce=(p2?game.enemyForce:game.force)>=(p2?48:50);const inRange=(p2?obiwan:anakin).root.position.distanceTo((p2?anakin:obiwan).root.position)<=(p2?7:7.5);const groundedMove=(typeof groundFollowupAvailable==='function'&&groundFollowupAvailable(p2?anakin:obiwan,now))&&((p2?obiwan:anakin).root.position.distanceTo((p2?anakin:obiwan).root.position)<=3.25);const superReady=(groundedMove?localForce>=28:(executeReady&&enoughForce&&inRange))&&visibleCooldowns.x<=now&&!game.assaultActive&&!game.execution;if(superReady&&groundedMove&&ui.xCd)ui.xCd.textContent='GROUND';if(!superReady){if(ui.xCd)ui.xCd.textContent=executeReady?(enoughForce?(inRange?(visibleCooldowns.x>now?((visibleCooldowns.x-now)/1000).toFixed(1):'WAIT'):'RANGE'):'FORCE'):'LOCKED';ui.abilityX?.classList.add('locked');ui.abilityX?.classList.remove('ready');}}
  const fRemMs=Math.max(0,game.guardBreakCooldown-now),fDur=(p2&&game.enemyAscended)?2600:(!p2&&game.playerAscended)?2800:7000,fFrac=clamp(fRemMs/fDur,0,1);if(ui.fCd)ui.fCd.textContent=fRemMs?`${(fRemMs/1000).toFixed(1)}`:'READY';ui.abilityF?.style.setProperty('--cd',fFrac.toFixed(3));ui.abilityF?.classList.toggle('cooling',fRemMs>0);ui.abilityF?.classList.toggle('ready',fRemMs<=0);
  let ultReady=false,ultProgress=clamp(ultValue/100,0,1);if(!transformed){ultReady=ultValue>=100;ui.vState.textContent=ultReady?'READY':`${Math.round(ultValue)}%`;}
  else if(ascActive){ultReady=true;const rem=Math.max(0,(p2?game.enemyAscendUntil:game.playerAscendUntil)-now);ui.vState.textContent=`${(rem/1000).toFixed(1)}s`;}
  else{const cdUntil=p2?game.enemyAscendCooldownUntil:game.playerAscendCooldownUntil;const req=ascendantRequirements(p2,now);ultReady=req.ok;ui.vState.textContent=now<cdUntil?`${((cdUntil-now)/1000).toFixed(0)}s`:(req.ok?'ASCEND':`${Math.round(ultValue)}%`);if(cdUntil>now)ultProgress=clamp(1-(cdUntil-now)/ASCEND_REUSE_COOLDOWN_MS,0,1);}
  ui.abilityV?.style.setProperty('--cd',(1-ultProgress).toFixed(3));ui.abilityV?.classList.toggle('locked',!ultReady&&!ascActive);ui.abilityV?.classList.toggle('ready',ultReady&&!ascActive);ui.abilityV?.classList.toggle('active',ascActive||transformed);ui.abilityV?.classList.toggle('ascendant',ascActive);
  if(p2){const guarding=net.local.rmb||net.local.keys.has('Space');ui.comboText.textContent=now<game.enemyExhaustUntil?'OVEREXTENDED':(game.assaultActive?(game.assaultOwner==='enemy'?'SORESU BREAKER':'UNDER ASSAULT'):(net.local.lmb?'FREEFORM SLASH':guarding?'GUARD':lowLocalStamina?'RECOVER':'READY'));ui.moveName.textContent=game.enemySith?'SITH SABER':'FORM III · SORESU';ui.roundLabel.textContent=soloAsObiWan()?'SINGLE PLAYER · OBI-WAN':'LAN PLAYER 2';}
  else ui.comboText.textContent=now<game.playerExhaustUntil?'OVEREXTENDED':(game.assaultActive?(game.assaultOwner==='enemy'?(anakin.ragdoll.active?'KNOCKED DOWN':'P2 COMBO'):(obiwan.ragdoll.active?'FINISHER KNOCKDOWN':'SPECIAL · COUNTERABLE')):(game.manualSaber.active?(game.manualSaber.hitChain>1?`COMBO ×${game.manualSaber.hitChain}`:((now<game.manualSaber.prepUntil||game.manualSaber.strokeDistance<.018)?'ATTACK PREP':(game.manualSaber.swingEnergy>1.35?'SLASH':'MOVE TO CUT'))):(game.guard?'GUARD':(game.comboCount>1?`CHAIN ×${game.comboCount}`:(lowLocalStamina?'RECOVER':'READY')))));
  const localRag=(p2?obiwan:anakin).ragdoll;
  if(localRag.active&&!game.execution)ui.comboText.textContent=localRag.phase==='getup'?(localRag.evasive?'EVASIVE RECOVERY':'GETTING UP'):(localStamina>=GROUND_ESCAPE_COST?'SHIFT · ESCAPE ROLL':'KNOCKED DOWN');
  updateGuardUI(now);if(typeof updateFocusHud==='function')updateFocusHud(now);
}
function resetFighterVisual(f,player=false){f._lavaDeath=false;forceEndRagdoll(f);resetDamage(f);cancelAnimations(f);if(f.physics){f.physics.velocity.set(0,0,0);f.physics.balance=1;f.physics.mass=f.physics.baseMass;}if(f.tabs){Object.assign(f.tabs,{tiltX:0,tiltZ:0,velX:0,velZ:0,kickX:0,kickZ:0,impact:0,limbKick:0});f.tabs.jointOffsets?.clear?.();}f.root.rotation.set(0,0,0);f.root.position.y=0;f.body.position.set(0,0,0);f.body.rotation.set(0,0,0);f.torsoRig.rotation.set(0,0,0);f.leftArm.rotation.set(0,0,0);f.rightArm.rotation.set(0,0,0);f.leftForearm.rotation.set(0,0,0);f.rightForearm.rotation.set(0,0,0);f.leftLeg.rotation.set(0,0,0);f.rightLeg.rotation.set(0,0,0);f.vader.visible=false;f.sith.visible=false;f.hair.visible=true;f.torso.material=f.robe;f.skirt.material=f.robe2;setBladeColor(f.saber,f.cfg?.hairStyle==='anakin'?0x42bfff:0x68c8ff);}
function resetDuel(){
  clearFocusState();net.reconnectPaused=false;
  clearLavaFinaleFx();setPlanetDestroyed(false);clearTimers();if(game.mustafarLeapProxy){anime.remove(game.mustafarLeapProxy);game.mustafarLeapProxy=null;}clearSaberReaperFlights();game.reaperCast=null;clearOrbitalBeamFX();for(const blade of [...activeAscendantProjectiles])removeAscendantObject(blade);endFinisherPacing();endCinematicCameraLock();for(const craft of game.cinematicCrafts||[])removeAscendantObject(craft);game.cinematicCrafts=[];game.cinematicPerfUntil=0;platform.visible=platformTop.visible=true;applyArenaSettings(arenaOptions.expanded,arenaOptions.lethalLava,arenaOptions.size);for(const f of FX){f.mesh.parent?.remove(f.mesh);}FX.length=0;for(const d of DEBRIS){d.mesh.parent?.remove(d.mesh);}DEBRIS.length=0;
  ui.endPanel.classList.remove('visible');ui.endPanel.classList.remove('victory','defeat');if(ui.rematchBtn){ui.rematchBtn.disabled=false;ui.rematchBtn.textContent='REMATCH';}document.body.classList.remove('vader-mode','enemy-sith','player-ascendant','enemy-ascendant','local-ascendant','opponent-ascendant','local-transformed','execution','manual-swing','manual-guard');applyLanFighterAppearances();resetFighterVisual(anakin,true);resetFighterVisual(obiwan,false);Object.assign(game,{over:false,execution:false,ascensionCinematic:false,vader:false,enemySith:false,playerAscended:false,enemyAscended:false,playerAscendUsed:false,enemyAscendUsed:false,playerAscendUntil:0,enemyAscendUntil:0,playerAscendCooldownUntil:0,enemyAscendCooldownUntil:0,playerTransformAt:0,enemyTransformAt:0,playerHp:100,playerMax:100,enemyHp:100,enemyMax:100,playerHealthBars:3,enemyHealthBars:3,playerHealthGatePending:false,enemyHealthGatePending:false,playerHealthGateUntil:0,enemyHealthGateUntil:0,playerHealthSwitches:0,enemyHealthSwitches:0,stamina:100,enemyStamina:100,force:100,enemyForce:100,dark:0,enemyRage:0,attackDir:'right',guardDir:'right',enemyAttackDir:'left',enemyGuardDir:'left',guard:false,enemyGuard:false,queuedDir:null,playerMove:null,enemyMove:null,playerActiveStart:0,playerActiveEnd:0,enemyActiveStart:0,enemyActiveEnd:0,playerRecoveryEnd:0,enemyRecoveryEnd:0,playerHitLock:0,enemyHitLock:0,playerStaggerUntil:0,enemyStaggerUntil:0,playerComboUntil:0,enemyComboUntil:0,playerComboKind:null,enemyComboKind:null,playerInvuln:0,enemyInvuln:0,clashCooldown:0,saberLockCooldown:0,guardBreakCooldown:0,dodgeCooldown:0,enemyBusyUntil:0,enemyNextAction:performance.now()+900,comboHistory:[],comboExpire:0,comboCount:0,score:0,freezeUntil:0,cameraShake:0,assaultActive:false,assaultOwner:null,assaultUntil:0,assaultTarget:null,specialCounter:null,enemySpecialCooldown:0,cineVariant:'',forceLeapActive:false,forceLeapEnds:0,forceLeapBackward:false,enemyForceLeapUntil:0,leapCameraHold:null,parryWindowUntil:0,parryCooldownUntil:0,enemyParryReadyUntil:0,enemyParryCooldownUntil:0,enemySpamRead:0,enemyGuardBrokenUntil:0,playerGuardBrokenUntil:0,enemyChokeUntil:0,enemyChokeRecoveryUntil:0,playerExhaustUntil:0,enemyExhaustUntil:0,playerStaminaRegenDelayUntil:0,enemyStaminaRegenDelayUntil:0,localStaminaWarnUntil:0,padMoveX:0,padMoveY:0});game.cooldowns={q:0,e:0,x:0};Object.assign(game.manualSaber,{active:false,pointerId:null,prevX:game.mouseX,prevY:game.mouseY,controlX:game.mouseX*.68,controlY:game.mouseY*.68,vx:0,vy:0,pointerSpeed:0,swingEnergy:0,strokeDistance:0,prepUntil:0,lastMotion:0,lastSample:0,hitChain:0,hitChainUntil:0,blockedUntil:0,assistGain:1.85,hitReady:true,lastHitAt:0,lastHitVX:0,lastHitVY:0,resetTravel:0,fatigue:0,spinSpam:0,lastControlAngle:0,lastControlRadius:0,repetitionScore:0,motionHistory:[],patternTravel:0,lastPatternSample:0,dirBins:[],alternationStreak:0,repeatStreak:0,lastDirBin:-1,lateralDir:0,lateralTravel:0,lateralReversals:0,lastLateralReverseAt:0,hardRepeatUntil:0,hardRepeatConfidence:0,exhaustPressure:0,lowWarnedUntil:0});Object.assign(game.enemyManualSaber,{active:false,prevX:net.remote.mx||0,prevY:net.remote.my||0,controlX:0,controlY:0,vx:0,vy:0,pointerSpeed:0,swingEnergy:0,strokeDistance:0,prepUntil:0,lastMotion:0,lastSample:0,hitChain:0,hitChainUntil:0,blockedUntil:0,assistGain:1.85,hitReady:true,lastHitAt:0,lastHitVX:0,lastHitVY:0,resetTravel:0,fatigue:0,spinSpam:0,lastControlAngle:0,lastControlRadius:0,repetitionScore:0,motionHistory:[],patternTravel:0,lastPatternSample:0,dirBins:[],alternationStreak:0,repeatStreak:0,lastDirBin:-1,lateralDir:0,lateralTravel:0,lateralReversals:0,lastLateralReverseAt:0,hardRepeatUntil:0,hardRepeatConfidence:0,exhaustPressure:0,lowWarnedUntil:0});
  game.assaultToken=0;if(net.mode==='single'){game.soloAiNextAction=performance.now()+900;game.soloAiNextTransform=0;net.remoteCooldowns={q:0,e:0,f:0,dodge:0,parry:0};net.remote.keys.clear();net.local.keys.clear();net.remote.lmb=false;net.remote.rmb=false;net.local.lmb=false;net.local.rmb=false;}game.cameraRecoverUntil=0;game.cineTarget.set(0,1.25,0);anakin.root.position.set(0,0,2.15);obiwan.root.position.set(0,0,-1.18);anakin.root.rotation.y=Math.PI;obiwan.root.rotation.y=0;anakin.saberPivot.rotation.set(.08,0,-.34);obiwan.saberPivot.rotation.set(-.10,0,.36);saberSegment(anakin,game.playerBasePrev,game.playerTipPrev);saberSegment(obiwan,game.enemyBasePrev,game.enemyTipPrev);ui.playerName.textContent='ANAKIN SKYWALKER';if(ui.playerTag)ui.playerTag.textContent='CHOSEN ONE';ui.enemyName.textContent='OBI-WAN KENOBI';ui.qName.textContent='Force Push';ui.eName.textContent='Force Leap · S+E Backleap';ui.xName.textContent='Djem So Assault · Counterable';ui.vName.textContent='Become Vader';ui.moveName.textContent='ACTIVE RAGDOLL';ui.roundLabel.textContent='PHYSICS TEST';updateHUD();
}
function updateSoloCharacterSelection(changed='player'){
  const playerEl=document.getElementById('soloPlayerCharacter'),cpuEl=document.getElementById('soloComputerCharacter');
  if(!playerEl||!cpuEl)return;
  if(changed==='player')soloSelection.player=playerEl.value==='obiwan'?'obiwan':'anakin';
  else soloSelection.computer=cpuEl.value==='anakin'?'anakin':'obiwan';
  // Character-specific gameplay is bound to each actor; mirror battles are not implemented.
  if(soloSelection.player===soloSelection.computer){
    if(changed==='player')soloSelection.computer=soloSelection.player==='anakin'?'obiwan':'anakin';
    else soloSelection.player=soloSelection.computer==='anakin'?'obiwan':'anakin';
  }
  playerEl.value=soloSelection.player;cpuEl.value=soloSelection.computer;
  const label=(who)=>who==='anakin'?['FORM V · DJEM SO','Force Push · Djem So Assault · Darth Vader']:['FORM III · SORESU','Force Push · Soresu Breaker · Darth Kenobi'];
  for(const [slot,who] of [['Player',soloSelection.player],['Computer',soloSelection.computer]]){
    const [style,powers]=label(who);
    document.getElementById('solo'+slot+'Style').textContent=style;
    document.getElementById('solo'+slot+'Powers').textContent=powers;
    const card=document.getElementById('solo'+slot+'Card');card.classList.toggle('anakin-card',who==='anakin');card.classList.toggle('obiwan-card',who==='obiwan');
  }
}
document.getElementById('lanP1Character')?.addEventListener('change',e=>{if(net.role!=='p1'||game.active)return;setLanChoices(e.target.value,lanSelection.p2,true);});
document.getElementById('lanP2Character')?.addEventListener('change',e=>{if(net.role!=='p2'||game.active)return;lanSelection.p2=validCharacter(e.target.value);netSend({type:'character_request',character:lanSelection.p2});setLANStatus();});
document.getElementById('soloPlayerCharacter')?.addEventListener('change',()=>updateSoloCharacterSelection('player'));
document.getElementById('soloComputerCharacter')?.addEventListener('change',()=>updateSoloCharacterSelection('computer'));
updateSoloCharacterSelection('player');

function startGame(){if(net.role!=='p1'||!net.peerConnected)return;net.mode='multiplayer';ensureAudio();ui.intro.classList.remove('visible');document.body.classList.add('game-live');game.active=true;game.paused=false;resetDuel();setLANStatus();net.remoteCooldowns={q:0,e:0,f:0,dodge:0,parry:0};net.remote.lastRmb=false;net.remote.lastGuard=false;net.remote.lastLmb=false;net.remote.moveX=0;net.remote.moveY=0;camera.position.set(5.7,2.85,7.0);toast('LAN DUEL','#fff0df',`${displayCharacter(lanSelection.p1)} vs ${displayCharacter(lanSelection.p2)}`);netSend({type:'character_roster',p1:lanSelection.p1,p2:lanSelection.p2});netSend({type:'match',action:'start'});}
function startSingleGame(){if(net.role==='p2'||net.role==='spectator')return;net.mode='single';ensureAudio();ui.intro.classList.remove('visible');document.body.classList.add('game-live');game.active=true;game.paused=false;resetDuel();game.enemyNextAction=performance.now()+900;game.soloAiNextAction=performance.now()+1050;game.soloAiNextTransform=0;net.remote.keys.clear();net.local.keys.clear();net.local.lmb=false;net.local.rmb=false;net.remote.lmb=false;net.remote.rmb=false;game.padMoveX=game.padMoveY=0;camera.position.set(5.7,2.85,7.0);toast('SINGLE PLAYER','#fff0df',soloSelection.player==='obiwan'?'OBI-WAN vs ANAKIN AI':'ANAKIN vs OBI-WAN AI');setLANStatus();}
function returnRemoteToMenu(){
  net.reconnectPaused=false;
  game.active=false;game.paused=false;game.over=false;game.execution=false;net.mode='menu';net.cinematic=false;resetP2Prediction();
  net.local.keys.clear();net.local.lmb=false;net.local.rmb=false;net.local.moveX=0;net.local.moveY=0;
  ui.pausePanel.classList.remove('visible');ui.endPanel.classList.remove('visible');document.body.classList.remove('game-live','execution','manual-swing','manual-guard');
  resetDuel();ui.intro.classList.add('visible');showMenuPanel('home');setLANStatus();
}
function returnToMainMenu(){
  net.reconnectPaused=false;
  if(!game.active&&!document.body.classList.contains('game-live')){ui.intro.classList.add('visible');showMenuPanel('home');return;}
  const wasMultiplayer=net.mode==='multiplayer';
  if(wasMultiplayer&&netHost()&&net.peerConnected)netSend({type:'match',action:'menu'});
  game.active=false;game.paused=false;game.over=false;game.execution=false;net.mode='menu';net.cinematic=false;
  game.keys.clear();net.local.keys.clear();net.local.lmb=false;net.local.rmb=false;net.local.moveX=0;net.local.moveY=0;
  stopManualSaber(true);endPlayerGuard();resetP2Prediction();
  ui.pausePanel.classList.remove('visible');ui.endPanel.classList.remove('visible');document.body.classList.remove('game-live','execution','manual-swing','manual-guard');
  resetDuel();ui.intro.classList.add('visible');showMenuPanel('home');setLANStatus();
}
function togglePause(force){if(!game.active||game.execution||game.over)return;game.paused=force??!game.paused;ui.pausePanel.classList.toggle('visible',game.paused);if(game.paused){game.keys.clear();game.guard=false;stopManualSaber(false);document.body.classList.remove('manual-guard');} }
function showMenuPanel(name){
  if(window.MustafarMenu){window.MustafarMenu.select(name||'home');return;}
  const target=name||'home';
  document.querySelectorAll('.menu-panel').forEach(p=>p.classList.toggle('active',p.dataset.panel===target));
  document.querySelectorAll('.menu-nav-btn').forEach(b=>b.classList.toggle('active',b.dataset.menuPanel===(target==='single'?'home':target)));
  if(ui.menuStatusLine){ui.menuStatusLine.textContent=target==='multiplayer'?'MUSTAFAR · LAN LOBBY':target==='controls'?'MUSTAFAR · INPUT CONFIGURATION':target==='settings'?'MUSTAFAR · SETTINGS':target==='single'?'MUSTAFAR · SINGLE PLAYER':'MUSTAFAR · DUEL READY';}
}
// Menu handlers are bound by index.html before the WebGL module loads.
let renderPerfBoostApplied=false,renderPerfRatioApplied=0,renderPerfRemoteDirect=false;
const perfGovernor={scale:1,lowFor:0,highFor:0,lastSample:performance.now()};
// Render instrumentation measures main-thread time, not actual GPU duration.
const renderDiagnostics={pixelRatio:1,drawCalls:0,triangles:0,updateMs:0,renderMs:0};
// Open ?role=p2&profile=1 to compare rendering and input traffic on the laptop.
// CPU timings are measured; renderer submission time is NOT GPU execution time.
let showPerformanceProfile=new URLSearchParams(location.search).has('profile');
const webglDiagnostics=(()=>{
  try{
    const gl=renderer.getContext();
    const dbg=gl.getExtension('WEBGL_debug_renderer_info');
    const hardware=dbg?String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)||'unknown'):'GPU name unavailable';
    const software=/swiftshader|llvmpipe|softpipe|basic render driver|software renderer/i.test(hardware);
    return {hardware,software};
  }catch{return {hardware:'GPU unavailable',software:false};}
})();
let performanceOverlay=null;
function setPerformanceOverlay(visible){
  showPerformanceProfile=!!visible;
  if(!showPerformanceProfile){performanceOverlay?.remove();performanceOverlay=null;return;}
  if(performanceOverlay)return;
  performanceOverlay=document.createElement('pre');
  performanceOverlay.style.cssText='position:absolute;right:10px;top:54px;z-index:20;pointer-events:none;background:rgba(0,0,0,.78);color:#e5f2ff;border:1px solid rgba(255,255,255,.2);border-radius:6px;padding:8px;font:11px/1.4 monospace;white-space:pre;max-width:330px';
  document.body.appendChild(performanceOverlay);
  updatePerformanceOverlay();
}
setPerformanceOverlay(showPerformanceProfile);
function updatePerformanceOverlay(){
  if(!performanceOverlay)return;
  const d=renderDiagnostics;
  const renderW=Math.round(innerWidth*d.pixelRatio),renderH=Math.round(innerHeight*d.pixelRatio);
  performanceOverlay.textContent=`FPS: ${Math.round(net.renderFps)} | ${game.quality} | role: ${net.role}\nRender scale: ${d.pixelRatio.toFixed(2)}x | ${renderW}x${renderH}\nDisplay: ${innerWidth}x${innerHeight} | DPR: ${devicePixelRatio.toFixed(2)}\nDraw calls: ${d.drawCalls} | tris: ${d.triangles}\nJS update: ${d.updateMs.toFixed(2)} ms | render submission: ${d.renderMs.toFixed(2)} ms\nSnapshot: ${net.snapshotHz.toFixed(1)} Hz | ping: ${net.ping.toFixed(0)} ms\nAction ACK: ${net.lastActionLatency.toFixed(0)} ms | retries: ${net.inputRetries}\nBatched arena: ${staticBatchStats.removed} meshes -> ${staticBatchStats.combined} draws\nWebGL renderer: ${webglDiagnostics.hardware}\n${webglDiagnostics.software?'WARNING: SOFTWARE GRAPHICS\n':''}GPU execution time not measured`;
  performanceOverlay.style.color=webglDiagnostics.software?'#ffc76d':'#e5f2ff';
}
const shadowRefresh={last:0};
function configureRemoteShadowBudget(){
  // Shadow maps are local render resources and have no gameplay effect.
  // A 2048px atlas uses 1/4 the texels of the 4096px host atlas.
  const desired=net.role==='p2'||net.role==='spectator'?2048:4096;
  if(moon.shadow.mapSize.x===desired)return;
  moon.shadow.mapSize.set(desired,desired);
  if(moon.shadow.map){moon.shadow.map.dispose();moon.shadow.map=null;}
  renderer.shadowMap.needsUpdate=true;shadowRefresh.last=0;
}
function renderPixelRatio(boosted=false){
  // A full DPR=2 client makes four times the pixels of DPR=1, *before* bloom.
  // P2 needs smooth inputs and snapshot interpolation more than ultra-fine SSAO.
  const cinematic=game.quality==='cinematic',remote=net.role==='p2'||net.role==='spectator';
  const cap=boosted?(cinematic?1.25:1.0):(cinematic?2.0:1.25);
  const clientBudget=remote?(cinematic?1.35:.95):cap;
  return Math.max(.50,Math.min(devicePixelRatio,cap,clientBudget)*perfGovernor.scale);
}
function useDirectRemoteRendering(){return net.role==='p2'&&game.quality==='performance';}
function updateFrameBudget(now){
  const elapsed=Math.max(0,Math.min(.25,(now-perfGovernor.lastSample)/1000));perfGovernor.lastSample=now;
  // Adaptive client scaling is independent of LAN simulation / input cadence.
  // React sooner on weak P2 GPUs, but use separate slow-down/recovery bands
  // so marginal FPS does not cause resize-thrashing.
  if(!game.active||game.paused){
    perfGovernor.lowFor=perfGovernor.highFor=0;return;
  }
  const fps=net.renderFps;
  const remote=net.role==='p2'||net.role==='spectator';
  const lowThreshold=remote?46:50;
  if(fps>0&&fps<lowThreshold){perfGovernor.lowFor+=elapsed;perfGovernor.highFor=0;}
  else if(fps>(remote?55:56)){perfGovernor.highFor+=elapsed;perfGovernor.lowFor=0;}
  else{perfGovernor.lowFor=Math.max(0,perfGovernor.lowFor-elapsed*.5);perfGovernor.highFor=0;}
  const reductionDelay=remote?(fps>0&&fps<30?1.35:1.85):(fps>0&&fps<30?1.0:2.4);
  if(perfGovernor.lowFor>=reductionDelay){
    const step=remote?(fps>0&&fps<30?.11:.075):(fps>0&&fps<30?.14:(fps<40?.10:.06));
    perfGovernor.scale=Math.max(remote?.55:.50,Math.round((perfGovernor.scale-step)*100)/100);perfGovernor.lowFor=0;
  }
  const recoveryDelay=remote?3.6:4.5;
  if(perfGovernor.highFor>=recoveryDelay){
    perfGovernor.scale=Math.min(1,Math.round((perfGovernor.scale+(remote?.11:.12))*100)/100);
    perfGovernor.highFor=0;
  }
}
function refreshShadowAtlas(now){
  // Full 4096px shadow-map detail remains intact. Reduce the *frequency*
  // only when a persistent bottleneck would otherwise repaint it each frame.
  const stressed=game.active&&!game.paused&&net.renderFps>0&&net.renderFps<40;
  // Remote clients redraw character shadows less often, and at 2048px.
  const remote=typeof net!=='undefined'&&(net.role==='p2'||net.role==='spectator');
  const interval=remote?(stressed?135:85):(stressed?(net.renderFps<28?90:68):(game.quality==='cinematic'?42:55));
  if(now-shadowRefresh.last>=interval){renderer.shadowMap.needsUpdate=true;shadowRefresh.last=now;}
}
let postProcessingFailed=false;
function applyRenderPipeline(boosted=false,force=false){
  const direct=useDirectRemoteRendering();
  if(postProcessingFailed&&!direct)return;
  const ratio=renderPixelRatio(boosted);
  if(!force&&renderPerfBoostApplied===boosted&&Math.abs(renderPerfRatioApplied-ratio)<.04&&renderPerfRemoteDirect===direct)return;
  try{
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth,innerHeight);
    if(!direct&&!postProcessingFailed){
      // Do not reallocate an unused full-resolution composer during P2's
      // adaptive direct-rendering mode. Such allocations can create hitches.
      composer.setPixelRatio?.(ratio);
      // SSAO's scene depth/normal passes are disproportionately expensive on
      // a large screen; keep cinematic bloom but omit SSAO on the remote view.
      ssao.enabled=game.quality==='cinematic'&&!boosted&&net.role!=='p2'&&net.role!=='spectator';
      bloom.strength=game.quality==='cinematic'?.92:.62;
      bloom.radius=game.quality==='cinematic'?(boosted?.22:.30):(boosted?.13:.18);
      composer.setSize(innerWidth,innerHeight);
    }
    renderPerfBoostApplied=boosted;renderPerfRatioApplied=ratio;renderPerfRemoteDirect=direct;
    if(typeof renderDiagnostics!=='undefined')renderDiagnostics.pixelRatio=ratio;
  }catch(err){
    // Broken shader/framebuffer allocation must not crash the UI or the input loop.
    postProcessingFailed=true;
    console.warn('Post-processing unavailable; switching to direct rendering.',err);
    try{renderer.setSize(innerWidth,innerHeight);}catch{}
  }
}
function requestCinematicPerformanceBoost(duration=1200){game.cinematicPerfUntil=Math.max(game.cinematicPerfUntil||0,performance.now()+Math.max(120,duration));}
function updateRenderPerformance(now=performance.now()){applyRenderPipeline(now<(game.cinematicPerfUntil||0),false);}
function setQuality(){game.quality=game.quality==='cinematic'?'performance':'cinematic';ui.qualityBtn.textContent=game.quality==='cinematic'?'CINEMATIC QUALITY':'PERFORMANCE QUALITY';applyRenderPipeline(performance.now()<(game.cinematicPerfUntil||0),true);}
function sendArenaSettings(){if(netHost()&&net.connected&&net.peerConnected)netSend({type:'combat_event',seq:++net.eventSeq,event:{kind:'arena_settings',expanded:arenaOptions.expanded,size:arenaOptions.size,lethalLava:arenaOptions.lethalLava,saberFocus:typeof saberFocusEnabled==='boolean'?saberFocusEnabled:true}});}
function toggleSaberFocus(){
  if(net.role==='p2'||net.role==='spectator')return;
  applySaberFocus(!saberFocusEnabled,true);sendArenaSettings();
  toast(saberFocusEnabled?'SABER FOCUS ENABLED':'CLASSIC COMBAT ENABLED',saberFocusEnabled?'#c7edff':'#d7dce5',saberFocusEnabled?'COMBOS · POSTURE · DODGE FATIGUE':'ORIGINAL COMBAT BEHAVIOUR');
}
function toggleArenaSize(){
  if(net.role==='p2'||net.role==='spectator')return;
  const next=(arenaOptions.size+1)%ARENA_SIZES.length;
  applyArenaSettings(next>0,arenaOptions.lethalLava,next);sendArenaSettings();
  toast(ARENA_LABELS[next],'#dce8ef',next===2?'COLOSSAL DUEL SPACE · NO EXTRA WORLD GEOMETRY':next===1?'LARGER DUEL SPACE ENABLED':'ORIGINAL DUEL SPACE');
}
function toggleLethalLava(){if(net.role==='p2'||net.role==='spectator')return;applyArenaSettings(arenaOptions.expanded,!arenaOptions.lethalLava,arenaOptions.size);sendArenaSettings();toast(arenaOptions.lethalLava?'LETHAL LAVA ENABLED':'LETHAL LAVA DISABLED',arenaOptions.lethalLava?'#ff9567':'#dce8ef',arenaOptions.lethalLava?'FALLING OFF = INSTANT DEFEAT':'EDGE PROTECTION RESTORED');}

ui.startBtn.addEventListener('click',startGame);ui.singleStartBtn?.addEventListener('click',startSingleGame);ui.qualityBtn.addEventListener('click',setQuality);ui.arenaSizeBtn?.addEventListener('click',toggleArenaSize);ui.saberFocusBtn?.addEventListener('click',toggleSaberFocus);ui.lavaRuleBtn?.addEventListener('click',toggleLethalLava);ui.rematchBtn.addEventListener('click',()=>{if(!netHost())return;resetDuel();if(multiplayerActive())netSend({type:'match',action:'reset'});});ui.pauseBtn.addEventListener('click',()=>{if(netHost())togglePause();});ui.resumeBtn.addEventListener('click',()=>{if(netHost())togglePause(false);});ui.restartBtn.addEventListener('click',()=>{if(!netHost())return;togglePause(false);resetDuel();if(multiplayerActive())netSend({type:'match',action:'reset'});});ui.returnMenuBtn?.addEventListener('click',()=>{if(net.role==='p2'||net.role==='spectator')returnRemoteToMenu();else returnToMainMenu();});
applySaberFocus(saberFocusEnabled);
function tryPlayerAttack(){return false;}

// ---------------------------------------------------------------------------
// v1.46 standard Gamepad API input. Keyboard + mouse remain active in parallel.
// Standard mapping: A0 B1 X2 Y3 LB4 RB5 LT6 RT7 Back8 Start9 L3 10 R3 11 DPadUp12.
// ---------------------------------------------------------------------------
const PAD={index:null,name:'',connected:false,activated:false,prev:Array(18).fill(false),cur:Array(18).fill(false),lastActivity:0,lastUi:0,aimX:0,aimY:0};
const PAD_POINTER_ID=-946;
function padAxis(v,d=.16){v=Number(v)||0;const a=Math.abs(v);if(a<=d)return 0;return Math.sign(v)*clamp((a-d)/(1-d),0,1);}
function padPressed(gp,i,threshold=.45){const b=gp?.buttons?.[i];return !!b&&(b.pressed||Number(b.value||0)>threshold);}
function rawGamepadActivity(gp){
  if(!gp)return false;
  for(let i=0;i<(gp.buttons?.length||0);i++){const b=gp.buttons[i];if(b&&(b.pressed||Number(b.value||0)>.22))return true;}
  for(let i=0;i<(gp.axes?.length||0);i++)if(Math.abs(Number(gp.axes[i])||0)>.28)return true;
  return false;
}
function getActiveGamepad(){
  if(!navigator.getGamepads)return null;const pads=navigator.getGamepads();
  if(PAD.index!==null&&pads[PAD.index]?.connected)return pads[PAD.index];
  let fallback=null;
  for(const gp of pads){
    if(!gp?.connected)continue;
    if(!fallback)fallback=gp;
    if(rawGamepadActivity(gp)){PAD.index=gp.index;return gp;}
  }
  return fallback;
}
function updateControllerUI(gp){
  if(!ui.controllerStrip)return;const connected=!!gp,active=connected&&PAD.activated;
  ui.controllerStrip.dataset.connected=connected?'true':'false';ui.controllerStrip.dataset.active=active?'true':'false';
  if(!connected){
    if(ui.controllerTitle)ui.controllerTitle.textContent='CONTROLLER NOT DETECTED';
    if(ui.controllerStatus)ui.controllerStatus.textContent='Connect a wired Xbox controller, then press any controller button while this page is focused.';
    if(ui.controllerPrompt)ui.controllerPrompt.textContent='PRESS ANY CONTROLLER BUTTON';
    if(ui.controllerMeta)ui.controllerMeta.textContent=navigator.getGamepads?'Gamepad API waiting…':'Gamepad API unavailable in this browser';
    return;
  }
  const label=(gp.id||'Standard Gamepad').replace(/\s*\([^)]*\)\s*/g,' ').trim(),mapping=gp.mapping||'non-standard',meta=`${mapping} mapping · ${gp.buttons?.length||0} buttons · ${gp.axes?.length||0} axes · pad #${gp.index}`;
  if(active){
    if(ui.controllerTitle)ui.controllerTitle.textContent='CONTROLLER ACTIVE';
    if(ui.controllerStatus)ui.controllerStatus.textContent=`${label} · controlling ${net.role==='p2'?displayCharacter(lanSelection.p2):net.role==='p1'?displayCharacter(lanSelection.p1):'spectator view'}`;
    if(ui.controllerPrompt)ui.controllerPrompt.textContent='INPUT ACTIVE';
  }else{
    if(ui.controllerTitle)ui.controllerTitle.textContent='CONTROLLER DETECTED';
    if(ui.controllerStatus)ui.controllerStatus.textContent=`${label} · press any button or move a stick to activate it for this page.`;
    if(ui.controllerPrompt)ui.controllerPrompt.textContent='PRESS ANY CONTROLLER BUTTON';
  }
  if(ui.controllerMeta)ui.controllerMeta.textContent=meta;
}
function recenterPadSaber(now=performance.now()){
  PAD.aimX=PAD.aimY=0;
  if(localObiWanControls()){updateP2VisualPointer(0,0,now);net.local.mx=0;net.local.my=0;markP2InputDirty();}
  else if(net.role==='p1')updatePlayerPointerNormalized(0,0,now);
}
function gamepadPrimaryAction(action){if(game.assaultActive){if(action==='dodge')trySpecialReaction(false,'dodge');return;}
  if(localObiWanControls()){sendP2Input(action);return;}
  if(net.role!=='p1'||!game.active||game.paused||game.over||game.execution)return;
  if(comboOpening(anakin)&&['q','e','x','f','v'].includes(action))return;
  if(anakin.ragdoll.active&&bufferRecoveryAction(anakin,action))return;
  if(action==='q')forcePush();else if(action==='e')forceLeap();else if(action==='x')djemSoAssault();else if(action==='v')becomeVader();else if(action==='f')playerGuardBreak();else if(action==='dodge')playerDodge();
}
function pollGamepad(now){
  const gp=getActiveGamepad();
  if(!gp){if(PAD.connected){PAD.connected=false;PAD.activated=false;PAD.index=null;PAD.name='';game.padMoveX=game.padMoveY=0;net.local.moveX=net.local.moveY=0;updateControllerUI(null);}return;}
  if(!PAD.connected||PAD.name!==gp.id){PAD.connected=true;PAD.name=gp.id||'Gamepad';PAD.prev.fill(false);PAD.cur.fill(false);updateControllerUI(gp);}
  const mx=padAxis(gp.axes?.[0]),my=-padAxis(gp.axes?.[1]),rx=padAxis(gp.axes?.[2]),ry=padAxis(gp.axes?.[3]);
  const buttons=PAD.prev,cur=PAD.cur;let anyButton=false;for(let i=0;i<18;i++){cur[i]=padPressed(gp,i,(i===6||i===7)?0.30:0.45);anyButton=anyButton||cur[i];}
  const meaningful=Math.hypot(mx,my)>.05||Math.hypot(rx,ry)>.05||anyButton;
  if(!PAD.activated){
    if(!meaningful){if(now-PAD.lastUi>450){PAD.lastUi=now;updateControllerUI(gp);}return;}
    PAD.activated=true;PAD.index=gp.index;PAD.lastActivity=now;for(let i=0;i<18;i++)buttons[i]=cur[i];updateControllerUI(gp);return;
  }
  if(meaningful)PAD.lastActivity=now;
  if(net.role==='p1'&&!soloAsObiWan()){
    game.padMoveX=mx;game.padMoveY=my;
    if(Math.hypot(rx,ry)>.025||cur[6]||cur[7]){PAD.aimX=rx;PAD.aimY=ry;updatePlayerPointerNormalized(PAD.aimX,PAD.aimY,now);}
    if(cur[7]&&!buttons[7]){ensureAudio();startManualSaber({pointerId:PAD_POINTER_ID});}
    if(!cur[7]&&buttons[7]&&game.manualSaber.pointerId===PAD_POINTER_ID)stopManualSaber(false);
    if(cur[6]&&!buttons[6])beginPlayerGuard();if(!cur[6]&&buttons[6])endPlayerGuard();
    if(cur[4]&&!buttons[4])gamepadPrimaryAction('dodge');
    if((cur[5]&&!buttons[5])||(cur[1]&&!buttons[1]))gamepadPrimaryAction('q');
    if(cur[0]&&!buttons[0])gamepadPrimaryAction('e');
    if(cur[2]&&!buttons[2])gamepadPrimaryAction('f');
    if(cur[3]&&!buttons[3])gamepadPrimaryAction('x');
    if(cur[12]&&!buttons[12])gamepadPrimaryAction('v');
    if(cur[11]&&!buttons[11])recenterPadSaber(now);
    if(cur[9]&&!buttons[9]){
      if(ui.intro.classList.contains('visible')){const panel=document.querySelector('.menu-panel.active')?.dataset.panel;if(panel==='single')startSingleGame();else if(panel==='multiplayer'&&net.peerConnected)startGame();else if(panel==='home')showMenuPanel('single');}
      else if(ui.endPanel.classList.contains('visible')){resetDuel();netSend({type:'match',action:'reset'});}
      else togglePause();
    }
  }else if(localObiWanControls()){
    if(Math.abs(net.local.moveX-mx)>.015||Math.abs(net.local.moveY-my)>.015){net.local.moveX=mx;net.local.moveY=my;markP2InputDirty();}
    if(Math.hypot(rx,ry)>.025||cur[6]||cur[7]){PAD.aimX=rx;PAD.aimY=ry;updateP2VisualPointer(PAD.aimX,PAD.aimY,now);net.local.mx=PAD.aimX;net.local.my=PAD.aimY;markP2InputDirty();}
    if(cur[7]!==buttons[7]){net.local.lmb=cur[7];if(cur[7]){const s=net.p2Saber;s.controlX=net.local.mx*.68;s.controlY=net.local.my*.68;s.prevX=net.local.mx;s.prevY=net.local.my;s.lastSample=now;}markP2InputDirty();}
    if(cur[6]!==buttons[6]){net.local.rmb=cur[6];markP2InputDirty();}
    if(cur[4]&&!buttons[4])sendP2Input('dodge');
    if((cur[5]&&!buttons[5])||(cur[1]&&!buttons[1]))sendP2Input('q');
    if(cur[0]&&!buttons[0])sendP2Input('e');
    if(cur[2]&&!buttons[2])sendP2Input('f');
    if(cur[3]&&!buttons[3])sendP2Input('x');
    if(cur[12]&&!buttons[12])sendP2Input('v');
    if(cur[11]&&!buttons[11])recenterPadSaber(now);
  }
  for(let i=0;i<18;i++)buttons[i]=cur[i];
}
addEventListener('gamepadconnected',e=>{if(PAD.index===null)PAD.index=e.gamepad.index;PAD.connected=true;PAD.activated=false;PAD.name=e.gamepad.id||'Gamepad';PAD.prev.fill(false);PAD.cur.fill(false);updateControllerUI(e.gamepad);});
addEventListener('gamepaddisconnected',e=>{if(PAD.index===e.gamepad.index){PAD.index=null;PAD.connected=false;PAD.activated=false;PAD.name='';PAD.prev.fill(false);PAD.cur.fill(false);game.padMoveX=game.padMoveY=0;net.local.moveX=net.local.moveY=0;updateControllerUI(null);}});
renderer.domElement.addEventListener('pointermove',e=>{
  if(localObiWanControls()){
    const r=renderer.domElement.getBoundingClientRect(),now=performance.now();
    const mx=clamp(((e.clientX-r.left)/Math.max(1,r.width))*2-1,-1,1),my=clamp(((e.clientY-r.top)/Math.max(1,r.height))*2-1,-1,1);updateP2VisualPointer(mx,my,now);net.local.mx=mx;net.local.my=my;
    markP2InputDirty();flushP2Input(now);return;
  }
  if(net.role==='spectator')return;updatePointerPosition(e);
});
renderer.domElement.addEventListener('pointerdown',e=>{
  if(localObiWanControls()){
    ensureAudio();e.preventDefault();try{renderer.domElement.setPointerCapture(e.pointerId);}catch{}if(e.button===0){net.local.lmb=true;const s=net.p2Saber;s.controlX=net.local.mx*.68;s.controlY=net.local.my*.68;s.prevX=net.local.mx;s.prevY=net.local.my;s.lastSample=performance.now();sendP2Input();}if(e.button===2){net.local.rmb=true;sendP2Input();}return;
  }
  if(net.role==='spectator')return;updatePointerPosition(e);
  if(!game.active||game.paused||game.over||game.execution||game.assaultActive||anakin.ragdoll.active||game.forceLeapActive)return;
  if(e.button===0)startManualSaber(e);if(e.button===2)beginPlayerGuard();
});
renderer.domElement.addEventListener('pointerup',e=>{
  if(localObiWanControls()){if(e.button===0)net.local.lmb=false;if(e.button===2)net.local.rmb=false;try{renderer.domElement.releasePointerCapture(e.pointerId);}catch{}sendP2Input();return;}
  if(net.role==='spectator')return;if(e.button===0&&game.manualSaber.pointerId===e.pointerId)stopManualSaber(false);if(e.button===2)endPlayerGuard();
});
renderer.domElement.addEventListener('pointercancel',e=>{
  if(localObiWanControls()){net.local.lmb=false;net.local.rmb=false;sendP2Input();return;}
  if(net.role==='spectator')return;if(game.manualSaber.pointerId===e.pointerId)stopManualSaber(true);endPlayerGuard();
});
renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{
  if(e.code==='F8'){e.preventDefault();if(!e.repeat)setPerformanceOverlay(!showPerformanceProfile);return;}
  if(localObiWanControls()){
    if(e.code==='Escape'&&soloAsObiWan()){e.preventDefault();togglePause();return;}
    if(!game.active||game.paused){return;}
    ensureAudio();if(['Space','KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','KeyQ','KeyE','KeyX','KeyV','KeyF'].includes(e.code))e.preventDefault();
    net.local.keys.add(e.code);
    if(!e.repeat){
      if(e.code==='KeyQ')sendP2Input('q');else if(e.code==='KeyE')sendP2Input('e');else if(e.code==='KeyX')sendP2Input('x');else if(e.code==='KeyV')sendP2Input('v');else if(e.code==='KeyF')sendP2Input('f');else if(e.code==='ShiftLeft'||e.code==='ShiftRight')sendP2Input('dodge');else sendP2Input();
    }else markP2InputDirty();
    return;
  }
  if(net.role==='spectator')return;
  if(e.code==='Escape'){e.preventDefault();togglePause();return;}if(!game.active)return;
  if(['Space','KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','KeyQ','KeyE','KeyX','KeyV','KeyF','KeyR'].includes(e.code))e.preventDefault();
  game.keys.add(e.code);if(game.paused)return;
  if(anakin.ragdoll.active&&!e.repeat){const action={KeyQ:'q',KeyE:'e',KeyX:'x',KeyF:'f',Space:'guard'}[e.code];if(action){bufferRecoveryAction(anakin,action);return;}}
  if(comboOpening(anakin)&&['KeyQ','KeyE','KeyX','KeyF','KeyV'].includes(e.code))return;
  if(game.assaultActive){if(!e.repeat&&(e.code==='ShiftLeft'||e.code==='ShiftRight'))playerDodge();else if(!e.repeat&&e.code==='Space')beginPlayerGuard();return;}if(game.forceLeapActive)return;
  if(e.code==='Space')beginPlayerGuard();if(e.repeat)return;
  if(e.code==='KeyQ')forcePush();else if(e.code==='KeyE')forceLeap();else if(e.code==='KeyX')djemSoAssault();else if(e.code==='KeyV')becomeVader();else if(e.code==='KeyF')playerGuardBreak();else if(e.code==='ShiftLeft'||e.code==='ShiftRight')playerDodge();else if(e.code==='KeyR'){resetDuel();netSend({type:'match',action:'reset'});}
});
addEventListener('keyup',e=>{
  if(localObiWanControls()){net.local.keys.delete(e.code);sendP2Input();return;}
  if(net.role==='spectator')return;game.keys.delete(e.code);if(e.code==='Space')endPlayerGuard();
});
function releaseControlsOnFocusLoss(){
  // Releasing Alt+Tab outside the browser does not generate keyup/pointerup.
  game.keys.clear();net.local.keys.clear();
  net.local.lmb=false;net.local.rmb=false;net.local.moveX=0;net.local.moveY=0;
  game.padMoveX=0;game.padMoveY=0;
  PAD.prev.fill(false);PAD.cur.fill(false);
  if(game.manualSaber.active)stopManualSaber(true);
  if(game.guard)endPlayerGuard();
  if(localObiWanControls()&&net.connected)sendP2Input();
}
addEventListener('blur',releaseControlsOnFocusLoss);
document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseControlsOnFocusLoss();});

// ---------------------------------------------------------------------------
// Camera, atmosphere, frame update
// ---------------------------------------------------------------------------
let idleAngle=.72;
const cameraOcclusionRay=new THREE.Raycaster();
const cameraOcclusionTargets=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];
const cameraOcclusionMeshes=pylonOccluders.flatMap(g=>g.userData.fadeMeshes);
const cameraBlockedPylons=new Set();let lastCameraOcclusionScan=0;
function updateCameraOcclusion(dt){
  if(!pylonOccluders.length)return;
  // P2 receives updated camera snapshots; raycast occluders at 20 Hz, fade every frame.
  const now=performance.now(),scan=net.role!=='p2'||now-lastCameraOcclusionScan>=50;
  if(scan){lastCameraOcclusionScan=now;cameraBlockedPylons.clear();}
  const a=anakin.root.position,b=obiwan.root.position;
  cameraOcclusionTargets[0].copy(a).setY(a.y+1.28);
  cameraOcclusionTargets[1].copy(b).setY(b.y+1.28);
  cameraOcclusionTargets[2].copy(a).lerp(b,.5).setY(Math.max(a.y,b.y)+1.18);
  const origin=camera.position;
  if(scan)for(const target of cameraOcclusionTargets){
    const dir=V3E.copy(target).sub(origin),maxDist=dir.length();if(maxDist<.05)continue;dir.divideScalar(maxDist);
    cameraOcclusionRay.set(origin,dir);cameraOcclusionRay.near=.05;cameraOcclusionRay.far=Math.max(.05,maxDist-.18);
    const hits=cameraOcclusionRay.intersectObjects(cameraOcclusionMeshes,false);
    for(const hit of hits){const g=hit.object.userData.occlusionPylon;if(g)cameraBlockedPylons.add(g);}
  }
  for(const g of pylonOccluders){
    g.userData.fadeTarget=cameraBlockedPylons.has(g)?.14:1;
    const rate=cameraBlockedPylons.has(g)?11:5.5;
    const k=1-Math.exp(-rate*dt);g.userData.fade=lerp(g.userData.fade,g.userData.fadeTarget,k);
    const alpha=g.userData.fade;
    for(const m of g.userData.fadeMeshes){
      const mats=Array.isArray(m.material)?m.material:[m.material];
      for(const mat of mats){mat.opacity=alpha;mat.depthWrite=alpha>.92;}
    }
  }
}
function updateCamera(dt,now){
  // An interrupted X attack must never leave a locked, free-floating camera.
  if(game.cineCameraLock&&!game.assaultActive&&!game.execution&&!game.ascensionCinematic)endCinematicCameraLock();
  if(!game.active){idleAngle+=dt*.07;const r=8.9;camera.position.lerp(new THREE.Vector3(Math.sin(idleAngle)*r,3.8,Math.cos(idleAngle)*r),.025);game.cineTarget.lerp(new THREE.Vector3(0,1.18,0),.08);camera.lookAt(game.cineTarget);return;}
  if(game.execution||game.ascensionCinematic||game.cineCameraLock){updateCinematicCameraTracking();camera.up.set(0,1,0);camera.lookAt(game.cineTarget);updateCameraOcclusion(dt);return;}
  const localF=localObiWanControls()?obiwan:anakin,oppF=localObiWanControls()?anakin:obiwan,p=localF.root.position,e=oppF.root.position,mid=V3A.copy(p).add(e).multiplyScalar(.5);
  const rag=anakin.ragdoll.active||obiwan.ragdoll.active, ass=game.assaultActive;
  const leapViewActive=game.leapCameraHold&&now<game.leapCameraHold.releaseUntil;
  mid.y=leapViewActive?1.25+Math.max(p.y,e.y)*.47:(rag?1.02:(ass?1.52:1.34));
  const focus=V3F.copy(mid).addScaledVector(localF.physics.velocity.clone().add(oppF.physics.velocity).multiplyScalar(.5),.10); focus.y=mid.y;
  const back=V3B.copy(p).sub(e).setY(0);if(back.lengthSq()<.001)back.set(0,0,1);back.normalize();const leapView=game.leapCameraHold&&now<game.leapCameraHold.releaseUntil;
  if(leapView){
    const held=game.leapCameraHold;
    if(now<held.until)back.copy(held.back);
    else{
      // Orbit around the pair after landing instead of cutting across them.
      const a0=Math.atan2(held.back.z,held.back.x),a1=Math.atan2(back.z,back.x);
      const delta=Math.atan2(Math.sin(a1-a0),Math.cos(a1-a0));
      const t=smooth(clamp((now-held.until)/(held.releaseUntil-held.until),0,1));
      back.set(Math.cos(a0+delta*t),0,Math.sin(a0+delta*t));
    }
  }
  const right=V3C.set(back.z,0,-back.x);
  const dist=p.distanceTo(e),sideBias=clamp((anakin.physics.velocity.x-obiwan.physics.velocity.x)*.06,-.55,.55);
  const desired=V3D.copy(mid).addScaledVector(back,(rag?5.55:(ass?4.65:5.05))+dist*.34).addScaledVector(right,(rag?2.95:(ass?2.45:2.15))+sideBias);
  desired.y=(rag?4.35:(ass?3.62:3.38))+dist*.16+(leapViewActive?Math.max(p.y,e.y)*.30:0);
  if(game.cameraShake>0){desired.x+=(Math.random()-.5)*game.cameraShake;desired.y+=(Math.random()-.5)*game.cameraShake*.7;desired.z+=(Math.random()-.5)*game.cameraShake;game.cameraShake=Math.max(0,game.cameraShake-dt*.9);}
  const recovering=now<(game.cameraRecoverUntil||0);
  const posK=1-Math.exp(-(leapViewActive?9.2:(recovering?12.5:6.8))*dt), lookK=1-Math.exp(-(leapViewActive?11.5:(recovering?14.0:5.55))*dt);camera.position.lerp(desired,posK);game.cineTarget.lerp(focus,lookK);
  camera.fov=lerp(camera.fov,clamp(42+dist*1.05,43,50),.05);camera.updateProjectionMatrix();camera.lookAt(game.cineTarget);updateCameraOcclusion(dt);
}
const emberTempMatrix=new THREE.Matrix4(),emberTempPosition=new THREE.Vector3(),emberTempScale=new THREE.Vector3(),emberTempQuat=new THREE.Quaternion();
function updateAtmosphere(dt,now){
  if(deathStarVoidActive){lavaKey.intensity=0;lavaFill.intensity=0;return;}
  lavaMat.uniforms.uTime.value=now*.001;skyMat.uniforms.uTime.value=now*.001;for(const c of ENV.children){if(c.userData?.lavaFall&&c.material.uniforms)c.material.uniforms.uTime.value=now*.001;}
  const a=ash.geometry.attributes.position,s=ash.userData.speed;for(let i=0;i<ashCount;i++){a.array[i*3+1]+=s[i]*dt;a.array[i*3]+=Math.sin(now*.0004+i)*dt*.05;if(a.array[i*3+1]>14)a.array[i*3+1]=-2;}a.needsUpdate=true;
  for(const sm of smokeSprites){sm.position.y+=sm.userData.rise*dt;sm.position.x=sm.userData.baseX+Math.sin(now*.00017+sm.userData.phase)*1.15;if(sm.position.y>10)sm.position.y=-1;sm.material.rotation+=dt*.012;}
  const m=emberTempMatrix,p=emberTempPosition,sc=emberTempScale,q=emberTempQuat;for(let i=0;i<emberCount;i+=2){embers.getMatrixAt(i,m);m.decompose(p,q,sc);p.y+=dt*(.35+(i%9)*.045);p.x+=Math.sin(now*.001+i)*dt*.06;if(p.y>9)p.y=-1;m.compose(p,q,sc);embers.setMatrixAt(i,m);}embers.instanceMatrix.needsUpdate=true;
  const ascGlow=(game.ascensionCinematic?7:(game.playerAscended||game.enemyAscended?3.2:0));lavaKey.intensity=9.5+ascGlow+Math.sin(now*.003)*1.2+Math.sin(now*.009)*.45;lavaFill.intensity=6.7+ascGlow*.58+Math.sin(now*.0024+1)*.9;
}
function updateFighterStates(dt,now){
  if(obiwan.ragdoll.active||now<game.enemyGuardBrokenUntil||now<game.enemyStaggerUntil){game.enemyGuard=false;game.enemyParryReadyUntil=0;}
  if(anakin.ragdoll.active||now<game.playerGuardBrokenUntil||now<game.playerStaggerUntil){game.guard=false;game.parryWindowUntil=0;}
  // Strong lock-on during attack wind-up/active frames. Root yaw remains aimed at the
  // opponent while authored torso/arm motion plays locally, preventing attacks from
  // drifting off-axis when either fighter is circling.
  if(!anakin.ragdoll.active&&((game.playerMove&&now<=game.playerActiveEnd)||game.manualSaber.active||game.guard))faceTarget(anakin,obiwan,.92);
  if(!obiwan.ragdoll.active&&((game.enemyMove&&now<=game.enemyActiveEnd)||game.enemyManualSaber.active||game.enemyGuard))faceTarget(obiwan,anakin,.92);
  if(game.playerMove&&game.queuedDir&&now>game.playerRecoveryEnd-105&&!game.guard){const q=game.queuedDir;game.queuedDir=null;game.playerMove=null;game.playerRecoveryEnd=0;const next=selectPlayerMove(q);startPlayerMove(next);}
  if(game.playerMove&&now>game.playerRecoveryEnd){game.playerMove=null;game.playerActiveStart=game.playerActiveEnd=0;}
  if(game.enemyMove&&now>game.enemyRecoveryEnd){game.enemyMove=null;game.enemyActiveStart=game.enemyActiveEnd=0;}
  if(game.enemyGuard&&now>game.enemyGuardUntil)game.enemyGuard=false;
  const pSwinging=game.manualSaber.active&&game.manualSaber.swingEnergy>.34&&now>=game.playerExhaustUntil;
  const pThreat=staminaAttackTax(game.manualSaber);
  if(game.guard){game.stamina=Math.max(0,game.stamina-dt*3.1);if(game.stamina<=0){game.guard=false;game.playerStaggerUntil=now+400;toast('GUARD EXHAUSTED','#ffc36b','',false);}}
  else if(pSwinging){game.stamina=Math.max(0,game.stamina-dt*(4.4+pThreat*4.9));game.playerStaminaRegenDelayUntil=Math.max(game.playerStaminaRegenDelayUntil,now+620);if(game.stamina<24)lowStaminaCue(false,now);if(game.stamina<=12)game.manualSaber.exhaustPressure=clamp(game.manualSaber.exhaustPressure+dt*(1.05+pThreat*.92),0,2.2);else game.manualSaber.exhaustPressure=Math.max(0,game.manualSaber.exhaustPressure-dt*.9);if(game.stamina<=0&&game.manualSaber.exhaustPressure>.34)triggerSaberExhaustion(false,now);}
  else if(now>=game.playerStaminaRegenDelayUntil&&now>=game.playerExhaustUntil)game.stamina=Math.min(100,game.stamina+dt*(game.playerAscended?34:(game.vader?20:16)));
  else game.manualSaber.exhaustPressure=Math.max(0,game.manualSaber.exhaustPressure-dt*1.25);
  const enemyManualActive=game.enemyManualSaber.active&&game.enemyManualSaber.swingEnergy>.34&&now>=game.enemyExhaustUntil;
  const eThreat=staminaAttackTax(game.enemyManualSaber);
  if(multiplayerActive()&&game.enemyGuard)game.enemyStamina=Math.max(0,game.enemyStamina-dt*2.15);
  else if(enemyManualActive){game.enemyStamina=Math.max(0,game.enemyStamina-dt*(4.4+eThreat*4.9));game.enemyStaminaRegenDelayUntil=Math.max(game.enemyStaminaRegenDelayUntil,now+620);if(game.enemyStamina<24)lowStaminaCue(true,now);if(game.enemyStamina<=12)game.enemyManualSaber.exhaustPressure=clamp(game.enemyManualSaber.exhaustPressure+dt*(1.05+eThreat*.92),0,2.2);else game.enemyManualSaber.exhaustPressure=Math.max(0,game.enemyManualSaber.exhaustPressure-dt*.9);if(game.enemyStamina<=0&&game.enemyManualSaber.exhaustPressure>.34)triggerSaberExhaustion(true,now);}
  else if(now>=game.enemyStaminaRegenDelayUntil&&now>=game.enemyExhaustUntil)game.enemyStamina=Math.min(100,game.enemyStamina+dt*(game.enemyAscended?35:(game.enemyGuard?8:(game.enemySith?21:18))));
  else game.enemyManualSaber.exhaustPressure=Math.max(0,game.enemyManualSaber.exhaustPressure-dt*1.25);
  game.force=Math.min(100,game.force+dt*(game.playerAscended?25:(game.vader?14:9)));game.enemyForce=Math.min(100,game.enemyForce+dt*(game.enemyAscended?25:(game.enemySith?16:11)));
  tickForceSaber(anakin,dt,now,false,true);tickForceSaber(obiwan,dt,now,true,true);
  // Passive ultimate charge is intentionally slow. Combat remains the fastest way to
  // build either transformation meter, but low-contact rounds can still progress.
  // First form: ~0.70 meter/sec. Second-form rebuild: ~1.00 meter/sec.
  if(!game.playerAscended&&!game.ascensionCinematic){
    const pPassiveRate=now<game.playerAscendCooldownUntil?2.5:(game.vader?1.00:.70);
    game.dark=Math.min(100,game.dark+dt*pPassiveRate);
  }
  if(!game.enemyAscended&&!game.ascensionCinematic){
    const ePassiveRate=now<game.enemyAscendCooldownUntil?2.5:(game.enemySith?1.00:.70);
    game.enemyRage=Math.min(100,game.enemyRage+dt*ePassiveRate);
  }
  game.manualSaber.spinSpam=Math.max(0,game.manualSaber.spinSpam-dt*(game.manualSaber.active?.40:1.25));game.manualSaber.repetitionScore=Math.max(0,game.manualSaber.repetitionScore-dt*(game.manualSaber.active?.18:1.10));game.manualSaber.alternationStreak=Math.max(0,(game.manualSaber.alternationStreak||0)-dt*(game.manualSaber.active?.25:1.9));game.manualSaber.repeatStreak=Math.max(0,(game.manualSaber.repeatStreak||0)-dt*(game.manualSaber.active?.20:1.8));if(performance.now()>(game.manualSaber.hardRepeatUntil||0)){game.manualSaber.hardRepeatConfidence=Math.max(0,(game.manualSaber.hardRepeatConfidence||0)-dt*1.6);if(!game.manualSaber.active)game.manualSaber.lateralReversals=Math.max(0,(game.manualSaber.lateralReversals||0)-dt*2.2);}if(!game.manualSaber.active&&game.manualSaber.motionHistory.length&&performance.now()-game.manualSaber.motionHistory.at(-1).t>1150){game.manualSaber.motionHistory.length=0;game.manualSaber.dirBins.length=0;}
  game.enemyManualSaber.spinSpam=Math.max(0,game.enemyManualSaber.spinSpam-dt*(game.enemyManualSaber.active?.40:1.25));game.enemyManualSaber.repetitionScore=Math.max(0,game.enemyManualSaber.repetitionScore-dt*(game.enemyManualSaber.active?.18:1.10));game.enemySpamRead=Math.max(0,game.enemySpamRead-dt*.72);
  if(now>game.comboExpire&&game.comboHistory.length){game.comboHistory=[];game.comboCount=0;}
  if(!multiplayerActive()&&!soloAsObiWan()&&!game.enemySith&&game.enemyRage>=100)becomeSithObiWan();
  if(!anakin.ragdoll.active)constrainFighterPhysics(anakin);else resolveArena(anakin.root.position);if(!obiwan.ragdoll.active)constrainFighterPhysics(obiwan);else resolveArena(obiwan.root.position);if(!anakin.ragdoll.active&&!obiwan.ragdoll.active)resolveFighterSeparation();
  updateIdleRig(anakin,now,false);updateIdleRig(obiwan,now,true);syncSaberVisual(anakin);syncSaberVisual(obiwan);if(game.assaultActive){enforceCinematicWeaponClearance(anakin);enforceCinematicWeaponClearance(obiwan);}
}
function updateGame(dt,now){if(!game.active||game.paused)return;
  if(netRemoteClient()){
    applyNetworkSnapshot(dt,now);
    updateAscendantState(now);
    if(net.role==='p2'&&!net.cinematic&&!obiwan.ragdoll.active&&now>=game.enemyForceLeapUntil&&now>=(game.remoteDefensePoseUntil||0)){
      // The local upright pose is ours only outside authoritative abilities.
      // Exactly one facing update per frame also avoids fighting host animation.
      updateP2Facing(dt,true);
      const guarding=net.local.rmb||net.local.keys.has('Space');
      if(!net.local.lmb&&!guarding)updateIdleRig(obiwan,now,true);
      if(obiwan.state.saberHand!=='force')p2VisualBladePose(dt,now);else syncSaberVisual(obiwan);
    }
    updateDebris(dt);updateFX(dt);if(!net.cinematic)updateCamera(dt,now);else updateCameraOcclusion(dt);updateGuardUI(now);if(now-net.lastHudUpdate>=33){net.lastHudUpdate=now;updateHUD(now);}return;
  }
  updateRemotePlayerControl(dt,now);
  // Holding guard through an incoming X counts as a block during setup stun.
  // No polling or repeated perfect-parry attempts are made for other states.
  if(game.assaultActive&&game.specialCounter?.defenderOpening==='setup'&&!game.specialCounter.countered&&
     (game.specialCounter.owner==='enemy'||game.specialCounter.owner==='ascendant-enemy-special')&&
     game.keys.has('Space')&&!localObiWanControls())trySpecialReaction(false,'parry',now);
  updateHealthGates(now);
  if(typeof updateFocusCombat==='function')updateFocusCombat(dt,now);
  updateAscendantState(now);
  if(game.forceLeapActive&&now>game.forceLeapEnds){cancelForceLeap(true);game.playerStaggerUntil=Math.max(game.playerStaggerUntil,now+90);}
  if(now<game.freezeUntil){syncSaberVisual(anakin);syncSaberVisual(obiwan);updateFX(dt*.15);updateCamera(dt*.15,now);sendSnapshot(now);return;}
  updateRagdoll(anakin,dt,now);updateRagdoll(obiwan,dt,now);checkLavaFall(anakin,now);checkLavaFall(obiwan,now);
  if(!game.execution){updateLocomotion(dt,now);checkLavaFall(anakin,now);checkLavaFall(obiwan,now);if(soloAsObiWan())updateSoloAnakinAI(now);else updateEnemyAI(now);updateFighterStates(dt,now);manualBladePose(dt,now);remoteManualBladePose(dt,now);updateSaberCombat(now,dt);tickForceSaber(anakin,dt,now,false,false);tickForceSaber(obiwan,dt,now,true,false);updateTabsPhysics(anakin,dt,now,false);updateTabsPhysics(obiwan,dt,now,true);}else{tickForceSaber(anakin,dt,now,false,true);tickForceSaber(obiwan,dt,now,true,true);enforceCinematicWeaponClearance(anakin);enforceCinematicWeaponClearance(obiwan);}
  if(game.assaultActive){enforceCinematicWeaponClearance(anakin);enforceCinematicWeaponClearance(obiwan);}
  updateDebris(dt);updateFX(dt);updateCamera(dt,now);updateGuardUI(now);if(now-net.lastHudUpdate>=33){net.lastHudUpdate=now;updateHUD(now);}sendSnapshot(now);
}

let last=performance.now(),fatalRenderError=false;
function frame(now){
  if(fatalRenderError)return;
  try{
    const dt=Math.min(.035,(now-last)/1000);last=now;
    renderer.info.reset();
    pollGamepad(now);flushP2Input(now);net.frameCount++;
    const fpsElapsed=now-net.frameWindowStart;
    if(fpsElapsed>=500){net.renderFps=net.frameCount*1000/fpsElapsed;net.frameCount=0;net.frameWindowStart=now;setLANStatus();updatePerformanceOverlay();}
    const updateBegin=performance.now();
    updateFrameBudget(now);updateRenderPerformance(now);tickPerformanceBeamFX(now);tickSaberReaperFlights(now);updateAtmosphere(dt,now);updateAscendantAura(anakin,!!game.playerAscended,now,dt,0xff1634);updateAscendantAura(obiwan,!!game.enemyAscended,now,dt,0xff1745);
    if(game.active)updateGame(dt,now);else{updateFX(dt);updateCamera(dt,now);}
    updateLavaFinaleFx(now);
    updateTrails();
    refreshShadowAtlas(now);
    const renderBegin=performance.now();
    if(postProcessingFailed||useDirectRemoteRendering()){renderer.render(scene,camera);}else{
      try{composer.render();}catch(err){postProcessingFailed=true;console.warn('Composer failed; falling back to WebGLRenderer.',err);renderer.render(scene,camera);}
    }
    const frameEnd=performance.now();
    // Exponential average prevents instrumentation itself from allocating.
    renderDiagnostics.updateMs=renderDiagnostics.updateMs*.9+(renderBegin-updateBegin)*.1;
    renderDiagnostics.renderMs=renderDiagnostics.renderMs*.9+(frameEnd-renderBegin)*.1;
    renderDiagnostics.drawCalls=renderer.info.render.calls;
    renderDiagnostics.triangles=renderer.info.render.triangles;
  }catch(err){
    fatalRenderError=true;console.error('Fatal game renderer error',err);
    window.MustafarMenu?.fail(err?.message||String(err));
  }
  if(!fatalRenderError)requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
addEventListener('resize',()=>{camera.aspect=innerWidth/Math.max(1,innerHeight);camera.updateProjectionMatrix();applyRenderPipeline(performance.now()<(game.cinematicPerfUntil||0),true);});

// Initial pose and frame
try{
  applyArenaSettings(false,false);resetDuel();game.active=false;
  anakin.root.visible=true;obiwan.root.visible=true;
  ui.intro.classList.add('visible');
  showMenuPanel(net.requestedRole==='p2'?'multiplayer':'home');
  setLANStatus();connectLAN();
  window.MustafarMenu?.ready();
}catch(err){
  console.error('Game failed to initialise',err);
  window.MustafarMenu?.fail(err?.message||String(err));
}
