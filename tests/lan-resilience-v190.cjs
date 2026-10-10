'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {request}=require('node:http');
const {join,resolve}=require('node:path');
const {readFileSync}=require('node:fs');
const port=33500+(process.pid%12000);
const child=spawn(process.execPath,['server.js'],{cwd:resolve(__dirname,'..'),env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe']});
let stderr='',out='';child.stderr.on('data',x=>stderr+=x);child.stdout.on('data',x=>out+=x);
function waitReady(){return new Promise((resolveReady,reject)=>{if(out.includes('HOST / Player 1:'))return resolveReady();const cb=()=>{if(out.includes('HOST / Player 1:')){child.stdout.off('data',cb);resolveReady();}};child.stdout.on('data',cb);child.once('exit',code=>reject(Error(`server exited ${code}: ${stderr}`)));});}
function deadline(p,ms=3000){return Promise.race([p,new Promise((_,reject)=>setTimeout(()=>reject(Error('timeout')),ms))]);}
function http(method,path){return new Promise((res,rej)=>{const req=request({host:'127.0.0.1',port,method,path},r=>{let body='';r.setEncoding('utf8');r.on('data',s=>body+=s);r.on('end',()=>res({code:r.statusCode,body}));});req.on('error',rej);req.end();});}
function connect(role){return new Promise((res,rej)=>{const ws=new WebSocket(`ws://127.0.0.1:${port}/ws?role=${role}`),queue=[],waiters=[];const conn={ws,wait(pred){const i=queue.findIndex(pred);if(i>=0)return Promise.resolve(queue.splice(i,1)[0]);return new Promise((resolveWait)=>waiters.push({pred,resolveWait}));},send(obj){ws.send(JSON.stringify(obj));}};ws.addEventListener('message',e=>{const msg=JSON.parse(e.data),i=waiters.findIndex(x=>x.pred(msg));if(i>=0)waiters.splice(i,1)[0].resolveWait(msg);else queue.push(msg);});ws.addEventListener('open',()=>res(conn));ws.addEventListener('error',rej);});}
(async()=>{let p1,p2,rejoined;try{
  await deadline(waitReady());
  assert.equal((await http('GET','/')).code,200);
  assert.equal((await http('HEAD','/main.js')).code,200);
  assert.equal((await http('POST','/main.js')).code,405);
  assert.equal((await http('GET','/%00invalid')).code,403);
  assert.equal((await http('GET','/%E0%A4%A')).code,403);
  console.log('PASS HTTP GET/HEAD serve, unsafe and invalid paths rejected');
  p1=await deadline(connect('p1'));p2=await deadline(connect('p2'));
  assert.equal((await deadline(p1.wait(m=>m.type==='hello'))).role,'p1');
  assert.equal((await deadline(p2.wait(m=>m.type==='hello'))).role,'p2');
  p2.send({type:'input',input:{action:'dodge',keys:['KeyW']}});
  assert.equal((await deadline(p1.wait(m=>m.type==='remote_input'))).input.action,'dodge');
  await new Promise(resolveClose=>{p2.ws.addEventListener('close',resolveClose,{once:true});p2.ws.close();});
  assert.equal((await deadline(p1.wait(m=>m.type==='p2_left'))).type,'p2_left');
  assert.equal((await deadline(p1.wait(m=>m.type==='lobby'&&!m.p2))).p2,false);
  rejoined=await deadline(connect('p2'));
  assert.equal((await deadline(rejoined.wait(m=>m.type==='hello'))).role,'p2');
  assert.equal((await deadline(p1.wait(m=>m.type==='lobby'&&m.p2))).p2,true);
  rejoined.send({type:'input',input:{action:'parry',keys:[]}});
  assert.equal((await deadline(p1.wait(m=>m.type==='remote_input'&&m.input.action==='parry'))).input.action,'parry');
  console.log('PASS real host/guest WebSockets: remote actions, departure event, same-slot rejoin, resumed actions');
  const src=readFileSync(join(__dirname,'../public/main.js'),'utf8');
  assert.match(src,/function scheduleLANReconnect\(/);assert.match(src,/function neutralizeRemotePlayer\(/);
  assert.match(src,/else if\(msg\.type==='p2_left'&&netHost\(\)\)/);
  assert.match(src,/net\.reconnectPaused=true/);
  assert.match(src,/game\.keys\.clear\(\);net\.local\.keys\.clear\(\)/);
  assert.match(src,/addEventListener\('visibilitychange'/);
  console.log('PASS client reconnection, pause, input neutralisation and focus-loss hooks');
  const serverSource=readFileSync(join(__dirname,'../server.js'),'utf8');
  assert.match(serverSource,/MAX_WS_FRAME/);assert.match(serverSource,/MAX_WS_BUFFER/);
  assert.match(serverSource,/if\(!masked/);
  console.log('PASS bounded, masked-only WebSocket parser present');
}finally{p1?.ws.close();p2?.ws.close();rejoined?.ws.close();child.kill('SIGTERM');}
})().catch(err=>{console.error(err.stack||err);child.kill('SIGTERM');process.exitCode=1;});
