import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutlinePass } from 'three/addons/postprocessing/OutlinePass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import anime from 'animejs';

const app = document.getElementById('app');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x071018);
scene.fog = new THREE.FogExp2(0x071018, 0.0105);

const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.04, 150);
camera.position.set(13.4, 7.7, 14.2);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.72;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.target.set(-0.2, 1.7, 0);
controls.minDistance = 2.3;
controls.maxDistance = 28;
controls.maxPolarAngle = Math.PI * 0.49;
controls.screenSpacePanning = false;

// Post processing
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.62, 0.42, 0.88);
composer.addPass(bloom);
const outlinePass = new OutlinePass(new THREE.Vector2(innerWidth, innerHeight), scene, camera);
outlinePass.edgeStrength = 2.0;
outlinePass.edgeGlow = 0.32;
outlinePass.edgeThickness = 1.0;
outlinePass.pulsePeriod = 0;
outlinePass.visibleEdgeColor.set(0x65dcff);
outlinePass.hiddenEdgeColor.set(0x245d6f);
composer.addPass(outlinePass);
composer.addPass(new OutputPass());

// ---------- helpers ----------
const world = new THREE.Group();
scene.add(world);

function matStandard(color, roughness=.45, metalness=.05, extra={}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}
const mats = {
  shell: matStandard(0xe4ecef, .28, .06),
  shell2: matStandard(0xb8c6cb, .36, .12),
  shellDark: matStandard(0x42535c, .34, .28),
  dark: matStandard(0x17232b, .28, .42),
  black: matStandard(0x05080a, .2, .65),
  floor: matStandard(0x56666c, .72, .02),
  wall: matStandard(0xb9c3c5, .79, 0),
  trim: matStandard(0x75868c, .48, .12),
  white: matStandard(0xe7edef, .36, .06),
  brushed: matStandard(0x8d9ca1, .25, .72),
  rubber: matStandard(0x1b2326, .84, .0),
  teal: matStandard(0x33b7c3, .24, .16, { emissive: 0x0d4a54, emissiveIntensity: .55 }),
  accent: matStandard(0x397e9d, .27, .18, { emissive: 0x0b3041, emissiveIntensity: .38 }),
  red: matStandard(0xd84f5f, .3, .1, { emissive: 0x7a121f, emissiveIntensity: .55 }),
  amber: matStandard(0xffbb4a, .3, .08, { emissive: 0x8c4a00, emissiveIntensity: .55 }),
  screenBlack: matStandard(0x02090d, .16, .42),
  glass: new THREE.MeshPhysicalMaterial({ color:0x9fd8e4, transmission:.46, transparent:true, opacity:.35, roughness:.07, thickness:.18, ior:1.45, side:THREE.DoubleSide }),
  skin: matStandard(0xc5a18c,.68,0),
  gown: matStandard(0x678999,.78,0),
  pad: matStandard(0x8ba0a8,.83,0),
};

function cloneMat(m){ return m.clone(); }
function mesh(geo, mat, pos=[0,0,0], rot=[0,0,0], cast=true, receive=true) {
  const o = new THREE.Mesh(geo, mat);
  o.position.set(...pos); o.rotation.set(...rot); o.castShadow=cast; o.receiveShadow=receive; return o;
}
function box(w,h,d,mat,pos=[0,0,0],rot=[0,0,0],cast=true){ return mesh(new THREE.BoxGeometry(w,h,d),mat,pos,rot,cast,true); }
function rbox(w,h,d,r,mat,pos=[0,0,0],rot=[0,0,0],cast=true){ return mesh(new RoundedBoxGeometry(w,h,d,4,r),mat,pos,rot,cast,true); }
function cyl(rt,rb,h,seg,mat,pos=[0,0,0],rot=[0,0,0]){ return mesh(new THREE.CylinderGeometry(rt,rb,h,seg),mat,pos,rot); }
function sphere(r,mat,pos=[0,0,0],seg=24){ return mesh(new THREE.SphereGeometry(r,seg,Math.max(12,seg/2)),mat,pos); }
function torus(R,r,mat,pos=[0,0,0],rot=[0,0,0],radial=22,tubular=96){ return mesh(new THREE.TorusGeometry(R,r,radial,tubular),mat,pos,rot); }

