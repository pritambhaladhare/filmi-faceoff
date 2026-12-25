{
let FILMS=[],BANK=[],P={};
const COLORS=['#ff8a00','#0f8f8c','#7a3cc2','#e0344f','#2d7a2f','#1f6fd6','#b0791a','#d63fa6'];

/* ---------- state ---------- */
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const fresh=t=>({phase:'lobby',teams:t||[],e:0,ans:false,hint:false,q:null,used:{},marks:{},turn:null,timer:null,pts:100,cols:[],picks:{},step:100,auto:30,sfx:null,music:1,vol:60,track:1});
const art=document.querySelector('.art');
const uid=()=>Math.random().toString(36).slice(2,9).padEnd(7,'0');
let S=fresh(),E={},assets=true,ready=false,failed='',hist=[],busy=false,again=false;
let tab='teams',edit=null,sure=false,mode='home';
const clone=o=>JSON.parse(JSON.stringify(o));
const film=i=>{if(mode==='tv')return P.item||{};const f=FILMS[i],o=E['e'+i]||{};return{id:'e'+i,emo:o.emo||f[0],a:o.a||f[1],h:o.h??String(f[2])}};
const LV={E:'Easy',M:'Medium',H:'Hard'},ROWS=[0,1,2,3,4];
const bank=c=>BANK.find(x=>x.id===c),catOf=id=>id.split('-')[0];
const cat=c=>E[c]?.name||bank(c)?.name||'Category';
const allCats=()=>[...BANK.map(x=>x.id),...Object.keys(E).filter(k=>/^c_[a-z0-9]+$/.test(k))];
const qids=c=>[...(bank(c)?.qs||[]).map((_,i)=>c+'-'+i),...Object.keys(E).filter(k=>k.startsWith(c+'-x'))];
const picksOf=c=>S.picks[c]||(bank(c)?ROWS.map(i=>c+'-'+i):[]);
const cell=id=>{if(mode==='tv')return P.item||{};const c=catOf(id),b=bank(c)?.qs[+id.split('-')[1]],o=E[id]||{};
  return{id,c,cat:cat(c),own:!b,v:(Math.max(0,picksOf(c).indexOf(id))+1)*S.step,l:o.l||b?.[0]||'M',q:o.q||b?.[1]||'',a:o.a||b?.[2]||'',emo:o.q?'':b?.[3]||'',src:o.a?'':b?.[4]||'',img:/^[\w-]+$/.test(o.img||'')?o.img:'',d:!!b?.[3]&&!o.q}};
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
lobby:()=>`<div class="lob ${P.wall?'pic':''}">${joinCard()}${P.wall?`<img class="wall" src="/img/${P.wall}" alt="">`:'<h1 class="chrome">Family<br>Faceoff</h1>'}<div class="tix">${S.teams.length?'':'<div style="--c:#ffb91d">Waiting for teams</div>'}${S.teams.map(t=>`<div style="--c:${t.c}">${esc(t.name)}${P.players?.[t.id]?.length?`<small>${esc(P.players[t.id].join(', '))}</small>`:''}</div>`).join('')}</div></div>`,
emoji(){const f=film(S.e);return`<div class="tvh"><h2>Name the film</h2></div><div class="film"><div><div class="emo" style="font-size:calc(var(--u)*${Math.min(15,66/Math.max(1,seg(f.emo)))})">${esc(f.emo)}</div>${S.ans?`<div class="ans">${esc(f.a)}</div>`:S.hint?`<div class="hint">${esc(f.hint)}</div>`:`<div class="hint">Film ${S.e+1} of ${P.total}</div>`}</div></div>`},
board:()=>`<div class="grid">${P.board.map(c=>`<div class="cat">${esc(c.name)}</div>`).join('')}${ROWS.map(r=>P.board.map(c=>`<div class="val ${c.open[r]?'':'off'}">${(r+1)*P.step}</div>`).join('')).join('')}</div>`,
clue(){const q=cell(S.q);return`<div class="tvh"><h2>${esc(q.cat)} for ${q.v}</h2></div><div class="clue">${q.img?`<div class="in pic"><img src="/img/${q.img}" alt=""><p>${esc(q.d||!q.q?'What’s the dialogue?':q.q)}</p></div>`:`<div class="in"><div class="stack">${q.emo?`<div class="emo" style="font-size:calc(var(--u)*9)">${esc(q.emo)}</div>`:''}<p>${esc(q.q)}</p>${q.d?'<div class="hint">What’s the dialogue?</div>':''}</div></div>`}${S.ans?`<div class="band"><div class="ans">${esc(q.a)}</div>${q.src?esc(q.src):''}</div>`:buzzBand()}</div>`},
scores:()=>`<div class="tvh"><h2>Scores so far</h2></div>${rank()}`,
final(){const r=ranked(),w=r.filter(t=>t.score===r[0].score);return`<div class="win"><h1>${w.length>1?'It’s a tie!':esc(r[0]?.name||'')+' wins!'}</h1></div>${rank()}`}};
/* ---------- buzzers and joining ---------- */
const teamOf=id=>S.teams.find(t=>t.id===id);
const joinUrl=()=>location.origin+'/play';
let qrCache='';
function qr(){if(!qrCache&&window.qrcode){const q=qrcode(0,'M');q.addData(joinUrl());q.make();qrCache=q.createSvgTag({cellSize:4,margin:2,scalable:true})}return qrCache}
const joinCard=()=>`<div class="join"><div class="qr">${qr()}</div><b>Scan to join your team</b><span>${esc(location.host)}/play</span></div>`;
function buzzBand(){const l=P.buzz?.list||[];if(!l.length)return P.buzz?.open?'<div class="bzopen">Buzzers are open</div>':'';
  const f=l[0],t=teamOf(f.team);return`<div class="bzband" style="--c:${t?.c||'#fff'}"><b>${esc(f.name)}</b><span>${esc(t?.name||'')} buzzed first</span>${l.length>1?`<small>Next: ${l.slice(1).map(x=>esc(teamOf(x.team)?.name||'')).join(', ')}</small>`:''}</div>`}
