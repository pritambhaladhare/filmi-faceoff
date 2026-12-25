'use strict';
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {FILMS,BANK,COLS}=require('./questions');
const PORT=process.env.PORT||3000,PIN=process.env.HOST_PIN||'';
if(!PIN)console.warn('HOST_PIN is not set, so nobody can sign in as host.');
const TOKEN=crypto.createHmac('sha256','filmi-faceoff:'+PIN).update('host').digest('hex');

/* ---------- game (in memory; the host's phone keeps a backup) ---------- */
let S={phase:'lobby',teams:[],e:0,ans:false,hint:false,q:null,used:{},marks:{},turn:null,timer:null,pts:100,cols:COLS,picks:{},step:100,auto:30,sfx:null,music:1,vol:60,track:1};
let E={},rev=0;
const images=new Map(),tv=new Set(),hosts=new Set(),plays=new Set();
/* Buzzers: players join from their phones; the first team to buzz on an open board question shows on the TV. */
let B={seq:0,q:null,open:false,list:[]};
const players=new Map();   // pid -> {name, team, last}
const COLORS=['#ff8a00','#0f8f8c','#7a3cc2','#e0344f','#2d7a2f','#1f6fd6','#b0791a','#d63fa6'];
function syncBuzz(){
  if(S.phase==='clue'&&S.q!==B.q)B={seq:B.seq+1,q:S.q,open:!S.ans,list:[]};
  else if(S.phase!=='clue'&&B.q)B={seq:B.seq+1,q:null,open:false,list:[]};
  if(S.ans)B.open=false;
  B.list=B.list.filter(x=>S.teams.some(t=>t.id===x.team))}
const roster=()=>{const o={};for(const p of players.values())if(S.teams.some(t=>t.id===p.team))(o[p.team]||=[]).push(p.name);return o};
const PHASES=['lobby','emoji','board','clue','scores','final'];
const FILM_ID=new RegExp('^e('+FILMS.map((_,i)=>i).join('|')+')$'),IMG=/^[a-f0-9]{32}$/;
/* Ids: a category is "bolly" or, made by the host, "c_ab12cd". A question is "bolly-7" or, made by the host, "bolly-xab12cd". */
const bank=id=>BANK.find(c=>c.id===id);
const isCat=(id,e=E)=>!!bank(id)||(/^c_[a-z0-9]{4,10}$/.test(id)&&!!e[id]);
const catOf=id=>String(id).split('-')[0];
const isQ=(id,e=E)=>{const [c,n,x]=String(id).split('-');if(x!==undefined||!n||!isCat(c,e))return false;return /^\d+$/.test(n)?String(+n)===n&&+n<(bank(c)?.qs.length||0):/^x[a-z0-9]{4,10}$/.test(n)&&!!e[id]};
const itemId=k=>FILM_ID.test(k)||isQ(k);
const picksOf=c=>S.picks[c]||(bank(c)?[0,1,2,3,4].map(i=>c+'-'+i):[]);
const catName=c=>E[c]?.name||bank(c)?.name||'';
function question(id){const b=bank(catOf(id))?.qs[+id.split('-')[1]]||['M','','','',''],o=E[id]||{};
  return{q:o.q||b[1],a:o.a||b[2],emo:o.q?'':b[3]||'',src:o.a?'':b[4]||'',img:o.img||'',d:!!b[3]&&!o.q}}
// Phones that hosted before the question bank saved ids like "b12" and "cat3".
const modern=k=>/^b[0-4][0-4]$/.test(k)?COLS[k[1]]+'-'+k[2]:/^cat[0-4]$/.test(k)?COLS[k[3]]:k;
const modernKeys=o=>Object.fromEntries(Object.entries(o||{}).map(([k,v])=>[modern(k),v]));
const str=(v,n)=>String(v??'').slice(0,n),num=v=>Number.isFinite(+v)?Math.max(-1e6,Math.min(1e6,Math.round(+v))):0;
const pick=(o,ok,f)=>Object.fromEntries(Object.entries(o&&typeof o==='object'?o:{}).filter(([k])=>ok(k)).map(([k,v])=>[k,f(v)]));

