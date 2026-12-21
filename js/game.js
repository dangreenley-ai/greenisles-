/* Ashvale: pathfinding, actions, game tick, UI panels, input and minimap
   Plain script (no modules). Files load in order from index.html and share top-level names. */
/* ---------- pathfinding ---------- */
const DIRS=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
function bfs(si,sj){const dist=new Int16Array(W*H).fill(-1),prev=new Int32Array(W*H).fill(-1);const s=ix(si,sj),q=[s];dist[s]=0;
 for(let h=0;h<q.length;h++){const c=q[h],ci=c%W,cj=(c/W)|0;
  for(const [a,b] of DIRS){const ni=ci+a,nj=cj+b;if(!inb(ni,nj))continue;const n=ix(ni,nj);if(dist[n]>=0||blk[n])continue;if(a&&b&&(blk[ix(ci+a,cj)]||blk[ix(ci,cj+b)]))continue;dist[n]=dist[c]+1;prev[n]=c;q.push(n)}}
 return {dist,prev}}
function trace(prev,g){const p=[];let c=g;while(prev[c]>=0){p.push(c);c=prev[c]}return p.reverse()}
// where to stand to chop up a felled trunk: beside it, part way along, facing it
function trunkSpot(o,dist){const sx=Math.sin(o.dir),sz=Math.cos(o.dir),cx=o.i+.5,cz=o.j+.5,c0=ix(o.i,o.j),tm=trunkMid(o),te=2*tm-FALL_SLIDE;let best=null;
 for(let j=o.j-3;j<=o.j+3;j++)for(let i=o.i-3;i<=o.i+3;i++){if(!inb(i,j))continue;const g=ix(i,j);if(g===c0||blk[g]||dist[g]<0)continue;
  const dx=i+.5-cx,dz=j+.5-cz,along=dx*sx+dz*sz,side=dx*sz-dz*sx;           // position relative to the trunk's line
  if(along<-.2||along>te+.6||Math.abs(side)<.55||Math.abs(side)>1.6)continue;
  const sc=dist[g]*.4+Math.abs(along-tm)*5+Math.abs(Math.abs(side)-1)*3;
  if(!best||sc<best.sc){const t=Math.max(FALL_SLIDE+.1,Math.min(te,along)),px=cx+sx*t,pz=cz+sz*t;best={g,sc,face:Math.atan2(px-(i+.5),pz-(j+.5))}}}
 return best}
function goTrunk(o){const {dist,prev}=bfs(P.i,P.j),sp=trunkSpot(o,dist);if(!sp)return false;P.action=null;P.anim='idle';
 P.path=trace(prev,sp.g);if(!P.path.length)P.path=[sp.g];P.pending={o,opt:'Chop up',face:sp.face};setAct(`Chop up <b>${esc(o.n)}</b>`);marker(sp.g%W+.5,((sp.g/W)|0)+.5,true);return true}
function goals(o){return [[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>[o.i+a,o.j+b]).filter(([i,j])=>inb(i,j)&&!blk[ix(i,j)]).map(([i,j])=>ix(i,j))}

/* ---------- helpers ---------- */
const now=()=>performance.now()/1000;
const L=k=>lvl(S.xp[k]);
function invCount(){return S.inv.filter(Boolean).length}
// stackable items (arrows, feathers, shafts...) share one slot, with the count in S.qty
const isStack=id=>!!(ITEMS[id]&&ITEMS[id].stack);
function qty(k){return isStack(S.inv[k])?Math.max(1,S.qty[k]||1):1}
function invN(id){let n=0;S.inv.forEach((v,k)=>{if(v===id)n+=qty(k)});return n}
function addItem(id,n=1){if(isStack(id)){let k=S.inv.indexOf(id);if(k<0){k=S.inv.indexOf(null);if(k<0)return false;S.inv[k]=id;S.qty[k]=0}S.qty[k]=(S.qty[k]||0)+n;dirty();return true}
 let got=0;for(;got<n;got++){const k=S.inv.indexOf(null);if(k<0)break;S.inv[k]=id}dirty();return got>0}
function take(id,n=1){for(let k=0;k<28&&n>0;k++){if(S.inv[k]!==id)continue;if(isStack(id)){const t=Math.min(n,qty(k));S.qty[k]=qty(k)-t;n-=t;if(S.qty[k]<=0)S.inv[k]=null}else{S.inv[k]=null;n--}}}
function full(){return S.inv.indexOf(null)<0}
let dirtyF=false;function dirty(){dirtyF=true;renderInv()}
function chat(t,c){const p=document.createElement('p');p.textContent=t;if(c)p.className=c;const ch=$('chat');ch.appendChild(p);while(ch.children.length>6)ch.removeChild(ch.firstChild)}
function setAct(h){$('act').innerHTML=h}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function roll(lo,hi,l,m){return Math.random()<Math.min(.97,(lo+(hi-lo)*(l-1)/98)*(m||1))}

/* ---------- sound ---------- */
let AC=null;
function tone(type,f1,f2,vol,dur,del){const t=AC.currentTime+(del||0),o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f1,t);o.frequency.exponentialRampToValueAtTime(f2,t+dur);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+dur+.02)}
function sfx(k){if(!S.snd||!AC)return;try{
 if(k==='chop')tone('square',160,60,.05,.09);
 else if(k==='mine'){tone('triangle',1500,900,.07,.12);tone('triangle',2100,1400,.03,.08,.02)}
 else if(k==='splash')tone('sine',600,180,.06,.22);
 else if(k==='whittle')tone('sawtooth',900,500,.02,.12);
 else if(k==='string')tone('triangle',520,700,.05,.14);
 else if(k==='smith'){tone('square',1800,1700,.05,.06);tone('triangle',2600,2400,.04,.18,.01)}
 else if(k==='fall'){tone('sawtooth',90,40,.09,.45);tone('triangle',180,60,.06,.3,.05)}
 else if(k==='get')tone('triangle',660,990,.05,.12);
 else if(k==='coin'){tone('square',988,988,.03,.06);tone('square',1319,1319,.03,.12,.06)}
 else if(k==='fire')tone('sawtooth',120,50,.04,.35);
 else if(k==='burn')tone('sawtooth',220,70,.05,.3);
 else if(k==='lvl')[523,659,784,1047].forEach((f,i)=>tone('square',f,f*1.001,.05,i===3?.45:.16,i*.14));
}catch(e){}}