const rank=()=>{const r=ranked();return`<div class="rank" style="--n:${Math.max(r.length,6)}">${r.map(t=>`<div style="--c:${t.c}" class="${t.score===r[0].score&&S.phase==='final'?'first':''}"><span>${esc(t.name)}</span><b>${+t.score}</b></div>`).join('')}</div>`};
let last='',lastKey='',tmr=null,tEnd=0,tId=null,seen=false;
function drawTv(){
  art.style.display=S.phase==='lobby'&&!P.wall?'':'none';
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
  const bk=P.buzz?`${P.buzz.id}:${P.buzz.list[0]?.team||''}`:'';if(bk!==drawTv.bk){if(seen&&P.buzz.list[0])buzzIn();drawTv.bk=bk}
  const fx=S.sfx;if(fx&&!heard.has(fx.id)){heard.add(fx.id);if(seen)fx.k==='y'?right():wrong()}
  music();
  if(ready)seen=true}
const heard=new Set();
let ac=null;
function tone(f,d,w=0,type='triangle',g=.18){if(!ac||mode!=='tv')return;const o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime+w;o.type=type;o.frequency.value=f;v.gain.setValueAtTime(g,t);v.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(v).connect(ac.destination);o.start(t);o.stop(t+d)}
const blip=()=>tone(520,.15),chime=()=>[523,659,784].forEach((f,i)=>tone(f,.45,i*.09)),buzz=()=>[523,392,262].forEach((f,i)=>tone(f,.45,i*.22,'triangle',.25)),
  right=()=>{tone(784,.16,0,'square',.1);tone(1047,.16,.1,'square',.1);tone(1568,.7,.2,'triangle',.22);tone(2093,.5,.32,'sine',.12)},
  buzzIn=()=>{tone(1320,.09,0,'square',.14);tone(1760,.09,.1,'square',.14);tone(2640,.35,.2,'triangle',.18)},
  wrong=()=>{tone(118,1,0,'sawtooth',.22);tone(124,1,0,'square',.12)},fanfare=()=>[523,523,659,784,659,784,1047].forEach((f,i)=>tone(f,.5,i*.16));

/* ---------- host ---------- */
const nowText=()=>({lobby:'Welcome screen',emoji:`Film ${S.e+1}: ${film(S.e).a}`,board:'Question board',clue:S.q?`${cell(S.q).cat} ${cell(S.q).v}`:'',scores:'Scores',final:'Winner'}[S.phase]||'');
const marks=(id,v)=>{if(!S.teams.length)return'<p>Add teams first, then score them here.</p>';const n=cp[id]??v;
  return`<label class="cp" for="cp-${id}">Points for this question<input id="cp-${id}" data-cp="${id}" inputmode="numeric" value="${n}"></label>${S.teams.map(t=>{const m=S.marks[id]?.[t.id]||0;return`<div class="mk" style="--c:${t.c}"><i></i><span>${esc(t.name)}<small>${+t.score} points${m?` (${m>0?'+':''}${m} here)`:''}</small></span><button class="y ${m>0?'on':''}" data-a="mark" data-id="${id}" data-t="${t.id}" data-v="1">Right +${n}</button><button class="n ${m<0?'on':''}" data-a="mark" data-id="${id}" data-t="${t.id}" data-v="-1">Wrong −${n}</button></div>`}).join('')}<p>Tap a highlighted button again to undo it.</p>`};
