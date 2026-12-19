'use strict';
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {FILMS,CATS,BOARD}=require('./questions');
const PORT=process.env.PORT||3000,PIN=process.env.HOST_PIN||'';
if(!PIN)console.warn('HOST_PIN is not set, so nobody can sign in as host.');
const TOKEN=crypto.createHmac('sha256','filmi-faceoff:'+PIN).update('host').digest('hex');

/* ---------- game (in memory; the host's phone keeps a backup) ---------- */
let S={phase:'lobby',teams:[],e:0,ans:false,hint:false,q:null,used:{},marks:{},turn:null,timer:null,pts:100};
let E={},rev=0;
const images=new Map(),tv=new Set(),hosts=new Set();
const PHASES=['lobby','emoji','board','clue','scores','final'];
const FILM_ID=new RegExp('^e('+FILMS.map((_,i)=>i).join('|')+')$'),CELL=/^b[0-4][0-4]$/,CATID=/^cat[0-4]$/,IMG=/^[a-f0-9]{32}$/;
const itemId=k=>FILM_ID.test(k)||CELL.test(k);
const str=(v,n)=>String(v??'').slice(0,n),num=v=>Number.isFinite(+v)?Math.max(-1e6,Math.min(1e6,Math.round(+v))):0;
const pick=(o,ok,f)=>Object.fromEntries(Object.entries(o&&typeof o==='object'?o:{}).filter(([k])=>ok(k)).map(([k,v])=>[k,f(v)]));