/* ---------- icons ---------- */
function icon(id){const d=ITEMS[id];if(!d)return'';
 if(d.k==='log')return `<svg viewBox="0 0 32 32"><g transform="rotate(-20 16 16)"><rect x="3" y="11" width="22" height="10" rx="4" fill="${d.c}" stroke="#000" stroke-width="1.4"/><ellipse cx="25" cy="16" rx="3.6" ry="5" fill="${d.c2}" stroke="#000" stroke-width="1.4"/><circle cx="25" cy="16" r="1.6" fill="none" stroke="#000" stroke-opacity=".4"/><path d="M7 14h11M9 18h12" stroke="#000" stroke-opacity=".3"/></g></svg>`;
 if(d.k==='ore')return `<svg viewBox="0 0 32 32"><path d="M5 20 9 9l9-3 9 6 1 10-8 5H10z" fill="${id==='coal'?'#2a2a2a':'#77736b'}" stroke="#000" stroke-width="1.4"/><path d="M11 12l4 2-2 4zM19 11l4 3-3 2zM15 20l5 1-3 3zM9 18l3 1-2 3z" fill="${d.c}"/></svg>`;
 if(d.k==='lob')return `<svg viewBox="0 0 32 32"><ellipse cx="16" cy="18" rx="5" ry="8" fill="${d.c}" stroke="#000" stroke-width="1.3"/><path d="M11 12 6 5l4 1 3 5M21 12l5-7-4 1-3 5M13 26l3 3 3-3" fill="${d.c}" stroke="#000" stroke-width="1.2"/><path d="M12 17h8M12 21h8" stroke="#000" stroke-opacity=".35"/></svg>`;
 if(d.k==='bar')return `<svg viewBox="0 0 32 32"><path d="M4 22 9 12h14l5 10z" fill="${d.c}" stroke="#000" stroke-width="1.4" stroke-linejoin="round"/><path d="M9 12l2 4h10l2-4M11 16 8 22M21 16l3 6" fill="none" stroke="#000" stroke-opacity=".35"/><path d="M11 14h6" stroke="#fff" stroke-opacity=".5"/></svg>`;
 if(d.k==='gear')return gearIcon(d.g,d.c);
 const S2='stroke="#000" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"';
 if(d.k==='shaft')return `<svg viewBox="0 0 32 32"><path d="M6 26 26 6M9 27 27 9M5 23 23 5" stroke="${d.c}" stroke-width="2.4" stroke-linecap="round"/><path d="M6 26 26 6M9 27 27 9M5 23 23 5" stroke="#000" stroke-opacity=".35" stroke-width=".8"/></svg>`;
 if(d.k==='feather')return `<svg viewBox="0 0 32 32"><path d="M7 27C9 15 15 7 26 5c-1 11-8 18-19 22z" fill="${d.c}" ${S2}/><path d="M7 27 22 9" stroke="#8a8070"/></svg>`;
 if(d.k==='headless'||d.k==='arrows'){const tip=d.k==='arrows'?`<path d="M25 4l3 3-4 1z" fill="${d.c}" ${S2}/>`:'';return `<svg viewBox="0 0 32 32"><path d="M6 26 25 7M9 27 27 10" stroke="#c8a070" stroke-width="2.2" stroke-linecap="round"/><path d="M4 24l4-1-1 4zM7 25l4-1-1 4" fill="#f0ece0" ${S2}/>${tip}${d.k==='arrows'?`<path d="M27 8l3 3-4 1z" fill="${d.c}" ${S2}/>`:''}</svg>`}
 if(d.k==='tips')return `<svg viewBox="0 0 32 32"><path d="M8 20l5-8 3 9zM16 14l6-8 2 10zM13 26l6-6 2 7z" fill="${d.c}" ${S2}/></svg>`;
 if(d.k==='string')return `<svg viewBox="0 0 32 32"><ellipse cx="16" cy="16" rx="10" ry="8" fill="none" stroke="#000" stroke-width="3.2"/><ellipse cx="16" cy="16" rx="10" ry="8" fill="none" stroke="${d.c}" stroke-width="1.8"/><path d="M8 20q-3 4-1 8" fill="none" stroke="${d.c}" stroke-width="1.6"/></svg>`;
 if(d.k==='bow')return `<svg viewBox="0 0 32 32"><path d="M8 4q20 12 0 24" fill="none" stroke="#000" stroke-width="4" stroke-linecap="round"/><path d="M8 4q20 12 0 24" fill="none" stroke="${d.c}" stroke-width="2.4" stroke-linecap="round"/>${d.strung?'<path d="M8 4v24" stroke="#e8e0c8" stroke-width="1.2"/>':''}</svg>`;
 return `<svg viewBox="0 0 32 32"><path d="M4 16C9 9 19 9 24 16 19 23 9 23 4 16ZM24 16l5-5v10z" fill="${d.c}" stroke="#000" stroke-width="1.4" stroke-linejoin="round"/><circle cx="9" cy="15" r="1.4" fill="#000"/><path d="M14 12q2 4 0 8" fill="none" stroke="#000" stroke-opacity=".3"/></svg>`}
function gearIcon(g,c){const W='stroke="#000" stroke-width="1.3" stroke-linejoin="round"',H='#6a4520';
 if(g==='dagger')return `<svg viewBox="0 0 32 32"><path d="M17 4l3 3-9 13-2-2z" fill="${c}" ${W}/><path d="M7 17l8 8" stroke="#000" stroke-width="3"/><path d="M6 24l3 3" stroke="${H}" stroke-width="3" stroke-linecap="round"/></svg>`;
 if(g==='sword')return `<svg viewBox="0 0 32 32"><path d="M26 3l3 3-16 16-3-3z" fill="${c}" ${W}/><path d="M7 16l9 9" stroke="#000" stroke-width="3"/><path d="M5 25l3 3" stroke="${H}" stroke-width="3" stroke-linecap="round"/></svg>`;
 if(g==='axe')return `<svg viewBox="0 0 32 32"><path d="M9 28 21 8" stroke="${H}" stroke-width="3" stroke-linecap="round"/><path d="M17 6c4-2 9 0 10 4l-7 3z" fill="${c}" ${W}/></svg>`;
 if(g==='pickaxe')return `<svg viewBox="0 0 32 32"><path d="M10 28 21 10" stroke="${H}" stroke-width="3" stroke-linecap="round"/><path d="M6 10q12-8 22 4l-3 1Q17 8 8 12z" fill="${c}" ${W}/></svg>`;
 if(g==='shield')return `<svg viewBox="0 0 32 32"><path d="M6 6h20v12q0 7-10 11Q6 25 6 18z" fill="${c}" ${W}/><path d="M16 7v21M7 14h18" stroke="#000" stroke-opacity=".3"/></svg>`;
 return `<svg viewBox="0 0 32 32"><path d="M10 4l6 3 6-3 6 5-3 4v15H7V13L4 9z" fill="${c}" ${W}/><path d="M16 7v21M10 16h12" stroke="#000" stroke-opacity=".3"/></svg>`}
const SKI={
 fletch:'<svg viewBox="0 0 32 32"><path d="M8 4q20 12 0 24" fill="none" stroke="#000" stroke-width="4"/><path d="M8 4q20 12 0 24" fill="none" stroke="#b08850" stroke-width="2.4"/><path d="M8 4v24" stroke="#e8e0c8"/><path d="M4 16h22" stroke="#6a4520" stroke-width="2"/><path d="M26 13l4 3-4 3z" fill="#9a9aa2" stroke="#000"/></svg>',
 smith:'<svg viewBox="0 0 32 32"><path d="M4 14h20q0 5-6 6v4h4v3H8v-3h4v-4q-6-1-8-6z" fill="#55575b" stroke="#000"/><path d="M24 14h5q-1 3-5 3" fill="#55575b" stroke="#000"/><path d="M20 3l6 6" stroke="#6a4520" stroke-width="2.4" stroke-linecap="round"/><rect x="13" y="2" width="9" height="5" rx="1" transform="rotate(45 17 4)" fill="#8a8a92" stroke="#000"/></svg>',
 wc:'<svg viewBox="0 0 32 32"><path d="M9 28 21 8" stroke="#6a4520" stroke-width="3" stroke-linecap="round"/><path d="M17 6c4-2 9 0 10 4l-7 3z" fill="#b0b0b8" stroke="#000"/></svg>',
 fm:'<svg viewBox="0 0 32 32"><path d="M16 4c2 6 9 9 7 17a7 7 0 0 1-14 0c0-5 4-6 4-11 2 2 2 4 3 5 1-4 0-7 0-11z" fill="#ff7a1a" stroke="#000"/><path d="M16 16c1 3 4 4 3 8a3 3 0 0 1-6 0c0-2 2-3 3-8z" fill="#ffd23a"/></svg>',
 fish:'<svg viewBox="0 0 32 32"><path d="M3 16C8 8 19 8 24 16 19 24 8 24 3 16ZM24 16l6-6v12z" fill="#5a9ad8" stroke="#000" stroke-linejoin="round"/><circle cx="9" cy="15" r="1.6"/></svg>',
 cook:'<svg viewBox="0 0 32 32"><path d="M5 14h20a10 9 0 0 1-20 0z" fill="#6a6a70" stroke="#000"/><path d="M25 15h5" stroke="#000" stroke-width="2.5" stroke-linecap="round"/><path d="M11 10q-2-3 0-6M16 10q-2-3 0-6M21 10q-2-3 0-6" stroke="#dcdcdc" fill="none"/></svg>',
 mine:'<svg viewBox="0 0 32 32"><path d="M10 28 21 10" stroke="#6a4520" stroke-width="3" stroke-linecap="round"/><path d="M6 10q12-8 22 4l-3 1Q17 8 8 12z" fill="#9a9aa2" stroke="#000"/></svg>'};

/* ---------- UI rendering ---------- */
let mode=null,wmode=1,smode=1;
function renderInv(){
 const t=S.tools,bt=[`<b>${TIER[t.axe]} axe</b>`,`<b>${TIER[t.pick]} pickaxe</b>`,'<b>Net</b>','<b>Tinderbox</b>','<b>Knife</b>'];if(t.rod)bt.push('<b>Fly rod</b>');if(t.pot)bt.push('<b>Lobster pot</b>');
 $('belt').innerHTML='Tool belt: '+bt.join(' · ');
 $('inv').innerHTML=S.inv.map((id,k)=>`<button class="slot" data-s="${k}" aria-label="${id?esc(ITEMS[id].n):'Empty slot'}">${id?icon(id):''}${id&&isStack(id)?`<span class="cnt">${qty(k)}</span>`:''}</button>`).join('');
 $('cn').textContent=S.coins.toLocaleString();
 if(mode==='bank')renderBank();if(mode==='shop')renderShop();if(mode==='fshop')renderFShop();if(mode==='fletch')renderFletch();if(mode==='travel')renderTravel();if(mode==='smelt')renderSmelt();if(mode==='smith')renderSmith()}