const cp={};
let Bz={list:[],open:false},roster={};
function bzPanel(){const l=Bz.list,t0=l[0]?.t;return`<div class="bz"><h3>Buzzers: ${S.ans?'closed (answer shown)':Bz.open?'open':'closed'}</h3>
${l.length?`<div class="list">${l.map((x,i)=>{const t=teamOf(x.team);return`<div class="mk" style="--c:${t?.c}"><i></i><span>${i+1}. ${esc(x.name)}<small>${esc(t?.name||'')}${i?` · ${((x.t-t0)/1000).toFixed(2)}s later`:' · first'}</small></span></div>`}).join('')}</div><p>Tap Wrong for a team that buzzed and the next one in line gets the TV.</p>`:`<p>${Bz.open?'Waiting for someone to buzz.':'Nobody has buzzed.'}</p>`}
<div class="row">${l.length?'<button data-a="bznext">Skip to the next buzzer</button>':''}<button data-a="bzreset">${Bz.open||l.length?'Clear and reopen buzzers':'Open buzzers'}</button></div></div>`}
const timers=()=>`<div class="row">${[15,30,60].map(n=>`<button data-a="timer" data-n="${n}">${n}s timer</button>`).join('')}${S.timer?'<button data-a="stop">Stop timer</button>':''}</div>`;
const photo=(id,has)=>assets?`<label class="up">${has?'Change':'Add photo'}<input type="file" accept="image/*" data-up="${id}" id="up-${id}" aria-label="Upload photo"></label>`:'';
const form=()=>{const d=edit.d,isQ=edit.id.includes('-'),can=!edit.isNew&&(E[edit.id]||edit.own);return`<div class="q" id="form">${isQ?`<div class="chips">${Object.keys(LV).map(l=>`<button data-a="lvl" data-l="${l}" class="${edit.l===l?'on':''}">${LV[l]}</button>`).join('')}</div>`:''}${Object.keys(d).map(k=>`<label for="f-${k}">${{emo:'Emojis',a:edit.id[0]==='e'&&!isQ?'Film':'Answer',h:'Hint (year)',q:'Question or scene',name:'Category name'}[k]}${k==='q'?`<textarea id="f-q" rows="3" maxlength="300" data-d="q">${esc(d.q)}</textarea>`:`<input id="f-${k}" maxlength="${k==='name'?40:300}" data-d="${k}" value="${esc(d[k])}">`}</label>`).join('')}
${isQ?`${edit.img?`<img src="/img/${edit.img}" alt="Photo for this question">`:''}<div class="row">${photo(edit.id,edit.img)}${edit.img?'<button data-a="noimg">Remove photo</button>':''}</div>`:''}
<div class="row"><button class="main" data-a="saveq">Save</button><button data-a="cancel">Cancel</button>${can?`<button data-a="${edit.own?'delq':'resetq'}">${edit.own?(sure===edit.id?'Tap again to delete':'Delete'):'Restore original'}</button>`:''}</div></div>`};
const tag=l=>`<em class="lv ${l}">${LV[l]}</em>`;
const bankHome=()=>`<h2>Tonight’s board</h2><p>Choose five categories, then five questions for each.</p>
${S.cols.map((c,i)=>`<div class="col"><select id="col-${i}" data-col="${i}" aria-label="Category ${i+1}">${allCats().map(k=>`<option value="${k}" ${k===c?'selected':''}>${esc(cat(k))}</option>`).join('')}</select><button data-a="see" data-c="${c}" class="${picksOf(c).length<5?'gold':''}">${picksOf(c).length} of 5 picked</button></div>`).join('')}
<h2>Question bank</h2><div class="list">${allCats().map(c=>{const q=qids(c).map(cell),n=l=>q.filter(x=>x.l===l).length;return`<button class="li" data-a="see" data-c="${c}"><span>${esc(cat(c))}${S.cols.includes(c)?' ✓':''}</span><span>${q.length} questions: ${n('E')} easy, ${n('M')} medium, ${n('H')} hard</span></button>`}).join('')}</div>
<p>✓ means the category is on tonight’s board.</p>
<form id="catf" class="row" style="flex-wrap:nowrap"><input id="newcat" placeholder="New category name" maxlength="40" aria-label="New category name"><button class="main">Add</button></form>`;
const bankCat=c=>{const p=picksOf(c),own=!bank(c),list=qids(c).map(cell).filter(q=>view.l==='all'||q.l===view.l);return`<div class="row"><button data-a="see">Back to categories</button></div><h2>${esc(cat(c))}</h2>
${edit&&!edit.id.includes('-')?form():''}
<h3>Picked: ${p.length} of 5</h3>${p.length?`<div class="list">${p.map((id,i)=>{const q=cell(id);return`<div class="pk"><b>${(i+1)*S.step}</b><span>${esc(q.q||'Photo question')}<small>${esc(q.a)}</small></span><button data-a="up" data-id="${id}" ${i?'':'disabled'} aria-label="Move up">▲</button><button data-a="toggle" data-id="${id}" aria-label="Remove from the board">✕</button></div>`}).join('')}</div>`:'<p>Tap questions below to pick them. The first one you tap is worth the least.</p>'}
<div class="row"><button class="gold" data-a="auto">Pick five for me</button>${p.length?'<button data-a="clear">Clear picks</button>':''}</div>
<h3>All questions</h3><div class="chips">${['all','E','M','H'].map(l=>`<button data-a="filter" data-l="${l}" class="${view.l===l?'on':''}">${LV[l]||'All'}</button>`).join('')}</div>
${edit?.isNew?form():'<button class="main" data-a="addq">Add a question</button>'}
<div class="list">${list.map(q=>edit&&!edit.isNew&&edit.id===q.id?form():`<div class="bq ${p.includes(q.id)?'on':''}"><button data-a="toggle" data-id="${q.id}" aria-pressed="${p.includes(q.id)}"><span>${tag(q.l)}${q.img?' 🖼️':''}${S.used[q.id]?' played':''}${p.includes(q.id)?` <b>${q.v} points</b>`:''}</span><span>${esc(q.emo)} ${esc(q.q||'Photo question')}</span><strong>${esc(q.a)}</strong></button><button data-a="editq" data-id="${q.id}">Edit</button></div>`).join('')||'<p>No questions here yet.</p>'}</div>
<div class="row"><button data-a="editq" data-id="${c}">Rename category</button>${own?`<button data-a="delcat" data-id="${c}">${sure===c?'Tap again to delete it all':'Delete category'}</button>`:''}</div>`};
const HOST={
teams:()=>`<h2>Teams and scores</h2>${S.teams.map((t,i)=>`<div class="tm" style="--c:${t.c}"><i></i><input id="n-${t.id}" value="${esc(t.name)}" data-name="${t.id}" maxlength="24" aria-label="Team ${i+1} name"><div class="sc"><button data-a="adj" data-t="${t.id}" data-v="-50" aria-label="Take 50">−</button><input id="s-${t.id}" inputmode="text" data-score="${t.id}" value="${+t.score}" aria-label="Score"><button data-a="adj" data-t="${t.id}" data-v="50" aria-label="Add 50">+</button></div></div>`).join('')}
${S.teams.length<8?`<form id="addf" class="row" style="flex-wrap:nowrap"><input id="newteam" placeholder="New team name" maxlength="24" aria-label="New team name"><button class="main">Add</button></form>`:''}
<p>The − and + buttons move 50 points. Tap a score to type any number.</p>
<h2>Players</h2><div class="joinrow"><div class="qr">${qr()}</div><p>Players scan this, or the code on the TV’s welcome screen, to join a team and get a buzzer. Or they can go to <b>${esc(location.host)}/play</b>.</p></div>
${S.teams.map(t=>`<div class="pl" style="--c:${t.c}"><b>${esc(t.name)}</b>${(roster[t.id]||[]).map(n=>`<button data-a="rmplayer" data-t="${t.id}" data-n="${esc(n)}" aria-label="Remove ${esc(n)}">${esc(n)} ✕</button>`).join('')||'<span>No players yet</span>'}</div>`).join('')}
<h2>Show on TV</h2><div class="row"><button data-a="phase" data-p="lobby">Welcome</button><button data-a="phase" data-p="scores">Scores</button><button class="gold" data-a="phase" data-p="final" ${S.teams.length?'':'disabled'}>Winner</button></div>`,
r1(){const f=film(S.e),on=S.phase==='emoji';return`<h2>Name the film</h2>${on?(edit?form():`<div class="q"><div class="e">${esc(f.emo)}</div><div class="a">${esc(f.a)}</div><div>${esc(f.h)}</div></div>
<div class="row"><button data-a="prev" ${S.e?'':'disabled'}>Back</button><button data-a="hint">${S.hint?'Hide hint':'Show hint'}</button><button class="gold" data-a="ans">${S.ans?'Hide answer':'Show answer'}</button><button class="main" data-a="next" ${S.e<FILMS.length-1?'':'disabled'}>Next film</button></div>
${marks(f.id,S.pts)}${timers()}<div class="row"><button data-a="editq" data-id="${f.id}">Edit this film</button></div>`):'<p>Tap a film to put its emojis on the TV. Answers show only here.</p>'}
<div class="list">${FILMS.map((_,i)=>{const x=film(i);return`<button class="li ${on&&i===S.e?'cur':S.used[x.id]?'done':''}" data-a="film" data-i="${i}"><span>${esc(x.emo)}</span><span>${i+1}. ${esc(x.a)}</span></button>`}).join('')}</div>`},
r2(){const on=S.phase==='clue',q=on&&cell(S.q);return`<h2>${on?esc(q.cat)+' for '+q.v:'Question board'}</h2>${on?(edit?form():`<div class="q">${q.img?`<img src="/img/${q.img}" alt="Photo on the TV">`:q.emo?`<div class="e">${esc(q.emo)}</div>`:''}<div class="t">${esc(q.q||'What’s the dialogue?')}</div><div class="a">${esc(q.a)}</div>${q.src?`<div>${esc(q.src)}</div>`:''}</div>
<div class="row"><button class="gold" data-a="ans">${S.ans?'Hide answer':'Show answer'}</button><button class="main" data-a="phase" data-p="board">Back to board</button></div>${bzPanel()}${marks(q.id,q.v)}${timers()}
<div class="row"><button data-a="editq" data-id="${q.id}">Edit this question</button>${photo(q.id,q.img)}${q.img?`<button data-a="rmimg" data-id="${q.id}">Remove photo</button>`:''}</div>`)
:`${S.phase==='board'?'<p>Tap the square the team picks. It opens on the TV straight away.</p>':'<button class="main" data-a="phase" data-p="board">Show the board on TV</button>'}
${S.teams.length?`<div class="chips">${S.teams.map(t=>`<button class="${S.turn===t.id?'on':''}" data-a="turn" data-t="${t.id}">${esc(t.name)}${S.turn===t.id?' picks':''}</button>`).join('')}</div>`:''}`}
<div class="bg">${S.cols.map(c=>`<p>${esc(cat(c))}</p>`).join('')}${ROWS.map(r=>S.cols.map(c=>{const id=picksOf(c)[r];return id?`<button data-a="open" data-id="${id}" class="${on&&S.q===id?'cur':S.used[id]?'off':''}" aria-label="${esc(cat(c))} ${(r+1)*S.step}${S.used[id]?', played':''}">${(r+1)*S.step}</button>`:'<button class="off" disabled aria-label="No question picked">–</button>'}).join('')).join('')}</div>
${S.cols.some(c=>picksOf(c).length<5)?'<p>A dash means no question is picked yet. Add it in the Questions tab.</p>':''}`},
bank:()=>view.c&&allCats().includes(view.c)?bankCat(view.c):bankHome(),
setup(){const w=E.wall||{},wl=(w.imgs||'').split(',').filter(Boolean),opt=(k,list,lab)=>`<div class="chips">${list.map(n=>`<button data-a="set" data-k="${k}" data-n="${n}" class="${S[k]===n?'on':''}">${lab(n)}</button>`).join('')}</div><label class="cp" for="set-${k}">Other<input id="set-${k}" data-set="${k}" inputmode="numeric" value="${S[k]}"></label>`;
  const pics=S.cols.flatMap(picksOf).map(cell).filter(q=>q.d||q.img);return`<h2>Main screen wallpaper</h2><p>Shows on the TV’s welcome screen, with the team names on top. A 16:9 picture fits best.</p>
<div class="walls">${wl.map(id=>`<figure class="${w.img===id?'on':''}"><img src="/img/${id}" alt="Wallpaper"><div class="row">${w.img===id?'<button disabled>In use</button>':`<button class="main" data-a="wall" data-img="${id}">Use</button>`}<button data-a="wallrm" data-img="${id}" aria-label="Delete this wallpaper">Delete</button></div></figure>`).join('')}</div>
<div class="row">${photo('wall',0).replace('Add photo','Upload a wallpaper')}${w.img?'<button data-a="wall">Use the built-in art</button>':''}</div>
<h2>Welcome music</h2><p>Original tracks that loop on the TV’s welcome screen and fade out when the game starts.</p>
<div class="chips">${[[1,'Battle theme'],[2,'Zarakai (bass anthem)'],[3,'Foster City vs Jersey City']].map(([n,l])=>`<button data-a="set" data-k="track" data-n="${n}" class="${(TRACKS[S.track]?S.track:1)===n?'on':''}">${l}</button>`).join('')}</div>
<div class="chips"><button data-a="set" data-k="music" data-n="1" class="${S.music!==0?'on':''}">On</button><button data-a="set" data-k="music" data-n="0" class="${S.music===0?'on':''}">Off</button>${[[30,'Quiet'],[60,'Medium'],[90,'Loud']].map(([n,l])=>`<button data-a="set" data-k="vol" data-n="${n}" class="${S.vol===n?'on':''}">${l}</button>`).join('')}</div>
<audio controls preload="none" src="${(TRACKS[S.track]||TRACKS[1]).file}" style="width:100%"></audio><p>The player above is a preview on this phone only.</p>
<h2>Board points</h2><p>What the five rows are worth. Change any single question from its own screen.</p>${opt('step',[10,50,100,200,500],n=>`${n} to ${n*5}`)}
<h2>Question timer</h2><p>Starts on the TV as soon as you open a board question.</p>${opt('auto',[0,15,30,45,60],n=>n?n+' seconds':'Off')}
${pics.length?`<h2>Pictures for tonight</h2><p>Add your own screenshots before the party. Until then, the TV shows an emoji scene instead.</p><div class="memes">${pics.map(q=>`<div>${q.img?`<img src="/img/${q.img}" alt="">`:`<div class="no">${q.v}</div>`}<span><b>${esc(q.a)}</b><br>${esc(q.cat)}</span>${photo(q.id,q.img)}</div>`).join('')}</div>`:''}
<h2>Points for each film</h2>${opt('pts',[50,100,200],n=>n+' a film')}
<h2>Put it on the TV</h2><p>On a laptop, open <b>${esc(location.host)}/tv</b> in Chrome. Then use Chrome’s menu, Cast, and pick your Chromecast. Keep your phone here.</p>
<h2>Start over</h2><div class="row"><button data-a="newgame">${sure==='new'?'Tap again to clear scores and played questions':'New game, same teams'}</button></div>
${S.teams.length?`<div class="chips">${S.teams.map(t=>`<button data-a="rmteam" data-t="${t.id}">Remove ${esc(t.name)}</button>`).join('')}</div>`:''}`}};
let view={c:null,l:'all'};
let hl='',later=0;
function drawHost(){
  if(!$('pin').hidden||!FILMS.length)return;
  $('now').textContent=failed||(ready?'On TV: '+nowText():'Connecting…');$('undo').disabled=!hist.length;
  document.querySelectorAll('#host nav button').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab));
  const f=document.activeElement;
  if(f&&$('hb').contains(f)&&/INPUT|TEXTAREA|SELECT/.test(f.tagName)&&f.type!=='file'&&!drawHost.force){later=1;return}
  drawHost.force=false;later=0;
  const h=HOST[tab]();if(h!==hl){$('hb').innerHTML=hl=h}}
