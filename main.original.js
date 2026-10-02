import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutlinePass } from 'three/addons/postprocessing/OutlinePass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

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
renderer.toneMappingExposure = 1.0;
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
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.55, 0.93);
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
const hemi = new THREE.HemisphereLight(0xd6efff,0x18232a,1.15); scene.add(hemi);
const key = new THREE.DirectionalLight(0xeefaff,2.5); key.position.set(5,10,5); key.castShadow=true; key.shadow.mapSize.set(2048,2048); key.shadow.camera.left=-12; key.shadow.camera.right=12; key.shadow.camera.top=12; key.shadow.camera.bottom=-12; scene.add(key);
const cool = new THREE.PointLight(0x6fdcff,14,13,2); cool.position.set(-4,3.3,2.4); scene.add(cool);
const warm = new THREE.PointLight(0xffd4a8,8,11,2); warm.position.set(5.2,2.8,-3.8); scene.add(warm);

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
  const panelMat=matStandard(0xf1fbff,.14,.02,{emissive:0xbfefff,emissiveIntensity:2.5});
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
renderer.domElement.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);
renderer.domElement.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;pointer.x=(e.clientX/innerWidth)*2-1;pointer.y=-(e.clientY/innerHeight)*2+1;raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects(focusables,false)[0];if(hit?.object.userData.focusOwner)focusGroup(hit.object.userData.focusOwner);});
renderer.domElement.addEventListener('pointermove',e=>{
  pointer.x=(e.clientX/innerWidth)*2-1;pointer.y=-(e.clientY/innerHeight)*2+1;raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects(focusables,false)[0];const owner=hit?.object.userData.focusOwner||null;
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

let last=performance.now();
function animate(now){requestAnimationFrame(animate);const dt=Math.min(.04,(now-last)/1000);last=now;controls.update();if(tween)tween.update(now);updateScan(now);particles.rotation.y+=dt*.004;composer.render();}
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);outlinePass.resolution.set(innerWidth,innerHeight);});
