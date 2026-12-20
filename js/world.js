/* Ashvale: terrain, water, scenery, skilling objects, village, player model, chickens, fires
   Plain script (no modules). Files load in order from index.html and share top-level names. */
/* ---------- terrain ---------- */
const terrain=(()=>{const pos=[],col=[],c=new THREE.Color(),r=W+1;
 const P={[G]:[0x5f8f3a,0x689a3f,0x578535],[D]:[0x8d6b43,0x98754a],[SA]:[0xd4bf80,0xcab474],[WA]:[0x4d6b5a],[ST]:[0x7c7468,0x877e70,0x6f685d],[FL]:[0x9a9284,0x8e8678],[ED]:[0x3f6a2c,0x48732f]};
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){const t=T[ix(i,j)],pal=P[t];
  const v=[[i,j],[i,j+1],[i+1,j],[i+1,j],[i,j+1],[i+1,j+1]];
  for(let q=0;q<2;q++){c.setHex(pal[(rnd()*pal.length)|0]);c.offsetHSL(0,0,(rnd()-.5)*.045);
   for(let k=0;k<3;k++){const [a,b]=v[q*3+k];pos.push(a,hv[b*r+a],b);col.push(c.r,c.g,c.b)}}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();
 const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true}));m.receiveShadow=true;scene.add(m);return m})();

const water=(()=>{const g=new THREE.PlaneGeometry(10,36,10,36);g.rotateX(-Math.PI/2);g.translate(33,-.16,20);
 const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:0x3f86c0,transparent:true,opacity:.86}));m.receiveShadow=true;scene.add(m);
 m.userData.base=Float32Array.from(g.attributes.position.array);return m})();

{const om=mat(0x3d672b);for(const [x,z,w,d] of [[-30,-30,100,30],[-30,40,100,30],[-30,0,30,40],[40,0,30,40]]){const g=new THREE.PlaneGeometry(w,d);g.rotateX(-Math.PI/2);const m=new THREE.Mesh(g,om);m.position.set(x+w/2,.42,z+d/2);m.receiveShadow=true;scene.add(m)}}

/* pines (instanced) */
{const pts=[];
 for(let j=0;j<H;j++)for(let i=0;i<W;i++)if(T[ix(i,j)]===ED&&rnd()<.85)pts.push([i+.5+(rnd()-.5)*.4,j+.5+(rnd()-.5)*.4,.8+rnd()*.6]);
 for(let k=0;k<320;k++){const x=-22+rnd()*84,z=-22+rnd()*84;if(x>-1&&x<W+1&&z>-1&&z<H+1)continue;pts.push([x,z,.9+rnd()*.9])}
 const tg=fl(new THREE.CylinderGeometry(.1,.15,.7,5));tg.translate(0,.35,0);
 const c1=fl(new THREE.ConeGeometry(.75,1.5,6));c1.translate(0,1.25,0);
 const c2=fl(new THREE.ConeGeometry(.52,1.1,6));c2.translate(0,2,0);
 const ms=[[tg,0x5a3c22],[c1,0x2f5a2a],[c2,0x386a30]].map(([g,c])=>{const m=new THREE.InstancedMesh(g,mat(c),pts.length);m.castShadow=true;m.receiveShadow=true;scene.add(m);return m});
 const M=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),s=new THREE.Vector3(),p=new THREE.Vector3();
 pts.forEach(([x,z,sc],n)=>{const y=(x>=0&&x<W&&z>=0&&z<H)?gy(x,z):.42;e.set(0,rnd()*6,0);q.setFromEuler(e);s.set(sc,sc*(.9+rnd()*.3),sc);p.set(x,y-.05,z);M.compose(p,q,s);ms.forEach(m=>m.setMatrixAt(n,M))})}