function draw(){if(mode==='tv')drawTv();if(mode==='host')drawHost();if(mode==='play')drawPlay()}

/* ---------- player phone ---------- */
let joined=false,ply=null,pickT='',joining=false,myTry=null;
try{ply=JSON.parse(localStorage.ffplayer||'null')}catch{}
const saveMe=()=>{try{localStorage.ffplayer=JSON.stringify(ply)}catch{}};
async function rejoin(){if(!ply?.pid||!teamOf(ply.team))return draw();try{await api('POST','/api/join',{pid:ply.pid,name:ply.name,team:ply.team})}catch(e){toast(e.message)}draw()}
let pl='';
function drawPlay(){
  const t=ply&&teamOf(ply.team),f=document.activeElement;
  let h;
  if(!ready)h=`<div class="pwait"><h1 class="chrome">Family<br>Faceoff</h1><p>${esc(failed||'Connecting…')}</p></div>`;
  else if(!t||joining){
    if(f&&$('play').contains(f)&&f.tagName==='INPUT')return;
    const full=S.teams.length>=8;
    h=`<form id="joinf" class="pjoin"><h1 class="chrome">Family<br>Faceoff</h1><label for="pname">Your name<input id="pname" maxlength="20" autocomplete="nickname" value="${esc(ply?.name||'')}"></label>
<fieldset><legend>Your team</legend><div class="ptl">${S.teams.map(x=>`<button type="button" data-p="pick" data-t="${x.id}" style="--c:${x.c}" class="${pickT===x.id?'on':''}" aria-pressed="${pickT===x.id}">${esc(x.name)}<small>${(P.players?.[x.id]||[]).length} joined</small></button>`).join('')}
${full?'':`<button type="button" data-p="pick" data-t="new" class="${pickT==='new'?'on':''}" aria-pressed="${pickT==='new'}">+ New team</button>`}</div>
${pickT==='new'?'<label for="pteam">New team name<input id="pteam" maxlength="24"></label>':''}</fieldset>
<button class="pgo">Join the game</button><p id="perr" role="alert"></p></form>`}
  else{
    const b=P.buzz||{list:[]},pos=b.list.findIndex(x=>x.team===t.id),on=S.phase==='clue'&&b.open&&!S.ans&&pos<0,first=b.list[0];
    const msg=S.phase!=='clue'?(S.phase==='board'?'The board is up. Get ready!':'Buzzers open when a board question is on the TV.'):S.ans?'The answer is on the TV.':pos===0?'You buzzed first! Answer now.':pos>0?`${esc(teamOf(first.team)?.name||'')} buzzed first. Your team is number ${pos+1}.`:first?`${esc(first.name)} (${esc(teamOf(first.team)?.name||'')}) buzzed first.`:b.open?'Buzz as soon as you know it!':'Buzzers are closed.';
    h=`<div class="pgame" style="--c:${t.c}"><div class="phead"><span><b>${esc(ply.name)}</b>${esc(t.name)} · ${+t.score} points</span><button data-p="change">Change</button></div>
${S.phase==='clue'&&P.item?`<p class="pq">${esc(P.item.cat)} for ${+P.item.v}</p>`:''}
<button id="buzz" class="${on?'':'off'} ${pos===0?'won':''}" ${on?'':'aria-disabled="true"'}>${pos===0?'First!':pos>0?'#'+(pos+1):'Buzz'}</button>
<p class="pmsg" role="status">${msg}</p>
<div class="pscore">${[...S.teams].sort((a,c)=>c.score-a.score).map(x=>`<div style="--c:${x.c}"><span>${esc(x.name)}</span><b>${+x.score}</b></div>`).join('')}</div></div>`}
  if(h!==pl)$('play').innerHTML=pl=h}
