{
let FILMS=[],CATS=[],BOARD=[],P={};
const COLORS=['#ff8a00','#0f8f8c','#7a3cc2','#e0344f','#2d7a2f','#1f6fd6','#b0791a','#d63fa6'];

/* ---------- state ---------- */
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const fresh=t=>({phase:'lobby',teams:t||[],e:0,ans:false,hint:false,q:null,used:{},marks:{},turn:null,timer:null,pts:100});
const art=document.querySelector('.art');
const uid=()=>Math.random().toString(36).slice(2,9);
let S=fresh(),E={},assets=true,ready=false,failed='',hist=[],busy=false,again=false;
let tab='teams',edit=null,sure=false,mode='home';
const clone=o=>JSON.parse(JSON.stringify(o));
const film=i=>{if(mode==='tv')return P.item||{};const f=FILMS[i],o=E['e'+i]||{};return{id:'e'+i,emo:o.emo||f[0],a:o.a||f[1],h:o.h??String(f[2])}};
const cell=id=>{if(mode==='tv')return P.item||{};const c=+id[1],r=+id[2],b=BOARD[c][r],o=E[id]||{};return{id,c,r,v:(r+1)*100,q:o.q||b[0],a:o.a||b[1],emo:o.q?'':b[2]||'',src:o.a?'':b[3]||'',img:/^[\w-]+$/.test(o.img||'')?o.img:''}};
const cat=c=>mode==='tv'?P.cats[c]:E['cat'+c]?.name||CATS[c];
const curId=()=>S.phase==='emoji'?'e'+S.e:S.phase==='clue'?S.q:null;
const ranked=()=>[...S.teams].sort((a,b)=>b.score-a.score);

function toast(m){const t=$('toast');t.textContent=m;t.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>t.hidden=true,4500)}
async function push(){
  if(busy){again=true;return}
  busy=true;
  do{again=false;const body=clone(S);
    try{await api('POST','/api/state',body)}
    catch{await new Promise(r=>setTimeout(r,900));try{await api('POST','/api/state',clone(S))}catch(e){toast('The TV did not get that change: '+e.message)}}
  }while(again);
  busy=false;backup()}
function act(f){
  if(!ready)return toast(failed||'Still connecting, one moment.');
  hist.push(clone(S));if(hist.length>60)hist.shift();
  S=clone(S);f(S);draw();push()}