function renderSkills(){let tot=0,txp=0;
 $('skl').innerHTML=SK.map(([k,n])=>{const x=S.xp[k],l=lvl(x);tot+=l;txp+=x;const a=XPT[l],b=XPT[l+1]||x,pc=l>=99?100:Math.floor((x-a)/(b-a)*100);
  return `<div class="sk">${SKI[k]}<span>${n}</span><span class="lv">${l}</span><div class="bar"><i style="width:${pc}%"></i></div><small>${Math.floor(x).toLocaleString()} xp${l<99?' · '+(b-Math.floor(x)).toLocaleString()+' to go':''}</small></div>`}).join('');
 $('tot').innerHTML=`<span>Total level <b>${tot}</b></span><span>Total XP <b>${Math.floor(txp).toLocaleString()}</b></span>`}
function renderSet(){document.querySelectorAll('[data-rate]').forEach(b=>b.classList.toggle('on',+b.dataset.rate===S.rate));$('snd').textContent='Sound: '+(S.snd?'on':'off');$('dn').textContent='Day & night: '+(S.dn?'on':'off');
 if(typeof clockText==='function')$('clock').textContent=S.dn?'Time in Ashvale: '+clockText():'Always midday'}

let tab='inv';
function showTab(t){if(t===tab&&!$('panel').hidden&&!mode){$('panel').hidden=true}else{$('panel').hidden=false;tab=t}
 document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===tab&&!$('panel').hidden));
 ['inv','skl','set'].forEach(k=>$('t-'+k).hidden=k!==tab);if(tab==='skl')renderSkills();if(tab==='set')renderSet();layout()}
document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>showTab(b.dataset.t));
document.querySelectorAll('[data-rate]').forEach(b=>b.onclick=()=>{S.rate=+b.dataset.rate;dirtyF=true;renderSet();chat('XP rate set to ×'+S.rate+'.','g')});
$('snd').onclick=()=>{S.snd=!S.snd;dirtyF=true;renderSet()};
$('dn').onclick=()=>{S.dn=!S.dn;dirtyF=true;renderSet()};
let rstArm=0;$('rst').onclick=()=>{if(now()-rstArm<4){try{localStorage.removeItem(KEY)}catch(e){}Object.assign(S,JSON.parse(DEF));S.inv=Array(28).fill(null);S.qty=Array(28).fill(0);P.path=[];cancelAction();P.i=SPAWN[0];P.j=SPAWN[1];P.x=P.i+.5;P.z=P.j+.5;dirty();renderSkills();renderSet();chat('Progress reset. Welcome back to Ashvale.','g');$('rst').textContent='Reset progress';rstArm=0}else{rstArm=now();$('rst').textContent='Tap again to confirm'}};

/* modal */
const MODAL_OF={bank:'bank',shop:'shop',furnace:'smelt',anvil:'smith',fshop:'fshop',sign:'travel'};let modalO=null;
function openModal(m){mode=m;$('modal').hidden=false;$('panel').hidden=false;tab='inv';showTab('inv');$('panel').hidden=false;renderInv();layout()}
function closeModal(){if(!mode)return;mode=null;$('modal').hidden=true}
$('mx').onclick=closeModal;
function renderBank(){$('mt').textContent='Bank of Ashvale';
 const ids=ORDER.filter(k=>S.bank[k]>0);
 $('mb').innerHTML=`<div class="row"><button class="btn" id="dep">Deposit pack</button><span style="flex:0 0 auto;font-size:13px;color:var(--dim)">Withdraw</span>${[1,5,'All'].map(v=>`<button class="btn${wmode===v?' on':''}" data-w="${v}">${v}</button>`).join('')}</div>
 <p class="note">Tap an item in your pack to deposit all of that kind.</p>
 <div class="bank">${ids.length?ids.map(k=>`<button class="slot" data-b="${k}" aria-label="${esc(ITEMS[k].n)}">${icon(k)}<span class="cnt">${S.bank[k]>=1e5?Math.floor(S.bank[k]/1e3)+'K':S.bank[k]}</span></button>`).join(''):'<p class="note">Your bank is empty.</p>'}</div>`;
 $('dep').onclick=()=>{let n=0;S.inv.forEach((id,k)=>{if(id){S.bank[id]=(S.bank[id]||0)+qty(k);S.inv[k]=null;n++}});if(n)sfx('get');dirty()};
 $('mb').querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{wmode=b.dataset.w==='All'?'All':+b.dataset.w;renderBank()});
 $('mb').querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>{const id=b.dataset.b;let n=wmode==='All'?1e9:wmode,c=0;if(isStack(id)){const m=Math.min(n,S.bank[id]);if(addItem(id,m)){S.bank[id]-=m;c=m}}else while(n-->0&&S.bank[id]>0&&!full()){S.inv[S.inv.indexOf(null)]=id;S.bank[id]--;c++}if(!S.bank[id])delete S.bank[id];if(!c&&full())chat("You don't have enough inventory space.",'r');dirty()})}
function renderShop(){$('mt').textContent="Mara's tool stall";const t=S.tools,rows=[];
 const up=(key,name,skill)=>{const n=t[key]+1;if(n>=TIER.length)return rows.push({k:key,nm:`${TIER[t[key]]} ${name}`,sub:'You own the best there is.',dis:true,lbl:'Owned'});rows.push({k:key,nm:`${TIER[n]} ${name}`,sub:`Needs ${SKN[skill]} ${TLV[n]}. ${key==='axe'?'Chops faster.':'Mines faster.'}`,pr:TPR[n],dis:L(skill)<TLV[n]||S.coins<TPR[n],tier:n})};
 up('axe','axe','wc');up('pick','pickaxe','mine');
 rows.push(t.rod?{nm:'Fly fishing rod',sub:'Owned. Lure trout and salmon.',dis:true,lbl:'Owned'}:{k:'rod',nm:'Fly fishing rod',sub:'Lure trout (Fishing 20) and salmon (30).',pr:80,dis:S.coins<80});
 rows.push(t.pot?{nm:'Lobster pot',sub:'Owned. Cage lobsters.',dis:true,lbl:'Owned'}:{k:'pot',nm:'Lobster pot',sub:'Cage lobsters at Fishing 40.',pr:300,dis:S.coins<300});
 const ti=k=>k==='axe'?SKI.wc:k==='pick'?SKI.mine:SKI.fish;
 $('mb').innerHTML=`<div class="row"><span style="flex:0 0 auto;font-size:13px;color:var(--dim)">Sell</span>${[1,'All'].map(v=>`<button class="btn${smode===v?' on':''}" data-sm="${v}">${v}</button>`).join('')}<span style="flex:1 1 auto;font-size:13px">Tap pack items to sell them.</span></div>
 <div class="shop">${rows.map(r=>`<div class="it">${ti(r.k||'rod')}<div>${esc(r.nm)}<small>${esc(r.sub)}</small></div>${r.lbl?`<button class="btn" disabled>${r.lbl}</button>`:`<button class="btn" data-buy="${r.k}" ${r.dis?'disabled':''}><span class="p">${r.pr.toLocaleString()} gp</span></button>`}</div>`).join('')}</div>`;
 $('mb').querySelectorAll('[data-sm]').forEach(b=>b.onclick=()=>{smode=b.dataset.sm==='All'?'All':1;renderShop()});
 $('mb').querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>{const k=b.dataset.buy;let pr,nm;
  if(k==='axe'||k==='pick'){const n=t[k]+1;pr=TPR[n];nm=TIER[n]+(k==='axe'?' axe':' pickaxe');if(S.coins<pr)return;t[k]=n}
  else if(k==='rod'){pr=80;nm='fly fishing rod';if(S.coins<pr)return;t.rod=true}else{pr=300;nm='lobster pot';if(S.coins<pr)return;t.pot=true}
  S.coins-=pr;sfx('coin');chat(`You buy the ${nm.toLowerCase()}.`,'g');say(shopO.keeper.g,'Use it well!',3);dirty()})}

/* smithing */
let qmode=1,smMetal=null;
const cnt=invN;
const canSmelt=id=>Math.min(...Object.entries(BARS[id].ores).map(([o,n])=>Math.floor(cnt(o)/n)));
function qtyRow(){return `<div class="row"><span style="flex:0 0 auto;font-size:13px;color:var(--dim)">Make</span>${[1,5,'All'].map(v=>`<button class="btn${qmode===v?' on':''}" data-q="${v}">${v}</button>`).join('')}</div>`}
function bindQty(re){$('mb').querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{qmode=b.dataset.q==='All'?'All':+b.dataset.q;re()})}
function renderSmelt(){$('mt').textContent='Furnace';const l=L('smith');
 const rows=Object.entries(BARS).map(([id,b])=>{const n=canSmelt(id),need=Object.entries(b.ores).map(([o,q])=>(q>1?q+' × ':'')+ITEMS[o].n.toLowerCase()).join(' + ');
  return `<div class="it">${icon(id)}<div>${esc(ITEMS[id].n)}<small>${esc(need)} · Smithing ${b.lvl}${id==='iron_bar'?' · sometimes fails':''}${n?` · you can make ${n}`:''}</small></div><button class="btn" data-sm="${id}" ${l<b.lvl||!n?'disabled':''}>Smelt</button></div>`}).join('');
 $('mb').innerHTML=qtyRow()+`<div class="shop">${rows}</div>`;bindQty(renderSmelt);
 $('mb').querySelectorAll('[data-sm]').forEach(b=>b.onclick=()=>{const id=b.dataset.sm;closeModal();startSkill('smelt',furnaceO,id,qmode==='All'?99:qmode)})}