async function pressBuzz(){
  const t=ply&&teamOf(ply.team),b=P.buzz;if(!t||!b||!(S.phase==='clue'&&b.open&&!S.ans)||b.list.some(x=>x.team===t.id))return;
  navigator.vibrate?.(60);$('buzz')?.classList.add('press');
  try{await api('POST','/api/buzz',{pid:ply.pid,seq:b.id})}
  catch(e){if(/join/i.test(e.message)){await rejoin();try{await api('POST','/api/buzz',{pid:ply.pid,seq:b.id})}catch(e2){toast(e2.message)}}else if(!/closed/.test(e.message))toast(e.message)}}
document.addEventListener('pointerdown',e=>{if(mode==='play'&&e.target.closest('#buzz')){e.preventDefault();pressBuzz()}});
document.addEventListener('keydown',e=>{if(mode==='play'&&(e.key===' '||e.key==='Enter')&&document.activeElement?.id==='buzz'){e.preventDefault();pressBuzz()}});
const PA={pick(d){pickT=d.t;const n=$('pname')?.value;if(n!=null)ply={...(ply||{}),name:n};pl='';drawPlay();if(d.t==='new')$('pteam')?.focus()},
  change(){joining=true;pickT=ply?.team||'';pl='';drawPlay()}};
async function joinGame(){
  const name=$('pname').value.trim(),err=$('perr');err.textContent='';
  if(!name)return err.textContent='Enter your name.';
  if(!pickT)return err.textContent='Pick your team.';
  const body={pid:ply?.pid,name};if(pickT==='new'){body.newTeam=$('pteam')?.value.trim();if(!body.newTeam)return err.textContent='Enter a team name.'}else body.team=pickT;
  try{const r=await api('POST','/api/join',body);ply={pid:r.pid,name,team:r.team};saveMe();joining=false;pickT='';$('pname').blur();pl='';drawPlay()}
  catch(e){err.textContent=e.message}}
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
      const k=Math.min(1,1920/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');
      c.width=im.naturalWidth*k;c.height=im.naturalHeight*k;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);
      URL.revokeObjectURL(u);b=await new Promise(r=>c.toBlob(r,'image/jpeg',.87))}
    const img=newId();await putImg(img,b);await keep(img,b);
    if(id==='wall'){const l=(E.wall?.imgs||'').split(',').filter(Boolean);await saveEdit('wall',{img,imgs:[img,...l].slice(0,12).join(',')});return toast('Wallpaper is on the TV')}
    if(edit?.id===id){edit.img=img;force();toast('Photo ready. Tap Save to keep it.')}else{await saveEdit(id,{img});toast('Photo added')}}
  catch(e){toast('Photo not added: '+(e.message||'try a JPG or PNG'))}}