/* ---------- big screen ---------- */
const seg=s=>Intl.Segmenter?[...new Intl.Segmenter().segment(s)].length:[...s].length;
const strip=()=>S.teams.map(t=>`<div style="--c:${t.c}" class="${S.turn===t.id&&S.phase==='board'?'pick':''}"><span>${esc(t.name)}</span><b>${+t.score}</b></div>`).join('');
const VIEW={
lobby:()=>`<div class="lob"><h1>Filmi<br>Faceoff</h1><div class="tix">${S.teams.length?'':'<div style="--c:#ffb91d">Waiting for teams</div>'}${S.teams.map(t=>`<div style="--c:${t.c}">${esc(t.name)}</div>`).join('')}</div></div>`,
emoji(){const f=film(S.e);return`<div class="tvh"><h2>Name the film</h2></div><div class="film"><div><div class="emo" style="font-size:calc(var(--u)*${Math.min(15,66/Math.max(1,seg(f.emo)))})">${esc(f.emo)}</div>${S.ans?`<div class="ans">${esc(f.a)}</div>`:S.hint?`<div class="hint">${esc(f.hint)}</div>`:`<div class="hint">Film ${S.e+1} of ${P.total}</div>`}</div></div>`},
board:()=>`<div class="grid">${P.cats.map((_,c)=>`<div class="cat">${esc(cat(c))}</div>`).join('')}${[0,1,2,3,4].map(r=>P.cats.map((_,c)=>`<div class="val ${S.used['b'+c+r]?'off':''}">${(r+1)*100}</div>`).join('')).join('')}</div>`,
clue(){const q=cell(S.q);return`<div class="tvh"><h2>${esc(cat(q.c))} for ${q.v}</h2></div><div class="clue">${q.img?`<div class="in pic"><img src="/img/${q.img}" alt=""><p>${esc(q.c===1?'What’s the dialogue?':q.q)}</p></div>`:`<div class="in"><div class="stack">${q.emo?`<div class="emo" style="font-size:calc(var(--u)*9)">${esc(q.emo)}</div>`:''}<p>${esc(q.q)}</p>${q.c===1?'<div class="hint">What’s the dialogue?</div>':''}</div></div>`}${S.ans?`<div class="band"><div class="ans">${esc(q.a)}</div>${q.src?esc(q.src):''}</div>`:''}</div>`},
scores:()=>`<div class="tvh"><h2>Scores so far</h2></div>${rank()}`,
final(){const r=ranked(),w=r.filter(t=>t.score===r[0].score);return`<div class="win"><h1>${w.length>1?'It’s a tie!':esc(r[0]?.name||'')+' wins!'}</h1></div>${rank()}`}};
const rank=()=>{const r=ranked();return`<div class="rank" style="--n:${Math.max(r.length,6)}">${r.map(t=>`<div style="--c:${t.c}" class="${t.score===r[0].score&&S.phase==='final'?'first':''}"><span>${esc(t.name)}</span><b>${+t.score}</b></div>`).join('')}</div>`};
let last='',lastKey='',tmr=null,tEnd=0,tId=null,seen=false;
function drawTv(){
  art.style.display=S.phase==='lobby'?'':'none';
  const h=(VIEW[S.phase]||VIEW.lobby)();
  if(h!==last){$('tvbody').innerHTML=h;last=h;
    const k=S.phase+curId()+S.ans;if(seen&&k!==lastKey){S.ans&&curId()?chime():S.phase==='final'?fanfare():blip()}lastKey=k}
  const s=strip();if(strip.l!==s)$('strip').innerHTML=strip.l=s;
  $('strip').hidden=!['emoji','board','clue'].includes(S.phase)||!S.teams.length;
  const t=S.timer;
  if((t?.id??null)!==tId){tId=t?.id??null;
    tEnd=t?Date.now()+t.left:0;clearInterval(tmr);let p=-1;
    const tick=()=>{const l=Math.ceil((tEnd-Date.now())/1000),c=$('clock');
      if(!t||l<-2){c.hidden=true;clearInterval(tmr);return}
      c.hidden=false;c.textContent=Math.max(0,l);c.className=l<=5?'low':'';
      if(l!==p){p=l;if(l===0)buzz();else if(l>0&&l<=5)tone(880,.08)}};
    tmr=setInterval(tick,200);tick()}
  if(ready)seen=true}
let ac=null;
function tone(f,d,w=0,type='triangle',g=.18){if(!ac||mode!=='tv')return;const o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime+w;o.type=type;o.frequency.value=f;v.gain.setValueAtTime(g,t);v.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(v).connect(ac.destination);o.start(t);o.stop(t+d)}
const blip=()=>tone(520,.15),chime=()=>[523,659,784].forEach((f,i)=>tone(f,.45,i*.09)),buzz=()=>tone(140,.7,0,'sawtooth'),fanfare=()=>[523,523,659,784,659,784,1047].forEach((f,i)=>tone(f,.5,i*.16));