function renderSmith(){$('mt').textContent='Anvil';const l=L('smith');
 if(smMetal===null){smMetal=0;METALS.forEach(([m],k)=>{if(cnt(m+'_bar'))smMetal=k})}
 const [m,mn,,c]=METALS[smMetal],have=cnt(m+'_bar');
 const tabs=`<div class="row">${METALS.map(([mm,nn],k)=>`<button class="btn${k===smMetal?' on':''}" data-mt="${k}">${nn} (${cnt(mm+'_bar')})</button>`).join('')}</div>`;
 const rows=GEAR.map(([g,gn,bars])=>{const id=m+'_'+g,s=SMITH[id];return `<div class="it">${icon(id)}<div>${esc(ITEMS[id].n)}<small>${bars} bar${bars>1?'s':''} · Smithing ${s.lvl} · ${s.xp} xp</small></div><button class="btn" data-mk="${id}" ${l<s.lvl||have<bars?'disabled':''}>Make</button></div>`}).join('');
 $('mb').innerHTML=tabs+qtyRow()+`<div class="shop">${rows}</div>`;bindQty(renderSmith);
 $('mb').querySelectorAll('[data-mt]').forEach(b=>b.onclick=()=>{smMetal=+b.dataset.mt;renderSmith()});
 $('mb').querySelectorAll('[data-mk]').forEach(b=>b.onclick=()=>{const id=b.dataset.mk;closeModal();startSkill('smith',anvilO,id,qmode==='All'?99:qmode)})}
function startSkill(k,o,id,n){P.face=Math.atan2(o.i+.5-P.x,o.j+.5-P.z);P.action={k,o,id,left:n,n:0};P.anim=k;setTool(k==='smith'?'hammer':null);
 setAct(`${k==='smith'?'Smith':'Smelt'} <b>${esc(ITEMS[id].n)}</b>`);chat(k==='smith'?'You begin hammering the metal.':'You feed the ore into the furnace.')}
function wield(k){const id=S.inv[k],g=SMITH[id],key=g.g==='axe'?'axe':'pick',sk=key==='axe'?'wc':'mine',nm=ITEMS[id].n.toLowerCase();
 if(g.tier<=S.tools[key])return chat(`Your ${TIER[S.tools[key]].toLowerCase()} ${key==='axe'?'axe':'pickaxe'} is as good or better. Mara will buy this one.`);
 if(L(sk)<TLV[g.tier])return chat(`You need ${SKN[sk]} level ${TLV[g.tier]} to use the ${nm}.`,'r');
 S.tools[key]=g.tier;S.inv[k]=null;sfx('get');chat(`You hang the ${nm} on your tool belt.`,'g');dirty()}

/* fletching */
const FLETCHIN={};FLETCH.forEach(r=>Object.keys(r.need).forEach(id=>FLETCHIN[id]=1));
let fletchPick=null;
const canMake=r=>Math.min(...Object.entries(r.need).map(([id,n])=>Math.floor(invN(id)/n)));
function renderFletch(){$('mt').textContent='Fletching';const l=L('fletch');
 const rows=FLETCH.filter(r=>!fletchPick||r.need[fletchPick]).map(r=>{const n=canMake(r),need=Object.entries(r.need).map(([id,q])=>(q>1?q+' × ':'')+ITEMS[id].n.toLowerCase()).join(' + ');
  return `<div class="it">${icon(r.id)}<div>${esc(ITEMS[r.id].n)}${r.out>1?' × '+r.out:''}<small>${esc(need)} · Fletching ${r.lvl}${n?` · you have enough for ${r.batch?Math.min(n,99999):n}`:''}</small></div><button class="btn" data-fl="${r.id}" ${l<r.lvl||!n?'disabled':''}>Make</button></div>`}).join('');
 $('mb').innerHTML=(r=>r)(qtyRow())+`<p class="note">${fletchPick?'Showing what you can make with '+esc(ITEMS[fletchPick].n.toLowerCase())+'. <button class="btn" id="flall">Show all</button>':'Everything your knife can make.'}</p><div class="shop">${rows||'<p class="note">Nothing to make from that.</p>'}</div>`;
 bindQty(renderFletch);if($('flall'))$('flall').onclick=()=>{fletchPick=null;renderFletch()};
 $('mb').querySelectorAll('[data-fl]').forEach(b=>b.onclick=()=>{const r=FLETCH.find(q=>q.id===b.dataset.fl);closeModal();
  P.action={k:'fletch',r,left:qmode==='All'?999:qmode,n:0};P.anim='fletch';setTool('knife');setAct(`Fletch <b>${esc(ITEMS[r.id].n)}</b>`);chat(r.string?'You start stringing.':r.batch?'You start putting arrows together.':'You start carving.')})}
function doFletch(a){const r=a.r;if(L('fletch')<r.lvl||canMake(r)<1)return stop(a.made?null:'You have run out of materials.');
 const units=r.batch?Math.min(r.batch,canMake(r)):1;for(const [id,q] of Object.entries(r.need))take(id,q*units);
 addItem(r.id,r.out*units);addXp('fletch',r.xp*units);a.made=1;sfx(r.string?'string':'whittle');
 chat(r.batch?`You make ${units} ${ITEMS[r.id].n.toLowerCase()}.`:r.out>1?`You carve the logs into ${r.out} arrow shafts.`:r.string?`You string the ${ITEMS[r.id].n.toLowerCase()}.`:`You carve ${/^[aeiou]/i.test(ITEMS[r.id].n)?'an':'a'} ${ITEMS[r.id].n.toLowerCase()}.`);
 if(--a.left<=0||canMake(r)<1)stop()}

/* Wren's fletching stall in Saltmere */
const WREN_SELLS=[['feather',3,[15,100]],['bowstring',12,[1,10]]];
function renderFShop(){$('mt').textContent="Wren's fletching stall";
 $('mb').innerHTML=`<div class="row"><span style="flex:0 0 auto;font-size:13px;color:var(--dim)">Sell</span>${[1,'All'].map(v=>`<button class="btn${smode===v?' on':''}" data-sm="${v}">${v}</button>`).join('')}<span style="flex:1 1 auto;font-size:13px">Tap pack items to sell them.</span></div>
 <div class="shop">${WREN_SELLS.map(([id,p,qs])=>`<div class="it">${icon(id)}<div>${esc(ITEMS[id].n)}<small>${p} gp each</small></div>${qs.map(q=>`<button class="btn" data-wb="${id}:${q}" ${S.coins<p*q?'disabled':''}><span class="p">${q} · ${(p*q).toLocaleString()} gp</span></button>`).join('')}</div>`).join('')}</div>`;
 $('mb').querySelectorAll('[data-sm]').forEach(b=>b.onclick=()=>{smode=b.dataset.sm==='All'?'All':1;renderFShop()});
 $('mb').querySelectorAll('[data-wb]').forEach(b=>b.onclick=()=>{const [id,q]=b.dataset.wb.split(':'),n=+q,p=WREN_SELLS.find(w=>w[0]===id)[1];if(S.coins<p*n)return;
  if(!isStack(id)&&S.inv.filter(v=>!v).length<n)return chat("You don't have enough space in your pack.",'r');
  if(!addItem(id,n))return chat("You don't have enough space in your pack.",'r');S.coins-=p*n;sfx('coin');chat(`You buy ${n} ${ITEMS[id].n.toLowerCase()}.`,'g');dirty()})}