/* A delete or reset needs a second tap within four seconds. */
function twice(k){if(sure===k){sure=false;return true}sure=k;force();setTimeout(()=>{if(sure===k){sure=false;draw()}},4000);return false}
async function drop(id){
  const gone=k=>k===id||k.startsWith(id+'-');
  E=Object.fromEntries(Object.entries(E).filter(([k])=>!gone(k)));S=clone(S);hist=[];
  delete S.picks[id];for(const c in S.picks)S.picks[c]=S.picks[c].filter(q=>!gone(q));
  if(S.q&&gone(S.q)){S.q=null;if(S.phase==='clue')S.phase='board'}
  if(S.cols.includes(id))S.cols=S.cols.map(c=>c===id?allCats().find(x=>!S.cols.includes(x)):c);
  force();try{await api('POST','/api/edit',{id,data:null});backup()}catch(e){toast('That was not deleted: '+e.message)}}

const A={
undo(){if(!hist.length)return;S=hist.pop();force();push()},
phase:d=>act(s=>{s.phase=d.p;s.timer=null;s.ans=false}),
film:d=>act(s=>{s.phase='emoji';s.e=+d.i;s.ans=s.hint=false;s.timer=null}),
next:()=>act(s=>{s.used['e'+s.e]=1;s.e++;s.ans=s.hint=false;s.timer=null}),
prev:()=>act(s=>{s.e--;s.ans=s.hint=false;s.timer=null}),
hint:()=>act(s=>{s.hint=!s.hint}),
ans:()=>act(s=>{s.ans=!s.ans;s.timer=null;if(s.ans)s.used[s.phase==='clue'?s.q:'e'+s.e]=1}),
open:d=>act(s=>{s.phase='clue';s.q=d.id;s.used[d.id]=1;s.ans=false;s.timer=s.auto?{id:uid(),dur:s.auto,end:Date.now()+s.auto*1000}:null}),
turn:d=>act(s=>{s.turn=s.turn===d.t?null:d.t}),
timer:d=>act(s=>{s.timer={id:uid(),dur:+d.n,end:Date.now()+d.n*1000}}),
stop:()=>act(s=>{s.timer=null}),
pts:d=>act(s=>{s.pts=+d.n}),
adj:d=>act(s=>{const t=s.teams.find(x=>x.id===d.t);if(t)t.score+=+d.v}),
set:d=>act(s=>{s[d.k]=+d.n}),
bznext:()=>api('POST','/api/buzz/next').catch(e=>toast(e.message)),
bzreset:()=>api('POST','/api/buzz/reset',{open:true}).catch(e=>toast(e.message)),
rmplayer:d=>api('POST','/api/players/remove',{team:d.t,name:d.n}).catch(e=>toast(e.message)),
wall:d=>saveEdit('wall',{img:d.img||''}),
wallrm(d){const w=E.wall||{},l=(w.imgs||'').split(',').filter(x=>x&&x!==d.img);saveEdit('wall',{imgs:l.join(','),img:w.img===d.img?'':w.img||''})},
mark:d=>{if(+d.v<0&&Bz.list[0]?.team===d.t&&!(S.marks[d.id]?.[d.t]<0))api('POST','/api/buzz/next').catch(e=>toast(e.message));const inp=document.querySelector(`[data-cp="${d.id}"]`),k=Math.abs(parseInt(inp?.value,10));
  if(inp&&k>=0)cp[d.id]=k;const amt=Number.isFinite(k)?k:(cp[d.id]??(d.id[0]==='e'?S.pts:cell(d.id).v));
  act(s=>{const t=s.teams.find(x=>x.id===d.t);if(!t)return;const m=s.marks[d.id]=s.marks[d.id]||{},o=m[d.t]||0,v=Math.sign(+d.v)*amt,n=Math.sign(o)===Math.sign(v)?0:v;
    t.score+=n-o;n?m[d.t]=n:delete m[d.t];if(n)s.sfx={id:uid(),k:n>0?'y':'n'};if(n>0&&s.phase==='clue')s.turn=d.t})},
rmteam:d=>act(s=>{s.teams=s.teams.filter(t=>t.id!==d.t);if(s.turn===d.t)s.turn=null}),
newgame(){if(!twice('new'))return;act(s=>{const{pts,cols,picks}=s;Object.assign(s,fresh(s.teams.map(t=>({...t,score:0}))),{pts,cols,picks})});toast('New game ready')},
see(d){view={c:d.c||null,l:'all'};edit=null;force();scrollTo(0,0)},
filter(d){view.l=d.l;draw()},
toggle(d){const c=catOf(d.id),p=picksOf(c);if(!p.includes(d.id)&&p.length>=5)return toast('Five are already picked. Remove one first.');
  act(s=>{s.picks[c]=p.includes(d.id)?p.filter(x=>x!==d.id):[...p,d.id]})},
up:d=>{const c=catOf(d.id),p=[...picksOf(c)],i=p.indexOf(d.id);if(i<1)return;[p[i-1],p[i]]=[p[i],p[i-1]];act(s=>{s.picks[c]=p})},
clear:()=>act(s=>{s.picks[view.c]=[]}),
auto(){const c=view.c,mix=a=>a.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]),q=mix(qids(c).map(cell)).sort((a,b)=>!!S.used[a.id]-!!S.used[b.id]);
  if(!q.length)return toast('Add some questions first.');
  const out=[];for(const[l,n]of[['E',2],['M',2],['H',1]])out.push(...q.filter(x=>x.l===l).slice(0,n));
  for(const x of q)if(out.length<5&&!out.includes(x))out.push(x);
  out.sort((a,b)=>'EMH'.indexOf(a.l)-'EMH'.indexOf(b.l));act(s=>{s.picks[c]=out.map(x=>x.id)})},