function cleanState(b){
  const teams=(Array.isArray(b.teams)?b.teams:[]).slice(0,8).map(t=>({id:str(t.id,12).replace(/\W/g,''),name:str(t.name,24),score:num(t.score),c:/^#[0-9a-f]{6}$/i.test(t.c)?t.c:'#ff8a00'}));
  const has=k=>teams.some(t=>t.id===k),q=CELL.test(b.q)?b.q:null;
  let phase=PHASES.includes(b.phase)?b.phase:'lobby';if(phase==='clue'&&!q)phase='board';if(phase==='final'&&!teams.length)phase='lobby';
  let timer=null;
  if(b.timer){const id=str(b.timer.id,12),dur=Math.max(1,Math.min(600,num(b.timer.dur)));timer=S.timer?.id===id?S.timer:{id,dur,end:Date.now()+dur*1000}}
  return{phase,teams,e:Math.max(0,Math.min(FILMS.length-1,num(b.e))),ans:!!b.ans,hint:!!b.hint,q,used:pick(b.used,itemId,()=>1),
    marks:pick(b.marks,itemId,m=>pick(m,has,num)),turn:has(b.turn)?b.turn:null,timer,pts:num(b.pts)||100}}
function cleanEdit(id,d){
  const keys=CATID.test(id)?['name']:FILM_ID.test(id)?['emo','a','h']:CELL.test(id)?['q','a','img']:null;if(!keys)return null;
  const o={};for(const k of keys)if(typeof d?.[k]==='string'&&d[k]&&(k!=='img'||IMG.test(d[k])))o[k]=d[k].slice(0,300);
  return o}

/* What the big screen may know: no answer leaves the server until the host reveals it. */
const blanks=a=>a.split(' ').map(w=>[...w.replace(/[\p{L}\p{N}]/gu,'_')].join(' ')).join('    ');
function publicView(){
  const s={phase:S.phase,teams:S.teams,e:S.e,ans:S.ans,hint:S.hint,q:S.q,used:S.used,turn:S.turn,timer:S.timer&&{id:S.timer.id,left:S.timer.end-Date.now()}};
  let item=null;
  if(S.phase==='emoji'){const f=FILMS[S.e],o=E['e'+S.e]||{},a=o.a||f[1],h=o.h??String(f[2]);
    item={emo:o.emo||f[0]};if(S.hint)item.hint=blanks(a)+(h?'     '+h:'');if(S.ans)item.a=a}
  if(S.phase==='clue'){const c=+S.q[1],r=+S.q[2],b=BOARD[c][r],o=E[S.q]||{};
    item={c,r,v:(r+1)*100,q:o.q||b[0],emo:o.q?'':b[2]||'',img:o.img||''};if(S.ans){item.a=o.a||b[1];item.src=o.a?'':b[3]||''}}
  return{S:s,item,total:FILMS.length,cats:CATS.map((n,i)=>E['cat'+i]?.name||n),imgs:Object.values(E).map(x=>x.img).filter(Boolean)}}
const hostView=()=>({S,E,rev,FILMS,CATS,BOARD});
const send=(res,o)=>res.write('data: '+JSON.stringify(o)+'\n\n');
function changed(){rev++;const p=publicView(),h=hostView();tv.forEach(r=>send(r,p));hosts.forEach(r=>send(r,h))}
setInterval(()=>[...tv,...hosts].forEach(r=>r.write(':\n\n')),25000).unref();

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
const PAGE=file('index.html','text/html; charset=utf-8'),FILES={'/':PAGE,'/tv':PAGE,'/host':PAGE,'/app.js':file('app.js','text/javascript; charset=utf-8'),'/icon.svg':file('icon.svg','image/svg+xml')};
const SEC={'x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-frame-options':'DENY',
  'content-security-policy':"default-src 'self'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; frame-ancestors 'none'"};

async function handle(req,res){
  const u=new URL(req.url,'http://x').pathname,m=req.method;
  for(const k in SEC)res.setHeader(k,SEC[k]);
  if(m==='GET'&&FILES[u]){res.writeHead(200,{'content-type':FILES[u].t,'cache-control':'no-cache'});return res.end(FILES[u].data)}
  if(u==='/api/ping')return json(res,200,{ok:true});
  if(m==='GET'&&u.startsWith('/img/')){const i=images.get(u.slice(5));if(!i)return json(res,404,{error:'Not found'});res.writeHead(200,{'content-type':i.t,'cache-control':'private, max-age=31536000, immutable'});return res.end(i.data)}
  if(m==='GET'&&(u==='/api/stream/tv'||u==='/api/stream/host')){
    const h=u.endsWith('host');if(h&&!isHost(req))return json(res,401,{error:'Host PIN needed'});
    const set=h?hosts:tv;if(set.size>=50)return json(res,503,{error:'Too many screens'});
    res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache, no-transform','x-accel-buffering':'no'});
    set.add(res);send(res,h?hostView():publicView());return req.on('close',()=>set.delete(res))}
  if(m==='POST'&&u==='/api/login'){
    const now=Date.now();tries=tries.filter(t=>now-t<6e4);if(tries.length>=10)return json(res,429,{error:'Too many tries. Wait a minute.'});
    const {pin}=await body(req,1000);
    if(!PIN)return json(res,503,{error:'No host PIN is set on the server.'});
    if(!same(String(pin),PIN)){tries.push(now);return json(res,403,{error:'That PIN is not right.'})}
    const sec=req.headers['x-forwarded-proto']==='https'?'; Secure':'';
    return json(res,200,{ok:true},{'set-cookie':`host=${TOKEN}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000${sec}`})}
  if(!u.startsWith('/api/'))return json(res,404,{error:'Not found'});
  if(!isHost(req))return json(res,401,{error:'Host PIN needed'});
  if(m==='GET'&&u==='/api/me')return json(res,200,{ok:true});
  if(m==='POST'&&u==='/api/state'){S=cleanState(await body(req));changed();return json(res,200,{rev})}
  if(m==='POST'&&u==='/api/edit'){const b=await body(req),o=cleanEdit(String(b.id),b.data);if(!o)return json(res,400,{error:'Unknown question'});
    const old=E[b.id]?.img;if(old&&old!==o.img)images.delete(old);E={...E,[b.id]:o};changed();return json(res,200,{rev})}
  if(m==='POST'&&u==='/api/restore'){if(rev)return json(res,200,{rev});const b=await body(req);
    S=cleanState(b.S||{});E={};for(const k in b.E||{}){const o=cleanEdit(k,b.E[k]);if(o)E[k]=o}changed();return json(res,200,{rev})}
  if(m==='PUT'&&u.startsWith('/api/image/')){const id=u.slice(11),data=await read(req,6e6),t=sniff(data);
    if(!IMG.test(id)||!t)return json(res,400,{error:'Use a JPG, PNG, GIF or WebP picture.'});
    if(images.size>=40&&!images.has(id))return json(res,400,{error:'40 pictures is the limit.'});
    images.set(id,{data,t});return json(res,200,{id})}
  json(res,404,{error:'Not found'})}
const server=http.createServer((q,s)=>handle(q,s).catch(e=>{if(!e.code)console.error(e);if(!s.headersSent)json(s,Number.isInteger(e.code)?e.code:500,{error:Number.isInteger(e.code)?e.message:'Something went wrong'})}));
server.listen(PORT,'0.0.0.0',()=>console.log('Filmi Faceoff on port '+PORT));
process.on('SIGTERM',()=>process.exit(0));