/* auto-travel between signposts: walks the road at a stroll, and keeps going (by the clock) while the game is closed */
const TRAVEL_SPD=1.4;   // tiles per second, an unhurried walk
const DEST={ashvale:{n:'Ashvale',t:[33,46]},inn:{n:'Ferrow Inn',t:[INN.sign[0],INN.sign[1]+1]},saltmere:{n:'Saltmere',t:[SALT.sign[0],SALT.sign[1]+1]}};
const mmss=s=>{s=Math.max(0,Math.round(s));const m=Math.floor(s/60);return m?`${m} min ${s%60?String(s%60).padStart(2,'0')+' s':''}`.trim():`${s} s`};
function renderTravel(){$('mt').textContent='Travel';const {dist}=bfs(P.i,P.j),here=modalO&&modalO.dest;
 const rows=Object.entries(DEST).filter(([k])=>k!==here).map(([k,d])=>{const g=dist[ix(d.t[0],d.t[1])];return `<div class="it"><svg viewBox="0 0 32 32"><path d="M15 3v26" stroke="#6a4520" stroke-width="3"/><path d="M15 6h11l3 3-3 3H15zM15 15H6l-3 3 3 3h9" fill="#9a7448" stroke="#000"/></svg><div>${d.n}<small>${g>=0?`About ${mmss(g/TRAVEL_SPD)} on foot · ${regionsBetween(P.j,d.t[1])}`:"Can't get there from here."}</small></div><button class="btn" data-go="${k}" ${g<0?'disabled':''}>Go</button></div>`}).join('');
 $('mb').innerHTML=`<p class="note">You'll walk the road on your own. It keeps going while the game is closed, and you'll find yourself there when you come back. Tap anywhere to stop.</p><div class="shop">${rows}</div>`;
 $('mb').querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>startTravel(b.dataset.go))}
function regionsBetween(a,b){const lo=Math.min(a,b),hi=Math.max(a,b),out=[];for(const [j,n] of REGIONS)if(j>lo&&j<hi)out.push(n);return out.length?'via '+out.join(', '):'nearby'}
function startTravel(k){const d=DEST[k],{prev}=bfs(P.i,P.j),path=trace(prev,ix(d.t[0],d.t[1]));closeModal();cancelAction();P.path=[];
 if(!path.length)return;S.travel={to:k,path:[ix(P.i,P.j),...path],t0:Date.now()};chat(`You set off for ${d.n}. About ${mmss(path.length/TRAVEL_SPD)} on foot.`,'g');
 try{if('Notification' in window&&Notification.permission==='default')Notification.requestPermission().catch(()=>{})}catch(e){}
 showTravelBar();dirty()}
function stopTravel(msg){if(!S.travel)return;S.travel=null;showTravelBar();if(msg)chat(msg);dirty()}
function travelArrived(tr,away){const d=DEST[tr.to];S.travel=null;showTravelBar();const [i,j]=d.t;P.i=i;P.j=j;P.x=i+.5;P.z=j+.5;P.path=[];
 chat(away?`While you were away, you arrived in ${d.n}.`:`You arrive in ${d.n}.`,'g');sfx('coin');dirtyF=true;save&&save();
 try{if(document.hidden&&'Notification' in window&&Notification.permission==='granted')new Notification('Ashvale',{body:`You have arrived in ${d.n}.`})}catch(e){}
 try{navigator.vibrate&&navigator.vibrate(150)}catch(e){}}
function showTravelBar(){const b=$('trv');if(!b)return;b.hidden=!S.travel;if(S.travel){const tr=S.travel,left=(tr.path.length-1)/TRAVEL_SPD-(Date.now()-tr.t0)/1000;$('trvt').textContent=`Travelling to ${DEST[tr.to].n} · ${mmss(left)} left`}}
$('trvx')&&($('trvx').onclick=()=>stopTravel('You stop travelling.'));
// if the page is hidden the frame loop sleeps, so check arrivals on a timer too
setInterval(()=>{const tr=S.travel;if(tr&&(Date.now()-tr.t0)/1000*TRAVEL_SPD>=tr.path.length-1&&document.hidden)travelArrived(tr,false)},5000);

/* inventory interaction */
function slotTap(k){const id=S.inv[k];if(!id)return;
 if(mode==='bank'){let n=0;S.inv.forEach((v,q)=>{if(v===id){S.bank[id]=(S.bank[id]||0)+qty(q);S.inv[q]=null;n++}});sfx('get');dirty();return}
 if(mode==='shop'||mode==='fshop'){const v=ITEMS[id].v;let n=0;if(isStack(id)){n=smode==='All'?qty(k):1;take(id,n)}else S.inv.forEach((x,q)=>{if(x===id&&(smode==='All'||n<1)){S.inv[q]=null;n++}});S.coins+=v*n;sfx('coin');chat(n>1?`You sell ${n} × ${ITEMS[id].n} for ${v*n} coins.`:`You sell ${ITEMS[id].n} for ${v} coin${v===1?'':'s'}.`,'g');dirty();return}
 const op=itemOps(id)[0];itemDo(k,op)}
function itemOps(id){const d=ITEMS[id];if(FLETCHIN[id]&&!FMK[id])return['Fletch','Drop','Drop all','Examine'];if(FMK[id])return['Light','Fletch','Drop','Drop all','Examine'];if(d.k==='gear'&&(d.g==='axe'||d.g==='pickaxe'))return['Wield','Drop','Examine'];if(BARS[id])return['Smith','Drop','Drop all','Examine'];if(ORE_BAR[id])return['Smelt','Drop','Drop all','Examine'];if(FMK[id])return['Light','Drop','Drop all','Examine'];if(COOK[id])return['Cook','Drop','Drop all','Examine'];if(d.k==='fish'||d.k==='lob'){if(id==='burnt_fish')return['Drop','Drop all','Examine'];return['Eat','Drop','Drop all','Examine']}return['Drop','Drop all','Examine']}
function itemDo(k,op){const id=S.inv[k];if(!id)return;const d=ITEMS[id];
 if(op==='Examine'){chat(d.x+(mode==='shop'?` Mara pays ${d.v} gp.`:''));return}
 if(op==='Drop'){S.inv[k]=null;dirty();return}
 if(op==='Drop all'){S.inv.forEach((v,q)=>{if(v===id)S.inv[q]=null});dirty();return}
 if(op==='Eat'){S.inv[k]=null;chat(`You eat the ${d.n.toLowerCase()}. Delicious.`);dirty();return}
 if(op==='Light')return lightLog(k);
 if(op==='Cook')return cookNearest();
 if(op==='Wield')return wield(k);
 if(op==='Fletch'){modalO=null;fletchPick=id;return openModal('fletch')}
 if(op==='Smith')return interact(anvilO,'Smith');
 if(op==='Smelt')return interact(furnaceO,'Smelt')}
const ORE_BAR={copper_ore:1,tin_ore:1,iron_ore:1,coal:1};
function cookNearest(){const {dist}=bfs(P.i,P.j);let best=null,bd=1e9;for(const o of objs)if(o.kind==='fire'||o.kind==='range')for(const g of goals(o))if(dist[g]>=0&&dist[g]<bd){bd=dist[g];best=o}
 if(!best){chat('There is nowhere to cook. Light a fire or use the village range.','r');return}interact(best,'Cook')}

/* long-press helper for DOM */
function press(el,sel,onTap,onHold){let tm=0,held=false,sx=0,sy=0,tgt=null;
 el.addEventListener('pointerdown',e=>{tgt=e.target.closest(sel);if(!tgt)return;held=false;sx=e.clientX;sy=e.clientY;clearTimeout(tm);tm=setTimeout(()=>{held=true;onHold(tgt,sx,sy)},450)});
 el.addEventListener('pointermove',e=>{if(tgt&&Math.hypot(e.clientX-sx,e.clientY-sy)>12){clearTimeout(tm);tgt=null}});
 el.addEventListener('pointerup',e=>{clearTimeout(tm);if(tgt&&!held&&e.target.closest(sel)===tgt)onTap(tgt);tgt=null});
 el.addEventListener('pointercancel',()=>{clearTimeout(tm);tgt=null});
 el.addEventListener('contextmenu',e=>{e.preventDefault();const t=e.target.closest(sel);if(t){clearTimeout(tm);tgt=null;onHold(t,e.clientX,e.clientY)}})}
press($('inv'),'.slot',t=>{audioOn();hideMenu();slotTap(+t.dataset.s)},(t,x,y)=>{const k=+t.dataset.s,id=S.inv[k];if(!id)return;
 const ops=mode==='bank'?['Deposit all','Examine']:mode==='shop'?['Sell 1','Sell all','Examine']:itemOps(id);
 showMenu(x,y,ops.map(op=>({a:op,t:ITEMS[id].n,c:'item',fn:()=>{if(op==='Deposit all')slotTap(k);else if(op==='Sell 1'){const m=smode;smode=1;slotTap(k);smode=m}else if(op==='Sell all'){const m=smode;smode='All';slotTap(k);smode=m}else itemDo(k,op)}})))});