/* ---------- objects ---------- */
const objs=[],objAt=new Array(W*H).fill(null),hits=[];
function place(o,i,j,blocks=true){o.i=i;o.j=j;o.mesh.position.set(i+.5,gy(i+.5,j+.5),j+.5);objs.push(o);objAt[ix(i,j)]=o;if(blocks)blk[ix(i,j)]=1;scene.add(o.mesh);if(o.hit){o.hit.userData.o=o;o.mesh.add(o.hit);hits.push(o.hit)}return o}
function free(i,j){return inb(i,j)&&!blk[ix(i,j)]&&!objAt[ix(i,j)]}

function makeTree(type){const g=new THREE.Group(),live=new THREE.Group();g.add(live);
 if(type==='tree'){const t=cyl(.12,.17,.9,6,0x6b4423);t.position.y=.45;const a=ico(.62,0x3f7f2c);a.position.y=1.25;const b=ico(.45,0x4a8c33);b.position.set(.15,1.7,-.1);live.add(t,a,b)}
 else if(type==='oak'){const t=cyl(.18,.25,1,6,0x5a3a1c);t.position.y=.5;const a=dod(.8,0x4d6b26);a.position.y=1.5;a.scale.set(1.1,.85,1.1);const b=dod(.5,0x587a2c);b.position.set(.45,1.25,.2);const c=dod(.45,0x456224);c.position.set(-.4,1.35,-.25);live.add(t,a,b,c)}
 else{const t=cyl(.13,.2,1.3,6,0x6e5a34);t.position.y=.65;const a=cone(.95,1.7,8,0x86a640);a.position.y=1.35;const b=ico(.55,0x93b24a);b.position.y=2.05;live.add(t,a,b)}
 live.rotation.y=rnd()*6;const s=.9+rnd()*.25;live.scale.set(s,s,s);
 const st=cyl(.19,.23,.22,7,0x7a5530);st.position.y=.11;st.visible=false;const ring=cyl(.15,.15,.005,7,0xd8b27a);ring.position.y=.225;ring.castShadow=false;st.add(ring);ring.position.y=.112;g.add(st);
 return {g,live,st}}
function makeRock(type){const g=new THREE.Group();const base=dod(.42,0x77736b);base.scale.set(1.05,.72,1);base.position.y=.26;base.rotation.y=rnd()*6;g.add(base);const b2=dod(.26,0x6f6b63);b2.position.set(.25,.18,.2);g.add(b2);
 const ore=new THREE.Group();const oc=ROCKS[type].c;for(let k=0;k<5;k++){const o=mesh(geo('oct',()=>new THREE.OctahedronGeometry(.09,0)),oc);const a=k*1.3+rnd(),y=.22+rnd()*.22;o.position.set(Math.cos(a)*.36,y,Math.sin(a)*.3);ore.add(o)}g.add(ore);return {g,base,ore}}

/* trees */
for(let j=3;j<=13;j++)for(let i=3;i<=13;i++)if(T[ix(i,j)]===G&&free(i,j)&&rnd()<.27)addTree('tree',i,j);
for(let j=3;j<=11;j++)for(let i=18;i<=26;i++)if(T[ix(i,j)]===G&&free(i,j)&&rnd()<.13)addTree('oak',i,j);
for(let j=5;j<=18;j++)for(let i=24;i<=31;i++)if(T[ix(i,j)]===G&&tt(i+1,j)===SA&&free(i,j)&&rnd()<.55)addTree('willow',i,j);
for(let j=3;j<=36;j++)for(let i=3;i<=28;i++){const v=i>=9&&i<=24&&j>=12&&j<=27;if(!v&&T[ix(i,j)]===G&&free(i,j)&&rnd()<.025)addTree('tree',i,j)}
function addTree(type,i,j){const m=makeTree(type);const o={kind:'tree',type,n:TREES[type].n,mesh:m.g,live:m.live,st:m.st,hit:hitbox(1.8)};place(o,i,j)}

