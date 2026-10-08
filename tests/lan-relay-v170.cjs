'use strict';
const assert=require('node:assert/strict'),http=require('node:http');
const {spawn}=require('node:child_process'),path=require('node:path');
const port=18876;
const server=spawn(process.execPath,['server.js'],{cwd:path.join(__dirname,'..'),env:{...process.env,PORT:String(port)},stdio:'pipe'});
const peers=[];
function sleep(ms){return new Promise(r=>setTimeout(r,ms));}
async function waitServer(){for(let i=0;i<60;i++){try{const status=await new Promise((res,rej)=>http.get(`http://127.0.0.1:${port}/`,r=>{r.resume();res(r.statusCode)}).on('error',rej));if(status===200)return;}catch{}await sleep(60);}throw Error('LAN HTTP server did not start');}
function connect(role){return new Promise((res,rej)=>{const ws=new WebSocket(`ws://127.0.0.1:${port}/ws?role=${role}`);peers.push(ws);ws.addEventListener('error',rej,{once:true});ws.addEventListener('message',event=>{let m;try{m=JSON.parse(event.data)}catch{}if(m?.type==='hello'){assert.equal(m.role,role);res(ws)}},{once:false});});}
function waitMessage(ws,pred,ms=1800){return new Promise((res,rej)=>{const timeout=setTimeout(()=>{ws.removeEventListener('message',recv);rej(Error('Timed out waiting for message'));},ms);function recv(e){let m;try{m=JSON.parse(e.data)}catch{return;}if(pred(m)){clearTimeout(timeout);ws.removeEventListener('message',recv);res(m);}}ws.addEventListener('message',recv);});}
(async()=>{
  await waitServer();
  const p1=await connect('p1'),p2=await connect('p2');
  const receiveInput=waitMessage(p1,m=>m.type==='remote_input');
  p2.send(JSON.stringify({type:'input',seq:5,input:{action:'e',moveX:0,moveY:1,keys:['KeyW']}}));
  const input=await receiveInput;
  assert.equal(input.input.action,'e');assert.equal(input.input.moveY,1);
  const receiveSnap=waitMessage(p2,m=>m.type==='snapshot'&&m.snapshot?.g?.eLeapRem===720);
  p1.send(JSON.stringify({type:'snapshot',snapshot:{t:2000,g:{eLeapRem:720},o:{n:{root:[0,1.8,-2,0,0,0,1]}}}}));
  const snap=await receiveSnap;
  assert.equal(snap.snapshot.o.n.root[1],1.8);
  assert(snap.seq>0);
  console.log('PASS Actual LAN socket: P2 Force Leap input delivered to authoritative P1');
  console.log('PASS Actual LAN socket: P1 leap state and elevated root snapshot delivered to P2');
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(()=>{for(const ws of peers)try{ws.close()}catch{};server.kill();});