/* context menu */
function showMenu(x,y,items){const m=$('menu');m.innerHTML='<header>Choose option</header>'+items.concat([{a:'Cancel',fn:()=>{}}]).map((it,k)=>`<button data-k="${k}">${esc(it.a)}${it.t?` <em class="${it.c==='item'?'':it.c==='npc'?'':'c'}">${esc(it.t)}</em>`:''}</button>`).join('');
 m.hidden=false;const all=items.concat([{fn:()=>{}}]);m.querySelectorAll('button').forEach(b=>b.onclick=()=>{hideMenu();all[+b.dataset.k].fn()});
 const r=m.getBoundingClientRect();m.style.left=Math.max(6,Math.min(innerWidth-r.width-6,x-r.width/2))+'px';m.style.top=Math.max(6,Math.min(innerHeight-r.height-6,y-10))+'px'}
function hideMenu(){$('menu').hidden=true}

/* overhead text */
const ohs=[];
function say(obj,text,secs){const old=ohs.find(o=>o.obj===obj);if(old){old.el.remove();ohs.splice(ohs.indexOf(old),1)}const el=document.createElement('div');el.className='oh';el.textContent=text;$('ovh').appendChild(el);ohs.push({obj,el,until:now()+(secs||4)})}

/* xp drop & level up */
function xpDrop(k,a){const d=document.createElement('div');d.className='xp';d.innerHTML=SKI[k]+'<span></span>';d.lastChild.textContent='+'+(Math.round(a*10)/10);$('xpd').appendChild(d);setTimeout(()=>d.remove(),1700)}
let lvlTm=0;
function addXp(k,base){const a=base*S.rate,old=L(k);S.xp[k]=Math.min(2e8,S.xp[k]+a);xpDrop(k,a);const nl=L(k);dirtyF=true;
 if(nl>old){const b=$('lvl');b.innerHTML=SKI[k]+`<b>${SKN[k]} level ${nl}!</b>Congratulations, you've advanced a ${SKN[k]} level. You are now level ${nl}.`;b.hidden=false;b.style.animation='none';void b.offsetWidth;b.style.animation='';clearTimeout(lvlTm);lvlTm=setTimeout(()=>b.hidden=true,3800);
  chat(`Congratulations, you just advanced a ${SKN[k]} level. You are now level ${nl}.`,'l');sfx('lvl');burst();say(pl.g,'Level up!',2.5)}
 if(tab==='skl')renderSkills()}

/* ---------- world interaction ---------- */
function options(o){switch(o.kind){
 case 'tree':return[o.fallen?'Chop up':'Chop down','Examine'];case 'rock':return['Mine','Prospect','Examine'];case 'spot':return[SPOTS[o.type].opt,'Examine'];
 case 'range':case 'fire':return['Cook','Examine'];case 'bank':return['Bank','Examine'];case 'shop':return['Trade','Examine'];
 case 'guide':return['Talk-to','Examine'];case 'furnace':return['Smelt','Examine'];case 'sign':return['Travel','Read'];case 'fshop':return['Trade','Talk-to','Examine'];case 'anvil':return['Smith','Examine'];default:return['Examine']}}
const EXAM={tree:'A commonly found tree.',oak:'A sturdy old oak.',willow:'Its branches trail in the water.',copper:'A rock with copper in it.',tin:'A rock with tin in it.',iron:'A rock with iron in it.',coal:'A rock with coal in it.',net:'Small fish are jumping here.',lure:'Trout are rising to the surface.',cage:'Deep water. Lobsters live here.'};
function examine(o){let t;if(o.kind==='tree'||o.kind==='rock'||o.kind==='spot')t=EXAM[o.type];else if(o.kind==='range')t='A hot iron range. Burns less food than a fire.';else if(o.kind==='furnace')t='Hot enough to melt ore into bars.';else if(o.kind==='sign'||o.kind==='decor')t=o.x;else if(o.kind==='fshop')t='Wren sells feathers and bowstrings, and buys bows and arrows.';else if(o.kind==='anvil')t='A heavy anvil. Hammer bars into tools here.';else if(o.kind==='fire')t='Toasty.';else if(o.kind==='bank')t='Your belongings are safe in here.';else if(o.kind==='shop')t='Mara sells tools and buys whatever you gather.';else if(o.kind==='guide')t='He has lived in Ashvale longer than anyone.';else if(o.kind==='chicken'){t='Yep. Definitely a chicken.';say(o.g,'Bwaak!',2)}else t=o.x||'Nothing interesting.';
 if(o.kind==='rock'&&o.dep)t='There is no ore left in this rock right now.';if(o.kind==='tree'&&o.dep)t='A stump. It will grow back.';else if(o.kind==='tree'&&o.fallen)t='A felled tree, ready to be chopped into logs.';chat(t)}
function cancelAction(){P.action=null;P.pending=null;P.anim='idle';setTool(null);setAct('')}
function walkTo(i,j){closeModal();cancelAction();stopTravel('You stop travelling.');const {dist,prev}=bfs(P.i,P.j);let g=ix(i,j);
 if(!inb(i,j)||dist[g]<0){let bd=1e9;g=-1;for(let k=0;k<W*H;k++)if(dist[k]>=0){const d=Math.hypot(k%W-i,((k/W)|0)-j);if(d<bd){bd=d;g=k}}}
 if(g<0)return;P.path=trace(prev,g);if(!P.path.length)P.path=[ix(P.i,P.j)];marker(g%W+.5,((g/W)|0)+.5,false)}
function interact(o,opt){hideMenu();stopTravel('You stop travelling.');if(opt==='Examine'||opt==='Read')return examine(o);
 if(opt==='Talk-to'&&o.kind==='fshop'){say(o.keeper.g,['Feathers and bowstrings, right here.','Cut shafts from any log, then add feathers and tips.','Oak and willow make the best bows.','I pay well for a good bow.'][(S.talk++)%4],4);return}if(opt==='Prospect'){chat(o.dep?'There is currently no ore in this rock.':`This rock contains ${ITEMS[ROCKS[o.type].item].n.toLowerCase()}.`);return}
 if(mode&&MODAL_OF[o.kind]!==mode)closeModal();
 P.action=null;P.anim='idle';setTool(null);
 if(o.kind==='tree'&&o.fallen&&!o.dep&&goTrunk(o))return;
 const gs=goals(o);const {dist,prev}=bfs(P.i,P.j);let best=-1,bd=1e9;for(const g of gs)if(dist[g]>=0&&dist[g]<bd){bd=dist[g];best=g}
 if(best<0){chat("I can't reach that!",'r');P.pending=null;return}
 P.path=trace(prev,best);if(!P.path.length)P.path=[best];P.pending={o,opt};setAct(`${esc(opt)} <b>${esc(o.n)}</b>`);marker(o.i+.5,o.j+.5,true)}
function arrive(){const pd=P.pending;if(!pd)return;P.pending=null;const o=pd.o;if(!objs.includes(o)){setAct('');return}
 if(pd.face!=null){P.face=pd.face;return begin(o,pd.opt)}
 if(!goals(o).includes(ix(P.i,P.j))&&!(Math.abs(o.i-P.i)+Math.abs(o.j-P.j)===1)){chat("I can't reach that!",'r');setAct('');return}
 P.face=Math.atan2(o.i+.5-P.x,o.j+.5-P.z);begin(o,pd.opt)}