/* rocks */
{const c=[];for(let j=29;j<=36;j++)for(let i=4;i<=12;i++)if(T[ix(i,j)]===ST&&(i+j)%2===0)c.push([i,j]);
 for(let k=c.length-1;k>0;k--){const r=(rnd()*(k+1))|0;[c[k],c[r]]=[c[r],c[k]]}
 c.sort((a,b)=>a[1]-b[1]);
 const types=[];const plan=[['copper',6],['tin',6],['iron',5],['coal',4]];
 const pick=c.slice(0,21);pick.sort((a,b)=>(a[1]-b[1])||(a[0]-b[0]));
 plan.forEach(([t,n])=>{for(let k=0;k<n;k++)types.push(t)});
 const near=pick.slice(0,12).sort(()=>rnd()-.5);const far=pick.slice(12);
 [...near,...far].forEach(([i,j],k)=>{const type=types[k];if(!type)return;const m=makeRock(type);place({kind:'rock',type,n:ROCKS[type].n,mesh:m.g,base:m.base,ore:m.ore,hit:hitbox(.9)},i,j)})}

/* fishing spots */
const spots=[];
{const cands=[];for(let j=4;j<=35;j++)for(let i=0;i<W;i++)if(T[ix(i,j)]===WA&&tt(i-1,j)===SA)cands.push([i,j]);
 const pickIn=(a,b,n,type)=>{const c=cands.filter(([i,j])=>j>=a&&j<=b);for(let k=0;k<n&&c.length;k++){const [i,j]=c[Math.floor((k+.5)*c.length/n)];
  const g=new THREE.Group();const ring=mesh(geo('tor',()=>new THREE.TorusGeometry(.34,.035,4,14)),0xe8f6ff);ring.rotation.x=Math.PI/2;ring.castShadow=false;g.add(ring);
  const ring2=mesh(geo('tor2',()=>new THREE.TorusGeometry(.2,.03,4,12)),0xffffff);ring2.rotation.x=Math.PI/2;ring2.castShadow=false;g.add(ring2);
  const bub=[];for(let q=0;q<3;q++){const b=mesh(geo('bub',()=>new THREE.IcosahedronGeometry(.05,0)),0xffffff);b.castShadow=false;b.position.set((rnd()-.5)*.4,0,(rnd()-.5)*.4);g.add(b);bub.push(b)}
  const o={kind:'spot',type,n:'Fishing spot',mesh:g,ring,ring2,bub,ph:rnd()*6,hit:hitbox(.6)};place(o,i,j);g.position.y=-.14;o.hit.position.y=.1;spots.push(o)}};
 pickIn(6,15,3,'lure');pickIn(20,28,3,'net');pickIn(30,34,2,'cage')}