function canvasTexture(w,h,draw) {
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  const ctx=c.getContext('2d'); draw(ctx,w,h);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t;
}
function textTexture(text, opts={}) {
  const { bg='rgba(0,0,0,0)', fg='#eafaff', accent='#52d9ef', sub='', align='left' }=opts;
  return canvasTexture(1024,512,(ctx,w,h)=>{
    ctx.fillStyle=bg; ctx.fillRect(0,0,w,h);
    ctx.textAlign=align; ctx.textBaseline='middle';
    ctx.fillStyle=accent; ctx.font='700 34px system-ui'; ctx.fillText(sub, align==='center'?w/2:48, 105);
    ctx.fillStyle=fg; ctx.font='650 74px system-ui'; ctx.fillText(text, align==='center'?w/2:48, 244);
    ctx.fillStyle='rgba(220,245,255,.55)'; ctx.font='500 25px system-ui';
    ctx.fillText('IMMERSIVE IMAGING DEMO', align==='center'?w/2:48, 342);
  });
}
function screenMaterial(kind='ct') {
  const tex = canvasTexture(1024,640,(ctx,w,h)=>{
    const g=ctx.createLinearGradient(0,0,w,h); g.addColorStop(0,'#04131c'); g.addColorStop(1,'#071f2a'); ctx.fillStyle=g; ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='rgba(91,220,255,.17)'; ctx.lineWidth=1;
    for(let x=0;x<w;x+=64){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
    for(let y=0;y<h;y+=64){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
    ctx.fillStyle='#d9f7ff'; ctx.font='700 32px system-ui'; ctx.fillText(kind==='pet'?'PET / CT FUSION':'CT ACQUISITION',40,58);
    ctx.fillStyle='rgba(216,246,255,.5)'; ctx.font='500 20px system-ui'; ctx.fillText('PATIENT 0147   •   WHOLE BODY',40,92);
    if(kind==='ct'){
      ctx.strokeStyle='rgba(117,223,255,.6)'; ctx.lineWidth=3; ctx.beginPath();
      for(let x=60;x<660;x++){ const y=320+Math.sin(x*.035)*52+Math.sin(x*.11)*12; x===60?ctx.moveTo(x,y):ctx.lineTo(x,y);} ctx.stroke();
      ctx.fillStyle='rgba(42,173,215,.12)'; ctx.fillRect(715,160,245,300);
      for(let i=0;i<7;i++){ctx.fillStyle=i===3?'#5ce9c9':'rgba(136,223,246,.55)';ctx.fillRect(752,198+i*35,150*(.35+.07*i),8);}
    } else {
      for(let i=0;i<24;i++){ const a=i/24*Math.PI*2; const rr=65+Math.sin(i*2.3)*22; const x=360+Math.cos(a)*rr, y=320+Math.sin(a)*rr; ctx.fillStyle=`hsla(${10+i*2},95%,${55+i%3*8}%,.65)`; ctx.beginPath();ctx.arc(x,y,10+i%4*2,0,Math.PI*2);ctx.fill(); }
      ctx.strokeStyle='#5be4ff';ctx.lineWidth=2;ctx.strokeRect(690,160,245,300);
      ctx.fillStyle='#edfaff';ctx.font='600 22px system-ui';ctx.fillText('SUVmax  7.8',728,218);ctx.fillText('VOL  14.2 cm³',728,260);ctx.fillText('SERIES  4/12',728,302);
    }
    ctx.fillStyle='rgba(205,242,255,.42)'; ctx.font='500 18px monospace'; ctx.fillText('120 kVp    3.2 mm    512×512',40,594);
  });
  return new THREE.MeshStandardMaterial({ map:tex, emissiveMap:tex, emissive:0xffffff, emissiveIntensity:.92, roughness:.17, metalness:.05 });
}
function labelPlane(text, width, height, pos, rot=[0,0,0], opts={}) {
  const tex=textTexture(text,opts); const mat=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  const p=mesh(new THREE.PlaneGeometry(width,height),mat,pos,rot,false,false); return p;
}
function tube(points, radius, material, segments=48){
  const curve=new THREE.CatmullRomCurve3(points); return mesh(new THREE.TubeGeometry(curve,segments,radius,10,false),material);
}
function addScrew(group,pos,rot=[0,0,0],scale=1){
  const s=cyl(.035*scale,.035*scale,.018*scale,12,mats.brushed,pos,rot); group.add(s);
}

// ---------- lighting ----------
const hemi = new THREE.HemisphereLight(0xd6efff,0x18232a,0.72); scene.add(hemi);
const key = new THREE.DirectionalLight(0xeefaff,1.55); key.position.set(5,10,5); key.castShadow=true; key.shadow.mapSize.set(2048,2048); key.shadow.camera.left=-12; key.shadow.camera.right=12; key.shadow.camera.top=12; key.shadow.camera.bottom=-12; scene.add(key);
const cool = new THREE.PointLight(0x6fdcff,5.5,13,2); cool.position.set(-4,3.3,2.4); scene.add(cool);
const warm = new THREE.PointLight(0xffd4a8,3.2,11,2); warm.position.set(5.2,2.8,-3.8); scene.add(warm);

// ---------- room shell ----------
const shellWalls=[];
world.add(box(16,.22,12.5,mats.floor,[0,-.11,0],[0,0,0],false));
const backWall=box(16,6.0,.18,mats.wall,[0,3.0,-6.2],[0,0,0],false); world.add(backWall); shellWalls.push(backWall);
const leftWall=box(.18,6.0,12.5,mats.wall,[-8,3.0,0],[0,0,0],false); world.add(leftWall); shellWalls.push(leftWall);
const rightWall=box(.18,6.0,12.5,mats.wall,[8,3.0,0],[0,0,0],false); world.add(rightWall); shellWalls.push(rightWall);

// Vinyl floor seams and service strips
for(let x=-7.5;x<=7.5;x+=1.0){ world.add(box(.012,.012,12.3,matStandard(0x839196,.78,0),[x,.01,0],[0,0,0],false)); }
for(let z=-5.7;z<=5.7;z+=1.0){ world.add(box(15.7,.012,.012,matStandard(0x839196,.78,0),[0,.012,z],[0,0,0],false)); }
world.add(box(15.9,.13,.14,mats.trim,[0,.25,-6.06],[0,0,0],false));
world.add(box(.14,.13,12.2,mats.trim,[-7.91,.25,0],[0,0,0],false));
world.add(box(.14,.13,12.2,mats.trim,[7.91,.25,0],[0,0,0],false));

// Ceiling rails and panels (open dollhouse ceiling grid)
const ceilingGroup=new THREE.Group(); world.add(ceilingGroup);
for(let x=-7;x<=7;x+=2){ ceilingGroup.add(box(.035,.09,12,mats.brushed,[x,5.78,0],[0,0,0],false)); }
for(let z=-5.5;z<=5.5;z+=2){ ceilingGroup.add(box(15,.09,.035,mats.brushed,[0,5.78,z],[0,0,0],false)); }
for(const x of [-4.8,0,4.8]) for(const z of [-3.5,.3,4.0]){
  const panelMat=matStandard(0xf1fbff,.14,.02,{emissive:0xbfefff,emissiveIntensity:1.15});
  ceilingGroup.add(rbox(2.55,.06,.62,.04,panelMat,[x,5.68,z],[0,0,0],false));
}
// vents
for(const x of [-6.1,6.1]){
  const vent=new THREE.Group(); vent.position.set(x,5.66,-.6); ceilingGroup.add(vent);
  vent.add(rbox(1.1,.06,.68,.03,mats.shell2,[0,0,0],[0,0,0],false));
  for(let i=-4;i<=4;i++) vent.add(box(.045,.018,.48,mats.dark,[i*.105,-.04,0],[0,0,0],false));
}

// Control window + framing
const controlGlass=box(5.05,2.0,.045,mats.glass,[4.5,3.55,-6.06],[0,0,0],false); world.add(controlGlass);
for(const [w,h,d,p] of [[5.35,.11,.23,[4.5,4.62,-6.00]],[5.35,.11,.23,[4.5,2.47,-6.00]],[.11,2.15,.23,[1.84,3.55,-6.00]],[.11,2.15,.23,[7.16,3.55,-6.00]]]) world.add(box(w,h,d,mats.dark,p,[0,0,0],false));
world.add(box(.11,2.0,.20,mats.dark,[4.5,3.55,-6.0],[0,0,0],false));

// Door on back wall
const door=new THREE.Group(); door.position.set(-6.4,0,-6.02); world.add(door);
door.add(rbox(2.25,4.25,.12,.05,mats.shellDark,[0,2.18,.03],[0,0,0],false));
door.add(rbox(1.92,3.9,.10,.035,mats.white,[0,2.18,.10],[0,0,0],false));
door.add(box(1.34,1.42,.035,mats.glass,[0,3.05,.17],[0,0,0],false));
door.add(cyl(.055,.055,.55,14,mats.brushed,[.73,1.92,.22],[Math.PI/2,0,0]));
door.add(labelPlane('CONTROLLED AREA',1.25,.45,[0,1.02,.18],[0,0,0],{sub:'PET/CT',align:'center',bg:'rgba(2,15,20,.9)'}));

// Wall rails / outlets / warning beacon
for(const z of [-6.05]){ world.add(box(15.5,.12,.12,mats.trim,[0,1.02,z],[0,0,0],false)); }
for(const x of [-2.8,-1.6,-.4,.8]){
  const outlet=new THREE.Group(); outlet.position.set(x,0,-6.0); world.add(outlet);
  outlet.add(rbox(.34,.28,.045,.025,mats.white,[0,1.42,.12],[0,0,0],false));
  outlet.add(box(.06,.08,.015,mats.dark,[-.08,1.43,.15],[0,0,0],false));
  outlet.add(box(.06,.08,.015,mats.dark,[.08,1.43,.15],[0,0,0],false));
}
const beaconMat=cloneMat(mats.red); beaconMat.emissiveIntensity=1.2;
world.add(cyl(.13,.16,.25,24,beaconMat,[7.65,4.7,-5.98],[Math.PI/2,0,0]));

// Cabinets and clinical counter
const cabinets=new THREE.Group(); cabinets.position.set(-5.4,0,-5.7); world.add(cabinets);
for(let i=0;i<3;i++){
  cabinets.add(rbox(1.18,2.1,.68,.06,mats.shell2,[(i-1)*1.28,1.08,0]));
  cabinets.add(box(1.0,.045,.72,mats.dark,[(i-1)*1.28,.72,.38]));
  cabinets.add(box(1.0,.045,.72,mats.dark,[(i-1)*1.28,1.42,.38]));
  cabinets.add(box(.34,.04,.03,mats.brushed,[(i-1)*1.28,1.12,.38]));
}
const sideCounter=new THREE.Group(); sideCounter.position.set(-6.5,0,1.3); world.add(sideCounter);
sideCounter.add(rbox(1.35,1.0,3.2,.08,mats.shell2,[0,.52,0]));
sideCounter.add(rbox(1.45,.11,3.35,.05,mats.brushed,[0,1.06,0]));
// sink bowl
sideCounter.add(cyl(.38,.38,.07,32,mats.dark,[0,1.13,-.65]));
sideCounter.add(torus(.27,.035,mats.brushed,[0,1.18,-.65],[Math.PI/2,0,0],12,40));
sideCounter.add(tube([new THREE.Vector3(0,1.13,-.42),new THREE.Vector3(.12,1.55,-.42),new THREE.Vector3(0,1.62,-.62)],.035,mats.brushed,28));

// ---------- PET/CT scanner ----------
const scanner=new THREE.Group(); scanner.position.set(-1.55,0,.35); world.add(scanner);
const base=rbox(1.55,.82,3.65,.16,mats.shell,[.03,.45,0]); scanner.add(base);
scanner.add(rbox(.98,.30,2.6,.09,mats.shellDark,[.38,.93,0]));
// rear main shell body
scanner.add(cyl(2.22,2.22,1.08,96,mats.shell2,[-.50,2.62,0],[0,0,Math.PI/2]));
scanner.add(cyl(2.02,2.02,1.18,96,mats.dark,[-.46,2.62,0],[0,0,Math.PI/2]));
// face rings
const outerRing=torus(2.18,.51,mats.shell,[.08,2.62,0],[0,Math.PI/2,0],32,128); scanner.add(outerRing);
scanner.add(torus(1.86,.105,mats.shellDark,[.39,2.62,0],[0,Math.PI/2,0],22,112));
const innerRingMat=cloneMat(mats.accent); innerRingMat.emissiveIntensity=.55;
const innerRing=torus(1.55,.12,innerRingMat,[.48,2.62,0],[0,Math.PI/2,0],18,112); scanner.add(innerRing);
const boreMat=matStandard(0x101c23,.18,.42,{emissive:0x062d3a,emissiveIntensity:.18});
scanner.add(cyl(1.46,1.46,1.06,96,boreMat,[.02,2.62,0],[0,0,Math.PI/2]));
// inner bore liner rings
for(const x of [-.36,-.08,.18,.42]) scanner.add(torus(1.39,.028,mats.brushed,[x,2.62,0],[0,Math.PI/2,0],10,88));
// detector blocks
const detGeo=new THREE.BoxGeometry(.21,.16,.36); const detMat=matStandard(0x274856,.24,.48,{emissive:0x0a4053,emissiveIntensity:.34});
const detectors=new THREE.InstancedMesh(detGeo,detMat,64); detectors.castShadow=true; const dm=new THREE.Matrix4(); const q=new THREE.Quaternion(); const p=new THREE.Vector3();
for(let i=0;i<64;i++){
  const a=i/64*Math.PI*2; p.set(.23,2.62+Math.sin(a)*1.27,Math.cos(a)*1.27); q.setFromEuler(new THREE.Euler(a,0,Math.PI/2)); dm.compose(p,q,new THREE.Vector3(1,1,1)); detectors.setMatrixAt(i,dm);
}
scanner.add(detectors);
// decorative face segments / service panels
for(let i=0;i<12;i++){
  const a=i/12*Math.PI*2; const y=2.62+Math.sin(a)*2.01, z=Math.cos(a)*2.01;
  const seg=rbox(.09,.29,.55,.04,mats.shellDark,[.56,y,z],[a,0,0]); scanner.add(seg);
}
// status LEDs around face
const ledMat=matStandard(0x62f0e1,.18,.1,{emissive:0x32e6d4,emissiveIntensity:2.1});
for(let i=0;i<20;i++){
  const a=(i/20)*Math.PI*2; scanner.add(sphere(.035,ledMat,[.65,2.62+Math.sin(a)*1.78,Math.cos(a)*1.78],12));
}
// side control panel
scanner.add(rbox(.08,.82,.84,.04,mats.black,[.63,3.15,-1.63],[0,0,0]));
const scannerScreenMat=screenMaterial('ct'); scanner.add(box(.025,.57,.61,scannerScreenMat,[.68,3.16,-1.63],[0,0,0],false));
for(let i=0;i<4;i++) scanner.add(sphere(.048,i===0?ledMat:mats.shell2,[.69,2.74+i*.15,-1.64],12));
// seams and fasteners
for(const z of [-1.15,1.15]) for(const y of [1.2,4.04]) addScrew(scanner,[.61,y,z],[0,0,Math.PI/2],1.25);
scanner.add(labelPlane('PET / CT',1.25,.40,[.62,4.37,0],[0,Math.PI/2,0],{sub:'HYBRID IMAGING',align:'center',bg:'rgba(7,20,27,.72)'}));
// floor cable umbilical
scanner.add(tube([new THREE.Vector3(-.4,.25,-1.2),new THREE.Vector3(-1.2,.12,-2.0),new THREE.Vector3(-2.3,.08,-2.3)],.055,mats.rubber,36));

// ---------- patient table ----------
const table=new THREE.Group(); world.add(table);
table.add(rbox(5.25,.48,1.25,.12,mats.shell,[2.1,.52,.25]));
table.add(rbox(7.25,.18,.92,.08,mats.shell2,[.95,1.08,.25]));
const pad=rbox(6.18,.14,.76,.07,mats.pad,[.50,1.235,.25]); table.add(pad);
// table rails and guide details
for(const z of [-.21,.71]) table.add(box(5.8,.055,.06,mats.brushed,[.55,1.12,z]));
for(const x of [-1.9,3.1]) table.add(rbox(.72,.48,.95,.09,mats.shellDark,[x,.73,.25]));
// head cradle
const cradle=new THREE.Group(); cradle.position.set(-2.25,1.37,.25); table.add(cradle);
cradle.add(torus(.34,.055,mats.shell2,[0,.06,0],[Math.PI/2,0,0],14,40));
cradle.add(box(.7,.07,.42,mats.pad,[.05,-.06,0]));
// side controls
const tableCtrlMat=screenMaterial('ct'); table.add(rbox(.07,.42,.52,.05,mats.dark,[3.78,.86,-.43])); table.add(box(.025,.26,.34,tableCtrlMat,[3.82,.92,-.43],[0,0,0],false));

// ---------- patient mannequin ----------
const patient=new THREE.Group(); patient.position.set(.30,1.42,.25); world.add(patient);
patient.add(mesh(new THREE.CapsuleGeometry(.38,1.62,10,20),mats.gown,[0,.41,0],[0,0,Math.PI/2]));
patient.add(sphere(.365,mats.skin,[-1.27,.55,0],28));
// subtle face plane / pillow
patient.add(rbox(.72,.10,.60,.08,matStandard(0xaebbc0,.88,0),[-1.32,.14,0]));
// arms
for(const side of [-1,1]){
  patient.add(mesh(new THREE.CapsuleGeometry(.115,1.05,8,14),mats.skin,[.18,.26,side*.49],[0,0,Math.PI/2]));
  patient.add(sphere(.13,mats.skin,[.78,.26,side*.49],16));
  patient.add(mesh(new THREE.CapsuleGeometry(.145,1.05,8,14),mats.gown,[1.34,.14,side*.22],[0,0,Math.PI/2]));
}
// blanket strip / straps
patient.add(box(.42,.035,.94,matStandard(0x456771,.9,0),[.45,.5,0]));

// ---------- injector ----------
const injector=new THREE.Group(); injector.position.set(-5.65,0,3.55); world.add(injector);
injector.add(cyl(.27,.32,1.32,28,mats.shell,[0,.74,0]));
injector.add(rbox(.82,.48,.62,.08,mats.shell,[0,1.53,0]));
injector.add(box(.05,.29,.44,screenMaterial('pet'),[.42,1.59,0],[0,Math.PI/2,0],false));
injector.add(cyl(.18,.18,.48,22,mats.teal,[.52,1.72,0],[0,0,Math.PI/2]));
injector.add(cyl(.15,.15,.48,22,mats.white,[.52,1.40,0],[0,0,Math.PI/2]));
for(let a=0;a<4;a++){const ang=a*Math.PI/2; injector.add(box(.075,.075,.68,mats.dark,[Math.cos(ang)*.24,.09,Math.sin(ang)*.24],[0,-ang,0])); injector.add(sphere(.085,mats.black,[Math.cos(ang)*.50,.06,Math.sin(ang)*.50],12));}
// injector tubing
injector.add(tube([new THREE.Vector3(.64,1.72,0),new THREE.Vector3(.9,1.55,.15),new THREE.Vector3(.8,1.0,.5),new THREE.Vector3(.4,.65,.7)],.025,matStandard(0xbfe2e5,.25,.0,{transparent:true,opacity:.8}),42));

// ---------- workstation ----------
const workstation=new THREE.Group(); workstation.position.set(4.75,0,-3.65); world.add(workstation);
workstation.add(rbox(4.5,.15,1.65,.06,mats.dark,[0,1.43,0]));
workstation.add(rbox(3.95,.82,1.42,.08,mats.shell2,[0,.68,0]));
for(const sx of [-1,1]) workstation.add(box(.17,1.35,.17,mats.dark,[sx*1.82,.74,.55]));
const monitors=[];
for(let i=0;i<3;i++){
  const x=(i-1)*1.10;
  workstation.add(rbox(1.06,.72,.09,.035,mats.black,[x,2.08,-.15],[-.08,0,0]));
  const sm=screenMaterial(i===1?'pet':'ct'); const scr=box(.92,.58,.018,sm,[x,2.08,-.205],[-.08,0,0],false); workstation.add(scr); monitors.push(scr);
  workstation.add(box(.07,.66,.07,mats.dark,[x,1.72,-.04]));
  workstation.add(rbox(.42,.045,.24,.025,mats.dark,[x,1.40,.02]));
}
// keyboard / mouse / phone
workstation.add(rbox(1.35,.055,.48,.025,mats.black,[0,1.53,.43],[-.06,0,0]));
for(let i=-5;i<=5;i++) for(let j=0;j<3;j++) workstation.add(box(.075,.018,.055,matStandard(0x28343a,.55,.15),[i*.10,1.566,.32+j*.09],[-.06,0,0],false));
workstation.add(rbox(.22,.07,.34,.06,mats.black,[1.02,1.55,.45]));
workstation.add(rbox(.42,.12,.22,.04,mats.dark,[-1.56,1.55,.43]));

// chair
const chair=new THREE.Group(); chair.position.set(4.75,0,-1.55); world.add(chair);
chair.add(rbox(.88,.16,.85,.14,mats.dark,[0,.62,0])); chair.add(rbox(.82,.90,.18,.12,mats.dark,[0,1.32,.34],[-.08,0,0])); chair.add(box(.12,.82,.12,mats.dark,[0,.24,0]));
for(let a=0;a<5;a++){const ang=a/5*Math.PI*2; chair.add(box(.065,.065,.72,mats.dark,[Math.cos(ang)*.28,.08,Math.sin(ang)*.28],[0,-ang,0])); chair.add(sphere(.07,mats.black,[Math.cos(ang)*.60,.06,Math.sin(ang)*.60],10));}

// wall display
const wallDisplay=new THREE.Group(); wallDisplay.position.set(-2.9,0,-6.02); world.add(wallDisplay);
wallDisplay.add(rbox(2.85,1.58,.10,.04,mats.black,[0,3.72,.12])); wallDisplay.add(box(2.55,1.28,.025,screenMaterial('pet'),[0,3.72,.18],[0,0,0],false));

// signage and room objects
world.add(labelPlane('PET/CT 01',2.6,.70,[0,5.05,-6.08],[0,0,0],{sub:'NUCLEAR MEDICINE',align:'center',bg:'rgba(5,20,27,.92)'}));
// radiation warning sign canvas
const radTex=canvasTexture(512,512,(ctx,w,h)=>{
  ctx.fillStyle='#f4d43e';ctx.fillRect(0,0,w,h);ctx.fillStyle='#111';ctx.beginPath();ctx.arc(w/2,h/2,45,0,Math.PI*2);ctx.fill();
  for(let i=0;i<3;i++){ctx.save();ctx.translate(w/2,h/2);ctx.rotate(i*Math.PI*2/3);ctx.beginPath();ctx.moveTo(0,-65);ctx.arc(0,0,145,-Math.PI/2-.42,-Math.PI/2+.42);ctx.closePath();ctx.fill();ctx.restore();}
  ctx.font='800 36px system-ui';ctx.textAlign='center';ctx.fillText('CONTROLLED AREA',w/2,440);
});
const radMat=new THREE.MeshBasicMaterial({map:radTex}); world.add(mesh(new THREE.PlaneGeometry(.72,.72),radMat,[-5.35,4.12,-5.90],[0,0,0],false,false));
// IV stand
const iv=new THREE.Group(); iv.position.set(-4.75,0,2.15); world.add(iv);
iv.add(cyl(.035,.035,2.05,16,mats.brushed,[0,1.05,0])); iv.add(box(.52,.035,.035,mats.brushed,[0,2.03,0])); iv.add(torus(.07,.018,mats.brushed,[-.23,1.96,0],[Math.PI/2,0,0],10,28)); iv.add(torus(.07,.018,mats.brushed,[.23,1.96,0],[Math.PI/2,0,0],10,28));
for(let a=0;a<4;a++){const ang=a*Math.PI/2;iv.add(box(.04,.04,.46,mats.dark,[Math.cos(ang)*.16,.06,Math.sin(ang)*.16],[0,-ang,0]));}
// waste bins
for(const p of [[6.9,.45,4.8],[6.1,.45,4.8]]) world.add(rbox(.62,.9,.62,.12,p[0]>6.5?mats.teal:mats.shellDark,p));

// ---------- scan FX ----------
const scanPlaneMat=new THREE.MeshBasicMaterial({color:0x59e8ff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
const scanPlane=mesh(new THREE.PlaneGeometry(2.45,2.05),scanPlaneMat,[1.5,2.35,.25],[0,Math.PI/2,0],false,false); world.add(scanPlane);
const tumorMat=matStandard(0xff607f,.2,.0,{emissive:0xff1f4d,emissiveIntensity:3,transparent:true,opacity:0});
const tumor=mesh(new THREE.IcosahedronGeometry(.22,4),tumorMat,[.14,1.92,.42]); world.add(tumor);
const petNodes=[]; for(let i=0;i<18;i++){const m=sphere(.03+Math.random()*.028,tumorMat.clone(),[.14+(Math.random()-.5)*.7,1.9+(Math.random()-.5)*.5,.35+(Math.random()-.5)*.45],10);m.material.opacity=0;world.add(m);petNodes.push(m);}

// ---------- interactions ----------
const focusables=[]; const groups=[];
function register(group,id,title,text,meta,focusOffset=[5,3.2,5],action=null){
  group.userData.focus={id,title,text,meta,focusOffset,action};
  group.traverse(o=>{if(o.isMesh){o.userData.focusOwner=group;focusables.push(o);}}); groups.push(group);
}
register(scanner,'scanner','PET/CT Scanner','A denser procedural gantry with layered shell geometry, inner bore liners, detector blocks, service panels, indicator LEDs and a local control screen. It remains stylised, but it now reads much more like manufactured imaging equipment.',{'System':'Hybrid PET / CT','Detail':'Detector ring + service panels','Interaction':'Focus + scan'},[5.4,3.15,4.3],'scan');
register(table,'table','Patient Table','Motorised imaging couch with guide rails, support blocks, head cradle, control screen and patient pad. The entire assembly translates through the bore during the scan sequence.',{'Type':'Motorised couch','Travel':'Animated','Interaction':'Focus'},[5.2,2.45,3.9]);
register(workstation,'workstation','Control Workstation','A three-display operator console with acquisition and fusion screens, keyboard, mouse, equipment pedestal and seating. The monitor graphics are generated live as canvas textures.',{'Displays':'3 active panels','Area':'Operator side','Graphics':'Procedural UI textures'},[-4.5,3.2,4.4]);
register(injector,'injector','Injector / Support Cart','Mobile injector cart with dual syringe housings, local display, tubing, pedestal and caster base.',{'Type':'Contrast / support','Mobility':'Caster base','Interaction':'Focus'},[3.5,2.65,3.8]);
register(wallDisplay,'display','Room Status Display','Wall display showing a stylised PET fusion interface and scan metrics.',{'Type':'Status display','Material':'Emissive screen','Interaction':'Focus'},[4.0,3.7,4.0]);
register(sideCounter,'counter','Preparation Counter','Clinical preparation counter with worktop, sink and faucet on the patient-preparation side of the suite.',{'Area':'Preparation side','Fixtures':'Sink + counter','Interaction':'Focus'},[3.2,2.1,3.2]);

const dock=document.getElementById('objectDock');
groups.forEach(g=>{const b=document.createElement('button');b.className='object-chip';b.textContent=g.userData.focus.title;b.onclick=()=>focusGroup(g);dock.appendChild(b);});
const panel=document.getElementById('panel'), panelTitle=document.getElementById('panelTitle'), panelText=document.getElementById('panelText'), panelMeta=document.getElementById('panelMeta'), panelAction=document.getElementById('panelAction');
const status=document.getElementById('status'), hoverLabel=document.getElementById('hoverLabel');
document.getElementById('closePanel').onclick=()=>panel.classList.remove('visible'); panelAction.onclick=()=>runScan();
function showPanel(d){panelTitle.textContent=d.title;panelText.textContent=d.text;panelMeta.innerHTML='';for(const [k,v] of Object.entries(d.meta||{})){const row=document.createElement('div');row.className='meta-row';row.innerHTML=`<span>${k}</span><span>${v}</span>`;panelMeta.appendChild(row);}panelAction.hidden=d.action!=='scan';panel.classList.add('visible');}

let tween=null;
function smoothstep(t){return t*t*(3-2*t)}
function smoother(t){return t*t*t*(t*(t*6-15)+10)}
function animateCamera(toPos,toTarget,duration=1150,onDone=null){const fp=camera.position.clone(),ft=controls.target.clone(),start=performance.now();tween={update(now){const t=Math.min(1,(now-start)/duration),e=smoother(t);camera.position.lerpVectors(fp,toPos,e);controls.target.lerpVectors(ft,toTarget,e);controls.update();if(t>=1){tween=null;onDone?.();}}};}
function focusGroup(group,openPanel=true){const d=group.userData.focus;if(!d)return;status.lastChild.textContent=' '+d.title.toUpperCase();const bounds=new THREE.Box3().setFromObject(group),center=bounds.getCenter(new THREE.Vector3());animateCamera(center.clone().add(new THREE.Vector3(...d.focusOffset)),center,1100);if(openPanel)showPanel(d);}

const raycaster=new THREE.Raycaster(), pointer=new THREE.Vector2(); let down=null,hoverOwner=null;
let game=null;
renderer.domElement.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);
renderer.domElement.addEventListener('pointerup',e=>{if(game?.active||game?.entering)return;if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;pointer.x=(e.clientX/innerWidth)*2-1;pointer.y=-(e.clientY/innerHeight)*2+1;raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects(focusables,false)[0];if(hit?.object.userData.focusOwner)focusGroup(hit.object.userData.focusOwner);});
renderer.domElement.addEventListener('pointermove',e=>{
  pointer.x=(e.clientX/innerWidth)*2-1;pointer.y=-(e.clientY/innerHeight)*2+1;
  if(game?.active||game?.entering){hoverLabel.classList.remove('visible');outlinePass.selectedObjects=[];renderer.domElement.style.cursor='crosshair';return;}
  raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects(focusables,false)[0];const owner=hit?.object.userData.focusOwner||null;
  if(owner!==hoverOwner){hoverOwner=owner;outlinePass.selectedObjects=owner?[owner]:[];}
  renderer.domElement.style.cursor=owner?'pointer':'grab';
  if(owner){hoverLabel.textContent=owner.userData.focus.title;hoverLabel.style.left=e.clientX+'px';hoverLabel.style.top=e.clientY+'px';hoverLabel.classList.add('visible');} else hoverLabel.classList.remove('visible');
});
renderer.domElement.addEventListener('pointerleave',()=>{hoverLabel.classList.remove('visible');outlinePass.selectedObjects=[];});

// audio: generated locally, only after a user gesture
let audioCtx=null;
function scanBeep(freq=520,dur=.07,vol=.025){
  try{audioCtx??=new (window.AudioContext||window.webkitAudioContext)();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(vol,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+dur);o.connect(g).connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+dur);}catch{}
}

let scanState=null;
function runScan(){
  if(scanState)return;panel.classList.remove('visible');status.lastChild.textContent=' SCAN SEQUENCE';scanBeep(660,.09,.03);const start=performance.now();scanState={start,startTable:table.position.x,startPatient:patient.position.x};focusGroup(scanner,false);
}
function updateScan(now){
  if(!scanState)return;const t=(now-scanState.start)/1000;const travel=Math.min(1,t/3.5),e=smoothstep(travel);table.position.x=scanState.startTable-3.0*e;patient.position.x=scanState.startPatient-3.0*e;
  scanPlane.position.x=1.55-3.9*((t*.50)%1);scanPlaneMat.opacity=t<.35?t/.35*.34:(t<6.6?.34:Math.max(0,(7.4-t)/.8*.34));innerRing.material.emissiveIntensity=1.0+Math.sin(t*9)*.55;detMat.emissiveIntensity=.32+Math.max(0,Math.sin(t*7))*.45;
  const vis=Math.min(.82,Math.max(0,(t-2.0)/1.0))*Math.max(0,Math.min(1,(7.1-t)/1.1));tumor.material.opacity=vis;tumor.scale.setScalar(1+Math.sin(t*6)*.07);
  petNodes.forEach((n,i)=>{n.material.opacity=vis*(.25+.55*((Math.sin(t*5+i)+1)/2));n.scale.setScalar(.8+Math.sin(t*4+i)*.15);});
  if(Math.abs((t%1)-.02)<.016)scanBeep(420+(Math.floor(t)%3)*80,.04,.011);
  if(t>7.4){table.position.x=scanState.startTable;patient.position.x=scanState.startPatient;scanPlaneMat.opacity=0;tumor.material.opacity=0;petNodes.forEach(n=>n.material.opacity=0);innerRing.material.emissiveIntensity=.55;detMat.emissiveIntensity=.34;scanState=null;status.lastChild.textContent=' FREE EXPLORE';animateCamera(new THREE.Vector3(13.4,7.7,14.2),new THREE.Vector3(-.2,1.7,0),1200);}
}

let tourRunning=false;
const tour=[{g:scanner,hold:1900},{g:table,hold:1500},{g:injector,hold:1450},{g:sideCounter,hold:1400},{g:workstation,hold:1750},{g:wallDisplay,hold:1400}];
async function guidedTour(){if(tourRunning)return;tourRunning=true;panel.classList.remove('visible');status.lastChild.textContent=' GUIDED TOUR';for(const step of tour){if(!tourRunning)break;focusGroup(step.g,false);await new Promise(r=>setTimeout(r,step.hold));}if(tourRunning)animateCamera(new THREE.Vector3(13.4,7.7,14.2),new THREE.Vector3(-.2,1.7,0),1200);tourRunning=false;status.lastChild.textContent=' FREE EXPLORE';}
document.getElementById('tourBtn').onclick=guidedTour;document.getElementById('scanBtn').onclick=runScan;document.getElementById('resetBtn').onclick=()=>{tourRunning=false;panel.classList.remove('visible');status.lastChild.textContent=' FREE EXPLORE';animateCamera(new THREE.Vector3(13.4,7.7,14.2),new THREE.Vector3(-.2,1.7,0),1050);};
let wallsVisible=true; document.getElementById('wallsBtn').onclick=()=>{wallsVisible=!wallsVisible;[...shellWalls,ceilingGroup].forEach(w=>w.visible=wallsVisible);document.getElementById('wallsBtn').innerHTML=wallsVisible?'<span class="btn-icon">▣</span> Dollhouse':'<span class="btn-icon">▣</span> Show shell';};

// depth particles, restrained
const pts=[];for(let i=0;i<180;i++)pts.push((Math.random()-.5)*19,Math.random()*5.7,(Math.random()-.5)*15);const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));const particles=new THREE.Points(pg,new THREE.PointsMaterial({color:0x8fe7ff,size:.014,transparent:true,opacity:.12,depthWrite:false}));scene.add(particles);