function cleanState(b){
  const teams=(Array.isArray(b.teams)?b.teams:[]).slice(0,8).map(t=>({id:str(t.id,12).replace(/\W/g,''),name:str(t.name,24),score:num(t.score),c:/^#[0-9a-f]{6}$/i.test(t.c)?t.c:'#ff8a00'}));
  const has=k=>teams.some(t=>t.id===k),q=isQ(b.q)?b.q:null;
  let phase=PHASES.includes(b.phase)?b.phase:'lobby';if(phase==='clue'&&!q)phase='board';if(phase==='final'&&!teams.length)phase='lobby';
  let timer=null;
  const cols=[...new Set((Array.isArray(b.cols)?b.cols:[]).filter(c=>typeof c==='string'&&isCat(c)))].slice(0,5);
  for(const c of [...COLS,...BANK.map(x=>x.id)])if(cols.length<5&&!cols.includes(c))cols.push(c);
  const picks=pick(b.picks,c=>isCat(c),(v)=>v);for(const c in picks)picks[c]=[...new Set(Array.isArray(picks[c])?picks[c]:[])].filter(q=>typeof q==='string'&&catOf(q)===c&&isQ(q)).slice(0,5);
  if(b.timer){const id=str(b.timer.id,12),dur=Math.max(1,Math.min(600,num(b.timer.dur)));timer=S.timer?.id===id?S.timer:{id,dur,end:Date.now()+dur*1000}}
  return{phase,teams,e:Math.max(0,Math.min(FILMS.length-1,num(b.e))),ans:!!b.ans,hint:!!b.hint,q,used:pick(b.used,itemId,()=>1),
    marks:pick(b.marks,itemId,m=>pick(m,has,num)),turn:has(b.turn)?b.turn:null,timer,pts:Math.max(1,Math.min(1e5,num(b.pts)))||100,cols,picks,
    step:Math.max(1,Math.min(1e5,num(b.step)))||100,auto:b.auto==null?30:Math.max(0,Math.min(600,num(b.auto))),
    music:b.music===0||b.music===false?0:1,track:[1,2,3].includes(b.track)?b.track:1,vol:b.vol==null?60:Math.max(0,Math.min(100,num(b.vol))),
    sfx:b.sfx&&typeof b.sfx==='object'?{id:str(b.sfx.id,12),k:b.sfx.k==='n'?'n':'y'}:null}}
function cleanEdit(id,d,e=E){
  if(id==='wall'){const o={};if(IMG.test(d?.img))o.img=d.img;if(typeof d?.imgs==='string'&&/^[a-f0-9]{32}(,[a-f0-9]{32}){0,11}$/.test(d.imgs))o.imgs=d.imgs;return o}
  const [c,n,x]=id.split('-'),own=/^c_[a-z0-9]{4,10}$/.test(id);
  const keys=FILM_ID.test(id)?['emo','a','h']:bank(id)||own?['name']:isQ(id,e)||(x===undefined&&isCat(c,e)&&/^x[a-z0-9]{4,10}$/.test(n||''))?['q','a','l','img']:null;if(!keys)return null;
  const o={};for(const k of keys)if(typeof d?.[k]==='string'&&d[k]&&(k!=='img'||IMG.test(d[k]))&&(k!=='l'||/^[EMH]$/.test(d[k])))o[k]=d[k].slice(0,k==='name'?40:300);
  if(own&&!o.name)return null;
  return o}
function dropEdit(id){const gone=/^c_/.test(id)&&!id.includes('-')?Object.keys(E).filter(k=>catOf(k)===id):[id];
  E={...E};for(const k of gone){if(E[k]?.img)images.delete(E[k].img);delete E[k]}}

/* What the big screen may know: no answer leaves the server until the host reveals it. */
const blanks=a=>a.split(' ').map(w=>[...w.replace(/[\p{L}\p{N}]/gu,'_')].join(' ')).join('    ');
function publicView(){
  const s={phase:S.phase,teams:S.teams,e:S.e,ans:S.ans,hint:S.hint,q:S.q,sfx:S.sfx,music:S.music,vol:S.vol,track:S.track,turn:S.turn,timer:S.timer&&{id:S.timer.id,left:S.timer.end-Date.now()}};
  let item=null;
  if(S.phase==='emoji'){const f=FILMS[S.e],o=E['e'+S.e]||{},a=o.a||f[1],h=o.h??String(f[2]);
    item={emo:o.emo||f[0]};if(S.hint)item.hint=blanks(a)+(h?'     '+h:'');if(S.ans)item.a=a}
  const board=S.cols.map(c=>{const p=picksOf(c);return{name:catName(c),open:[0,1,2,3,4].map(i=>!!p[i]&&!S.used[p[i]])}});
  if(S.phase==='clue'){const q=question(S.q),c=catOf(S.q);
    item={cat:catName(c),v:(Math.max(0,picksOf(c).indexOf(S.q))+1)*S.step,q:q.q,emo:q.emo,img:q.img,d:q.d};if(S.ans){item.a=q.a;item.src=q.src}}
  return{S:s,item,board,buzz:{id:B.seq,open:B.open,list:B.list.map(({team,name})=>({team,name}))},players:roster(),step:S.step,wall:E.wall?.img||'',total:FILMS.length,imgs:[E.wall?.img,...(E.wall?.imgs||'').split(',')].filter(Boolean).concat(S.cols.flatMap(picksOf).map(q=>E[q]?.img).filter(Boolean))}}
const hostView=()=>({S,E,rev,B,players:roster()});
const send=(res,o)=>res.write('data: '+JSON.stringify(o)+'\n\n');
function changed(){rev++;syncBuzz();const p=publicView(),h=hostView();tv.forEach(r=>send(r,p));plays.forEach(r=>send(r,p));hosts.forEach(r=>send(r,h))}
setInterval(()=>[...tv,...hosts,...plays].forEach(r=>r.write(':\n\n')),25000).unref();

/* ---------- http ---------- */
const same=(a,b)=>{const h=x=>crypto.createHash('sha256').update(x).digest();return crypto.timingSafeEqual(h(a),h(b))};
const isHost=req=>!!PIN&&same(/(?:^|; )host=([a-f0-9]+)/.exec(req.headers.cookie||'')?.[1]||'',TOKEN);
let tries=[];
const json=(res,code,o,h={})=>{res.writeHead(code,{'content-type':'application/json','cache-control':'no-store',...h});res.end(JSON.stringify(o))};
const read=(req,max)=>new Promise((ok,no)=>{const a=[];let n=0,over=false;
  req.on('data',d=>{n+=d.length;if(n>max){over=true;a.length=0}else if(!over)a.push(d)});
  req.on('end',()=>over?no(Object.assign(Error('That is too large.'),{code:413})):ok(Buffer.concat(a)));req.on('error',no)});
const body=async(req,max=3e5)=>{try{const o=JSON.parse(await read(req,max));if(o&&typeof o==='object')return o}catch(e){if(e.code===413)throw e}throw Object.assign(Error('Bad request'),{code:400})};
function sniff(b){if(b[0]===255&&b[1]===216)return'image/jpeg';if(b.subarray(1,4).toString()==='PNG')return'image/png';if(b.subarray(0,3).toString()==='GIF')return'image/gif';if(b.subarray(8,12).toString()==='WEBP')return'image/webp'}
const dir=path.join(__dirname,'public');
const file=(f,t)=>({data:fs.readFileSync(path.join(dir,f)),t});
const PAGE=file('index.html','text/html; charset=utf-8'),FILES={'/play':PAGE,'/qrcode.js':file('qrcode.js','text/javascript; charset=utf-8'),'/music.mp3':file('music.mp3','audio/mpeg'),'/music2.mp3':file('music2.mp3','audio/mpeg'),'/music3.mp3':file('music3.mp3','audio/mpeg'),'/':PAGE,'/tv':PAGE,'/host':PAGE,'/app.js':file('app.js','text/javascript; charset=utf-8'),'/icon.svg':file('icon.svg','image/svg+xml')};
const SEC={'x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-frame-options':'DENY',
  'content-security-policy':"default-src 'self'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; frame-ancestors 'none'"};

async function handle(req,res){
  const u=new URL(req.url,'http://x').pathname,m=req.method;
  for(const k in SEC)res.setHeader(k,SEC[k]);
  if(m==='GET'&&FILES[u]){res.writeHead(200,{'content-type':FILES[u].t,'cache-control':'no-cache'});return res.end(FILES[u].data)}
  if(u==='/api/ping')return json(res,200,{ok:true});
  if(m==='GET'&&u.startsWith('/img/')){const i=images.get(u.slice(5));if(!i)return json(res,404,{error:'Not found'});res.writeHead(200,{'content-type':i.t,'cache-control':'private, max-age=31536000, immutable'});return res.end(i.data)}
  if(m==='GET'&&(u==='/api/stream/tv'||u==='/api/stream/host'||u==='/api/stream/play')){
    const h=u.endsWith('host');if(h&&!isHost(req))return json(res,401,{error:'Host PIN needed'});
    const set=h?hosts:u.endsWith('play')?plays:tv;if(set.size>=(set===plays?120:50))return json(res,503,{error:'Too many screens'});
    res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache, no-transform','x-accel-buffering':'no'});
    set.add(res);send(res,h?{...hostView(),FILMS,BANK}:publicView());return req.on('close',()=>set.delete(res))}
  if(m==='POST'&&u==='/api/login'){
    const now=Date.now();tries=tries.filter(t=>now-t<6e4);if(tries.length>=10)return json(res,429,{error:'Too many tries. Wait a minute.'});
    const {pin}=await body(req,1000);
    if(!PIN)return json(res,503,{error:'No host PIN is set on the server.'});
    if(!same(String(pin),PIN)){tries.push(now);return json(res,403,{error:'That PIN is not right.'})}
    const sec=req.headers['x-forwarded-proto']==='https'?'; Secure':'';
    return json(res,200,{ok:true},{'set-cookie':`host=${TOKEN}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000${sec}`})}
  if(m==='POST'&&u==='/api/join'){
    const b=await body(req,2000),name=str(b.name,20).trim();
    if(!name)return json(res,400,{error:'Enter your name.'});
    let pid=/^[a-f0-9]{24}$/.test(b.pid)?b.pid:null,team=String(b.team||'');
    if(b.newTeam){const n=str(b.newTeam,24).trim();if(!n)return json(res,400,{error:'Enter a team name.'});
      const same=S.teams.find(t=>t.name.toLowerCase()===n.toLowerCase());
      if(same)team=same.id;else{if(S.teams.length>=8)return json(res,400,{error:'There are already 8 teams. Join one of them.'});
        team=crypto.randomBytes(4).toString('hex').slice(0,7);S={...S,teams:[...S.teams,{id:team,name:n,score:0,c:COLORS.find(c=>!S.teams.some(t=>t.c===c))||COLORS[0]}]}}}
    if(!S.teams.some(t=>t.id===team))return json(res,409,{error:'That team is gone. Pick another one.'});
    if(!pid||!players.has(pid)){if(players.size>=120)return json(res,503,{error:'The room is full.'});pid=pid||crypto.randomBytes(12).toString('hex')}
    players.set(pid,{name,team,last:0});changed();return json(res,200,{pid,team})}
  if(m==='POST'&&u==='/api/buzz'){
    const b=await body(req,500),p=players.get(String(b.pid));
    if(!p)return json(res,401,{error:'Join again'});
    if(!S.teams.some(t=>t.id===p.team))return json(res,409,{error:'That team is gone. Pick another one.'});
    const now=Date.now();if(now-p.last<250)return json(res,429,{error:'Slow down'});p.last=now;
    if(Number(b.seq)!==B.seq||!(S.phase==='clue'&&B.open&&!S.ans))return json(res,409,{error:'Buzzers are closed'});
    let pos=B.list.findIndex(x=>x.team===p.team);
    if(pos<0){B.list.push({team:p.team,name:p.name,t:now});pos=B.list.length-1;if(!pos)S={...S,timer:null};changed()}
    return json(res,200,{pos})}
  if(!u.startsWith('/api/'))return json(res,404,{error:'Not found'});
  if(!isHost(req))return json(res,401,{error:'Host PIN needed'});
  if(m==='GET'&&u==='/api/me')return json(res,200,{ok:true});
  if(m==='POST'&&u==='/api/state'){S=cleanState(await body(req));changed();return json(res,200,{rev})}
  if(m==='POST'&&u==='/api/buzz/next'){B.list.shift();B.open=S.phase==='clue'&&!S.ans;changed();return json(res,200,{rev})}
  if(m==='POST'&&u==='/api/buzz/reset'){const b=await body(req,200);B={...B,seq:B.seq+1,list:[],open:!!b.open&&S.phase==='clue'&&!S.ans};changed();return json(res,200,{rev})}
  if(m==='POST'&&u==='/api/players/remove'){const b=await body(req,200);for(const[k,p]of players)if(p.team===b.team&&p.name===b.name)players.delete(k);changed();return json(res,200,{rev})}
  if(m==='POST'&&u==='/api/edit'){const b=await body(req),id=String(b.id);
    if(b.data===null){dropEdit(id);S=cleanState(S);changed();return json(res,200,{rev})}
    const o=cleanEdit(id,b.data);if(!o)return json(res,400,{error:'Unknown question'});
    if(!E[id]&&Object.keys(E).length>=1500)return json(res,400,{error:'The question bank is full.'});
    if(id==='wall'){const keep=new Set([o.img,...(o.imgs||'').split(',')]);for(const i of[E.wall?.img,...(E.wall?.imgs||'').split(',')])if(i&&!keep.has(i))images.delete(i)}
    else{const old=E[id]?.img;if(old&&old!==o.img)images.delete(old)}E={...E,[id]:o};changed();return json(res,200,{rev})}
  if(m==='POST'&&u==='/api/restore'){if(rev)return json(res,200,{rev});const b=await body(req,2e6),e=modernKeys(b.E),next={};
    for(const k of Object.keys(e).sort((a,b)=>a.includes('-')-b.includes('-')).slice(0,1500)){const o=cleanEdit(k,e[k],next);if(o)next[k]=o}
    E=next;const s=b.S||{};S=cleanState({...s,q:modern(String(s.q)),used:modernKeys(s.used),marks:modernKeys(s.marks)});changed();return json(res,200,{rev})}
  if(m==='PUT'&&u.startsWith('/api/image/')){const id=u.slice(11),data=await read(req,6e6),t=sniff(data);
    if(!IMG.test(id)||!t)return json(res,400,{error:'Use a JPG, PNG, GIF or WebP picture.'});
    if(images.size>=100&&!images.has(id))return json(res,400,{error:'100 pictures is the limit.'});
    images.set(id,{data,t});return json(res,200,{id})}
  json(res,404,{error:'Not found'})}
const server=http.createServer((q,s)=>handle(q,s).catch(e=>{if(!e.code)console.error(e);if(!s.headersSent)json(s,Number.isInteger(e.code)?e.code:500,{error:Number.isInteger(e.code)?e.message:'Something went wrong'})}));
server.listen(PORT,'0.0.0.0',()=>console.log('Family Faceoff on port '+PORT));
process.on('SIGTERM',()=>process.exit(0));