/* ---------- host ---------- */
const nowText=()=>({lobby:'Welcome screen',emoji:`Film ${S.e+1}: ${film(S.e).a}`,board:'Question board',clue:S.q?`${cat(cell(S.q).c)} ${cell(S.q).v}`:'',scores:'Scores',final:'Winner'}[S.phase]||'');
const marks=(id,v)=>S.teams.length?S.teams.map(t=>{const m=S.marks[id]?.[t.id]||0;return`<div class="mk" style="--c:${t.c}"><i></i><span>${esc(t.name)}<small>${+t.score} points</small></span><button class="y ${m>0?'on':''}" data-a="mark" data-id="${id}" data-t="${t.id}" data-v="${v}">+${v}</button><button class="n ${m<0?'on':''}" data-a="mark" data-id="${id}" data-t="${t.id}" data-v="${-v}">−${v}</button></div>`}).join(''):'<p>Add teams first, then score them here.</p>';
const timers=()=>`<div class="row">${[15,30,60].map(n=>`<button data-a="timer" data-n="${n}">${n}s timer</button>`).join('')}${S.timer?'<button data-a="stop">Stop timer</button>':''}</div>`;
const photo=(id,has)=>assets?`<label class="up">${has?'Change':'Add photo'}<input type="file" accept="image/*" data-up="${id}" id="up-${id}" aria-label="Upload photo"></label>`:'';
const form=()=>{const d=edit.d;return`<div class="q">${Object.keys(d).map(k=>`<label for="f-${k}">${{emo:'Emojis',a:'Answer',h:'Hint (year)',q:'Question',name:'Category name'}[k]}${k==='q'?`<textarea id="f-q" rows="3" data-d="q">${esc(d.q)}</textarea>`:`<input id="f-${k}" data-d="${k}" value="${esc(d[k])}">`}</label>`).join('')}<div class="row"><button class="main" data-a="saveq">Save</button><button data-a="cancel">Cancel</button><button data-a="resetq">Restore original</button></div></div>`};
const HOST={
teams:()=>`<h2>Teams and scores</h2>${S.teams.map((t,i)=>`<div class="tm" style="--c:${t.c}"><i></i><input id="n-${t.id}" value="${esc(t.name)}" data-name="${t.id}" maxlength="24" aria-label="Team ${i+1} name"><div class="sc"><button data-a="adj" data-t="${t.id}" data-v="-50" aria-label="Take 50">−</button><input id="s-${t.id}" inputmode="text" data-score="${t.id}" value="${+t.score}" aria-label="Score"><button data-a="adj" data-t="${t.id}" data-v="50" aria-label="Add 50">+</button></div></div>`).join('')}
${S.teams.length<8?`<form id="addf" class="row" style="flex-wrap:nowrap"><input id="newteam" placeholder="New team name" maxlength="24" aria-label="New team name"><button class="main">Add</button></form>`:''}
<p>The − and + buttons move 50 points. Tap a score to type any number.</p>
<h2>Show on TV</h2><div class="row"><button data-a="phase" data-p="lobby">Welcome</button><button data-a="phase" data-p="scores">Scores</button><button class="gold" data-a="phase" data-p="final" ${S.teams.length?'':'disabled'}>Winner</button></div>`,
r1(){const f=film(S.e),on=S.phase==='emoji';return`<h2>Name the film</h2>${on?(edit?form():`<div class="q"><div class="e">${esc(f.emo)}</div><div class="a">${esc(f.a)}</div><div>${esc(f.h)}</div></div>
<div class="row"><button data-a="prev" ${S.e?'':'disabled'}>Back</button><button data-a="hint">${S.hint?'Hide hint':'Show hint'}</button><button class="gold" data-a="ans">${S.ans?'Hide answer':'Show answer'}</button><button class="main" data-a="next" ${S.e<FILMS.length-1?'':'disabled'}>Next film</button></div>
${marks(f.id,S.pts)}${timers()}<div class="row"><button data-a="editq" data-id="${f.id}">Edit this film</button></div>`):'<p>Tap a film to put its emojis on the TV. Answers show only here.</p>'}
<div class="list">${FILMS.map((_,i)=>{const x=film(i);return`<button class="li ${on&&i===S.e?'cur':S.used[x.id]?'done':''}" data-a="film" data-i="${i}"><span>${esc(x.emo)}</span><span>${i+1}. ${esc(x.a)}</span></button>`}).join('')}</div>`},
r2(){const on=S.phase==='clue',q=on&&cell(S.q);return`<h2>${on?esc(cat(q.c))+' for '+q.v:'Question board'}</h2>${on?(edit?form():`<div class="q">${q.img?`<img src="/img/${q.img}" alt="Photo on the TV">`:q.emo?`<div class="e">${esc(q.emo)}</div>`:''}<div class="t">${esc(q.q)}</div><div class="a">${esc(q.a)}</div>${q.src?`<div>${esc(q.src)}</div>`:''}</div>
<div class="row"><button class="gold" data-a="ans">${S.ans?'Hide answer':'Show answer'}</button><button class="main" data-a="phase" data-p="board">Back to board</button></div>${marks(q.id,q.v)}${timers()}
<div class="row"><button data-a="editq" data-id="${q.id}">Edit this question</button>${photo(q.id,q.img)}${q.img?`<button data-a="rmimg" data-id="${q.id}">Remove photo</button>`:''}</div>`)
:`${S.phase==='board'?'<p>Tap the square the team picks. It opens on the TV straight away.</p>':'<button class="main" data-a="phase" data-p="board">Show the board on TV</button>'}
${S.teams.length?`<div class="chips">${S.teams.map(t=>`<button class="${S.turn===t.id?'on':''}" data-a="turn" data-t="${t.id}">${esc(t.name)}${S.turn===t.id?' picks':''}</button>`).join('')}</div>`:''}`}
<div class="bg">${CATS.map((_,c)=>`<p>${esc(cat(c))}</p>`).join('')}${[0,1,2,3,4].map(r=>CATS.map((_,c)=>{const id='b'+c+r;return`<button data-a="open" data-id="${id}" class="${on&&S.q===id?'cur':S.used[id]?'off':''}" aria-label="${esc(cat(c))} ${(r+1)*100}${S.used[id]?', played':''}">${(r+1)*100}</button>`}).join('')).join('')}</div>`},
setup:()=>`<h2>Meme pictures</h2><p>Add your own screenshots before the party. Until then, the TV shows an emoji scene instead.</p><div class="memes">${[0,1,2,3,4].map(r=>{const q=cell('b1'+r);return`<div>${q.img?`<img src="/img/${q.img}" alt="">`:`<div class="no">${(r+1)*100}</div>`}<span><b>${esc(q.a)}</b><br>${esc(q.src)}</span>${photo(q.id,q.img)}</div>`}).join('')}</div>${assets?'':'<p></p>'}
<h2>All 25 questions</h2>${edit?form():''}${CATS.map((_,c)=>`<details data-c="${c}" ${setup.o===c?'open':''}><summary style="font-weight:800;min-height:44px;cursor:pointer">${esc(cat(c))}</summary><div class="list"><button class="li" data-a="editq" data-id="cat${c}"><span>Rename category</span><span></span></button>${[0,1,2,3,4].map(r=>{const q=cell('b'+c+r);return`<button class="li" data-a="editq" data-id="${q.id}"><span>${q.v}: ${esc(q.a)}</span><span>${esc(q.q)}</span></button>`}).join('')}</div></details>`).join('')}
<h2>Round 1 points</h2><div class="chips">${[50,100,200].map(n=>`<button data-a="pts" data-n="${n}" class="${S.pts===n?'on':''}">${n} a film</button>`).join('')}</div>
<h2>Put it on the TV</h2><p>On a laptop, open <b>${esc(location.host)}/tv</b> in Chrome. Then use Chrome’s menu, Cast, and pick your Chromecast. Keep your phone here.</p>
<h2>Start over</h2><div class="row"><button data-a="newgame">${sure?'Tap again to clear scores and played questions':'New game, same teams'}</button></div>
${S.teams.length?`<div class="chips">${S.teams.map(t=>`<button data-a="rmteam" data-t="${t.id}">Remove ${esc(t.name)}</button>`).join('')}</div>`:''}`};
const setup={o:null};
let hl='',later=0;
function drawHost(){
  if(!$('pin').hidden||!FILMS.length)return;
  $('now').textContent=failed||(ready?'On TV: '+nowText():'Connecting…');$('undo').disabled=!hist.length;
  document.querySelectorAll('#host nav button').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab));
  const f=document.activeElement;
  if(f&&$('hb').contains(f)&&/INPUT|TEXTAREA/.test(f.tagName)&&f.type!=='file'&&!drawHost.force){later=1;return}
  drawHost.force=false;later=0;
  const h=HOST[tab]();if(h!==hl){$('hb').innerHTML=hl=h}}
