'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8');
const css=fs.readFileSync(path.join(__dirname,'../public/style.css'),'utf8');
function pick(name){const start=src.indexOf('function '+name+'(');assert(start>=0,'missing '+name);let open=src.indexOf('{',start),depth=0,quote='',escape=false,line=false,block=false;for(let i=open;i<src.length;i++){const c=src[i],n=src[i+1];if(line){if(c==='\n')line=false;continue;}if(block){if(c==='*'&&n==='/'){block=false;i++;}continue;}if(quote){if(escape)escape=false;else if(c==='\\')escape=true;else if(c===quote)quote='';continue;}if(c==='/'&&n==='/'){line=true;i++;continue;}if(c==='/'&&n==='*'){block=true;i++;continue;}if("'\"`".includes(c)){quote=c;continue;}if(c==='{')depth++;else if(c==='}'&&!--depth)return src.slice(start,i+1);}throw Error('unclosed '+name);}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const vars="let saberFocusEnabled=true;const focusState={guardP:0,guardE:0,guardAtP:0,guardAtE:0,chainP:0,chainE:0,chainPUntil:0,chainEUntil:0,dodgePCount:0,dodgeECount:0,dodgePAt:0,dodgeEAt:0,dodgeLockP:0,dodgeLockE:0};";
const document={getElementById:(id)=>id==='saberFocusBtn'?button:null,body:{classList:{toggle:(name,value)=>{bodyClass=value;}}}};
const button={textContent:'',setAttribute:(k,v)=>{button[k]=v;}};
let bodyClass=false,stored=null;const localStorage={setItem:(key,value)=>{stored=[key,value];}};
const net={role:'p1',connected:true,peerConnected:true,eventSeq:0},sent=[],notices=[];
const game={enemyGuard:false,guard:false,enemyGuardBrokenUntil:0,playerGuardBrokenUntil:0,enemyStaggerUntil:0,playerStaggerUntil:0,enemyBusyUntil:0,enemyInvuln:0,playerInvuln:0,execution:false,over:false,enemyParryReadyUntil:0,parryWindowUntil:0};
function fighter(x,z){return{ragdoll:{active:false},root:{position:{x,y:0,z},rotation:{y:0}},markers:{chest:{}}};}
const anakin=fighter(0,0),obiwan=fighter(0,1.25);
const c=vm.createContext({Math,Number,performance:{now:()=>1000},clamp,document,localStorage,game,net,anakin,obiwan,arenaOptions:{expanded:false,size:0,lethalLava:false},
  netHost:()=>net.role==='p1',netSend:p=>sent.push(p),toast:(...args)=>notices.push(args),localFeedbackOwner:(isEnemy)=>!isEnemy,ui:{comboText:{textContent:''}},
  THREE:{Vector3:class{}},worldPoint:()=>({}),guardBrokenReaction:()=>{},staggerPush:()=>{},sparkBurst:()=>{},sfx:()=>{},
  stopRemoteManualSaber:()=>{},stopManualSaber:()=>{},localObiWanControls:()=>false});
