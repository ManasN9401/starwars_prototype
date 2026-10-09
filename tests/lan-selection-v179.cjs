'use strict';
const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const net = require('node:net');
const port = 29000 + (process.pid % 13000);
const base = `ws://127.0.0.1:${port}/ws`;
const child = spawn(process.execPath, ['server.js'], {cwd:require('node:path').resolve(__dirname,'..'),env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe']});
let stderr='';child.stderr.on('data', c=>{stderr+=c;});
const timeout=ms=>new Promise((_,reject)=>setTimeout(()=>reject(Error('Timed out')),ms));
function waitForReady(){return new Promise((resolve,reject)=>{let out='';child.stdout.on('data', d=>{out+=d;if(out.includes('HOST / Player 1:'))resolve();});child.on('exit', c=>reject(Error(`Server exited ${c}: ${stderr}\n${out}`)));});}
function connect(role){return new Promise((resolve,reject)=>{const ws=new WebSocket(`${base}?role=${role}`);const queue=[];const waiters=[];ws.addEventListener('message',e=>{const msg=JSON.parse(e.data);const idx=waiters.findIndex(w=>w.predicate(msg));if(idx>=0){const w=waiters.splice(idx,1)[0];w.resolve(msg);}else queue.push(msg);});ws.addEventListener('open',()=>resolve({ws,wait(predicate){const i=queue.findIndex(predicate);if(i>=0)return Promise.resolve(queue.splice(i,1)[0]);return new Promise(resolve=>waiters.push({predicate,resolve}));},send(msg){ws.send(JSON.stringify(msg));}}));ws.addEventListener('error',reject);});}
(async()=>{let p1,p2;try{
  await Promise.race([waitForReady(),timeout(3500)]);
  p1=await Promise.race([connect('p1'),timeout(3500)]);assert.equal((await p1.wait(x=>x.type==='hello')).role,'p1');
  p2=await Promise.race([connect('p2'),timeout(3500)]);assert.equal((await p2.wait(x=>x.type==='hello')).role,'p2');
  p2.send({type:'character_request',character:'obiwan'});
  assert.equal((await Promise.race([p1.wait(x=>x.type==='character_request'),timeout(2500)])).character,'obiwan');
  p1.send({type:'character_roster',p1:'obiwan',p2:'obiwan'});
  let reply=await Promise.race([p2.wait(x=>x.type==='character_roster'),timeout(2500)]);
  assert.deepEqual({p1:reply.p1,p2:reply.p2},{p1:'obiwan',p2:'obiwan'});
  console.log('PASS real WebSocket host/guest same-character Obi-Wan selection');
  p2.send({type:'character_request',character:'anakin'});
  assert.equal((await Promise.race([p1.wait(x=>x.type==='character_request'),timeout(2500)])).character,'anakin');
  p1.send({type:'character_roster',p1:'anakin',p2:'anakin'});
  reply=await Promise.race([p2.wait(x=>x.type==='character_roster'),timeout(2500)]);
  assert.deepEqual({p1:reply.p1,p2:reply.p2},{p1:'anakin',p2:'anakin'});
  console.log('PASS real WebSocket host/guest same-character Anakin selection');
  p1.send({type:'character_roster',p1:'obiwan',p2:'anakin'});
  reply=await Promise.race([p2.wait(x=>x.type==='character_roster'),timeout(2500)]);
  assert.deepEqual({p1:reply.p1,p2:reply.p2},{p1:'obiwan',p2:'anakin'});
  console.log('PASS real WebSocket mixed-character roster and authoritative host broadcast');
}finally{p1?.ws.close();p2?.ws.close();child.kill('SIGTERM');}
})().catch(err=>{console.error(err.stack||err);child.kill('SIGTERM');process.exitCode=1;});
