'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../public/main.js'),'utf8');
function pick(name){const start=src.indexOf('function '+name+'(');assert(start>=0,name);let depth=0,opened=false,str='',escaped=false,line=false,block=false;for(let i=src.indexOf('{',start);i<src.length;i++){const c=src[i],n=src[i+1];if(line){if(c==='\n')line=false;continue;}if(block){if(c==='*'&&n==='/'){i++;block=false;}continue;}if(str){if(escaped){escaped=false;continue;}if(c==='\\'){escaped=true;continue;}if(c===str)str='';continue;}if(c==='/'&&n==='/'){line=true;i++;continue;}if(c==='/'&&n==='*'){block=true;i++;continue;}if('`\'"'.includes(c)){str=c;continue;}if(c==='{'){depth++;opened=true;}else if(c==='}'&&opened&&!--depth)return src.slice(start,i+1);}throw Error(name);}
function element(){const classes=new Set();return{textContent:'',disabled:false,classList:{add:k=>classes.add(k),remove:(...keys)=>keys.forEach(k=>classes.delete(k)),contains:k=>classes.has(k)}};}
const pairs=[['anakin','obiwan'],['obiwan','anakin'],['anakin','anakin'],['obiwan','obiwan']];
for(const [p1,p2] of pairs){
 for(const transformed of [false,true]){
  for(const winner of ['p1','p2']){
   for(const viewer of ['p1','p2','spectator']){
    const panels={endPanel:element(),endKicker:element(),endTitle:element(),endText:element(),endHint:element(),rematchBtn:element()};
    const context={Math,lanSelection:{p1,p2},soloSelection:{player:'anakin'},net:{role:viewer,mode:'multiplayer'},game:{vader:transformed,enemySith:transformed},ui:panels,later:fn=>fn(),endFinisherPacing(){},endCinematicCameraLock(){}};
    vm.createContext(context);
    vm.runInContext(['validCharacter','displayCharacter','seatCharacter','seatCharacterName','seatCharacterTag','duelResultBody','primeEndPanel','showEndForWinner'].map(pick).join('\n'),context);
    context.showEndForWinner(winner,'FINISHER','Legacy wrong Anakin/Obi-Wan text');
    const winnerName=context.seatCharacterName(winner,transformed),loserName=context.seatCharacterName(winner==='p1'?'p2':'p1',transformed);
    assert(panels.endText.textContent.includes(winnerName)&&panels.endText.textContent.includes(loserName));
    assert(!panels.endText.textContent.includes('Legacy'));
    assert.equal(panels.endTitle.textContent,viewer==='spectator'?'DUEL COMPLETE':viewer===winner?'VICTORY':'DEFEAT');
    assert.equal(panels.endPanel.classList.contains('defeat'),viewer!=='spectator'&&viewer!==winner);
    assert.equal(panels.rematchBtn.disabled,viewer!=='p1');
   }
  }
 }
 console.log('PASS both winners and all LAN viewers, base/transformed:',p1,p2);
}
const sCtx={Math,lanSelection:{p1:'anakin',p2:'obiwan'},soloSelection:{player:'obiwan'},net:{role:'p1',mode:'single'},game:{vader:false,enemySith:false},ui:{endPanel:element(),endKicker:element(),endTitle:element(),endText:element(),endHint:element(),rematchBtn:element()},later:fn=>fn(),endFinisherPacing(){},endCinematicCameraLock(){},multiplayerActive:()=>false,netSend(){},soloAsObiWan:()=>true};vm.createContext(sCtx);
vm.runInContext(['validCharacter','displayCharacter','seatCharacter','seatCharacterName','seatCharacterTag','duelResultBody','primeEndPanel','showEnd'].map(pick).join('\n'),sCtx);
sCtx.showEnd(false);assert.equal(sCtx.ui.endTitle.textContent,'VICTORY');assert.equal(sCtx.ui.endText.textContent,'You defeated ANAKIN SKYWALKER.');
sCtx.showEnd(true);assert.equal(sCtx.ui.endTitle.textContent,'DEFEAT');assert.equal(sCtx.ui.endText.textContent,'ANAKIN SKYWALKER defeated you.');
assert.match(pick('updateHUD'),/seatCharacterName\('p1',game.vader\)/);
assert.match(pick('updateHUD'),/seatCharacterName\('p2',game.enemySith\)/);
assert.match(pick('syncLocalAscendantHud'),/local-transformed/);
assert.match(pick('setLANStatus'),/dataset.fighterCaption/);
assert.match(pick('toast'),/if\(!shouldShowCombatToast\(text\)\)return/);
console.log('PASS reverse solo results, both seat HUD identities and title-only prompt handling');
console.log('SUCCESS v1.93 LAN identity, result panels, spectators and prompt isolation');
