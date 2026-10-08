'use strict';
const assert=require('node:assert/strict'),http=require('node:http'),net=require('node:net');
const {spawn}=require('node:child_process'),path=require('node:path');
const server=spawn(process.execPath,['server.js'],{cwd:path.join(__dirname,'..'),env:{...process.env,PORT:'18976'},stdio:'pipe'});
const ws=[];
const sleep=n=>new Promise(r=>setTimeout(r,n));
async function startup(){for(let i=0;i<75;i++){try{const code=await new Promise((res,rej)=>http.get('http://127.0.0.1:18976/',r=>{r.resume();res(r.statusCode)}).on('error',rej));if(code===200)return;}catch{}await sleep(50);}throw Error('server unavailable');}
async function connect(role){return new Promise((resolve,reject)=>{const sock=new WebSocket('ws://127.0.0.1:18976/ws?role='+role);ws.push(sock);sock.addEventListener('error',reject,{once:true});sock.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.type==='hello'){assert.equal(m.role,role);resolve(sock);}});});}
function next(sock,type){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{sock.removeEventListener('message',fn);reject(new Error('timeout '+type));},1800);function fn(e){const m=JSON.parse(e.data);if(m.type===type){clearTimeout(timer);sock.removeEventListener('message',fn);resolve(m);}}sock.addEventListener('message',fn);});}
(async()=>{
 await startup();const p1=await connect('p1'),p2=await connect('p2');
 const action=next(p1,'remote_input');p2.send(JSON.stringify({type:'input',seq:99,input:{action:'dodge',actionId:3001,keys:['ShiftLeft'],moveX:0,moveY:0}}));
 assert.equal((await action).input.actionId,3001);
 const ack=next(p2,'input_ack');p1.send(JSON.stringify({type:'input_ack',actionId:3001}));assert.equal((await ack).actionId,3001);
 console.log('PASS genuine two-socket LAN action packet and host acknowledgement round trip');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{for(const sock of ws)try{sock.close()}catch{}server.kill();});
