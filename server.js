const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || 5500);
const ROOT = path.join(__dirname, 'public');
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
// Defensive bounds protect a LAN game from malformed or stalled WebSocket peers.
const MAX_WS_FRAME = 256 * 1024;
const MAX_WS_BUFFER = 512 * 1024;
const MIME = {
  '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.json':'application/json; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg',
  '.svg':'image/svg+xml','.ico':'image/x-icon','.wav':'audio/wav','.mp3':'audio/mpeg'
};

function safePath(urlPath){
  let clean;
  try{clean=decodeURIComponent(new URL(urlPath||'/', 'http://lan.local').pathname);}catch{return null;}
  if(clean.includes('\0')||clean.includes('\\'))return null;
  const rel=clean==='/'?'index.html':clean.replace(/^\/+/, '');
  const file=path.resolve(ROOT,rel);
  return file.startsWith(ROOT+path.sep)?file:null;
}

const server = http.createServer((req,res)=>{
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{'Allow':'GET, HEAD'});return res.end('Method not allowed');}
  const file = safePath(req.url);
  if(!file){res.writeHead(403);return res.end('Forbidden');}
  fs.stat(file,(err,st)=>{
    if(err || !st.isFile()){res.writeHead(404);return res.end('Not found');}
    res.writeHead(200,{'Content-Type':MIME[path.extname(file).toLowerCase()]||'application/octet-stream','Cache-Control':'no-store'});
    if(req.method==='HEAD')return res.end();
    const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());stream.pipe(res);
  });
});

let nextId=1;
let snapshotSeq=0;
const peers=new Map(); // socket -> {socket,id,role,buffer}
function activeRole(role){for(const p of peers.values())if(!p.socket.destroyed&&p.role===role)return p;return null;}
function players(){return {p1:activeRole('p1'),p2:activeRole('p2')};}
function frame(payload,opcode=1){
  const data=Buffer.from(payload);const n=data.length;
  if(n<126){const h=Buffer.alloc(2);h[0]=0x80|opcode;h[1]=n;return Buffer.concat([h,data]);}
  if(n<65536){const h=Buffer.alloc(4);h[0]=0x80|opcode;h[1]=126;h.writeUInt16BE(n,2);return Buffer.concat([h,data]);}
  const h=Buffer.alloc(10);h[0]=0x80|opcode;h[1]=127;h.writeBigUInt64BE(BigInt(n),2);return Buffer.concat([h,data]);
}
function send(p,obj){if(!p||p.socket.destroyed)return;try{p.socket.write(frame(JSON.stringify(obj)));}catch{}}
function broadcast(obj,predicate=()=>true){for(const p of peers.values())if(predicate(p))send(p,obj);}
function lobby(){const {p1,p2}=players();broadcast({type:'lobby',p1:!!p1,p2:!!p2,p1Id:p1?.id||null,p2Id:p2?.id||null});}
function removePeer(p){if(!p||!peers.has(p.socket))return;peers.delete(p.socket);if(p.role==='p1')broadcast({type:'host_left'});if(p.role==='p2')broadcast({type:'p2_left'},q=>q.role==='p1');lobby();}
function handleMessage(p,text){
  let msg;try{msg=JSON.parse(text);}catch{return;}if(!msg||typeof msg.type!=='string')return;
  if(p.role==='p2'&&msg.type==='input'){
    // Critical actions retain their identity for de-duplication and ACK.
    broadcast({type:'remote_input',input:msg.input||{},seq:msg.seq||0},q=>q.role==='p1');
  }
  else if(p.role==='p2'&&msg.type==='character_request'){
    const character=msg.character==='obiwan'?'obiwan':'anakin';
    broadcast({type:'character_request',character},q=>q.role==='p1');
  }
  else if(p.role==='p1'&&msg.type==='character_roster'){
    const norm=v=>v==='obiwan'?'obiwan':'anakin';
    broadcast({type:'character_roster',p1:norm(msg.p1),p2:norm(msg.p2)},q=>q.role!=='p1');
  }
  else if(p.role==='p1'&&msg.type==='input_ack'){
    broadcast({type:'input_ack',actionId:msg.actionId||0},q=>q.role==='p2');
  }
  else if(p.role==='p1'&&msg.type==='snapshot'){snapshotSeq++;broadcast({type:'snapshot',seq:snapshotSeq,snapshot:msg.snapshot},q=>(q.role==='p2'||q.role==='spectator')&&(q.socket.writableLength||0)<262144);}
  else if(p.role==='p1'&&msg.type==='match')broadcast({type:'match',action:msg.action||''},q=>q.role!=='p1');
  else if(p.role==='p1'&&msg.type==='combat_event')broadcast({type:'combat_event',seq:msg.seq||0,event:msg.event||{}},q=>q.role!=='p1');
  else if(msg.type==='ping')send(p,{type:'pong',t:msg.t});
}
function parseFrames(p,chunk){
  if(p.buffer.length+chunk.length>MAX_WS_BUFFER){p.socket.destroy();removePeer(p);return;}
  p.buffer=Buffer.concat([p.buffer,chunk]);
  while(p.buffer.length>=2){
    const b0=p.buffer[0],b1=p.buffer[1],opcode=b0&0x0f,masked=!!(b1&0x80);let len=b1&0x7f,off=2;
    // Browsers send masked, unfragmented messages. Reject invalid frames before allocation.
    if(!masked||(b0&0x70)!==0||(b0&0x80)===0){p.socket.destroy();removePeer(p);return;}
    if(len===126){if(p.buffer.length<4)return;len=p.buffer.readUInt16BE(2);off=4;}
    else if(len===127){if(p.buffer.length<10)return;const big=p.buffer.readBigUInt64BE(2);if(big>BigInt(Number.MAX_SAFE_INTEGER)){p.socket.destroy();return;}len=Number(big);off=10;}
    if(len>MAX_WS_FRAME||(opcode!==0x1&&opcode!==0x8&&opcode!==0x9&&opcode!==0xA)){p.socket.destroy();removePeer(p);return;}
    if(opcode>=0x8&&len>125){p.socket.destroy();removePeer(p);return;}
    const maskLen=masked?4:0;if(p.buffer.length<off+maskLen+len)return;
    let payload=p.buffer.subarray(off+maskLen,off+maskLen+len);
    if(masked){const mask=p.buffer.subarray(off,off+4),out=Buffer.alloc(len);for(let i=0;i<len;i++)out[i]=payload[i]^mask[i&3];payload=out;}
    p.buffer=p.buffer.subarray(off+maskLen+len);
    if(opcode===0x8){p.socket.end(frame('',0x8));removePeer(p);return;}
    if(opcode===0x9){try{p.socket.write(frame(payload,0xA));}catch{};continue;}
    if(opcode===0xA)continue;
    if(opcode===0x1)handleMessage(p,payload.toString('utf8'));
  }
}

