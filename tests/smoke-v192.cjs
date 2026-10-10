'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
function pick(name){const start=src.indexOf('function '+name+'(');assert(start>=0,name);let n=0,a=-1,quote='',esc=false,line=false,block=false;for(let i=src.indexOf('{',start);i<src.length;i++){let c=src[i],d=src[i+1];if(line){if(c==='\n')line=false;continue;}if(block){if(c==='*'&&d==='/'){i++;block=false;}continue;}if(quote){if(esc){esc=false;continue;}if(c==='\\'){esc=true;continue;}if(c===quote)quote='';continue;}if(c==='/'&&d==='/'){line=true;i++;continue;}if(c==='/'&&d==='*'){block=true;i++;continue;}if('`\'"'.includes(c)){quote=c;continue;}if(c==='{'){if(a<0)a=i;n++;}else if(c==='}'&&!--n)return src.slice(start,i+1);}throw Error(name);}
for(const spec of [
  {seat:'p2',p1:'Anakin',p2:'Obi-Wan',transformed:true,lethal:'enemy',expected:'mustafar:player'},
  {seat:'p2',p1:'Anakin',p2:'Obi-Wan',transformed:false,lethal:'enemy',expected:'mustafar:player'},
  {seat:'p1',p1:'Obi-Wan',p2:'Anakin',transformed:true,lethal:'player',expected:'mustafar:enemy'},
  {seat:'p1',p1:'Obi-Wan',p2:'Anakin',transformed:false,lethal:'player',expected:'mustafar:enemy'},
  {seat:'p1',p1:'Anakin',p2:'Obi-Wan',transformed:false,lethal:'player',expected:'anakin'},
  {seat:'p2',p1:'Anakin',p2:'Anakin',transformed:false,lethal:'enemy',expected:'obiwan'},
]){
  const out=[],mk=name=>({cfg:{name},root:{},body:{},saber:{}}),anakin=mk(spec.p1),obiwan=mk(spec.p2);
  const game={execution:false,over:false,assaultActive:false,freezeUntil:30,enemySith:spec.transformed,vader:spec.transformed,guard:true,enemyGuard:true};
  const ctx=vm.createContext({anakin,obiwan,game,stopManualSaber:()=>{},cancelForceLeap:()=>{},clearTimers:()=>{},document:{body:{classList:{add:()=>{}}}},ui:{roundLabel:{}},beginFinisherPacing:()=>{},cancelAnimations:()=>{},resetExecutionPose:()=>{},faceTarget:()=>{},beginCinematicCameraLock:()=>{},beginMustafarBankExecution:(winner,loser,side)=>{assert.equal(winner.cfg.name,'Obi-Wan');assert.equal(loser.cfg.name,'Anakin');out.push('mustafar:'+side);},beginSithExecution:()=>out.push('sith'),beginObiWanExecution:()=>out.push('obiwan'),beginVaderExecution:()=>out.push('vader'),beginAnakinExecution:()=>out.push('anakin')});
  vm.runInContext([pick('mustafarFinaleActors'),pick('beginEnemyExecution'),pick('beginExecution')].join('\n'),ctx);
  vm.runInContext(spec.lethal==='enemy'?'beginEnemyExecution()':'beginExecution()',ctx);
  assert.deepEqual(out,[spec.expected],JSON.stringify(spec));assert.equal(game.execution,true);assert.equal(game.over,true);
  console.log('PASS lethal routing',spec.seat,spec.p1,'vs',spec.p2,'Sith?',spec.transformed,'=>',out[0]);
}
assert.match(pick('beginXExecution'),/mustafarFinaleActors\('player'\)/);
assert.match(pick('damagePlayer'),/if\(game\.playerHp<=0\)beginEnemyExecution\(\)/);
assert.match(pick('damageEnemy'),/else beginExecution\(\)/);
assert.match(pick('beginMustafarBankExecution'),/const obiwan=winnerFighter,anakin=defeatedFighter/);
assert.match(pick('beginMustafarBankExecution'),/showEnd\(game\.lavaFinaleVictimSide==='enemy'\)/);
assert.match(pick('updateLavaFinaleFx'),/game\.lavaFinaleVictimSide==='enemy'\?obiwan:anakin/);
assert.match(pick('remoteLavaFinaleCut'),/victimSide==='enemy'\?obiwan:anakin/);
assert.match(pick('makeSnapshot'),/lavaFinaleVictimSide/);
assert.match(pick('applyNetworkSnapshot'),/lavaFinaleVictimSide/);
console.log('SUCCESS v1.92 ordinary lethal, Sith prior transformation, mirrored LAN seat routing and visual-effect ownership');