/* village */
let guide,shopO;
{// bank
 const g=new THREE.Group();
 const ch=box(.8,.45,.55,0x6e4520);ch.position.y=.23;const lid=box(.84,.16,.59,0x7a4e26);lid.position.y=.53;const band=box(.86,.06,.6,0xd8a830);band.position.y=.47;const lock=box(.12,.14,.04,0xd8a830);lock.position.set(0,.42,.3);g.add(ch,lid,band,lock);
 const bank=place({kind:'bank',n:'Bank chest',mesh:g,hit:hitbox(1)},13,15);
 const wall=new THREE.Group();for(let i=11;i<=15;i++){const w=box(1,1.6,.3,0x9a9284);w.position.set(i+.5,gy(i+.5,14.5)+.8,14.35);wall.add(w);blk[ix(i,14)]=1}
 for(const i of [11,15]){const p=cyl(.14,.16,1.8,8,0xb8b0a0);p.position.set(i+.5,gy(i+.5,17.5)+.9,17.5);wall.add(p);blk[ix(i,17)]=1}
 const roof=box(5.4,.18,3.8,0x7a3a2a);roof.position.set(13.5,gy(13.5,16)+1.95,15.9);wall.add(roof);
 const trim=box(5.5,.12,.2,0xd8a830);trim.position.set(13.5,gy(13.5,16)+1.82,17.7);wall.add(trim);scene.add(wall);
 // shop
 const sg=new THREE.Group();const ct=box(.96,.62,.6,0x8a5a2b);ct.position.y=.31;const top=box(1,.06,.66,0xa8743a);top.position.y=.64;sg.add(ct,top);
 for(let k=0;k<3;k++){const it=box(.14,.1,.14,[0x8c8c8c,0xb07840,0x4a5a9a][k]);it.position.set(-.3+k*.3,.72,0);sg.add(it)}
 shopO=place({kind:'shop',n:'Mara\'s stall',mesh:sg,hit:hitbox(1.4)},19,16);
 const aw=new THREE.Group();for(const [x,z] of [[18.6,15.2],[20.4,15.2],[18.6,16.8],[20.4,16.8]]){const p=cyl(.05,.05,1.9,5,0x6a4520);p.position.set(x,gy(x,z)+.95,z);aw.add(p)}
 for(let k=0;k<5;k++){const s=box(.4,.06,1.9,k%2?0xf0e6d0:0xb8342a);s.position.set(18.7+k*.4,gy(19.5,16)+1.95-(k*.0),16);s.rotation.x=0;aw.add(s)}
 for(const [x,c] of [[18.5,0x8a6a3a],[20.5,0x7a5a30]]){const cr=box(.55,.55,.55,c);cr.position.set(x,gy(x,15.5)+.28,15.5);aw.add(cr);blk[ix(Math.floor(x),15)]=1}
 scene.add(aw);
 const keeper=human({shirt:0x3f6a3a,legs:0x4a3a2a,hair:0x6a3a1a,skin:0xe8b890});keeper.g.position.set(19.5,gy(19.5,15.5),15.5);keeper.g.rotation.y=0;scene.add(keeper.g);blk[ix(19,15)]=1;shopO.keeper=keeper;
 // range shelter
 const rg=new THREE.Group();const rb=box(.9,.7,.8,0x6d6a64);rb.position.y=.35;const rt=box(.94,.06,.84,0x2a2622);rt.position.y=.72;const mouth=box(.5,.28,.05,0xff6a1a,0xff4a00);mouth.position.set(0,.3,.41);const chim=box(.25,.8,.25,0x5d5a54);chim.position.set(.25,1.1,-.25);rg.add(rb,rt,mouth,chim);
 const range=place({kind:'range',n:'Range',mesh:rg,hit:hitbox(1.2),mouth},12,23);
 const sh=new THREE.Group();for(const [x,z] of [[11.2,22.2],[13.8,22.2],[11.2,23.8],[13.8,23.8]]){const p=cyl(.07,.08,1.9,6,0x6a4520);p.position.set(x,gy(x,z)+.95,z);sh.add(p)}
 const sr=cone(2.1,.8,4,0x8a4a2a);sr.rotation.y=Math.PI/4;sr.position.set(12.5,gy(12.5,23)+2.25,23);sh.add(sr);scene.add(sh);
 // well
 const wg=new THREE.Group();const wr=cyl(.42,.46,.5,10,0x8a857a);wr.position.y=.25;const wi=cyl(.32,.32,.02,10,0x2a5a8a);wi.position.y=.46;wi.castShadow=false;const wp1=cyl(.04,.04,1.1,5,0x6a4520);wp1.position.set(-.36,.75,0);const wp2=wp1.clone();wp2.position.x=.36;const wroof=cone(.62,.45,4,0x7a3a2a);wroof.rotation.y=Math.PI/4;wroof.position.y=1.45;wg.add(wr,wi,wp1,wp2,wroof);
 place({kind:'decor',n:'Well',x:'The water looks cold and clear.',mesh:wg,hit:hitbox(1.4)},18,19);
 // houses
 for(const [i,j,c,r] of [[6,16,0xe6dcc0,0x7a3a2a],[9,23,0xd9cfb0,0x5a4a6a],[21,24,0xe0d6bc,0x6a4a2a],[23,13,0xd6cdb4,0x7a3a2a]]){
  const hg=new THREE.Group();const wb=box(1.9,1.3,1.9,c);wb.position.y=.65;const rf=cone(1.65,1,4,r);rf.rotation.y=Math.PI/4;rf.position.y=1.8;const dr=box(.42,.7,.05,0x4a2e18);dr.position.set(0,.35,.96);const wn=box(.36,.3,.05,0x8ac0e0,0x203040);wn.position.set(.55,.8,.96);const tf=box(.1,1.3,.1,0x5a3a1c);tf.position.set(.95,.65,.95);const tf2=tf.clone();tf2.position.x=-.95;hg.add(wb,rf,dr,wn,tf,tf2);
  hg.position.set(i+1,gy(i+1,j+1),j+1);scene.add(hg);for(let b=0;b<2;b++)for(let a=0;a<2;a++){const q=objAt[ix(i+a,j+b)];if(q)removeObj(q);blk[ix(i+a,j+b)]=1}}
 // guide
 const gh=human({shirt:0x6a4a8a,legs:0x3a2a4a,hair:0xd8d8d8,skin:0xe0b088,beard:0xdadada});
 guide=place({kind:'guide',n:'Old Fennick',mesh:gh.g,hit:hitbox(1.5),h:gh},15,21);gh.g.rotation.y=.6;
 shopO.keeperObj=shopO}