server.on('upgrade',(req,socket)=>{
  // Real-time LAN traffic: do not let TCP batch small WebSocket frames.
  try{socket.setNoDelay(true);socket.setKeepAlive(true,10000);}catch{}
  const parsed=new URL(req.url||'/ws','http://lan.local');
  if(parsed.pathname!=='/ws'){socket.destroy();return;}
  const key=req.headers['sec-websocket-key'];
  if(req.headers.upgrade?.toLowerCase()!=='websocket'||String(req.headers['sec-websocket-version'])!=='13'||!key||!/^[-A-Za-z0-9+/]{22}==$/.test(key)){socket.destroy();return;}
  const accept=crypto.createHash('sha1').update(key+GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+accept+'\r\n\r\n');
  const requested=(parsed.searchParams.get('role')||'').toLowerCase();
  const {p1,p2}=players();
  let role='spectator';
  if((requested==='p1'||requested==='host')&&!p1)role='p1';
  else if((requested==='p2'||requested==='player2')&&!p2)role='p2';
  else if(!requested)role=!p1?'p1':(!p2?'p2':'spectator');
  const p={socket,id:nextId++,role,buffer:Buffer.alloc(0)};peers.set(socket,p);
  send(p,{type:'hello',id:p.id,role,requested:requested||'auto'});lobby();
  socket.on('data',chunk=>parseFrames(p,chunk));socket.on('end',()=>removePeer(p));socket.on('close',()=>removePeer(p));socket.on('error',()=>removePeer(p));
});

server.on('error',err=>{if(err.code==='EADDRINUSE'){console.error(`\nPort ${PORT} is already in use. Close the other server or start with a different PORT.\n`);process.exit(1);}throw err;});

function privateIPv4(a){
  const p=a.split('.').map(Number);
  return p[0]===10||p[0]===127||(p[0]===172&&p[1]>=16&&p[1]<=31)||(p[0]===192&&p[1]===168);
}
function scoreInterface(name,address){
  let score=0;const n=name.toLowerCase();
  if(privateIPv4(address))score+=30;
  if(address.startsWith('192.168.'))score+=12;
  if(address.startsWith('10.'))score+=8;
  if(/wi-?fi|wireless|ethernet|local area connection|en0|eth0/i.test(name))score+=35;
  if(/virtualbox|vmware|hyper-v|vethernet|wsl|docker|loopback|npcap|tailscale|hamachi|vpn/i.test(n))score-=100;
  if(address.startsWith('192.168.56.'))score-=80; // VirtualBox default host-only subnet
  return score;
}
server.listen(PORT,'0.0.0.0',()=>{
  const nets=[];
  for(const [name,group] of Object.entries(os.networkInterfaces()))for(const n of group||[])if(n.family==='IPv4'&&!n.internal)nets.push({name,address:n.address,score:scoreInterface(name,n.address)});
  nets.sort((a,b)=>b.score-a.score);
  const preferred=nets.find(n=>n.score>0)||nets[0];
  console.log('\nDuel of Mustafar v1.95 — Smooth Leap / Directional Force Push');
  console.log(`HOST / Player 1: http://localhost:${PORT}/?role=p1`);
  if(preferred)console.log(`PLAYER 2 (preferred): http://${preferred.address}:${PORT}/?role=p2`);
  if(nets.length){
    console.log('\nDetected adapters:');
    for(const n of nets)console.log(`  ${n===preferred?'*':' '} ${n.name}: ${n.address}${n.score<0?'  [virtual / avoid for LAN]':''}`);
  }
  console.log('\nUse the preferred Player 2 URL on the second PC.');
  console.log('192.168.56.1 is usually VirtualBox Host-Only and should normally be avoided.');
  console.log('Additional browsers may use ?role=spectator.\n');
  console.log('Press Ctrl+C to stop.\n');
});