// ============================================================================
// SABER DUEL MODE — procedural Anakin vs Obi-Wan
// ============================================================================

// The combatants are intentionally stylised procedural figures.  The point of
// this mode is the realtime interaction / collision / animation system rather
// than portrait likeness.

const duelArena = new THREE.Vector3(2.2, 0, 2.65);
const combatFX = [];
const looseProps = [];

function makeGlowBlade(color=0x66cfff){
  const g = new THREE.Group();
  const coreMat = new THREE.MeshBasicMaterial({ color:0xffffff, toneMapped:false });
  const glowMat = new THREE.MeshBasicMaterial({ color, transparent:true, opacity:.72, blending:THREE.AdditiveBlending, depthWrite:false, toneMapped:false });
  const outerMat = new THREE.MeshBasicMaterial({ color, transparent:true, opacity:.20, blending:THREE.AdditiveBlending, depthWrite:false, toneMapped:false });
  const blade = cyl(.032,.032,1.48,18,coreMat,[0,.88,0]);
  const glow = cyl(.065,.065,1.50,18,glowMat,[0,.88,0]);
  const outer = cyl(.11,.11,1.53,18,outerMat,[0,.88,0]);
  blade.castShadow=false; glow.castShadow=false; outer.castShadow=false;
  g.add(outer,glow,blade);
  const base = new THREE.Object3D(); base.position.set(0,.13,0); g.add(base);
  const tip = new THREE.Object3D(); tip.position.set(0,1.63,0); g.add(tip);
  const light = new THREE.PointLight(color,3.2,2.5,2); light.position.set(0,.9,0); g.add(light);
  g.userData={coreMat,glowMat,outerMat,base,tip,light,color};
  return g;
}
function setBladeColor(saber,color){
  const d=saber.userData; d.color=color;
  d.glowMat.color.setHex(color); d.outerMat.color.setHex(color); d.light.color.setHex(color);
}

