'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),src=fs.readFileSync(path.join(root,'public/main.js'),'utf8'),css=fs.readFileSync(path.join(root,'public/style.css'),'utf8'),html=fs.readFileSync(path.join(root,'public/index.html'),'utf8');
function segment(a,b){const start=src.indexOf(a),end=src.indexOf(b,start+1);assert(start!==-1&&end>start,'Missing source bounds: '+a+' -> '+b);return src.slice(start,end);}
// This exact production routine must decide based on the local control slot.
const localClasses=new Set(),g={playerAscended:true,enemyAscended:false},net={role:'p2'};
let asObi=true;
const document={body:{classList:{toggle(k,on){if(on)localClasses.add(k);else localClasses.delete(k);},contains(k){return localClasses.has(k);}}},createElement(){return {textContent:'',style:{}};}};
const ctx=vm.createContext({game:g,net,document,localObiWanControls:()=>asObi});
vm.runInContext(segment('function syncLocalAscendantHud(', 'function updateHUD('),ctx);
function expect(p2,pAsc,eAsc,local,opp,role='p2'){
 asObi=p2;net.role=role;g.playerAscended=pAsc;g.enemyAscended=eAsc;
 vm.runInContext('syncLocalAscendantHud()',ctx);
 assert.equal(localClasses.has('local-ascendant'),local,`local ascendant p2=${p2} states=${pAsc}/${eAsc}`);
 assert.equal(localClasses.has('opponent-ascendant'),opp,`opponent ascendant p2=${p2} states=${pAsc}/${eAsc}`);
}
expect(true,true,false,false,true);expect(true,false,true,true,false);expect(true,true,true,true,true);
expect(false,false,true,false,true,'p1');expect(false,true,false,true,false,'p1');
expect(true,false,true,false,false,'spectator');
expect(true,false,true,true,false,'p1'); // reversed single player Obi-Wan
assert.match(segment('function updateHUD(', 'function resetFighterVisual('),/syncLocalAscendantHud\(p2\)/);
console.log('PASS local/remote/spectator/reversed-solo Ascendant HUD state');
assert.match(css,/body\.local-ascendant \.right-combat-hud \.ability-icon/);
assert.doesNotMatch(css,/body\.player-ascendant \.right-combat-hud/);
assert.doesNotMatch(css,/body\.player-ascendant::after,body\.enemy-ascendant::after/);
assert.doesNotMatch(css,/(^|,)\.vader-mode \.weapon-icon/m);
console.log('PASS Ascendant and transformed-Vader visual CSS is local-player scoped');
assert(!html.includes('<b></b><span></span>')&&html.includes('id="cinematicCue"'));
assert.match(css,/\.cinematic-cue span,\.toast small\{display:none!important\}/);
const suppressed=[];const ui={toast:{items:[],replaceChildren(){this.items=[];},appendChild(node){this.items.push(node);},style:{opacity:0}}};
const anime=()=>({});anime.remove=()=>{};
let mp=false,p2=false,netSends=[];
Object.assign(ctx,{ui,anime,netSend:x=>netSends.push(x),multiplayerActive:()=>mp,netHost:()=>true,soloAsObiWan:()=>p2,performance:{now:()=>2000}});
vm.runInContext(segment('const QUIET_TOAST_TITLES=', 'function damageFlash('),ctx);
vm.runInContext("toast('FORCE PUSH','#fff','EXTRA DESCRIPTION')",ctx);
assert.equal(ui.toast.items.length,0,'Routine move announcements are suppressed');
vm.runInContext("toast('INCOMING SPECIAL','#fff','SHIFT TO DODGE')",ctx);
assert.equal(ui.toast.items.length,1,'Important warning is one line');
assert.equal(ui.toast.items[0].textContent,'INCOMING SPECIAL');
vm.runInContext("toast('LOW STAMINA','#fff','RETREAT AND RECOVER')",ctx);
assert.equal(ui.toast.items.length,1);
console.log('PASS redundant announcements suppressed and important toasts display without subtitle');
mp=true;netSends=[];
vm.runInContext("fighterStatusToast(false,'VADER ASCENDANT','#f44')",ctx);
assert.equal(ui.toast.items[0].textContent,'VADER ASCENDANT');assert.equal(netSends.length,0,'P1 status must not be broadcast to P2');
vm.runInContext("fighterStatusToast(true,'FALLEN MASTER ASCENDANT','#f44')",ctx);
assert.equal(netSends.length,1);assert.equal(netSends[0].event.targetRole,'p2');assert.equal(netSends[0].event.text,'FALLEN MASTER ASCENDANT');
mp=false;p2=true;
vm.runInContext("toast('LOCAL STATUS','#fff','',false)",ctx);
vm.runInContext("fighterStatusToast(false,'VADER ASCENDANT','#f44')",ctx);
assert.equal(ui.toast.items[0].textContent,'LOCAL STATUS', 'Opponent activation should not replace the local notice');
vm.runInContext("fighterStatusToast(true,'FALLEN MASTER ASCENDANT','#f44')",ctx);
assert.equal(ui.toast.items[0].textContent,'FALLEN MASTER ASCENDANT');
console.log('PASS transformation notices only reach their owning fighter');
// When Chromium is present, verify computed CSS, not merely selector strings.
const chrome=process.env.CHROMIUM||'/usr/bin/chromium',fixture=path.join(__dirname,'css-v183.html');
if(process.env.RUN_CHROMIUM_CSS_TEST==='1'&&fs.existsSync(chrome)){
 const run=cp.spawnSync(chrome,['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-first-run','--virtual-time-budget=500','--dump-dom','file://'+fixture],{encoding:'utf8',timeout:20000,maxBuffer:2e6});
 if(run.status===0){const m=run.stdout.match(/<pre id="css-verdict">([^<]+)<\/pre>/);
  assert(m,'Chromium fixture did not emit a verdict');assert.equal(m[1],'PASS',run.stdout.slice(-850));
  console.log('PASS actual Chromium CSS does not glow for enemy-only Ascendant');
 }else{throw new Error('Chromium CSS verification failed: '+String(run.stderr).slice(-700));}
}
console.log('SUCCESS v1.83 HUD isolation and title-only prompt regression checks');