function begin(o,opt){const k=o.kind;modalO=o;
 if(k==='tree'){const r=TREES[o.type];if(o.dep)return chat('This tree has been cut down.');if(L('wc')<r.lvl){setAct('');return chat(`You need a Woodcutting level of ${r.lvl} to chop this tree.`,'r')}if(full()){setAct('');return chat('Your pack is too full to hold any more logs.','r')}
  chat(o.fallen?'You start chopping up the '+r.n.toLowerCase()+'.':'You swing your axe at the '+r.n.toLowerCase()+'.');P.action={k:'wc',o,n:0};P.anim=o.fallen?'buck':'wc';setTool('axe',S.tools.axe)}
 else if(k==='rock'){const r=ROCKS[o.type];if(o.dep){setAct('');return chat('There is currently no ore available in this rock.')}if(L('mine')<r.lvl){setAct('');return chat(`You need a Mining level of ${r.lvl} to mine this rock.`,'r')}if(full()){setAct('');return chat('Your pack is too full to hold any more ore.','r')}
  chat('You swing your pick at the rock.');P.action={k:'mine',o,n:0};P.anim='mine';setTool('pick',S.tools.pick)}
 else if(k==='spot'){const sp=SPOTS[o.type];if(sp.tool&&!S.tools[sp.tool]){setAct('');return chat(`You need a ${sp.tool==='rod'?'fly fishing rod':'lobster pot'} to fish here. Mara's stall sells them.`,'r')}
  const min=Math.min(...sp.fish.map(f=>f[1]));if(L('fish')<min){setAct('');return chat(`You need a Fishing level of ${min} to fish here.`,'r')}if(full()){setAct('');return chat('Your pack is too full to hold any more fish.','r')}
  chat(o.type==='net'?'You cast out your net…':o.type==='lure'?'You cast out your line…':'You lower the pot into the water…');P.action={k:'fish',o,n:0};P.anim='fish';setTool(o.type==='net'?'net':o.type==='lure'?'rod':'pot');sfx('splash')}
 else if(k==='range'||k==='fire'){if(!S.inv.some(id=>COOK[id])){setAct('');return chat('You have nothing to cook.')}P.action={k:'cook',o,n:0};P.anim='cook';setTool('pan')}
 else if(k==='fshop'){setAct('');openModal('fshop');say(o.keeper.g,'Straight shafts and true feathers.',3.5)}
 else if(k==='sign'){setAct('');openModal('travel')}
 else if(k==='furnace'){setAct('');if(!Object.keys(BARS).some(id=>canSmelt(id)>0))return chat('You have no ore to smelt. Copper and tin make bronze.');openModal('smelt')}
 else if(k==='anvil'){setAct('');if(!METALS.some(([m])=>cnt(m+'_bar')))return chat('You have no metal bars to work. Smelt some at the furnace.');smMetal=null;openModal('smith')}
 else if(k==='bank'){setAct('');openModal('bank')}
 else if(k==='shop'){setAct('');openModal('shop');say(shopO.keeper.g,'Best tools this side of the lake.',3.5)}
 else if(k==='guide'){setAct('');const lines=['Welcome to Ashvale, traveller. The woods to the north-west are full of trees for chopping.','The road south runs through Southwood, over the Ferrow and past the inn to Saltmere by the sea. The signpost below the plaza will walk you there.','Wren in Saltmere sells feathers and bowstrings. Carve shafts and bows from logs with your knife.','The furnace and anvil sit by the west road. Smelt copper and tin into bronze, then hammer out your own tools.','Oaks grow north of the village once you reach Woodcutting 15. Willows line the lake at 30.','The mine is down south. Copper and tin first; iron at 15 and coal at 30.','Fish along the lake shore. Nets work anywhere. Mara sells rods and lobster pots.','Burn your logs for Firemaking, then cook your catch. The range here burns less.','Sell what you gather to Mara and buy better tools. The bank chest is just north of here.'];
  const t=lines[S.talk%lines.length];S.talk++;dirtyF=true;say(guide.mesh,t,5);chat('Old Fennick: '+t,'n')}}
function lightLog(k){const id=S.inv[k];const [req]=FMK[id];closeModal();
 if(L('fm')<req)return chat(`You need a Firemaking level of ${req} to light ${ITEMS[id].n.toLowerCase()}.`,'r');
 const h=ix(P.i,P.j);if(objAt[h]||T[h]===FL)return chat("You can't light a fire here.",'r');
 P.pending=null;if(P.path.length)P.path=[h];P.action={k:'fm',id,n:0};P.anim='fm';setTool('tinderbox');chat('You attempt to light the logs.');setAct(`Light <b>${esc(ITEMS[id].n)}</b>`)}
function stop(msg,c){if(msg)chat(msg,c);P.action=null;P.anim='idle';setTool(null);setAct('')}

/* ---------- game tick (0.6s) ---------- */
function tick(){const t=now();
 for(const o of objs)if(o.dep&&t>=o.resp){o.dep=false;if(o.kind==='tree')resetTree(o);else o.setDep(false)}
 for(const o of objs.slice())if(o.kind==='fire'&&t>=o.until)removeObj(o);
 const a=P.action;if(!a||P.path.length)return;a.n++;
 if(a.k==='wc'){const o=a.o,r=TREES[o.type];if(o.dep)return stop();
  if(a.wait>0){a.wait--;return}  // the tree is still coming down
  if(a.move){a.move=false;a.n=0;if(goTrunk(o))return;P.anim='buck'}  // then walk round beside the trunk
 if(a.n%2===0)sfx('chop');if(a.n%4)return;
  if(!roll(r.lo,r.hi,L('wc'),AXM[S.tools.axe]))return;
  if(!o.fallen){o.cuts=(o.cuts||0)+1;addXp('wc',r.xp*.5);
   if(o.cuts<r.fell)return chat('You cut a deep notch into the '+r.n.toLowerCase()+'.');
   o.dir=Math.atan2(o.i+.5-P.x,o.j+.5-P.z);fellTree(o,o.dir);o.left=r.logs[0]+((Math.random()*(r.logs[1]-r.logs[0]+1))|0);
   chat('Timber! The '+r.n.toLowerCase()+' comes crashing down.');a.wait=2;a.move=true;P.anim='idle';return}
  if(!addItem(r.item))return stop('Your pack is too full to hold any more logs.','r');
  chat(`You get some ${ITEMS[r.item].n.toLowerCase()}.`);addXp('wc',r.xp);sfx('get');
  if(--o.left<=0){o.dep=true;o.resp=t+r.resp;clearTrunk(o);return stop('You have chopped up the whole tree.')}if(full())stop('Your pack is too full to hold any more logs.','r')}
 else if(a.k==='mine'){const o=a.o,r=ROCKS[o.type],iv=PKI[S.tools.pick];if(o.dep)return stop();if(a.n%2===0)sfx('mine');if(a.n%iv)return;
  if(!roll(r.lo,r.hi,L('mine')))return;if(!addItem(r.item))return stop('Your pack is too full to hold any more ore.','r');
  chat(`You manage to mine some ${r.item==='coal'?'coal':ITEMS[r.item].n.toLowerCase().replace(' ore','')}.`);addXp('mine',r.xp);
  o.dep=true;o.resp=t+r.resp;o.setDep(true);stop();if(full())chat('Your pack is now full.','r')}
 else if(a.k==='fish'){const sp=SPOTS[a.o.type];if(a.n%5)return;const l=L('fish');
  for(const [id,req,xp,lo,hi] of sp.fish){if(l>=req&&roll(lo,hi,l)){if(!addItem(id))return stop('Your pack is too full to hold any more fish.','r');chat(`You catch ${id==='raw_lobster'?'a lobster':id==='raw_shrimps'?'some shrimps':id==='raw_anchovies'?'some anchovies':'a '+ITEMS[id].n.toLowerCase().replace('raw ','')}.`);addXp('fish',xp);sfx('splash');if(full())stop('Your pack is too full to hold any more fish.','r');break}}}
 else if(a.k==='fletch'){if(a.n%3)return;doFletch(a)}
 else if(a.k==='smelt'){if(a.n%3===1)sfx('fire');if(a.n%3)return;const b=BARS[a.id];if(L('smith')<b.lvl||canSmelt(a.id)<1)return stop('You have run out of ore.');
  for(const [o,q] of Object.entries(b.ores))for(let r=0;r<q;r++)S.inv[S.inv.indexOf(o)]=null;
  if(Math.random()<b.ok(L('smith'))){addItem(a.id);addXp('smith',b.xp);chat(`You retrieve a ${ITEMS[a.id].n.toLowerCase()}.`);sfx('get')}else{chat('The ore is too impure and crumbles away.','r');dirty()}
  if(--a.left<=0||canSmelt(a.id)<1)stop()}
 else if(a.k==='smith'){const s=SMITH[a.id];if(a.n%2===0)sfx('smith');if(a.n%4)return;if(cnt(s.bar)<s.bars)return stop(`You need ${s.bars} ${ITEMS[s.bar].n.toLowerCase()}s for that.`);
  for(let r=0;r<s.bars;r++)S.inv[S.inv.indexOf(s.bar)]=null;addItem(a.id,s.q);addXp('smith',s.xp);
  chat(`You make ${/^[aeiou]/i.test(ITEMS[a.id].n)?'an':'a'} ${ITEMS[a.id].n.toLowerCase()}.`+((s.g==='axe'||s.g==='pickaxe')&&s.tier>S.tools[s.g==='axe'?'axe':'pick']?' Tap it in your pack to use it.':''),(s.g==='axe'||s.g==='pickaxe')?'g':undefined);
  if(--a.left<=0||cnt(s.bar)<s.bars)stop()}
 else if(a.k==='cook'){const o=a.o;if(!objs.includes(o))return stop('The fire has burned out.','r');if(a.n%4)return;const l=L('cook');
  const k=S.inv.findIndex(id=>COOK[id]&&l>=COOK[id][1]);if(k<0){const any=S.inv.find(id=>COOK[id]);return stop(any?`You need a Cooking level of ${COOK[any][1]} to cook ${ITEMS[any].n.toLowerCase().replace('raw ','')}.`:'You have finished cooking.',any?'r':'')}
  const [out,req,xp,stp]=COOK[S.inv[k]];let p=l>=stp?0:.04+.4*(stp-l)/Math.max(1,stp-req);if(o.kind==='range')p*=.85;
  const nm=ITEMS[out].n.toLowerCase();if(Math.random()<p){S.inv[k]='burnt_fish';chat(`You accidentally burn the ${nm}.`,'r');sfx('burn')}else{S.inv[k]=out;chat(`You successfully cook the ${nm}.`);addXp('cook',xp);sfx('get')}dirty();
  if(!S.inv.some(id=>COOK[id]))stop()}
 else if(a.k==='fm'){if(a.n%3)return;const k=S.inv.indexOf(a.id);if(k<0)return stop();const h=ix(P.i,P.j);if(objAt[h])return stop("You can't light a fire here.",'r');
  if(Math.random()>Math.min(.95,.45+L('fm')*.012))return;S.inv[k]=null;dirty();spawnFire(P.i,P.j);chat('The fire catches and the logs begin to burn.');addXp('fm',FMK[a.id][1]);sfx('fire');stop();
  for(const [x,y] of [[-1,0],[1,0],[0,1],[0,-1]]){const ni=P.i+x,nj=P.j+y;if(free(ni,nj)){P.path=[ix(ni,nj)];break}}}}