function makeFighter(cfg){
  const root=new THREE.Group(); root.visible=false; world.add(root);
  const body=new THREE.Group(); root.add(body);
  const robe=matStandard(cfg.robe,.52,.06); const robe2=matStandard(cfg.robe2,.64,.06); const boot=matStandard(0x171514,.24,.48); const belt=matStandard(0x2b211c,.58,.16);
  const skin=matStandard(cfg.skin||0xc59c83,.68,0);
  const hairMat=matStandard(cfg.hair,.77,.01);

  const torso=rbox(.82,.92,.46,.12,robe,[0,1.38,0]); body.add(torso);
  const skirt=mesh(new THREE.CylinderGeometry(.43,.56,.77,16),robe2,[0,.78,0]); body.add(skirt);
  const beltMesh=cyl(.47,.47,.12,22,belt,[0,1.00,0]); body.add(beltMesh);
  const buckle=box(.17,.10,.05,mats.brushed,[0,1.00,.48]); body.add(buckle);
  const neck=cyl(.13,.14,.18,16,skin,[0,1.93,0]); body.add(neck);
  const head=sphere(.285,skin,[0,2.18,0],28); head.scale.set(1,.96,.92); body.add(head);
  const nose=cyl(.045,.055,.12,12,skin,[0,2.17,.275],[Math.PI/2,0,0]); body.add(nose);
  const hair=sphere(.30,hairMat,[0,2.32,-.01],24); hair.scale.set(1.02,.38,.96); body.add(hair);
  const hairBack=rbox(.49,.30,.20,.08,hairMat,[0,2.23,-.20]); body.add(hairBack);
  let beard=null;
  if(cfg.beard){ beard=rbox(.36,.20,.055,.06,hairMat,[0,2.02,.275],[.12,0,0]); body.add(beard); }

  const leftLeg=new THREE.Group(); leftLeg.position.set(-.20,.56,0); body.add(leftLeg);
  leftLeg.add(mesh(new THREE.CapsuleGeometry(.13,.66,7,12),robe2,[0,0,0]));
  leftLeg.add(mesh(new THREE.CapsuleGeometry(.135,.42,7,12),boot,[0,-.30,.02]));
  const rightLeg=new THREE.Group(); rightLeg.position.set(.20,.56,0); body.add(rightLeg);
  rightLeg.add(mesh(new THREE.CapsuleGeometry(.13,.66,7,12),robe2,[0,0,0]));
  rightLeg.add(mesh(new THREE.CapsuleGeometry(.135,.42,7,12),boot,[0,-.30,.02]));

  const leftArm=new THREE.Group(); leftArm.position.set(-.48,1.66,0); body.add(leftArm);
  leftArm.add(mesh(new THREE.CapsuleGeometry(.11,.55,7,12),robe2,[0,-.26,0],[0,0,-.18]));
  const leftHand=new THREE.Group(); leftHand.position.set(.04,-.58,.02); leftArm.add(leftHand);
  leftHand.add(sphere(.115,skin,[0,0,0],14));

  const rightArm=new THREE.Group(); rightArm.position.set(.43,1.66,.02); body.add(rightArm);
  rightArm.add(mesh(new THREE.CapsuleGeometry(.115,.50,7,12),robe2,[0,-.22,0],[0,0,.10]));
  const rightHand=new THREE.Group(); rightHand.position.set(0,-.50,.05); rightArm.add(rightHand);
  rightHand.add(sphere(.12,skin,[0,0,0],14));
  const saberPivot=new THREE.Group(); saberPivot.position.set(0,-.50,.06); rightArm.add(saberPivot);
  saberPivot.rotation.order='YXZ';
  const hilt=new THREE.Group(); hilt.position.set(0,.06,0); saberPivot.add(hilt);
  hilt.add(cyl(.075,.075,.32,18,mats.brushed,[0,.02,0]));
  hilt.add(cyl(.09,.09,.05,18,mats.dark,[0,.16,0]));
  hilt.add(cyl(.09,.09,.05,18,mats.dark,[0,-.12,0]));
  for(let i=0;i<5;i++) hilt.add(box(.018,.11,.025,mats.black,[0,-.02+i*.045,.076]));
  const saber=makeGlowBlade(cfg.saber); saber.position.set(0,.17,0); hilt.add(saber);

  const markers={};
  const markerDefs={head:[0,2.18,0], chest:[0,1.48,0], pelvis:[0,.92,0], leftHand:[-.44,1.08,.02], rightHand:[.43,1.16,.07], leftArm:[-.54,1.34,.02], rightArm:[.54,1.34,.02], leftLeg:[-.20,.42,0], rightLeg:[.20,.42,0]};
  for(const [k,pos] of Object.entries(markerDefs)){
    const m=new THREE.Object3D(); m.position.set(...pos); body.add(m); markers[k]=m;
  }

  const vader=new THREE.Group(); vader.visible=false; body.add(vader);
  const black=matStandard(0x08090b,.24,.72); const blackSoft=matStandard(0x111317,.46,.32);
  const helmet=sphere(.34,black,[0,2.20,0],32); helmet.scale.set(1.02,1.12,1.02); vader.add(helmet);
  vader.add(rbox(.38,.33,.17,.05,black,[0,2.06,.29],[.08,0,0]));
  vader.add(box(.30,.05,.04,mats.brushed,[0,1.99,.39]));
  for(let i=-2;i<=2;i++) vader.add(box(.025,.07,.025,mats.brushed,[i*.045,1.97,.42]));
  const cape=box(1.02,1.75,.045,blackSoft,[0,1.24,-.31],[.05,0,0]); vader.add(cape);
  const chest=rbox(.42,.34,.08,.025,black,[0,1.44,.28]); vader.add(chest);
  const redLed=matStandard(0xff3038,.2,.1,{emissive:0xff1018,emissiveIntensity:2.4});
  const blueLed=matStandard(0x64d9ff,.2,.1,{emissive:0x1b8fff,emissiveIntensity:2.0});
  vader.add(box(.06,.035,.018,redLed,[-.08,1.48,.33])); vader.add(box(.06,.035,.018,blueLed,[.08,1.48,.33]));

  const sith=new THREE.Group(); sith.visible=false; body.add(sith);
  const sithBlack=matStandard(0x0c0b10,.30,.50); const sithRed=matStandard(0x2b0710,.38,.28,{emissive:0x220006,emissiveIntensity:.25});
  const hood=torus(.34,.09,sithBlack,[0,2.25,-.02],[Math.PI/2,0,0],16,48); hood.scale.set(1.0,1.1,.82); sith.add(hood);
  sith.add(rbox(.74,.18,.56,.08,sithBlack,[0,1.72,-.04]));
  sith.add(box(.92,1.46,.035,sithBlack,[0,1.28,-.29],[.04,0,0]));
  sith.add(rbox(.18,.48,.08,.03,sithRed,[-.34,1.34,.23])); sith.add(rbox(.18,.48,.08,.03,sithRed,[.34,1.34,.23]));
  const eyeMat=matStandard(0xff553f,.12,.0,{emissive:0xff2d16,emissiveIntensity:3});
  sith.add(sphere(.022,eyeMat,[-.082,2.20,.272],10)); sith.add(sphere(.022,eyeMat,[.082,2.20,.272],10));

  const fighter={root,body,torso,skirt,head,hair,hairBack,beard,saberPivot,hilt,saber,markers,vader,sith,robe,robe2,skin,cfg,leftArm,rightArm,leftHand,rightHand,leftLeg,rightLeg};
  fighter.state={limbs:{leftArm:true,rightArm:true,leftLeg:true,rightLeg:true},hands:{leftHand:true,rightHand:true},saberHand:'right',limp:0,attackDisabled:false,guardDisabled:false};
  fighter.limbHp={leftArm:22,rightArm:26,leftLeg:28,rightLeg:28};
  return fighter;
}

function resetFighterDamageState(f){
  f.state={limbs:{leftArm:true,rightArm:true,leftLeg:true,rightLeg:true},hands:{leftHand:true,rightHand:true},saberHand:'right',limp:0,attackDisabled:false,guardDisabled:false};
  f.limbHp={leftArm:22,rightArm:26,leftLeg:28,rightLeg:28};
  f.leftArm.visible=true;f.rightArm.visible=true;f.leftHand.visible=true;f.rightHand.visible=true;f.leftLeg.visible=true;f.rightLeg.visible=true;
  if(f.sith) f.sith.visible=false;
  if(f.saberPivot.parent!==f.rightArm){f.saberPivot.parent?.remove(f.saberPivot);f.rightArm.add(f.saberPivot);}
  f.saberPivot.position.set(0,-.50,.06); f.saberPivot.rotation.set(.1,0,-.35); f.saberPivot.visible=true;
  f.root.rotation.x=0;f.root.position.y=0;
}
const anakin=makeFighter({name:'Anakin Skywalker',robe:0x40372f,robe2:0x241f1c,hair:0x4b3020,saber:0x47bfff,skin:0xc89578});
const obiwan=makeFighter({name:'Obi-Wan Kenobi',robe:0xd1c0a3,robe2:0x8c6f50,hair:0x9a6b42,saber:0x63c8ff,skin:0xc99e83,beard:true});

// Arena clutter that can actually receive impulses from Force abilities.
for(let i=0;i<9;i++){
  const metallic=matStandard(i%2?0x56636a:0x87959a,.32,.58);
  const obj=i%3===0?cyl(.13,.16,.46,16,metallic):rbox(.26,.32,.22,.04,metallic);
  const ang=i/9*Math.PI*2, rr=3.6+(i%2)*.6;
  obj.position.set(duelArena.x+Math.cos(ang)*rr,.20,duelArena.z+Math.sin(ang)*rr);
  obj.castShadow=true; world.add(obj);
  looseProps.push({mesh:obj,vel:new THREE.Vector3(),spin:new THREE.Vector3(),radius:.25});
}

const mustafar=new THREE.Group(); mustafar.visible=false; scene.add(mustafar);
const roomVisibilityState=new Map();
const mustafarSky=mesh(new THREE.SphereGeometry(70,32,18),new THREE.MeshBasicMaterial({color:0x541008,side:THREE.BackSide,fog:false}),[duelArena.x,14,duelArena.z], [0,0,0], false,false); mustafar.add(mustafarSky);
const lavaTex=canvasTexture(1024,1024,(ctx,w,h)=>{
  const g=ctx.createLinearGradient(0,0,0,h); g.addColorStop(0,'#1b0504'); g.addColorStop(.25,'#5f1207'); g.addColorStop(.55,'#d23a09'); g.addColorStop(.75,'#ff8a18'); g.addColorStop(1,'#3f0804');
  ctx.fillStyle=g; ctx.fillRect(0,0,w,h);
  for(let i=0;i<180;i++){ const x=Math.random()*w,y=Math.random()*h,r=12+Math.random()*42; const rg=ctx.createRadialGradient(x,y,0,x,y,r); rg.addColorStop(0,'rgba(255,240,160,.8)'); rg.addColorStop(.4,'rgba(255,120,10,.55)'); rg.addColorStop(1,'rgba(90,10,0,0)'); ctx.fillStyle=rg; ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill(); }
});
const lavaMat=new THREE.MeshStandardMaterial({map:lavaTex,emissiveMap:lavaTex,emissive:0xff4e12,emissiveIntensity:1.1,roughness:.92,metalness:0});
const lava=mesh(new THREE.CircleGeometry(34,72),lavaMat,[duelArena.x,-1.9,duelArena.z],[-Math.PI/2,0,0],false,true); mustafar.add(lava);
const duelRock=rbox(12,.6,12,.18,matStandard(0x24201d,.95,.04),[duelArena.x,.01,duelArena.z],[0,0,0],false); mustafar.add(duelRock);
for(let i=0;i<22;i++){ const a=i/22*Math.PI*2, rr=9+Math.random()*12, h=2.5+Math.random()*5; const rock=rbox(.8+Math.random()*1.9,h,.8+Math.random()*1.8,.12,matStandard(0x1e1714,.92,.03),[duelArena.x+Math.cos(a)*rr,h*.5-1.5,duelArena.z+Math.sin(a)*rr]); mustafar.add(rock); }
for(let i=0;i<8;i++){ const plume=cyl(.22,.45,3.2+Math.random()*2.2,10,new THREE.MeshBasicMaterial({color:0x221313,transparent:true,opacity:.22,depthWrite:false}),[duelArena.x-10+i*2.5,2.5+Math.random()*1.2,duelArena.z-12-Math.random()*4]); mustafar.add(plume); }
// Strong horizon silhouettes, lava rivers and ember field so Mustafar reads immediately.
const horizonMat=matStandard(0x120d0b,.98,.02);
for(let i=0;i<16;i++){
  const ang=-2.7 + (i/15)*5.4; const rr=18+Math.random()*10; const h=5+Math.random()*9;
  const spire=mesh(new THREE.ConeGeometry(1.2+Math.random()*2.0,h,7),horizonMat,[duelArena.x+Math.sin(ang)*rr,h*.5-1.3,duelArena.z-Math.cos(ang)*rr],[0,Math.random()*Math.PI,0]); mustafar.add(spire);
}
const lavaGlow=new THREE.MeshBasicMaterial({color:0xff5b12,transparent:true,opacity:.92,toneMapped:false,blending:THREE.AdditiveBlending});
for(let i=0;i<7;i++){
  const pts=[]; const baseZ=duelArena.z-8-i*2.4;
  for(let j=0;j<8;j++) pts.push(new THREE.Vector3(duelArena.x-12+j*3.4, -1.58, baseZ+Math.sin(j*.9+i)*1.2));
  mustafar.add(tube(pts,.16+Math.random()*.14,lavaGlow,56));
}
const emberMat=new THREE.MeshBasicMaterial({color:0xff9b38,transparent:true,opacity:.9,toneMapped:false});
const emberGeo=new THREE.SphereGeometry(.035,6,5); const emberCount=180; const emberMesh=new THREE.InstancedMesh(emberGeo,emberMat,emberCount);
const em=new THREE.Matrix4(); const ep=new THREE.Vector3();
for(let i=0;i<emberCount;i++){ ep.set(duelArena.x+(Math.random()-.5)*36,Math.random()*12-1,duelArena.z+(Math.random()-.5)*34); em.makeTranslation(ep.x,ep.y,ep.z); emberMesh.setMatrixAt(i,em); }
emberMesh.instanceMatrix.needsUpdate=true; mustafar.add(emberMesh); mustafar.userData.embers=emberMesh;
const lavaLight=new THREE.PointLight(0xff4a16,8.0,38,1.3); lavaLight.position.set(duelArena.x,1.0,duelArena.z-5); mustafar.add(lavaLight);
const rimLight=new THREE.DirectionalLight(0xff7a2f,2.8); rimLight.position.set(-8,10,-12); mustafar.add(rimLight);

function worldPoint(obj,target=new THREE.Vector3()){ obj.getWorldPosition(target); return target; }
const tmpA=new THREE.Vector3(),tmpB=new THREE.Vector3(),tmpC=new THREE.Vector3(),tmpD=new THREE.Vector3(),tmpE=new THREE.Vector3(),tmpF=new THREE.Vector3();
const spAB=new THREE.Vector3(),spAP=new THREE.Vector3(),spClosest=new THREE.Vector3();
function saberSegment(f,outA=new THREE.Vector3(),outB=new THREE.Vector3()){
  f.saber.userData.base.getWorldPosition(outA); f.saber.userData.tip.getWorldPosition(outB); return [outA,outB];
}
function segmentPointDistance(a,b,p){
  spAB.copy(b).sub(a); const len2=spAB.lengthSq();
  const t=len2?THREE.MathUtils.clamp(spAP.copy(p).sub(a).dot(spAB)/len2,0,1):0;
  return spClosest.copy(a).addScaledVector(spAB,t).distanceTo(p);
}
function segmentSegmentInfo(p1,q1,p2,q2){
  const d1=tmpA.copy(q1).sub(p1), d2=tmpB.copy(q2).sub(p2), r=tmpC.copy(p1).sub(p2);
  const a=d1.dot(d1), e=d2.dot(d2), f=d2.dot(r); let s=0,t=0;
  if(a<=1e-6 && e<=1e-6){
    const point=p1.clone().add(p2).multiplyScalar(.5); return {distance:p1.distanceTo(p2),point,pointA:p1.clone(),pointB:p2.clone(),s:0,t:0};
  }
  if(a<=1e-6){ s=0; t=THREE.MathUtils.clamp(f/e,0,1); }
  else {
    const c=d1.dot(r);
    if(e<=1e-6){ t=0; s=THREE.MathUtils.clamp(-c/a,0,1); }
    else {
      const b=d1.dot(d2), denom=a*e-b*b;
      if(denom!==0) s=THREE.MathUtils.clamp((b*f-c*e)/denom,0,1); else s=0;
      const tnom=(b*s+f)/e;
      if(tnom<0){ t=0; s=THREE.MathUtils.clamp(-c/a,0,1); }
      else if(tnom>1){ t=1; s=THREE.MathUtils.clamp((b-c)/a,0,1); }
      else t=tnom;
    }
  }
  const pointA=tmpD.copy(p1).addScaledVector(d1,s).clone();
  const pointB=tmpE.copy(p2).addScaledVector(d2,t).clone();
  const point=pointA.clone().lerp(pointB,.5);
  return {distance:pointA.distanceTo(pointB),point,pointA,pointB,s,t};
}
function hitFighterByBlade(attacker,target){
  const [a,b]=saberSegment(attacker,tmpA,tmpB);
  const checks=[['leftHand',.15],['rightHand',.15],['head',.30],['chest',.46],['pelvis',.36],['leftArm',.22],['rightArm',.24],['leftLeg',.24],['rightLeg',.24]];
  let best=Infinity,part='chest',point=new THREE.Vector3();
  for(const [name,r] of checks){
    if(target.state?.hands && ['leftHand','rightHand'].includes(name) && !target.state.hands[name]) continue;
    if(target.state?.limbs && ['leftArm','rightArm','leftLeg','rightLeg'].includes(name) && !target.state.limbs[name]) continue;
    target.markers[name].getWorldPosition(tmpC); const d=segmentPointDistance(a,b,tmpC)-r;
    if(d<best){best=d;part=name;point.copy(tmpC);}
  }
  return {hit:best<.035,part,point,distance:best};
}