function draw(){if(mode==='tv')drawTv();if(mode==='host')drawHost()}
const force=()=>{drawHost.force=true;draw()};
addEventListener('focusout',()=>setTimeout(()=>later&&draw(),250));

async function saveEdit(id,data){
  const n={...(E[id]||{}),...data};for(const k in n)if(n[k]==='')delete n[k];
  E={...E,[id]:n};force();
  try{await api('POST','/api/edit',{id,data:n});backup()}catch(e){toast('That edit was not saved: '+e.message)}}
async function upload(file,id){
  toast('Uploading…');
  try{let b=file;
    if(file.type!=='image/gif'){const im=new Image(),u=URL.createObjectURL(file);im.src=u;await im.decode();
      const k=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');
      c.width=im.naturalWidth*k;c.height=im.naturalHeight*k;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);
      URL.revokeObjectURL(u);b=await new Promise(r=>c.toBlob(r,'image/jpeg',.87))}
    const img=newId();await putImg(img,b);await keep(img,b);await saveEdit(id,{img});toast('Photo added')}
  catch(e){toast('Photo not added: '+(e.message||'try a JPG or PNG'))}}

const A={
undo(){if(!hist.length)return;S=hist.pop();force();push()},
phase:d=>act(s=>{s.phase=d.p;s.timer=null;s.ans=false}),
film:d=>act(s=>{s.phase='emoji';s.e=+d.i;s.ans=s.hint=false;s.timer=null}),
next:()=>act(s=>{s.used['e'+s.e]=1;s.e++;s.ans=s.hint=false;s.timer=null}),
prev:()=>act(s=>{s.e--;s.ans=s.hint=false;s.timer=null}),
hint:()=>act(s=>{s.hint=!s.hint}),
ans:()=>act(s=>{s.ans=!s.ans;s.timer=null;if(s.ans)s.used[s.phase==='clue'?s.q:'e'+s.e]=1}),
open:d=>act(s=>{s.phase='clue';s.q=d.id;s.used[d.id]=1;s.ans=false;s.timer=null}),
turn:d=>act(s=>{s.turn=s.turn===d.t?null:d.t}),
timer:d=>act(s=>{s.timer={id:uid(),dur:+d.n,end:Date.now()+d.n*1000}}),
stop:()=>act(s=>{s.timer=null}),
pts:d=>act(s=>{s.pts=+d.n}),
adj:d=>act(s=>{const t=s.teams.find(x=>x.id===d.t);if(t)t.score+=+d.v}),
mark:d=>act(s=>{const t=s.teams.find(x=>x.id===d.t);if(!t)return;const m=s.marks[d.id]=s.marks[d.id]||{},o=m[d.t]||0,v=+d.v,n=Math.sign(o)===Math.sign(v)?0:v;t.score+=n-o;n?m[d.t]=n:delete m[d.t];if(n>0&&s.phase==='clue')s.turn=d.t}),
rmteam:d=>act(s=>{s.teams=s.teams.filter(t=>t.id!==d.t);if(s.turn===d.t)s.turn=null}),
newgame(){if(!sure){sure=true;draw();setTimeout(()=>{sure=false;draw()},4000);return}sure=false;act(s=>{const p=s.pts;Object.assign(s,fresh(s.teams.map(t=>({...t,score:0}))),{pts:p})});toast('New game ready')},
editq(d){const id=d.id;if(!ready)return toast('Still connecting, one moment.');
  if(id.startsWith('cat'))edit={id,d:{name:cat(+id[3])}};
  else if(id[0]==='e'){const f=film(+id.slice(1));edit={id,d:{emo:f.emo,a:f.a,h:f.h}}}
  else{const q=cell(id);edit={id,d:{q:q.q,a:q.a}}}
  draw();$('hb').querySelector('.q')?.scrollIntoView({block:'center'})},
saveq(){const{id,d}=edit;edit=null;const o=id[0]==='e'?film(+id.slice(1)):id[0]==='b'?cell(id):{name:cat(+id[3])};
  const ch={};for(const k in d)if(d[k].trim()!==o[k])ch[k]=d[k].trim();
  if(Object.keys(ch).length)saveEdit(id,ch);else force()},
cancel(){edit=null;force()},
resetq(){const{id,d}=edit;edit=null;saveEdit(id,Object.fromEntries(Object.keys(d).map(k=>[k,''])))},
rmimg:d=>saveEdit(d.id,{img:''})};