/* flowers & bushes */
{const pts=[];for(let k=0;k<260;k++){const i=2+((rnd()*(W-4))|0),j=2+((rnd()*(H-4))|0);if(T[ix(i,j)]!==G||objAt[ix(i,j)]||blk[ix(i,j)])continue;pts.push([i+rnd(),j+rnd()])}
 const fg=new THREE.IcosahedronGeometry(.07,0);const m=new THREE.InstancedMesh(fg,new THREE.MeshLambertMaterial(),pts.length);
 const cols=[0xffe04a,0xf06a8a,0xffffff,0xa07af0,0xff8a3a],M=new THREE.Matrix4(),C=new THREE.Color();
 pts.forEach(([x,z],n)=>{M.makeTranslation(x,gy(x,z)+.08,z);m.setMatrixAt(n,M);m.setColorAt(n,C.setHex(cols[n%5]))});scene.add(m);
 const bp=[];for(let k=0;k<70;k++){const i=2+((rnd()*(W-4))|0),j=2+((rnd()*(H-4))|0);if(T[ix(i,j)]!==G||objAt[ix(i,j)]||blk[ix(i,j)]||(i===16||j===20))continue;bp.push([i+.2+rnd()*.6,j+.2+rnd()*.6,.6+rnd()*.6])}
 const bm=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.28,0),mat(0x4a7a30),bp.length);bm.castShadow=true;
 bp.forEach(([x,z,s],n)=>{M.makeScale(s,s*.75,s);M.setPosition(x,gy(x,z)+.12,z);bm.setMatrixAt(n,M)});scene.add(bm)}


/* ---------- player ---------- */
const P={x:16.5,z:22.5,i:16,j:22,path:[],rot:0,face:0,pending:null,action:null,anim:'idle',moving:false};
const pl=human({shirt:0x2f5a9a,legs:0x5a4a3a,hair:0x5a3a1c,skin:0xf0c49a});scene.add(pl.g);P.parts=pl.p;

function setTool(k,tier){const t=P.parts.tool;while(t.children.length)t.remove(t.children[0]);if(!k)return;
 const hc=TCOL[tier||0];
 const handle=(len)=>{const h=cyl(.025,.025,len,5,0x6a4520);h.rotation.x=Math.PI/2;h.position.z=len/2-.05;return h};
 if(k==='axe'){const h=handle(.55);const hd=box(.04,.17,.13,hc);hd.position.set(0,-.05,.45);t.add(h,hd)}
 else if(k==='pick'){const h=handle(.55);const hd=box(.04,.06,.42,hc);hd.position.set(0,.02,.47);hd.rotation.x=Math.PI/2;t.add(h,hd)}
 else if(k==='net'){const h=handle(.7);const r=mesh(geo('ntor',()=>new THREE.TorusGeometry(.15,.015,4,10)),0xd8d0b0);r.position.z=.8;r.rotation.y=Math.PI/2;t.add(h,r)}
 else if(k==='rod'){const h=cyl(.015,.025,1.4,5,0x7a5a2a);h.rotation.x=Math.PI/2.6;h.position.set(0,.3,.55);t.add(h)}
 else if(k==='pot'){const c=box(.3,.22,.22,0x8a6a3a);c.position.z=.2;t.add(c)}}