function spawnSparks(pos,color=0xbfefff,count=18,power=1){
  for(let i=0;i<count;i++){
    const m=sphere(.018+Math.random()*.022,new THREE.MeshBasicMaterial({color,transparent:true,opacity:1,toneMapped:false}),pos.clone(),8);
    m.castShadow=false; world.add(m);
    const v=new THREE.Vector3((Math.random()-.5)*2.2,Math.random()*2.1+.25,(Math.random()-.5)*2.2).multiplyScalar(power);
    combatFX.push({mesh:m,vel:v,life:.32+Math.random()*.35,max:.67,gravity:4.5,kind:'particle'});
  }
}
function forceRing(pos,color=0x69d9ff){
  const mat=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.62,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
  const ring=torus(.28,.018,mat,pos,[Math.PI/2,0,0],10,56); world.add(ring);
  ring.scale.setScalar(.2); combatFX.push({mesh:ring,life:.46,max:.46,kind:'ring'});
}
function spawnBlood(pos,count=16,power=1){
  for(let i=0;i<count;i++){
    const color=i%3===0?0x2b0205:0x7a0d11;
    const m=sphere(.02+Math.random()*.02,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9,toneMapped:false}),pos.clone(),8);
    world.add(m);
    const v=new THREE.Vector3((Math.random()-.5)*1.8,Math.random()*2.4+.2,(Math.random()-.5)*1.8).multiplyScalar(power);
    combatFX.push({mesh:m,vel:v,life:.38+Math.random()*.4,max:.78,gravity:5.8,kind:'blood'});
  }
  const stain=mesh(new THREE.CircleGeometry(.08+Math.random()*.16,16),new THREE.MeshBasicMaterial({color:0x54070b,transparent:true,opacity:.45,depthWrite:false,toneMapped:false}),[pos.x,.016,pos.z],[-Math.PI/2,0,0],false,false);
  world.add(stain); combatFX.push({mesh:stain,life:8,max:8,kind:'stain'});
}
function updateCombatFX(dt){
  for(let i=combatFX.length-1;i>=0;i--){const f=combatFX[i];f.life-=dt;
    if(f.kind==='particle' || f.kind==='blood'){f.vel.y-=f.gravity*dt;f.mesh.position.addScaledVector(f.vel,dt);f.mesh.material.opacity=Math.max(0,(f.kind==='blood'?0.9:1)*(f.life/f.max));}
    else if(f.kind==='ring'){const t=1-f.life/f.max;f.mesh.scale.setScalar(.2+t*7);f.mesh.material.opacity=Math.max(0,(1-t)*.6);}
    else if(f.kind==='stain'){ if(f.life<5) f.mesh.material.opacity=Math.max(0,0.45*(f.life/5)); }
    if(f.life<=0){world.remove(f.mesh);f.mesh.geometry?.dispose?.();f.mesh.material?.dispose?.();combatFX.splice(i,1);}
  }
}
function spawnDetachedLimb(sourceGroup,point){
  const clone=sourceGroup.clone(true); sourceGroup.updateWorldMatrix(true,false);
  clone.position.copy(worldPoint(sourceGroup,new THREE.Vector3())); clone.quaternion.copy(sourceGroup.getWorldQuaternion(new THREE.Quaternion()));
  scene.add(clone);
  looseProps.push({mesh:clone,vel:new THREE.Vector3((Math.random()-.5)*2.4,1.8+Math.random()*1.5,(Math.random()-.5)*2.4),spin:new THREE.Vector3(Math.random()*5,Math.random()*5,Math.random()*5),radius:.12});
  if(point) spawnBlood(point,22,1.2);
}
function setSaberHand(fighter,hand,announce=true){
  const side=hand==='left'?'left':'right';
  const parent=side==='left'?fighter.leftArm:fighter.rightArm;
  const armKey=side==='left'?'leftArm':'rightArm', handKey=side==='left'?'leftHand':'rightHand';
  if(!fighter.state.limbs[armKey] || !fighter.state.hands[handKey]) return false;
  fighter.saberPivot.parent?.remove(fighter.saberPivot); parent.add(fighter.saberPivot);
  fighter.saberPivot.position.set(side==='left'?.04:0,side==='left'?-.58:-.50,.06);
  fighter.saberPivot.rotation.set(.08,0,side==='left'?.34:-.34);
  fighter.state.saberHand=side; fighter.state.attackDisabled=false; fighter.state.guardDisabled=false;
  if(announce && fighter===anakin) toast(`SABER TO ${side.toUpperCase()} HAND`,'#b7f5ff','WEAPON TRANSFERRED');
  return true;
}
function severHand(fighter,part,point){
  if(!fighter.state.hands?.[part]) return;
  const isRight=part==='rightHand'; const grp=isRight?fighter.rightHand:fighter.leftHand;
  const wasSaberHand=fighter.state.saberHand===(isRight?'right':'left');
  fighter.state.hands[part]=false;
  spawnDetachedLimb(grp,point); grp.visible=false;
  spawnBlood(point,24,1.25);
  if(wasSaberHand){
    const alternate=isRight?'left':'right';
    if(!setSaberHand(fighter,alternate,true)){
      fighter.state.attackDisabled=true; fighter.state.guardDisabled=true;
      fighter.saberPivot.visible=false;
      if(fighter===anakin) toast('BOTH HANDS LOST','#ff6672','SABER UNUSABLE');
    }
  }
}
function severLimb(fighter,part,point){
  if(fighter.state?.limbs && !fighter.state.limbs[part]) return;
  const partMap={leftArm:fighter.leftArm,rightArm:fighter.rightArm,leftLeg:fighter.leftLeg,rightLeg:fighter.rightLeg};
  const grp=partMap[part]; if(!grp) return;
  const losingSaberArm=(part==='rightArm'&&fighter.state.saberHand==='right')||(part==='leftArm'&&fighter.state.saberHand==='left');
  fighter.state.limbs[part]=false;
  if(losingSaberArm){const alt=part==='rightArm'?'left':'right'; if(!setSaberHand(fighter,alt,true)){fighter.state.attackDisabled=true;fighter.state.guardDisabled=true;fighter.saberPivot.visible=false;}}
  grp.visible=false; spawnDetachedLimb(grp,point);
  if(part==='leftArm' && fighter===anakin) toast('OFF-HAND LOST','#ff8a91','KEEP FIGHTING');
  if(part==='leftLeg' || part==='rightLeg'){ fighter.state.limp=Math.max(fighter.state.limp,999); if(fighter===anakin) toast('LEG SEVERED','#ff7c85','SEVERE LIMP'); }
}
function applyPartDamage(fighter,part,amount,point){
  if(part==='leftHand' || part==='rightHand'){ severHand(fighter,part,point); return; }
  if(['leftArm','rightArm','leftLeg','rightLeg'].includes(part)){
    fighter.limbHp[part]-=amount*1.1;
    spawnBlood(point,10,0.9);
    if(part.includes('Leg')) fighter.state.limp=Math.max(fighter.state.limp,4.0);
    const severThreshold = (amount>12 || game.vader || game.combo>=5 || Math.random()<0.18);
    if(fighter.limbHp[part]<=0 && severThreshold) severLimb(fighter,part,point);
  } else if(part==='head') spawnBlood(point,8,0.7);
}

const ui={
  playerHpText:document.getElementById('playerHpText'),playerHpBar:document.getElementById('playerHpBar'),enemyHpText:document.getElementById('enemyHpText'),enemyHpBar:document.getElementById('enemyHpBar'),enemyName:document.getElementById('enemyName'),
  forceBar:document.getElementById('forceBar'),forceText:document.getElementById('forceText'),staminaBar:document.getElementById('staminaBar'),staminaText:document.getElementById('staminaText'),darkBar:document.getElementById('darkBar'),darkText:document.getElementById('darkText'),enemyRageBar:document.getElementById('enemyRageBar'),enemyRageText:document.getElementById('enemyRageText'),scoreValue:document.getElementById('scoreValue'),comboValue:document.getElementById('comboValue'),
  speedValue:document.getElementById('speedValue'),guardState:document.getElementById('guardState'),enemyState:document.getElementById('enemyState'),directionState:document.getElementById('directionState'),stanceValue:document.getElementById('stanceValue'),playerName:document.getElementById('playerName'),guardCompass:document.getElementById('guardCompass'),guardCompassLabel:document.getElementById('guardCompassLabel'),
  coolQ:document.getElementById('coolQ'),coolE:document.getElementById('coolE'),coolX:document.getElementById('coolX'),abilityQ:document.getElementById('abilityQ'),abilityE:document.getElementById('abilityE'),vaderReady:document.getElementById('vaderReady'),vaderAbility:document.getElementById('vaderAbility'),toast:document.getElementById('gameToast'),damage:document.getElementById('damageFlash'),vaderFlash:document.getElementById('vaderFlash')
};

game = {
  active:false, entering:false, over:false, vader:false,enemySith:false,execution:false,
  player:anakin, enemy:obiwan, playerHp:100, playerMax:100, enemyHp:100, enemyMax:100,
  force:100,stamina:100,enemyStamina:100,dark:0,enemyRage:0,score:0,combo:1,comboExpire:0,lastAttack:0,comboStep:0,
  attackDir:'right',guardDir:'right',enemyAttackDir:'left',enemyGuardDir:'left',
  keys:new Set(),mouseX:0,mouseY:0,playerAttackUntil:0,enemyAttackUntil:0,playerInvuln:0,enemyInvuln:0,
  playerHitLock:0,enemyHitLock:0,clashCooldown:0,guard:false,guardStarted:0,enemyGuard:false,enemyGuardUntil:0,
  enemyBusyUntil:0,enemyNextAction:0,enemyStaggerUntil:0,playerStaggerUntil:0,guardBreakCooldown:0,dodgeCooldown:0,enemyPowerCooldown:0,
  cooldowns:{q:0,e:0,x:0},timers:[],
  playerTipPrev:new THREE.Vector3(),enemyTipPrev:new THREE.Vector3(),bladeSpeed:0,
  hum:null,humGain:null,playerStride:0,enemyStride:0
};

function updateGuardCompass(){
  if(!ui.guardCompass)return;ui.guardCompass.querySelectorAll('i[data-dir]').forEach(el=>{el.classList.toggle('active',el.dataset.dir===game.guardDir);el.classList.toggle('enemy',el.dataset.dir===game.enemyAttackDir&&performance.now()<game.enemyAttackUntil);});ui.guardCompassLabel.textContent=game.guardDir.toUpperCase();
}
function updateHUD(now=performance.now()){
  ui.playerHpText.textContent=Math.ceil(game.playerHp);ui.playerHpBar.style.width=`${100*game.playerHp/game.playerMax}%`;
  ui.enemyHpText.textContent=Math.ceil(game.enemyHp);ui.enemyHpBar.style.width=`${100*game.enemyHp/game.enemyMax}%`;
  ui.forceBar.style.width=`${game.force}%`;ui.forceText.textContent=Math.round(game.force);ui.staminaBar.style.width=`${game.stamina}%`;ui.staminaText.textContent=Math.round(game.stamina);
  ui.darkBar.style.width=`${game.dark}%`;ui.darkText.textContent=Math.round(game.dark);ui.enemyRageBar.style.width=`${game.enemyRage}%`;ui.enemyRageText.textContent=Math.round(game.enemyRage);
  ui.scoreValue.textContent=String(Math.round(game.score)).padStart(6,'0');ui.comboValue.textContent=`COMBO ×${game.combo}`;ui.speedValue.textContent=game.bladeSpeed.toFixed(1);
  ui.guardState.textContent=game.guard?`GUARD ${game.guardDir.toUpperCase()}`:`READY ${game.guardDir.toUpperCase()}`;ui.directionState.textContent=`ATTACK ${game.attackDir.toUpperCase()}`;
  ui.enemyState.textContent=game.enemySith?(now<game.enemyStaggerUntil?'SITH STAGGERED':game.enemyGuard?`SITH GUARD ${game.enemyGuardDir.toUpperCase()}`:`SITH ASSAULT ${game.enemyAttackDir.toUpperCase()}`):(now<game.enemyStaggerUntil?'STAGGERED':game.enemyGuard?`SORESU ${game.enemyGuardDir.toUpperCase()}`:`SORESU COUNTER ${game.enemyAttackDir.toUpperCase()}`);ui.enemyName.textContent=game.enemySith?'DARTH KENOBI':'OBI-WAN KENOBI';
  for(const [key,el] of [['q',ui.coolQ],['e',ui.coolE],['x',ui.coolX]]){const rem=Math.max(0,(game.cooldowns[key]-now)/1000);el.textContent=rem?`${rem.toFixed(1)}s`:'READY';el.parentElement?.classList.toggle('ready',!rem);}
  ui.vaderReady.textContent=game.vader?'TRANSFORMED':game.dark>=100?'READY — PRESS V':`LOCKED · ${Math.round(game.dark)}%`;ui.vaderReady.parentElement?.classList.toggle('ready',!game.vader&&game.dark>=100);updateGuardCompass();
}
function toast(text,color='#ffffff',small=''){
  ui.toast.innerHTML=`<div style="color:${color}">${text}</div>${small?`<small style="display:block;font-size:11px;letter-spacing:.18em;margin-top:7px;opacity:.65">${small}</small>`:''}`;
  anime.remove(ui.toast);ui.toast.style.opacity=0;ui.toast.style.transform='translate(-50%,-50%) scale(.94)';
  anime({targets:ui.toast,keyframes:[{opacity:1,scale:1,duration:180},{opacity:1,scale:1,duration:650},{opacity:0,scale:.97,duration:420}],easing:'easeOutQuad'});
}
function damageFlash(){anime.remove(ui.damage);ui.damage.style.opacity=0;anime({targets:ui.damage,keyframes:[{opacity:.7,duration:80},{opacity:0,duration:250}],easing:'easeOutQuad'});}