document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.go){if(d.go==='tv')loud();history.pushState(null,'','/'+d.go);route()}
  else if(d.tab){tab=d.tab;edit=null;force();scrollTo(0,0)}
  else if(b.id==='fs')loud();
  else if(d.a){if(['film','open','phase','undo','next','prev'].includes(d.a))edit=null;A[d.a](d)}});
document.addEventListener('toggle',e=>{if(e.target.dataset?.c&&e.target.isConnected){const c=+e.target.dataset.c;if(e.target.open)setup.o=c;else if(setup.o===c)setup.o=null}},true);
document.addEventListener('input',e=>{const k=e.target.dataset?.d;if(k&&edit)edit.d[k]=e.target.value});
document.addEventListener('change',e=>{const t=e.target,d=t.dataset;
  if(d.up&&t.files[0])upload(t.files[0],d.up);
  if(d.name&&t.value.trim())act(s=>{const x=s.teams.find(x=>x.id===d.name);if(x)x.name=t.value.trim()});
  if(d.score){const n=parseInt(t.value.replace('−','-'),10);if(Number.isFinite(n))act(s=>{const x=s.teams.find(x=>x.id===d.score);if(x)x.score=n});else later=1}});
document.addEventListener('submit',e=>{e.preventDefault();const i=$('newteam'),v=i?.value.trim();if(e.target.id==='pinf')return login();if(!v||!ready)return ready||toast('Still connecting, one moment.');
  i.value='';act(s=>{const c=COLORS.find(c=>!s.teams.some(t=>t.c===c))||COLORS[0];s.teams.push({id:uid(),name:v,score:0,c})});force();$('newteam')?.focus()});