/* chickens */
const chickens=[];
for(let k=0;k<5;k++){const g=new THREE.Group();const b=box(.26,.22,.34,0xf2efe6);b.position.y=.27;const tl=box(.16,.16,.08,0xe6e0d0);tl.position.set(0,.36,-.19);
 const hd=new THREE.Group();hd.position.set(0,.42,.15);const h=box(.14,.16,.14,0xf2efe6);const cm=box(.04,.07,.1,0xd23a2a);cm.position.y=.1;const bk=box(.06,.04,.08,0xe8a33a);bk.position.set(0,-.01,.1);hd.add(h,cm,bk);
 const l1=box(.03,.16,.03,0xe8a33a);l1.position.set(-.06,.08,0);const l2=l1.clone();l2.position.x=.06;g.add(b,tl,hd,l1,l2);
 const i=23+k%3,j=26+(k>>1)%2;g.position.set(i+.5,gy(i+.5,j+.5),j+.5);scene.add(g);
 const o={kind:'chicken',n:'Chicken',g,hd,x:i+.5,z:j+.5,tx:i+.5,tz:j+.5,wait:rnd()*3,mesh:g,hit:hitbox(.5)};o.hit.userData.o=o;g.add(o.hit);hits.push(o.hit);chickens.push(o)}

/* fire */
function makeFire(){const g=new THREE.Group();const l1=cyl(.06,.06,.6,5,0x5a3a1c);l1.rotation.z=Math.PI/2;l1.position.y=.06;const l2=l1.clone();l2.rotation.y=Math.PI/2;l2.position.y=.1;
 const f1=cone(.24,.6,5,0xff7a1a,0xff4a00);f1.position.y=.4;f1.castShadow=false;const f2=cone(.13,.38,5,0xffd23a,0xffaa00);f2.position.y=.33;f2.castShadow=false;g.add(l1,l2,f1,f2);g.userData.f=[f1,f2];return g}
function spawnFire(i,j){const o={kind:'fire',n:'Fire',mesh:makeFire(),hit:hitbox(.8),until:now()+45+Math.random()*30};place(o,i,j);return o}

/* markers & particles */
const mark=new THREE.Group();{const mm=new THREE.MeshBasicMaterial({color:0xffff00,transparent:true,depthTest:false});const a=new THREE.Mesh(new THREE.BoxGeometry(.5,.02,.08),mm),b=a.clone();a.rotation.y=Math.PI/4;b.rotation.y=-Math.PI/4;mark.add(a,b);mark.renderOrder=5;mark.visible=false;mark.userData.m=mm;scene.add(mark)}
let markT=0;
function marker(x,z,red){mark.position.set(x,gy(x,z)+.06,z);mark.userData.m.color.setHex(red?0xff2a2a:0xffff00);mark.visible=true;markT=.7}
const parts=[];
function burst(){for(let k=0;k<36;k++){const m=box(.08,.08,.08,[0xffd84a,0xff6a3a,0x6aff8a,0x6ac8ff,0xffffff][k%5],0x333333);m.castShadow=false;m.position.set(P.x,gy(P.x,P.z)+1.2,P.z);const a=Math.random()*6.28,u=Math.random()*3+2;parts.push({m,v:new THREE.Vector3(Math.cos(a)*1.6,u,Math.sin(a)*1.6),life:1.4});scene.add(m)}}