addq(){edit={id:view.c+'-x'+uid(),isNew:true,own:true,l:view.l==='all'?'M':view.l,img:'',d:{q:'',a:''}};draw();$('form')?.scrollIntoView({block:'center'})},
lvl(d){edit.l=d.l;force()},
noimg(){edit.img='';force()},
editq(d){const id=d.id;if(!ready)return toast('Still connecting, one moment.');
  if(id.includes('-')){const q=cell(id);edit={id,own:q.own,l:q.l,img:q.img,d:{q:q.q,a:q.a}}}
  else if(/^e\d+$/.test(id)){const f=film(+id.slice(1));edit={id,d:{emo:f.emo,a:f.a,h:f.h}}}
  else edit={id,d:{name:cat(id)}};
  draw();$('form')?.scrollIntoView({block:'center'})},
async saveq(){const{id,d,isNew}=edit,isQ=id.includes('-'),o=isQ?cell(id):/^e\d+$/.test(id)?film(+id.slice(1)):{name:cat(id)};
  if(isNew&&(!d.a.trim()||!(d.q.trim()||edit.img)))return toast('Add an answer, and a question or a photo.');
  const ch={};for(const k in d)if(isNew||d[k].trim()!==o[k])ch[k]=d[k].trim();
  if(isQ){if(isNew||edit.l!==o.l)ch.l=edit.l;if(edit.img!==o.img)ch.img=edit.img}
  if(/^c_/.test(id)&&!isQ&&ch.name==='')return toast('Give the category a name.');
  edit=null;if(Object.keys(ch).length)await saveEdit(id,ch);else force();
  if(isNew&&E[id]&&picksOf(catOf(id)).length<5)A.toggle({id})},
delq(){const id=edit.id;if(!twice(id))return;edit=null;drop(id)},
delcat(d){if(!twice(d.id))return;edit=null;view.c=null;drop(d.id)},
cancel(){edit=null;force()},
resetq(){const{id,d}=edit;edit=null;saveEdit(id,{...Object.fromEntries(Object.keys(d).map(k=>[k,''])),l:''})},
rmimg:d=>saveEdit(d.id,{img:''})};

document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.p&&mode==='play')return PA[d.p]?.(d);
  if(d.go){if(d.go==='tv')loud();history.pushState(null,'','/'+d.go);route()}
  else if(d.tab){tab=d.tab;edit=null;force();scrollTo(0,0)}
  else if(b.id==='fs')loud();
  else if(d.a){if(['film','open','phase','undo','next','prev'].includes(d.a))edit=null;A[d.a](d)}});
document.addEventListener('input',e=>{const k=e.target.dataset?.d;if(k&&edit)edit.d[k]=e.target.value});
document.addEventListener('change',e=>{const t=e.target,d=t.dataset;
  if(d.set){const n=parseInt(t.value,10),max={step:100000,auto:600,pts:100000}[d.set];if(Number.isFinite(n)&&n>=0&&n<=max&&(n>0||d.set==='auto'))A.set({k:d.set,n});else{toast('Enter a number from '+(d.set==='auto'?0:1)+' to '+max+'.');t.value=S[d.set]}return}
  if(d.cp){const n=parseInt(t.value,10);if(Number.isFinite(n)&&n>=0){cp[d.cp]=n;later=1}else t.value=cp[d.cp]??''}
  if(d.up&&t.files[0])upload(t.files[0],d.up);
  if(d.col){const i=+d.col,n=t.value;t.blur();return act(s=>{const j=s.cols.indexOf(n);if(j>=0)s.cols[j]=s.cols[i];s.cols[i]=n})}
  if(d.name&&t.value.trim())act(s=>{const x=s.teams.find(x=>x.id===d.name);if(x)x.name=t.value.trim()});
  if(d.score){const n=parseInt(t.value.replace('−','-'),10);if(Number.isFinite(n))act(s=>{const x=s.teams.find(x=>x.id===d.score);if(x)x.score=n});else later=1}});