function ensureAudio(){
  try{
    audioCtx??=new (window.AudioContext||window.webkitAudioContext)(); if(audioCtx.state==='suspended') audioCtx.resume();
    if(!game.hum){const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='sawtooth';o.frequency.value=72;g.gain.value=.012;o.connect(g).connect(audioCtx.destination);o.start();game.hum=o;game.humGain=g;}
  }catch{}
}
function combatSound(type='clash',intensity=1){
  try{ensureAudio();const o=audioCtx.createOscillator(),g=audioCtx.createGain(),now=audioCtx.currentTime;
    o.type=type==='clash'?'square':type==='force'?'sine':'sawtooth';o.frequency.setValueAtTime(type==='clash'?180:type==='force'?70:95,now);o.frequency.exponentialRampToValueAtTime(type==='clash'?55:type==='force'?32:48,now+.12);g.gain.setValueAtTime(.025*intensity,now);g.gain.exponentialRampToValueAtTime(.0001,now+.16);o.connect(g).connect(audioCtx.destination);o.start(now);o.stop(now+.17);}catch{}
}

function resetFighterVisuals(){
  anime.remove(anakin.root.position);anime.remove(anakin.saberPivot.rotation);anime.remove(obiwan.root.position);anime.remove(obiwan.saberPivot.rotation);
  resetFighterDamageState(anakin); resetFighterDamageState(obiwan);
  anakin.vader.visible=false;anakin.hair.visible=true;anakin.hairBack.visible=true;anakin.torso.material=anakin.robe;anakin.skirt.material=anakin.robe2;setBladeColor(anakin.saber,0x47bfff);
  obiwan.sith.visible=false;obiwan.hair.visible=true;obiwan.hairBack.visible=true;if(obiwan.beard)obiwan.beard.visible=true;obiwan.torso.material=obiwan.robe;obiwan.skirt.material=obiwan.robe2;setBladeColor(obiwan.saber,0x63c8ff);
  document.body.classList.remove('vader-mode','enemy-sith','execution-mode');ui.playerName.textContent='ANAKIN SKYWALKER';ui.enemyName.textContent='OBI-WAN KENOBI';ui.stanceValue.textContent='FORM V · DJEM SO';ui.abilityQ.textContent='Force Push';ui.abilityE.textContent='Force Leap';
  anakin.saberPivot.rotation.set(.1,0,-.35);obiwan.saberPivot.rotation.set(-.05,0,.38);
}
function clearGameTimers(){for(const t of game.timers)clearTimeout(t);game.timers.length=0;}
function later(fn,ms){const t=setTimeout(fn,ms);game.timers.push(t);return t;}

function resetDuel(){
  clearGameTimers(); resetFighterVisuals();
  game.keys.clear();Object.assign(game,{over:false,vader:false,enemySith:false,execution:false,playerHp:100,playerMax:100,enemyHp:100,enemyMax:100,force:100,stamina:100,enemyStamina:100,dark:0,enemyRage:0,score:0,combo:1,comboExpire:0,lastAttack:0,comboStep:0,attackDir:'right',guardDir:'right',enemyAttackDir:'left',enemyGuardDir:'left',playerAttackUntil:0,enemyAttackUntil:0,playerInvuln:0,enemyInvuln:0,playerHitLock:0,enemyHitLock:0,clashCooldown:0,guard:false,enemyGuard:false,enemyBusyUntil:0,enemyNextAction:performance.now()+900,enemyStaggerUntil:0,playerStaggerUntil:0,guardBreakCooldown:0,dodgeCooldown:0,enemyPowerCooldown:0});
  game.cooldowns={q:0,e:0,x:0};
  anakin.root.position.copy(duelArena).add(new THREE.Vector3(0,0,2.15));obiwan.root.position.copy(duelArena).add(new THREE.Vector3(0,0,-1.15));
  anakin.root.rotation.set(0,Math.PI,0);obiwan.root.rotation.set(0,0,0);anakin.root.visible=true;obiwan.root.visible=true;
  anakin.saber.userData.tip.getWorldPosition(game.playerTipPrev);obiwan.saber.userData.tip.getWorldPosition(game.enemyTipPrev);
  updateHUD();toast('DUEL','rgb(205,244,255)','ANAKIN vs OBI-WAN');
}
function setClinicalRoomVisible(visible){
  if(!visible){
    roomVisibilityState.clear();
    for(const child of world.children){
      if(child===anakin.root||child===obiwan.root) continue;
      const isLoose=looseProps.some(p=>p.mesh===child);
      if(isLoose) continue;
      roomVisibilityState.set(child,child.visible); child.visible=false;
    }
  } else {
    for(const [child,wasVisible] of roomVisibilityState) child.visible=wasVisible;
    roomVisibilityState.clear();
  }
}
function showDuelOverlay(){document.getElementById('startOverlay').classList.add('visible');ensureAudio();}
function startDuel(){
  ensureAudio();document.getElementById('startOverlay').classList.remove('visible');panel.classList.remove('visible');tourRunning=false;
  game.active=true;game.entering=true;controls.enabled=false;if(game.humGain)game.humGain.gain.value=.012;document.body.classList.add('game-mode');status.lastChild.textContent=' SABER DUEL';
  setClinicalRoomVisible(false); mustafar.visible=true; scene.background=new THREE.Color(0x160402); scene.fog.color.set(0x240805); scene.fog.density=0.0105;
  resetDuel();
  camera.position.set(8.0,4.0,8.7);controls.target.copy(duelArena).add(new THREE.Vector3(0,1.2,0));
  anime({targets:renderer.domElement,opacity:[.15,1],duration:650,easing:'easeOutQuad',complete:()=>{game.entering=false;}});
}
function exitDuel(){
  clearGameTimers();game.keys.clear();game.active=false;game.entering=false;game.over=false;controls.enabled=true;anakin.root.visible=false;obiwan.root.visible=false;document.body.classList.remove('game-mode','vader-mode');if(game.humGain)game.humGain.gain.value=0;document.getElementById('startOverlay').classList.remove('visible');status.lastChild.textContent=' FREE EXPLORE';
  mustafar.visible=false; setClinicalRoomVisible(true); scene.background=new THREE.Color(0x071018); scene.fog.color.set(0x071018); scene.fog.density=0.0105;
  animateCamera(new THREE.Vector3(13.4,7.7,14.2),new THREE.Vector3(-.2,1.7,0),1050);
}
document.getElementById('gameBtn').addEventListener('click',showDuelOverlay);document.getElementById('startGameBtn').addEventListener('click',startDuel);document.getElementById('restartDuelBtn').addEventListener('click',()=>{if(!game.active)startDuel();else resetDuel();});document.getElementById('exitGameBtn').addEventListener('click',exitDuel);

function faceEachOther(){
  const dx=obiwan.root.position.x-anakin.root.position.x,dz=obiwan.root.position.z-anakin.root.position.z;
  anakin.root.rotation.y=Math.atan2(dx,dz);obiwan.root.rotation.y=Math.atan2(-dx,-dz);
}
function arenaClamp(v){v.x=THREE.MathUtils.clamp(v.x,-.7,5.5);v.z=THREE.MathUtils.clamp(v.z,.2,5.65);}
function updateMovement(dt,now){
  if(game.over)return;
  const p=anakin.root.position,e=obiwan.root.position; const toE=tmpA.copy(e).sub(p);toE.y=0;const dist=Math.max(.001,toE.length());toE.divideScalar(dist);const right=tmpB.set(toE.z,0,-toE.x);
  let move=tmpC.set(0,0,0);if(game.keys.has('KeyW'))move.add(toE);if(game.keys.has('KeyS'))move.sub(toE);if(game.keys.has('KeyD'))move.add(right);if(game.keys.has('KeyA'))move.sub(right);
  const legFactor=(anakin.state.limbs.leftLeg&&anakin.state.limbs.rightLeg)?1:(anakin.state.limbs.leftLeg||anakin.state.limbs.rightLeg)?0.58:0.25;
  if(move.lengthSq()&&now>game.playerStaggerUntil){move.normalize();const speed=2.45*legFactor*(anakin.state.limp>0?.82:1);p.addScaledVector(move,dt*speed);game.playerStride+=dt*speed*3.6;}
  else game.playerStride*=0.92;
  arenaClamp(p);
  if(now>game.enemyStaggerUntil&&!game.over){
    const desired=2.1;let v=tmpD.set(0,0,0);
    if(dist>desired+.55)v.copy(toE).multiplyScalar(-1);
    else if(dist<desired-.35)v.copy(toE);
    else v.set(toE.z,0,-toE.x).multiplyScalar(Math.sin(now*.0014)>0?1:-1);
    if(now>game.enemyBusyUntil && Math.random()<dt*.45){ v.addScaledVector(right,(Math.random()>.5?1:-1)*1.6); }
    const enemyLegFactor=(obiwan.state.limbs.leftLeg&&obiwan.state.limbs.rightLeg)?1:(obiwan.state.limbs.leftLeg||obiwan.state.limbs.rightLeg)?0.62:0.28;
    e.addScaledVector(v.normalize(),dt*(now<game.enemyAttackUntil?0.45:(game.enemySith?1.72:1.45))*enemyLegFactor);game.enemyStride+=dt*1.8*enemyLegFactor;arenaClamp(e);
  } else game.enemyStride*=0.9;
  if(anakin.state.limp>0) anakin.state.limp=Math.max(0,anakin.state.limp-dt);
  if(obiwan.state.limp>0 && obiwan.state.limp<900) obiwan.state.limp=Math.max(0,obiwan.state.limp-dt);
  faceEachOther();
}

