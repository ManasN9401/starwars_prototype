'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.resolve(__dirname,'../public/main.js'),'utf8');
function pick(name){let start=src.indexOf('function '+name+'(');assert(start>=0,'missing '+name);let brace=src.indexOf('{',start),depth=0,quote='',comment=false,block=false,escape=false;
 for(let i=brace;i<src.length;i++){const c=src[i],n=src[i+1];if(comment){if(c==='\n')comment=false;continue;}if(block){if(c==='*'&&n==='/'){block=false;i++;}continue;}if(quote){if(escape){escape=false;continue;}if(c==='\\'){escape=true;continue;}if(c===quote)quote='';continue;}if(c==='/'&&n==='/'){comment=true;i++;continue;}if(c==='/'&&n==='*'){block=true;i++;continue;}if(c==='"'||c==='\''||c==='`'){quote=c;continue;}if(c==='{')depth++;else if(c==='}'&&!--depth)return src.slice(start,i+1);}throw Error(name);}
const now={value:2000},calls=[];
function fighter(){return {ragdoll:{active:false},root:{position:{}},markers:{chest:{}},reactionUntil:0,forceSaberSpecialUntil:0};}
const anakin=fighter(),obiwan=fighter(),game={playerComboUntil:0,enemyComboUntil:0,playerComboKind:null,enemyComboKind:null,playerStaggerUntil:0,enemyStaggerUntil:0,playerGuardBrokenUntil:0,enemyGuardBrokenUntil:0,playerInvuln:3500,enemyInvuln:3500,stamina:75,enemyStamina:75,assaultActive:true,assaultToken:3,assaultOwner:'player',assaultUntil:4000,enemyBusyUntil:4500,parryWindowUntil:0,enemyParryReadyUntil:0,playerMove:null,enemyMove:null,parryCooldownUntil:0,specialCounter:null};
const net={remoteCooldowns:{parry:0,dodge:0}};
const context={game,anakin,obiwan,net,COMBO_EXPOSED_MS:1450,SPECIAL_REACTION_COST:{dodge:12,parry:18},telegraphTarget:()=>{},soloAsObiWan:()=>false,later:()=>{},animateSpecialCounterChoreography:()=>calls.push('counterpose'),performance:{now:()=>now.value},Math,console,
 worldPoint:()=>({}),THREE:{Vector3:class{}},sparkBurst:()=>calls.push('spark'),sfx:()=>calls.push('sound'),cancelAnimations:x=>calls.push(x===anakin?'cancelP1':'cancelP2'),endCinematicCameraLock:()=>calls.push('camera'),remoteFeedback:s=>calls.push(s),toast:s=>calls.push(s),
 multiplayerActive:()=>false,activeSaberReaperFlights:new Map(),resolveSaberReaperFlight:()=>calls.push('projectile')};