/* ---------- input on canvas ---------- */
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
function cast(x,y){ndc.set(x/innerWidth*2-1,-(y/innerHeight)*2+1);ray.setFromCamera(ndc,camera)}
function pick(x,y){cast(x,y);const h=[],g=[];for(const m of hits)m.raycast(ray,h);h.sort((p,q)=>p.distance-q.distance);terrain.raycast(ray,g);g.sort((p,q)=>p.distance-q.distance);const tile=g.length?[Math.floor(g[0].point.x),Math.floor(g[0].point.z)]:null;return {o:h.length?h[0].object.userData.o:null,tile}}
function worldTap(x,y){const r=pick(x,y);hideMenu();if(r.o){if(r.o.kind==='chicken'||r.o.kind==='decor')return examine(r.o);interact(r.o,options(r.o)[0])}else if(r.tile)walkTo(r.tile[0],r.tile[1])}
function worldMenu(x,y){const r=pick(x,y),it=[];if(r.o)for(const op of options(r.o))it.push({a:op,t:r.o.n,c:r.o.kind==='guide'||r.o.kind==='shop'||r.o.kind==='chicken'?'npc':'obj',fn:()=>interact(r.o,op)});
 if(r.tile)it.push({a:'Walk here',fn:()=>walkTo(r.tile[0],r.tile[1])});if(it.length)showMenu(x,y,it)}
const cam={yaw:.75,pitch:.82,dist:12};const ptr=new Map();let tap=null,lp=0,drag=false,pinch=0;
function audioOn(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(AC&&AC.state==='suspended')AC.resume()}
cv.addEventListener('pointerdown',e=>{audioOn();cv.setPointerCapture(e.pointerId);ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(ptr.size===1){hideMenu();tap={x:e.clientX,y:e.clientY,b:e.button};drag=false;clearTimeout(lp);if(e.button===0)lp=setTimeout(()=>{if(tap&&!drag){worldMenu(tap.x,tap.y);tap=null}},450)}
 else{clearTimeout(lp);tap=null;const [a,b]=[...ptr.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y)}});
cv.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;
 if(ptr.size===1){if(tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>9){drag=true;clearTimeout(lp);tap=null}if(drag||!tap){cam.yaw-=dx*.009;cam.pitch=Math.max(.35,Math.min(1.35,cam.pitch+dy*.006))}}
 p.x=e.clientX;p.y=e.clientY;
 if(ptr.size===2){const [a,b]=[...ptr.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch>0){cam.dist=Math.max(5,Math.min(22,cam.dist*pinch/d))}pinch=d}});
function up(e){if(!ptr.has(e.pointerId))return;ptr.delete(e.pointerId);clearTimeout(lp);if(tap&&!drag&&e.button!==2&&ptr.size===0)worldTap(tap.x,tap.y);if(ptr.size===0){tap=null;drag=false}}
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',e=>{ptr.delete(e.pointerId);tap=null;clearTimeout(lp)});
cv.addEventListener('contextmenu',e=>{e.preventDefault();tap=null;clearTimeout(lp);worldMenu(e.clientX,e.clientY)});
cv.addEventListener('wheel',e=>{e.preventDefault();cam.dist=Math.max(5,Math.min(22,cam.dist*(1+e.deltaY*.0012)))},{passive:false});
addEventListener('keydown',e=>{if(e.key==='ArrowLeft')cam.yaw+=.15;if(e.key==='ArrowRight')cam.yaw-=.15;if(e.key==='ArrowUp')cam.pitch=Math.min(1.35,cam.pitch+.08);if(e.key==='ArrowDown')cam.pitch=Math.max(.35,cam.pitch-.08);if(e.key==='Escape'){hideMenu();closeModal()}});

/* ---------- minimap ---------- */
// local minimap: the area around the player, north up, like a compass map
const mmc=$('mm'),mx=mmc.getContext('2d'),MMS=6,MMR=17,MV=236/(MMR*2);
const mmBase=document.createElement('canvas');mmBase.width=W*MMS;mmBase.height=H*MMS;
{const b=mmBase.getContext('2d');const C={[PL]:'#8a6a40',[G]:'#5c8c38',[D]:'#a07e50',[SA]:'#d8c48a',[WA]:'#3f7fc0',[ST]:'#8a8274',[FL]:'#b0a898',[ED]:'#2f5a26',[SO]:'#6a4a2c'};
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){b.fillStyle=C[T[ix(i,j)]];b.fillRect(i*MMS,j*MMS,MMS+.5,MMS+.5)}
 for(let j=0;j<H;j++)for(let i=0;i<W;i++)if(blk[ix(i,j)]&&!objAt[ix(i,j)]&&T[ix(i,j)]!==WA&&T[ix(i,j)]!==ED){b.fillStyle='#d8d0c0';b.fillRect(i*MMS,j*MMS,MMS,MMS)}
 for(const o of objs){const c=o.kind==='tree'?(o.type==='oak'?'#2f4a18':o.type==='willow'?'#7aa040':'#1f5a1c'):o.kind==='rock'?'#4a4640':o.kind==='decor'?'#c8c0b0':null;if(c){b.fillStyle=c;b.beginPath();b.arc((o.i+.5)*MMS,(o.j+.5)*MMS,MMS*.45,0,7);b.fill()}}}
const mmXY=(x,z)=>[(x-P.x)*MV+118,(z-P.z)*MV+118];
function mmIcon(x,z,c,r){const [a,b]=mmXY(x,z);if(a<-8||b<-8||a>244||b>244)return;mx.fillStyle=c;mx.strokeStyle='#000';mx.lineWidth=1;mx.beginPath();mx.arc(a,b,r,0,7);mx.fill();mx.stroke()}
function drawMM(){mx.fillStyle='#2f5a26';mx.fillRect(0,0,236,236);mx.drawImage(mmBase,(P.x-MMR)*MMS,(P.z-MMR)*MMS,MMR*2*MMS,MMR*2*MMS,0,0,236,236);
 for(const s of spots)mmIcon(s.i+.5,s.j+.5,'#bfe8ff',4);
 for(const o of objs){if(o.kind==='fire')mmIcon(o.i+.5,o.j+.5,'#ff7a1a',4);if(o.kind==='bank')mmIcon(o.i+.5,o.j+.5,'#ffd84a',6);if(o.kind==='shop')mmIcon(o.i+.5,o.j+.5,'#ff9ad0',6);if(o.kind==='range')mmIcon(o.i+.5,o.j+.5,'#ff5a3a',5)}
 mmIcon(guide.i+.5,guide.j+.5,'#ffff3a',3.5);for(const c of chickens)mmIcon(c.x,c.z,'#ffffff',2);
 mx.save();mx.translate(118,118);mx.rotate(-cam.yaw+Math.PI);mx.fillStyle='rgba(255,255,255,.22)';mx.beginPath();mx.moveTo(0,0);mx.lineTo(-30,-52);mx.lineTo(30,-52);mx.fill();mx.restore();
 mx.fillStyle='#fff';mx.strokeStyle='#000';mx.fillRect(115,115,6,6);mx.strokeRect(115,115,6,6)}
mmc.addEventListener('pointerup',e=>{const r=mmc.getBoundingClientRect();const i=Math.floor(P.x+((e.clientX-r.left)/r.width*236-118)/MV),j=Math.floor(P.z+((e.clientY-r.top)/r.height*236-118)/MV);audioOn();hideMenu();walkTo(Math.max(0,Math.min(W-1,i)),Math.max(0,Math.min(H-1,j)))});