function combatDirectionFromMouse(){
  if(game.mouseY<-.32) return 'top';
  return game.mouseX<0?'left':'right';
}
function attackPose(dir,enemy=false,step=1){
  const speedMul=enemy?(game.enemySith ? .80 : 1):1;
  if(dir==='top') return {from:{x:-1.05,z:enemy?.05:0},to:{x:.68,z:enemy?-.08:.08},dur:(step===3?520:455)*speedMul};
  if(dir==='left') return {from:{x:.24,z:-1.08},to:{x:-.24,z:.98},dur:(step===3?500:410)*speedMul};
  return {from:{x:-.18,z:1.08},to:{x:.38,z:-.98},dur:(step===3?500:415)*speedMul};
}
function guardPose(dir){
  if(dir==='top') return {x:-.58,z:0};
  if(dir==='left') return {x:-.22,z:.50};
  return {x:-.22,z:-.50};
}
function playerAttack(step=null,power=1){
  const now=performance.now();if(!game.active||game.over||game.execution||anakin.state.attackDisabled||now<game.playerStaggerUntil||game.guard||now<game.playerAttackUntil-160)return;
  const cost=game.vader?9:12;if(game.stamina<cost){toast('OUT OF STAMINA','#ffc36b','RECOVER BEFORE ATTACKING');return;}game.stamina-=cost;
  if(step==null){if(now-game.lastAttack<720)game.comboStep=game.comboStep%3+1;else game.comboStep=1;step=game.comboStep;}game.lastAttack=now;game.attackDir=combatDirectionFromMouse();
  const piv=anakin.saberPivot.rotation;anime.remove(piv);const seq=attackPose(game.attackDir,false,step);piv.x=seq.from.x;piv.z=seq.from.z;game.playerAttackUntil=now+seq.dur;game.playerHitLock=0;anime({targets:piv,x:seq.to.x,z:seq.to.z,duration:seq.dur,easing:step===3?'easeInOutQuart':'easeOutCubic'});combatSound('swing',.45*power);
  const readChance=game.enemySith ? .86 : (.60+(game.enemyHp<45 ? .10 : 0));if(now>game.enemyStaggerUntil&&Math.random()<readChance&&game.enemyStamina>8){game.enemyGuard=true;game.enemyGuardDir=Math.random()<readChance?game.attackDir:['top','left','right'][Math.floor(Math.random()*3)];game.enemyGuardUntil=now+seq.dur+150;}
}
function enemyAttack(dir=['top','left','right'][Math.floor(Math.random()*3)]){
  const now=performance.now();if(game.over||game.execution||obiwan.state.attackDisabled||now<game.enemyStaggerUntil)return;if(game.enemyStamina<10)return;game.enemyStamina-=game.enemySith?8:11;game.enemyGuard=false;game.enemyAttackDir=dir;const piv=obiwan.saberPivot.rotation;anime.remove(piv);const seq=attackPose(dir,true,Math.random()>.72?3:1);piv.x=seq.from.x;piv.z=seq.from.z;game.enemyAttackUntil=now+seq.dur;game.enemyBusyUntil=now+seq.dur+(game.enemySith?260:420);game.enemyHitLock=0;anime({targets:piv,x:seq.to.x,z:seq.to.z,duration:seq.dur,easing:game.enemySith?'easeOutQuart':'easeInOutCubic'});combatSound('swing',game.enemySith ? .55 : .35);
}
function sithDrain(){
  const now=performance.now();if(!game.enemySith||now<game.enemyPowerCooldown||game.over)return;const dist=anakin.root.position.distanceTo(obiwan.root.position);if(dist>3.4)return;game.enemyPowerCooldown=now+5200;game.enemyBusyUntil=now+1050;game.playerStaggerUntil=now+480;game.force=Math.max(0,game.force-26);game.stamina=Math.max(0,game.stamina-18);game.enemyHp=Math.min(game.enemyMax,game.enemyHp+9);forceRing(anakin.root.position.clone().add(new THREE.Vector3(0,1.25,0)),0xff3146);forceRing(obiwan.root.position.clone().add(new THREE.Vector3(0,1.4,0)),0xa30022);combatSound('force',1.1);toast('SITH DRAIN','#ff6573','OBI-WAN STEALS FORCE & STAMINA');
}
function playerGuardBreak(){
  const now=performance.now();if(!game.active||game.over||now<game.guardBreakCooldown)return;if(game.stamina<18){toast('LOW STAMINA','#ffc36b');return;}const dist=anakin.root.position.distanceTo(obiwan.root.position);if(dist>2.45){toast('GUARD BREAK MISSED','#bcd7e6');game.stamina-=8;game.guardBreakCooldown=now+650;return;}game.stamina-=18;game.guardBreakCooldown=now+1050;game.enemyGuard=false;game.enemyStamina=Math.max(0,game.enemyStamina-28);game.enemyStaggerUntil=now+(game.enemySith?520:760);game.enemyBusyUntil=game.enemyStaggerUntil+120;const push=tmpA.copy(obiwan.root.position).sub(anakin.root.position).setY(0).normalize();obiwan.root.position.addScaledVector(push,.55);spawnSparks(worldPoint(obiwan.markers.chest,new THREE.Vector3()),0xffd98a,10,.7);toast('GUARD BREAK','#ffd479',game.enemySith?'SITH RESISTS':'OPENING CREATED');
}
function enemyGuardBreak(now){
  const dist=anakin.root.position.distanceTo(obiwan.root.position);if(dist>2.35||game.enemyStamina<18)return false;game.enemyStamina-=18;game.enemyBusyUntil=now+700;game.guard=false;game.stamina=Math.max(0,game.stamina-24);game.playerStaggerUntil=now+(game.vader?420:650);toast('GUARD BROKEN','#ff8d80',game.enemySith?'SITH PRESSURE':'OBI-WAN BREAKS YOUR DEFENSE');return true;
}
function playerDodge(){
  const now=performance.now();if(!game.active||game.over||game.execution||now<game.dodgeCooldown)return;if(game.stamina<16){toast('LOW STAMINA','#ffc36b');return;}game.stamina-=16;game.dodgeCooldown=now+650;game.playerInvuln=now+330;game.playerStaggerUntil=now+250;const toE=tmpA.copy(obiwan.root.position).sub(anakin.root.position).setY(0).normalize(),right=tmpB.set(toE.z,0,-toE.x);let v=tmpC.set(0,0,0);if(game.keys.has('KeyA'))v.sub(right);else if(game.keys.has('KeyD'))v.add(right);else if(game.keys.has('KeyW'))v.add(toE);else v.sub(toE);v.normalize();const target=anakin.root.position.clone().addScaledVector(v,1.25);arenaClamp(target);anime({targets:anakin.root.position,x:target.x,z:target.z,duration:230,easing:'easeOutQuad'});toast('DODGE','#aee8ff',game.guardDir.toUpperCase());
}
function updateEnemyAI(now){
  if(game.over||game.execution)return;if(game.enemyGuard&&now>game.enemyGuardUntil)game.enemyGuard=false;if(!game.enemySith&&(game.enemyRage>=100||game.enemyHp<=45))becomeSithObiWan();if(now<game.enemyBusyUntil||now<game.enemyStaggerUntil)return;const dist=anakin.root.position.distanceTo(obiwan.root.position);if(now<game.enemyNextAction)return;
  if(game.enemySith&&now>game.enemyPowerCooldown&&dist<3.4&&Math.random()<.22){sithDrain();game.enemyNextAction=now+1000;return;}if(game.guard&&dist<2.3&&Math.random()<(game.enemySith ? .26 : .12)){if(enemyGuardBreak(now)){game.enemyNextAction=now+900;return;}}
  if(now<game.playerAttackUntil&&dist<2.5&&Math.random()<(game.enemySith ? .48 : .34)){const dir=tmpA.copy(obiwan.root.position).sub(anakin.root.position).setY(0).normalize(),side=tmpB.set(dir.z,0,-dir.x).multiplyScalar(Math.random()>.5?1.15:-1.15);anime({targets:obiwan.root.position,x:obiwan.root.position.x+side.x,z:obiwan.root.position.z+side.z,duration:210,easing:'easeOutQuad'});game.enemyBusyUntil=now+230;game.enemyNextAction=now+300;return;}
  if(dist<3.0){const r=Math.random();if(r<(game.enemySith ? .74 : .60))enemyAttack();else if(r<(game.enemySith ? .92 : .88)){game.enemyGuard=true;game.enemyGuardDir=game.attackDir;game.enemyGuardUntil=now+520+Math.random()*450;game.enemyBusyUntil=game.enemyGuardUntil;}else{forceRing(obiwan.root.position.clone().add(new THREE.Vector3(0,1.1,0)),game.enemySith?0xff334d:0x8ec8ff);const side=Math.random()>.5 ? .9 : -.9;anime({targets:obiwan.root.position,x:obiwan.root.position.x+side,z:obiwan.root.position.z+(Math.random()-.5)*.8,duration:220,easing:'easeOutSine'});game.enemyBusyUntil=now+250;}}
  game.enemyNextAction=now+(game.enemySith?360:520)+Math.random()*(game.enemySith?430:650);
}

function becomeSithObiWan(){
  if(game.enemySith||game.execution||!game.active)return;game.enemySith=true;game.enemyMax=140;game.enemyHp=Math.min(game.enemyMax,game.enemyHp+42);game.enemyStamina=100;game.enemyRage=100;document.body.classList.add('enemy-sith');obiwan.sith.visible=true;obiwan.torso.material=matStandard(0x140d13,.30,.48);obiwan.skirt.material=matStandard(0x211018,.42,.28);setBladeColor(obiwan.saber,0xff2638);ui.enemyName.textContent='DARTH KENOBI';game.enemyStaggerUntil=performance.now()+900;game.enemyBusyUntil=game.enemyStaggerUntil+200;forceRing(obiwan.root.position.clone().add(new THREE.Vector3(0,1.35,0)),0xff2540);combatSound('force',1.45);toast('SITH LORD AWAKENS','#ff5360','OBI-WAN EMBRACES THE DARK SIDE');updateHUD();
}
function beginExecution(){
  if(game.execution)return;game.execution=true;game.over=true;game.guard=false;game.enemyGuard=false;game.playerAttackUntil=game.enemyAttackUntil=0;clearGameTimers();document.body.classList.add('execution-mode');status.lastChild.textContent=' EXECUTION';toast(game.vader?'VADER EXECUTION':'EXECUTION','#ff6a61',game.enemySith?'END THE SITH LORD':'FINISH THE DUEL');
  const dir=tmpA.copy(obiwan.root.position).sub(anakin.root.position).setY(0).normalize();const close=obiwan.root.position.clone().addScaledVector(dir,-1.15);anime({targets:anakin.root.position,x:close.x,z:close.z,duration:360,easing:'easeOutQuad'});const mid=anakin.root.position.clone().lerp(obiwan.root.position,.5),side=tmpB.set(dir.z,0,-dir.x),cam=mid.clone().addScaledVector(side,4.2).add(new THREE.Vector3(0,2.25,0));anime({targets:camera.position,x:cam.x,y:cam.y,z:cam.z,duration:520,easing:'easeInOutQuad'});
  later(()=>{const p=anakin.saberPivot.rotation;anime.remove(p);anime({targets:p,x:-.35,z:1.25,duration:170,easing:'easeOutQuad'});},360);
  later(()=>{spawnSparks(worldPoint(obiwan.markers.chest,new THREE.Vector3()),0xffd8b0,34,1.4);spawnBlood(worldPoint(obiwan.markers.chest,new THREE.Vector3()),18,1.0);combatSound('clash',1.4);if(obiwan.state.limbs.rightArm)severLimb(obiwan,'rightArm',worldPoint(obiwan.markers.rightArm,new THREE.Vector3()));},530);
  later(()=>{const p=anakin.saberPivot.rotation;anime({targets:p,x:-1.18,z:0,duration:170,easing:'easeOutQuart'});},760);
  later(()=>{spawnSparks(worldPoint(obiwan.markers.chest,new THREE.Vector3()),game.vader?0xff584f:0xd9f7ff,28,1.2);anime({targets:obiwan.root.rotation,x:1.35,z:.18,duration:620,easing:'easeInQuad'});anime({targets:obiwan.root.position,y:-.35,duration:620,easing:'easeInQuad'});combatSound('clash',1.1);},930);
  later(()=>{toast('FATALITY','#ff5e60',game.vader?'DARTH VADER WINS':'ANAKIN WINS');status.lastChild.textContent=' DUEL WON';game.score+=5000;updateHUD();},1600);
}
function beginEnemyExecution(){
  if(game.execution)return;game.execution=true;game.over=true;clearGameTimers();document.body.classList.add('execution-mode');toast(game.enemySith?'SITH EXECUTION':'DEFEATED','#ff5965',game.enemySith?'DARTH KENOBI FINISHES THE DUEL':'OBI-WAN PREVAILS');const dir=tmpA.copy(anakin.root.position).sub(obiwan.root.position).setY(0).normalize();const close=anakin.root.position.clone().addScaledVector(dir,-1.15);anime({targets:obiwan.root.position,x:close.x,z:close.z,duration:340,easing:'easeOutQuad'});later(()=>{const p=obiwan.saberPivot.rotation;anime({targets:p,x:-1.0,z:.2,duration:220,easing:'easeOutQuart'});},330);later(()=>{spawnSparks(worldPoint(anakin.markers.chest,new THREE.Vector3()),0xff775d,24,1.1);anime({targets:anakin.root.rotation,x:-1.20,duration:680,easing:'easeInQuad'});combatSound('clash',1.1);},560);later(()=>{status.lastChild.textContent=' DUEL LOST';},1250);
}
function doDamage(target,amount,point,source='saber',part='chest'){
  const now=performance.now();amount=Math.max(1,amount);
  if(target==='enemy'){
    if(now<game.enemyInvuln||game.execution)return;game.enemyInvuln=now+210;game.enemyHp=Math.max(0,game.enemyHp-amount);game.enemyRage=Math.min(100,game.enemyRage+amount*(game.enemySith ? .35 : 1.75));game.dark=Math.min(100,game.dark+amount*1.5);game.score+=amount*95*game.combo;game.combo=Math.min(12,game.combo+1);game.comboExpire=now+2300;spawnSparks(point,game.vader?0xff6a60:0xb7ecff,11,1.15);if(source==='saber')applyPartDamage(obiwan,part,amount,point);
    if(!game.enemySith&&(game.enemyRage>=100||game.enemyHp<=45)){game.enemyHp=Math.max(1,game.enemyHp);becomeSithObiWan();}else if(game.enemyHp<=0)beginExecution();
  } else {
    if(now<game.playerInvuln||game.execution)return;game.playerInvuln=now+285;game.playerHp=Math.max(0,game.playerHp-amount);game.dark=Math.min(100,game.dark+amount*.62);game.enemyRage=Math.min(100,game.enemyRage+amount*.55);game.combo=1;damageFlash();spawnSparks(point,0xff806d,8,.8);if(source==='saber')applyPartDamage(anakin,part,amount,point);if(game.playerHp<=0){if(game.enemySith)beginEnemyExecution();else endDuel(false);}
  }
  if(source==='saber'&&(part==='leftLeg'||part==='rightLeg')){if(target==='enemy')obiwan.state.limp=Math.max(obiwan.state.limp,4.5);else anakin.state.limp=Math.max(anakin.state.limp,4.5);}combatSound('clash',.7);updateHUD(now);
}
function parry(playerDidParry,point){
  const now=performance.now();spawnSparks(point,0xffffff,30,1.5);combatSound('clash',1.15);if(playerDidParry){game.enemyStamina=Math.max(0,game.enemyStamina-24);game.enemyStaggerUntil=now+(game.enemySith?520:780);game.enemyBusyUntil=game.enemyStaggerUntil+100;game.dark=Math.min(100,game.dark+8);game.score+=650;toast('PERFECT PARRY','#b7f5ff',`${game.enemyAttackDir.toUpperCase()} READ`);}else{game.stamina=Math.max(0,game.stamina-22);game.playerStaggerUntil=now+(game.vader?300:450);game.enemyRage=Math.min(100,game.enemyRage+7);toast('PARRIED','#ff9d91',game.enemySith?'SITH COUNTER':'SORESU DEFLECTION');}
}
function handleSaberPhysics(dt,now){
  const [pa,pb]=saberSegment(anakin,tmpA,tmpB);const [ea,eb]=saberSegment(obiwan,tmpC,tmpD);const pv=pb.distanceTo(game.playerTipPrev)/Math.max(.001,dt);game.bladeSpeed=THREE.MathUtils.lerp(game.bladeSpeed,pv,.25);game.playerTipPrev.copy(pb);game.enemyTipPrev.copy(eb);if(game.execution)return;const clash=segmentSegmentInfo(pa,pb,ea,eb);const bothActive=((now<game.playerAttackUntil)||game.guard)&&((now<game.enemyAttackUntil)||game.enemyGuard);const trueClash=bothActive&&clash.distance<.078;
  if(trueClash&&now>game.clashCooldown){game.clashCooldown=now+105;spawnSparks(clash.point,0xe7fbff,20,1.1);combatSound('clash',.8);const playerMatch=game.guard&&game.guardDir===game.enemyAttackDir,enemyMatch=game.enemyGuard&&game.enemyGuardDir===game.attackDir;if(playerMatch&&!anakin.state.guardDisabled&&now-game.guardStarted<300&&now<game.enemyAttackUntil)parry(true,clash.point);else if(enemyMatch&&now<game.playerAttackUntil&&Math.random()<(game.enemySith ? .55 : .38))parry(false,clash.point);else{game.stamina=Math.max(0,game.stamina-5);game.enemyStamina=Math.max(0,game.enemyStamina-5);game.playerStaggerUntil=Math.max(game.playerStaggerUntil,now+75);game.enemyStaggerUntil=Math.max(game.enemyStaggerUntil,now+75);}}
  if(now<game.playerAttackUntil&&now>game.playerHitLock&&!anakin.state.attackDisabled){const h=hitFighterByBlade(anakin,obiwan);if(h.hit&&!trueClash){game.playerHitLock=now+430;const speedBoost=THREE.MathUtils.clamp(game.bladeSpeed*.75,0,8),comboBonus=game.comboStep===3?5:0,dmg=(game.vader?12:8)+speedBoost+comboBonus;doDamage('enemy',dmg,h.point,'saber',h.part);}}
  if(now<game.enemyAttackUntil&&now>game.enemyHitLock&&!obiwan.state.attackDisabled){const h=hitFighterByBlade(obiwan,anakin);if(h.hit&&!trueClash){game.enemyHitLock=now+470;doDamage('player',(game.enemySith?10:7)+Math.random()*(game.enemySith?6:5),h.point,'saber',h.part);}}
  if(game.stamina<=0&&game.guard){game.guard=false;game.playerStaggerUntil=Math.max(game.playerStaggerUntil,now+700);toast('OUT OF STAMINA','#ffc36b','GUARD BROKEN');}if(game.enemyStamina<=0&&game.enemyGuard){game.enemyGuard=false;game.enemyStaggerUntil=Math.max(game.enemyStaggerUntil,now+700);}
}