function loud(){try{ac=ac||new (window.AudioContext||webkitAudioContext)();ac.resume()}catch{}document.documentElement.requestFullscreen?.().catch(()=>{});$('fs').hidden=true}
document.addEventListener('fullscreenchange',()=>{$('fs').hidden=!!document.fullscreenElement});


async function api(method,url,body){
  const raw=body instanceof Blob;let r;
  try{r=await fetch(url,{method,headers:{'content-type':raw?body.type:'application/json'},body:body==null?undefined:raw?body:JSON.stringify(body)})}
  catch{throw Error('no connection')}
  if(r.status===401&&url!=='/api/login'){ready=false;askPin();throw Error('enter the host PIN again')}
  const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'the server said '+r.status);return j}
const putImg=(id,b)=>api('PUT','/api/image/'+id,b);
const newId=()=>[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');

/* The free server forgets everything when it sleeps, so the host's phone keeps a copy and puts it back. */
function idb(m,f){return new Promise((ok,no)=>{const q=indexedDB.open('filmi',1);q.onupgradeneeded=()=>q.result.createObjectStore('img');q.onerror=()=>no(q.error);
  q.onsuccess=()=>{const t=q.result.transaction('img',m),x=f(t.objectStore('img'));t.oncomplete=()=>{ok(x?.result);q.result.close()};t.onerror=()=>no(t.error)}})}
const keep=(id,b)=>idb('readwrite',s=>s.put(b,id)).catch(()=>{});
function backup(){try{localStorage.filmi=JSON.stringify({S,E})}catch{}}
async function restore(){
  let o;try{o=JSON.parse(localStorage.filmi)}catch{}
  if(!o||!(o.S.teams.length||Object.keys(o.E).length))return false;
  for(const k in o.E){const id=o.E[k].img;if(!id)continue;const b=await idb('readonly',s=>s.get(id)).catch(()=>null);if(b)await putImg(id,b).catch(()=>{});else delete o.E[k].img}
  await api('POST','/api/restore',o);toast('Game restored from this phone');return true}

let es=null,redo=0,slow=0;
function note(m){failed=m;$('note').textContent=m;$('note').hidden=!m;draw()}
function connect(){
  es?.close();clearTimeout(redo);ready=false;clearTimeout(slow);
  if(mode==='home')return;
  const me=mode;slow=setTimeout(()=>note('Waking up the server. This can take a minute.'),4000);
  es=new EventSource('/api/stream/'+me);
  es.onmessage=async e=>{
    const m=JSON.parse(e.data);clearTimeout(slow);
    if(me==='tv'){P=m;S={...fresh(),...m.S};ready=true;note('');for(const i of m.imgs)new Image().src='/img/'+i;return}
    ({FILMS,CATS,BOARD}=m);$('pin').hidden=true;
    if(m.rev===0&&!ready)try{if(await restore())return}catch{redo=setTimeout(connect,2500);return note('Could not restore the game yet. Retrying…')}
    const first=!ready;ready=true;E=m.E;if(!busy)S={...fresh(),...m.S};if(m.rev)backup();first||failed?note(''):draw()};
  es.onerror=()=>{ready=false;if(es.readyState!==2)return note('Connection lost. Reconnecting…')
    redo=setTimeout(async()=>{if(mode==='host'&&await fetch('/api/me').then(r=>r.status===401,()=>false))return askPin();if(mode===me)connect()},2500)}}
function askPin(){es?.close();clearTimeout(slow);ready=false;$('pin').hidden=false;$('hb').innerHTML=hl='';$('now').textContent='Host sign-in';$('pinv').focus()}
async function login(){const b=$('pinb');b.disabled=true;$('pine').textContent='';
  try{await api('POST','/api/login',{pin:$('pinv').value.trim()});$('pinv').value='';$('pin').hidden=true;connect()}
  catch(e){$('pine').textContent=e.message}b.disabled=false}
async function route(){const h=location.pathname.slice(1);mode=h==='tv'||h==='host'?h:'home';for(const m of['home','tv','host'])$(m).hidden=m!==mode;
  last=hl='';P={S:{},cats:[],imgs:[]};art.style.display='';(mode==='tv'?$('tv'):$('home')).prepend(art);
  if(mode==='host'){$('now').textContent='Connecting…';const st=await fetch('/api/me').then(r=>r.status,()=>0);if(st===401)return askPin()}
  connect();if(mode==='tv')draw()}
addEventListener('popstate',route);
setInterval(()=>mode!=='home'&&fetch('/api/ping').catch(()=>{}),240000); // keeps a free server awake during the game
route();
}