vm.runInContext(vars+["clearFocusState","applySaberFocus","toggleSaberFocus","sendArenaSettings","focusRecordHit","focusDodgeCost","focusCommitDodge","focusFollowupContact","focusAddPressure","focusParryRecovery","updateFocusCombat"].map(pick).join('\n'),c);
const call=s=>vm.runInContext(s,c);
assert.equal(call('saberFocusEnabled'),true,'Focus mode defaults enabled');
assert.match(html,/id="saberFocusBtn"[^>]+aria-pressed="true"/);
assert.match(css,/saber-focus-active\.game-live/);
call('applySaberFocus(true)');assert.equal(button.textContent,'SABER FOCUS · ON');assert.equal(bodyClass,true);
call('toggleSaberFocus()');assert.equal(call('saberFocusEnabled'),false);assert.equal(button.textContent,'CLASSIC COMBAT · ON');assert.equal(stored[1],'off');assert.equal(sent.at(-1).event.saberFocus,false);
call('toggleSaberFocus()');assert.equal(call('saberFocusEnabled'),true);assert.equal(stored[1],'on');assert.equal(sent.at(-1).event.saberFocus,true);
net.role='p2';call('toggleSaberFocus()');assert.equal(call('saberFocusEnabled'),true,'P2 cannot author combat mode');net.role='p1';
console.log('PASS default ON, real Settings switch, Classic restore, persistence and LAN host ownership');
// A clean first hit should enable precisely one range-limited follow-up with dodge lock.
call('focusRecordHit(false,1000,false)');assert.equal(call('focusState.chainP'),1);assert.equal(call('focusState.dodgeLockE'),1420);
assert.equal(call('focusFollowupContact(false,{hit:false},1300,true).focusAssist'),true);
assert.equal(call('focusFollowupContact(false,{hit:false},1300,false).hit'),false,'no damage without a genuine saber stroke');
obiwan.root.position.z=2.6;assert.equal(call('focusFollowupContact(false,{hit:false},1300,true).hit'),false,'no magnet hits outside melee range');
obiwan.root.position.z=-1.2;assert.equal(call('focusFollowupContact(false,{hit:false},1300,true).hit'),false,'no hits on targets behind the attacker');obiwan.root.position.z=1.25;
call('focusRecordHit(false,1360,false)');assert.equal(call('focusState.chainP'),2);assert.equal(call('focusFollowupContact(false,{hit:false},1400,true).hit'),false,'third strike has no assistance: it remains counterable');
call('focusRecordHit(true,1600,false)');assert.equal(call('focusState.chainE'),1);assert.equal(call('focusState.dodgeLockP'),2020,'P2 receives the same clean-hit rules');
call('focusRecordHit(false,1700,true)');assert.equal(call('focusState.chainP'),2,'guarded hits cannot advance a focus combo');
console.log('PASS symmetrical hit-confirm, no automatic hits at range or behind, and blockable third strike');
// Dodge fatigue applies only to Focus mode; no change in Classic.
call('clearFocusState()');let d=call('focusDodgeCost(false,1000)');assert.equal(d.cost,15);assert.equal(d.cooldown,540);call('focusCommitDodge(false,1000,{stacks:1})');
d=call('focusDodgeCost(false,1600)');assert.equal(d.cost,21);assert.equal(d.cooldown,720);call('focusCommitDodge(false,1600,{stacks:2})');
d=call('focusDodgeCost(false,2000)');assert.equal(d.cost,27);assert.equal(d.cooldown,900);call('focusCommitDodge(false,2000,{stacks:3})');
d=call('focusDodgeCost(false,4000)');assert.equal(d.cost,15,'dodge stacks reset after enough time');assert.equal(call('focusState.dodgePCount'),3,'failed dodge cannot increase fatigue until committed');
call('focusState.dodgeLockP=5000');assert.equal(call('focusDodgeCost(false,4300)'),null,'confirmed-hit brief dodge lock');
call('applySaberFocus(false)');assert.equal(call('focusDodgeCost(false,4300).cost'),15);assert.equal(call('focusDodgeCost(true,4300).cooldown'),460);assert.equal(call('focusFollowupContact(false,{hit:false},4300,true).hit'),false);call('focusRecordHit(false,4300,false)');assert.equal(call('focusState.chainP'),0,'Classic mode must not track focus chains');
console.log('PASS increasing dodge fatigue with recovery; Classic dodge cost and combo physics unchanged');
// Guard posture rises on actual defences and parries restore it.
call('applySaberFocus(true)');game.enemyGuard=true;call('focusAddPressure(true,34,5000)');assert.equal(call('focusState.guardE'),34);
call('focusParryRecovery(true)');assert.equal(call('focusState.guardE'),0);
call('focusAddPressure(true,60,5300)');call('focusAddPressure(true,41,5400)');assert.equal(call('focusState.guardE'),20);assert.equal(game.enemyGuard,false);assert.equal(game.enemyGuardBrokenUntil,6250);
call('updateFocusCombat(.5,7400)');assert(call('focusState.guardE')<20,'posture slowly recovers between engagements');
call('applySaberFocus(false)');call('focusAddPressure(true,99,8000)');assert.equal(call('focusState.guardE'),0);
console.log('PASS guard pressure, break, parry recovery, regeneration and Classic isolation');
assert.match(src,/saberFocus:saberFocusEnabled,focusGuardP:focusState\.guardP/);
assert.match(src,/typeof g\.saberFocus==='boolean'/);
assert.match(src,/if\(typeof msg\.event\.saberFocus==='boolean'\)applySaberFocus/);
assert.match(src,/clearFocusState\(\);net\.reconnectPaused=false/);
assert.match(src,/updateFocusHud\(now\)/);assert.match(pick('enemyCanDefend'),/focusState\.dodgeLockE/);assert.match(pick('playerCanDefend'),/focusState\.dodgeLockP/);
console.log('PASS authoritative snapshots, late join sync, reset handling and new HUD');
console.log('SUCCESS v1.97 opt-in/offline/LAN Saber Focus regression suite');