vm.createContext(context);
vm.runInContext(['comboOpening','applyComboOpening','comboReactionAllowed','markSpecialLanded','exposeMissedSpecial','blockSetupSpecial','openSpecialReaction','trySpecialReaction'].map(pick).join('\n'),context);
const test=(label,fn)=>{fn();console.log('PASS',label);};
test('Force Choke/Drain creates no-dodge but blockable setup on either fighter',()=>{
 context.applyComboOpening(obiwan,'setup',1250,now.value);assert.equal(context.comboOpening(obiwan,now.value),'setup');assert.equal(context.comboReactionAllowed(obiwan,'dodge',now.value),false);assert.equal(context.comboReactionAllowed(obiwan,'parry',now.value),true);
 context.applyComboOpening(anakin,'setup',1250,now.value);assert.equal(context.comboReactionAllowed(anakin,'dodge',now.value),false);assert.equal(context.comboReactionAllowed(anakin,'parry',now.value),true);
});
test('exposure overrides setup, blocks ordinary dodge and parry for both slots',()=>{
 context.applyComboOpening(obiwan,'exposed',1450,now.value);context.applyComboOpening(anakin,'exposed',1450,now.value);
 for(const f of [anakin,obiwan]){assert.equal(context.comboReactionAllowed(f,'dodge',now.value),false);assert.equal(context.comboReactionAllowed(f,'parry',now.value),false);} 
 assert.equal(game.playerInvuln,now.value);assert.equal(game.enemyInvuln,now.value);
 context.applyComboOpening(anakin,'setup',2000,now.value);assert.equal(context.comboOpening(anakin,now.value),'exposed','weaker setup cannot displace a guard break');
 now.value+=1600;assert.equal(context.comboReactionAllowed(anakin,'dodge',now.value),true);assert.equal(context.comboReactionAllowed(obiwan,'parry',now.value),true);
});
test('setup victim can block an X without evasion, counter-stagger or stamina loss',()=>{
 game.playerComboUntil=0;game.enemyComboUntil=0;context.applyComboOpening(obiwan,'setup',1300,now.value);
 context.openSpecialReaction('player','x',now.value);
 const before=game.enemyStamina,sc=game.specialCounter;
 assert.equal(sc.defenderOpening,'setup');assert.equal(context.trySpecialReaction(true,'dodge',now.value+170),false);
 assert.equal(sc.countered,false);assert.equal(context.trySpecialReaction(true,'parry',now.value+180),true);
 assert.equal(sc.blocked,true);assert.equal(game.enemyStamina,before);assert.equal(game.assaultActive,false);assert(game.enemyInvuln<=now.value+180);
 assert(calls.includes('SPECIAL BLOCKED'));assert(calls.includes('camera'));
});
test('guard-broken victim cannot use special dodge or parry; no resource spent',()=>{
 game.assaultActive=true;game.assaultOwner='enemy';game.enemyComboUntil=0;context.applyComboOpening(anakin,'exposed',1450,now.value);
 context.openSpecialReaction('enemy','x',now.value);
 assert.equal(game.specialCounter.defenderOpening,'exposed');const p=game.stamina;
 assert.equal(context.trySpecialReaction(false,'dodge',now.value+100),false);
 assert.equal(context.trySpecialReaction(false,'parry',now.value+150),false);
 assert.equal(game.stamina,p);assert.equal(game.specialCounter.countered,false);
});
test('successful X evasion cancels cinematic invulnerability and exposes its caster',()=>{
 game.playerComboUntil=0;game.enemyComboUntil=0;game.assaultActive=true;game.assaultOwner='player';game.playerInvuln=now.value+1900;
 context.openSpecialReaction('player','x',now.value);
 assert.equal(context.trySpecialReaction(true,'dodge',now.value+150),true);
 assert.equal(context.comboOpening(anakin,now.value+150),'exposed');assert.equal(game.assaultActive,false);assert(game.playerInvuln<=now.value+150);
});
test('hit tracking and clean expiry do not stick between turns',()=>{
 game.specialCounter={owner:'enemy',kind:'x',countered:false,landed:false};context.markSpecialLanded('enemy');assert.equal(game.specialCounter.landed,true);
 now.value+=1600;assert.equal(context.comboOpening(anakin,now.value),null);assert.equal(context.comboOpening(obiwan,now.value),null);
 assert.match(src,/playerComboUntil:0,enemyComboUntil:0,playerComboKind:null,enemyComboKind:null/);
 assert.match(src,/pcRem:Math\.max\(0,game\.playerComboUntil-now\)/);
 assert.match(src,/ecRem:Math\.max\(0,game\.enemyComboUntil-now\)/);
 assert.match(src,/game\.playerComboKind=lockG\.pcKind\|\|null/);
 assert.match(src,/game\.enemyComboKind=lockG\.ecKind\|\|null/);
 assert.match(src,/!game\.specialCounter\?\.landed/);
});
console.log('SUCCESS v1.89 host-side combo, setups, whiff punishment, guard breaks and LAN state');