function forcePush(){
  const now=performance.now();if(!game.active||game.over||now<game.cooldowns.q)return;
  if(game.vader){forceChoke();return;} if(game.force<28){toast('LOW FORCE','#9bdcff');return;}
  game.force-=28;game.cooldowns.q=now+5200;const dir=tmpA.copy(obiwan.root.position).sub(anakin.root.position).setY(0).normalize();obiwan.root.position.addScaledVector(dir,1.15);arenaClamp(obiwan.root.position);game.enemyStaggerUntil=now+850;game.enemyBusyUntil=now+950;forceRing(anakin.root.position.clone().add(new THREE.Vector3(0,1.2,0)));combatSound('force',1);
  for(const p of looseProps){const d=p.mesh.position.distanceTo(anakin.root.position);if(d<5){p.vel.add(tmpB.copy(p.mesh.position).sub(anakin.root.position).normalize().multiplyScalar((5-d)*1.6));p.vel.y+=1.4;p.spin.set(Math.random()*4,Math.random()*4,Math.random()*4);}}
  toast('FORCE PUSH','#8de9ff','OBI-WAN STAGGERED');
}
function forceChoke(){
  const now=performance.now();if(now<game.cooldowns.q)return;if(game.force<36){toast('LOW FORCE','#ff8585');return;}game.force-=36;game.cooldowns.q=now+6500;game.enemyStaggerUntil=now+1700;game.enemyBusyUntil=now+1850;forceRing(obiwan.root.position.clone().add(new THREE.Vector3(0,1.55,0)),0xff3344);combatSound('force',1.2);toast('FORCE CHOKE','#ff5d68','VADER ABILITY');
  for(let i=1;i<=5;i++)later(()=>{if(game.active&&!game.over)doDamage('enemy',3.3,worldPoint(obiwan.markers.chest,new THREE.Vector3()),'force');},i*260);
}
function forceLeap(){
  const now=performance.now();if(!game.active||game.over||now<game.cooldowns.e)return;if(game.force<24){toast('LOW FORCE','#9bdcff');return;}game.force-=24;game.cooldowns.e=now+(game.vader?4400:5600);game.playerInvuln=now+650;game.playerStaggerUntil=now+760;
  const dir=tmpA.copy(obiwan.root.position).sub(anakin.root.position).setY(0).normalize();const leapDist=THREE.MathUtils.clamp(anakin.root.position.distanceTo(obiwan.root.position)-1.25,.35,1.2);const land=anakin.root.position.clone().addScaledVector(dir,leapDist);
  anime.remove(anakin.root.position);const leap=anime.timeline({easing:'easeInOutQuad'});leap.add({targets:anakin.root.position,x:(anakin.root.position.x+land.x)/2,z:(anakin.root.position.z+land.z)/2,y:1.15,duration:350}).add({targets:anakin.root.position,x:land.x,z:land.z,y:0,duration:370});later(()=>playerAttack(3,1.4),190);toast(game.vader?'SITH LEAP':'FORCE LEAP',game.vader?'#ff626a':'#9fe7ff');combatSound('force',.8);
}
function djemSoFlurry(){
  const now=performance.now();if(!game.active||game.over||now<game.cooldowns.x)return;if(game.force<38){toast('LOW FORCE','#9bdcff');return;}game.force-=38;game.cooldowns.x=now+(game.vader?6200:8000);toast(game.vader?'VADER RAGE':'DJEM SO FLURRY',game.vader?'#ff5d68':'#b8f4ff','3-HIT SPECIAL');
  [0,330,660].forEach((ms,i)=>later(()=>{if(game.active&&!game.over){game.playerAttackUntil=0;playerAttack((i%3)+1,1.25);}},ms));
}
function becomeVader(){
  if(!game.active||game.over||game.vader)return;if(game.dark<100){toast('DARK SIDE NOT READY','#ff8c82',`${Math.round(game.dark)} / 100`);return;}
  game.vader=true;game.playerMax=140;game.playerHp=Math.min(140,game.playerHp+45);game.force=100;game.stamina=100;game.enemyRage=Math.min(100,game.enemyRage+25);document.body.classList.add('vader-mode');anakin.vader.visible=true;anakin.hair.visible=false;anakin.hairBack.visible=false;anakin.torso.material=matStandard(0x090a0c,.28,.58);anakin.skirt.material=matStandard(0x111217,.44,.28);setBladeColor(anakin.saber,0xff283d);ui.playerName.textContent='DARTH VADER';ui.stanceValue.textContent='DARK LORD · OVERDRIVE';ui.abilityQ.textContent='Force Choke';ui.abilityE.textContent='Sith Leap';ui.vaderAbility.textContent='Vader Active';
  anime.remove(ui.vaderFlash);ui.vaderFlash.style.opacity=0;anime({targets:ui.vaderFlash,keyframes:[{opacity:.9,duration:180},{opacity:.25,duration:520},{opacity:0,duration:650}],easing:'easeInOutQuad'});camera.position.add(new THREE.Vector3(0,.35,.6));combatSound('force',1.5);toast('DARTH VADER','#ff4b59','THE DARK SIDE TAKES OVER');updateHUD();
}

function endDuel(win){
  if(game.over)return;game.over=true;game.enemyAttackUntil=game.playerAttackUntil=0;game.guard=false;clearGameTimers();
  if(win){anime({targets:obiwan.root.rotation,x:[0,1.15],duration:850,easing:'easeInQuad'});toast('VICTORY','#c9f6ff',game.vader?'VADER PREVAILS':'ANAKIN PREVAILS');status.lastChild.textContent=' DUEL WON';}
  else{anime({targets:anakin.root.rotation,x:[0,-1.1],duration:850,easing:'easeInQuad'});toast('DEFEATED','#ff8088','PRESS REMATCH');status.lastChild.textContent=' DUEL LOST';}
}

function updateSaberPose(dt,now){
  if(game.guard&&!anakin.state.guardDisabled){const p=anakin.saberPivot.rotation,g=guardPose(game.guardDir);p.x=THREE.MathUtils.lerp(p.x,g.x,.22);p.z=THREE.MathUtils.lerp(p.z,g.z,.22);}
  else if(now>=game.playerAttackUntil&&now>=game.playerStaggerUntil&&!anakin.state.attackDisabled){const p=anakin.saberPivot.rotation,g=guardPose(game.guardDir);p.x=THREE.MathUtils.lerp(p.x,g.x*.35+.04,.10);p.z=THREE.MathUtils.lerp(p.z,g.z*.55,.10);}
  if(now>game.enemyAttackUntil&&now>game.enemyStaggerUntil&&!obiwan.state.attackDisabled){const p=obiwan.saberPivot.rotation,g=guardPose(game.enemyGuard?game.enemyGuardDir:game.enemyAttackDir);p.x=THREE.MathUtils.lerp(p.x,game.enemyGuard?g.x:-.05,.12);p.z=THREE.MathUtils.lerp(p.z,game.enemyGuard?g.z:.30,.12);}
}
function updateInjuryAnimation(now){
  const stepA=Math.sin(game.playerStride*1.1); const stepB=Math.sin(game.enemyStride*1.15);
  anakin.leftLeg.rotation.x = anakin.state.limbs.leftLeg ? (anakin.state.limp?0.15*stepA:0.28*stepA) : -0.9;
  anakin.rightLeg.rotation.x = anakin.state.limbs.rightLeg ? (anakin.state.limp?0.06*Math.sin(game.playerStride*0.55): -0.28*stepA) : -0.9;
  obiwan.leftLeg.rotation.x = obiwan.state.limbs.leftLeg ? (obiwan.state.limp?0.14*stepB:0.24*stepB) : -0.9;
  obiwan.rightLeg.rotation.x = obiwan.state.limbs.rightLeg ? (obiwan.state.limp?0.06*Math.sin(game.enemyStride*0.55): -0.24*stepB) : -0.9;
  if(anakin.state.limp>0) anakin.root.rotation.z = THREE.MathUtils.lerp(anakin.root.rotation.z,.08*Math.sin(now*.013),.12); else anakin.root.rotation.z*=.84;
  if(obiwan.state.limp>0) obiwan.root.rotation.z = THREE.MathUtils.lerp(obiwan.root.rotation.z,.06*Math.sin(now*.011),.12); else obiwan.root.rotation.z*=.84;
}
function updateLooseProps(dt){
  for(const p of looseProps){if(p.vel.lengthSq()<.0002)continue;p.vel.y-=4.0*dt;p.mesh.position.addScaledVector(p.vel,dt);p.mesh.rotation.x+=p.spin.x*dt;p.mesh.rotation.y+=p.spin.y*dt;p.mesh.rotation.z+=p.spin.z*dt;if(p.mesh.position.y<p.radius){p.mesh.position.y=p.radius;p.vel.y=Math.abs(p.vel.y)*.25;p.vel.x*=.88;p.vel.z*=.88;p.spin.multiplyScalar(.93);}p.vel.multiplyScalar(Math.pow(.985,dt*60));}
}
function updateCombatCamera(dt){
  const p=anakin.root.position,e=obiwan.root.position,mid=tmpA.copy(p).add(e).multiplyScalar(.5);mid.y=1.18;
  const back=tmpB.copy(p).sub(e).setY(0).normalize();const right=tmpC.set(back.z,0,-back.x);
  const desired=tmpD.copy(p).addScaledVector(back,4.4).addScaledVector(right,2.7);desired.y=3.15;
  const scenicTarget=tmpE.copy(mid); scenicTarget.y=1.35; scenicTarget.z-=.55;
  camera.position.lerp(desired,1-Math.pow(.001,dt));controls.target.lerp(scenicTarget,1-Math.pow(.0007,dt));camera.lookAt(controls.target);
}
function updateGame(dt,now){
  if(!game?.active)return;
  if(game.execution){updateLooseProps(dt);updateCombatFX(dt);updateHUD(now);return;}
  updateMovement(dt,now);updateEnemyAI(now);updateSaberPose(dt,now);handleSaberPhysics(dt,now);updateLooseProps(dt);updateCombatFX(dt);updateInjuryAnimation(now);updateCombatCamera(dt);
  if(now>game.comboExpire&&game.combo>1)game.combo=1;if(!game.guard)game.force=Math.min(100,game.force+dt*(game.vader?15:10));game.stamina=Math.min(100,game.stamina+dt*(game.guard?7:18));game.enemyStamina=Math.min(100,game.enemyStamina+dt*(game.enemyGuard?6:(game.enemySith?19:15)));if(!game.enemySith&&game.enemyRage>=100)becomeSithObiWan();updateHUD(now);
}

renderer.domElement.addEventListener('pointermove',e=>{
  if(!game?.active||game.execution)return;game.mouseX=THREE.MathUtils.clamp((e.clientX/innerWidth)*2-1,-1,1);game.mouseY=THREE.MathUtils.clamp((e.clientY/innerHeight)*2-1,-1,1);const d=combatDirectionFromMouse();game.guardDir=d;if(performance.now()>=game.playerAttackUntil)game.attackDir=d;updateGuardCompass();
});
renderer.domElement.addEventListener('pointerdown',e=>{if(!game?.active||game.over||game.execution)return;if(e.button===0)playerAttack();if(e.button===2&&!anakin.state.guardDisabled&&game.stamina>0){game.guard=true;game.guardDir=combatDirectionFromMouse();game.guardStarted=performance.now();}});
renderer.domElement.addEventListener('pointerup',e=>{if(!game?.active)return;if(e.button===2)game.guard=false;});
renderer.domElement.addEventListener('contextmenu',e=>{if(game?.active)e.preventDefault();});
addEventListener('keydown',e=>{
  if(!game?.active)return;if(['Space','KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','KeyQ','KeyE','KeyX','KeyV','KeyR','KeyF'].includes(e.code))e.preventDefault();game.keys.add(e.code);
  if(e.code==='Space'&&!game.guard&&!anakin.state.guardDisabled&&game.stamina>0){game.guard=true;game.guardDir=combatDirectionFromMouse();game.guardStarted=performance.now();}
  if(e.repeat)return;if(e.code==='KeyQ')forcePush();else if(e.code==='KeyE')forceLeap();else if(e.code==='KeyX')djemSoFlurry();else if(e.code==='KeyV')becomeVader();else if(e.code==='KeyF')playerGuardBreak();else if(e.code==='ShiftLeft'||e.code==='ShiftRight')playerDodge();else if(e.code==='KeyR')resetDuel();
});
addEventListener('keyup',e=>{if(!game?.active)return;game.keys.delete(e.code);if(e.code==='Space')game.guard=false;});

let last=performance.now();
function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min(.04,(now-last)/1000);last=now;
  if(!game?.active)controls.update();
  if(tween)tween.update(now);
  if(!game?.active)updateScan(now);
  if(game?.active)updateGame(dt,now);else updateCombatFX(dt);
  if(mustafar.visible){ mustafarSky.rotation.y += dt*.01; lava.material.map.offset.x += dt*.03; lava.material.map.offset.y += dt*.015; const e=mustafar.userData.embers; if(e){ const m=new THREE.Matrix4(),p0=new THREE.Vector3(); for(let i=0;i<e.count;i+=3){ e.getMatrixAt(i,m); p0.setFromMatrixPosition(m); p0.y += dt*(.45+(i%7)*.04); if(p0.y>10)p0.y=-1; m.setPosition(p0); e.setMatrixAt(i,m); } e.instanceMatrix.needsUpdate=true; } }
  particles.rotation.y+=dt*.004;
  composer.render();
}
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);outlinePass.resolution.set(innerWidth,innerHeight);});