document.addEventListener('submit',e=>{e.preventDefault();const i=$('newteam'),v=i?.value.trim();if(e.target.id==='pinf')return login();
  if(e.target.id==='joinf')return joinGame();
  if(e.target.id==='catf'){const n=$('newcat').value.trim();if(!n)return;if(!ready)return toast('Still connecting, one moment.');
    const id='c_'+uid();$('newcat').value='';view={c:id,l:'all'};return saveEdit(id,{name:n})}
  if(!v||!ready)return ready||toast('Still connecting, one moment.');
  i.value='';act(s=>{const c=COLORS.find(c=>!s.teams.some(t=>t.c===c))||COLORS[0];s.teams.push({id:uid(),name:v,score:0,c})});force();$('newteam')?.focus()});
/* Battle theme on the welcome screen: an original track (music/compose.py), looped with no gap. */
const TRACKS={1:{file:'/music.mp3',loop:51.2},2:{file:'/music2.mp3',loop:60},3:{file:'/music3.mp3',loop:96}},mus={buf:{},load:{}};
function music(){
  if(mode!=='tv'||!ac)return;
  const k=TRACKS[S.track]?S.track:1,tr=TRACKS[k],want=S.phase==='lobby'&&S.music!==0,vol=(S.vol??60)/100*.7;
  if(mus.src&&(!want||mus.k!==k)){const{src:s,g}=mus;mus.src=null;g.gain.setTargetAtTime(0,ac.currentTime,.4);setTimeout(()=>{try{s.stop()}catch{}g.disconnect()},2500)}
  if(want){
    const buf=mus.buf[k];
    if(!buf){mus.load[k]||=fetch(tr.file).then(r=>r.arrayBuffer()).then(b=>ac.decodeAudioData(b)).then(b=>{mus.buf[k]=b;music()}).catch(()=>{mus.load[k]=null});return}
    if(!mus.src){const g=ac.createGain(),s=ac.createBufferSource();g.gain.value=0;g.connect(ac.destination);s.buffer=buf;s.loop=true;s.loopEnd=Math.min(buf.duration,tr.loop);s.connect(g);s.start();mus.src=s;mus.g=g;mus.k=k}
    mus.g.gain.setTargetAtTime(vol,ac.currentTime,.5)}
}
function loud(){try{ac=ac||new (window.AudioContext||webkitAudioContext)();ac.resume();music()}catch{}document.documentElement.requestFullscreen?.().catch(()=>{});$('fs').hidden=true}
document.addEventListener('fullscreenchange',()=>{$('fs').hidden=!!document.fullscreenElement});


async function api(method,url,body){
  const raw=body instanceof Blob;let r;
  try{r=await fetch(url,{method,headers:{'content-type':raw?body.type:'application/json'},body:body==null?undefined:raw?body:JSON.stringify(body)})}
  catch{throw Error('no connection')}
  if(r.status===401&&mode==='host'&&url!=='/api/login'){ready=false;askPin();throw Error('enter the host PIN again')}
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
  if(!o?.S||!o.E)return false;
  for(const k in o.E){const e=o.E[k],ok=async id=>{const b=await idb('readonly',s=>s.get(id)).catch(()=>null);if(b)await putImg(id,b).catch(()=>{});return!!b};
    if(e.imgs){const l=[];for(const id of e.imgs.split(','))if(await ok(id))l.push(id);e.imgs=l.join(',');if(!l.includes(e.img))delete e.img}
    else if(e.img&&!await ok(e.img))delete e.img}
  await api('POST','/api/restore',o);toast('Game restored from this phone');return true}

let es=null,redo=0,slow=0;
function note(m){failed=m;$('note').textContent=m;$('note').hidden=!m;draw()}
function connect(){
  es?.close();clearTimeout(redo);ready=false;clearTimeout(slow);joined=false;
  if(mode==='home')return;
  const me=mode;slow=setTimeout(()=>note('Waking up the server. This can take a minute.'),4000);
  es=new EventSource('/api/stream/'+me);
  es.onmessage=async e=>{
    const m=JSON.parse(e.data);clearTimeout(slow);
    if(me==='tv'||me==='play'){P=m;S={...fresh(),...m.S};const first=!ready;ready=true;note('');if(me==='tv')for(const i of m.imgs)new Image().src='/img/'+i;else if(!joined&&ply?.pid&&teamOf(ply.team)){joined=true;rejoin()}return}
    if(m.BANK)({FILMS,BANK}=m);$('pin').hidden=true;Bz=m.B||Bz;roster=m.players||{};
    if(m.rev===0&&!ready)try{if(await restore())return}catch{redo=setTimeout(connect,2500);return note('Could not restore the game yet. Retrying…')}
    const first=!ready;ready=true;E=m.E;if(!busy)S={...fresh(),...m.S};if(m.rev)backup();first||failed?note(''):draw()};
  es.onerror=()=>{ready=false;joined=false;if(es.readyState!==2)return note('Connection lost. Reconnecting…')
    redo=setTimeout(async()=>{if(mode==='host'&&await fetch('/api/me').then(r=>r.status===401,()=>false))return askPin();if(mode===me)connect()},2500)}}
function askPin(){es?.close();clearTimeout(slow);ready=false;$('pin').hidden=false;$('hb').innerHTML=hl='';$('now').textContent='Host sign-in';$('pinv').focus()}
async function login(){const b=$('pinb');b.disabled=true;$('pine').textContent='';
  try{await api('POST','/api/login',{pin:$('pinv').value.trim()});$('pinv').value='';$('pin').hidden=true;connect()}
  catch(e){$('pine').textContent=e.message}b.disabled=false}
async function route(){const h=location.pathname.slice(1);mode=['tv','host','play'].includes(h)?h:'home';for(const m of['home','tv','host','play'])$(m).hidden=m!==mode;
  last=hl='';P={S:{},board:[],imgs:[],step:100};art.style.display='';(mode==='tv'?$('tv'):$('home')).prepend(art);
  if(mode==='host'){$('now').textContent='Connecting…';const st=await fetch('/api/me').then(r=>r.status,()=>0);if(st===401)return askPin()}
  connect();if(mode==='tv'||mode==='play')draw()}
addEventListener('popstate',route);
setInterval(()=>mode!=='home'&&fetch('/api/ping').catch(()=>{}),240000); // keeps a free server awake during the game
route();
}
