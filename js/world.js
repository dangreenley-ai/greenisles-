/* Ashvale: terrain, water, scenery, skilling objects, village, player model, chickens, fires
   Plain script (no modules). Files load in order from index.html and share top-level names.
   Gameplay placement uses rnd() (map seed). Pure decoration uses rd() so it can change freely. */

/* ---------- small geometry utilities ---------- */
// join several non-indexed geometries (each already positioned) into one
function merge(list){let n=0;for(const g of list)n+=g.attributes.position.count;const a=new Float32Array(n*3);let o=0;for(const g of list){a.set(g.attributes.position.array,o);o+=g.attributes.position.array.length}
 const m=new THREE.BufferGeometry();m.setAttribute('position',new THREE.BufferAttribute(a,3));m.computeVertexNormals();return m}
function part(g,x,y,z,rx,ry,rz,sx,sy,sz){g=fl(g);const M=new THREE.Matrix4().compose(new THREE.Vector3(x||0,y||0,z||0),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0,ry||0,rz||0)),new THREE.Vector3(sx||1,sy||sx||1,sz||sx||1));g.applyMatrix4(M);return g}
// scatter helper: one InstancedMesh, per-instance position/rotation/scale/colour
function scatter(g,material,items,shadow){if(!items.length)return null;const m=new THREE.InstancedMesh(g,material,items.length),M=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),v=new THREE.Vector3(),s=new THREE.Vector3(),C=new THREE.Color();
 items.forEach((it,n)=>{e.set(it.rx||0,it.ry||0,it.rz||0);q.setFromEuler(e);v.set(it.x,it.y,it.z);s.set(it.s,it.sy||it.s,it.sz||it.s);M.compose(v,q,s);m.setMatrixAt(n,M);if(it.c!=null)m.setColorAt(n,C.setHex(it.c))});
 m.castShadow=!!shadow;m.receiveShadow=true;scene.add(m);return m}
const WHITE=()=>new THREE.MeshLambertMaterial({color:0xffffff});
const isG=(i,j)=>tt(i,j)===G;

/* ---------- terrain ---------- */
const terrain=(()=>{const pos=[],col=[],c=new THREE.Color(),r=W+1;
 const FLAT={[PL]:[0x8a6a40,0x7c5e38,0x846442],[D]:[0x7e6440,0x846a45],[SA]:[0xc4b07a,0xbcaa74],[WA]:[0x3a5a3a],[ST]:[0x847e72,0x7a746a],[FL]:[0x9a9284,0x928a7c],[SO]:[0x5e4126,0x664a2c]};
 // grass colour lives on tile corners so neighbouring tiles blend (Gouraud), with gentle patches
 const gc=new Float32Array((W+1)*(H+1)*3),base=new THREE.Color(0x4c7a2c),edge=new THREE.Color(0x3d6a2b),SWOOD=new THREE.Color(0x3f6a28),HEATH=new THREE.Color(0x6a7238),HEATH2=new THREE.Color(0x6a5c58),SALTG=new THREE.Color(0x5a8236);
 for(let j=0;j<=H;j++)for(let i=0;i<=W;i++){let e=0;for(let b=-1;b<=0;b++)for(let a=-1;a<=0;a++)if(tt(i+a,j+b)===ED)e++;
  c.copy(e===4?edge:j<H0?base:j<104?SWOOD:j>=170&&j<212?(Math.sin(i*.35)*Math.cos(j*.3)>.25?HEATH2:HEATH):j>=212?SALTG:base);const n=Math.sin(i*.37+j*.11)*Math.cos(j*.29-i*.17)*.07+(rd()-.5)*.12;c.multiplyScalar(1+n);
  let sand=0;for(let b=-1;b<=0;b++)for(let a=-1;a<=0;a++)if(tt(i+a,j+b)===SA)sand++;if(sand)c.lerp(new THREE.Color(0xb8a670),.5);
  const k=(j*r+i)*3;gc[k]=c.r;gc[k+1]=c.g;gc[k+2]=c.b}
 const gcol=(i,j)=>{const k=(j*r+i)*3;return [gc[k],gc[k+1],gc[k+2]]};
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){const t=T[ix(i,j)];
  const a=hv[j*r+i],b=hv[j*r+i+1],cc=hv[(j+1)*r+i],d=hv[(j+1)*r+i+1];
  const mid=(a+b+cc+d)/4+((t===G||t===ED)?(rd()-.5)*.06:0);
  const V=[[i,j,a],[i+1,j,b],[i+1,j+1,d],[i,j+1,cc]],M=[i+.5,mid,j+.5];
  const soft=t===G||t===ED;let flat=null;if(!soft){c.setHex(FLAT[t][(rd()*FLAT[t].length)|0]);c.multiplyScalar(1+(rd()-.5)*.06);flat=[c.r,c.g,c.b]}
  const cm=soft?V.map(([x,y])=>gcol(x,y)).reduce((s,q)=>[s[0]+q[0]/4,s[1]+q[1]/4,s[2]+q[2]/4],[0,0,0]):flat;
  for(let q=0;q<4;q++){const p1=V[q],p2=V[(q+1)%4];
   for(const [x,y,z,cl] of [[M[0],M[1],M[2],cm],[p2[0],p2[2],p2[1],soft?gcol(p2[0],p2[1]):flat],[p1[0],p1[2],p1[1],soft?gcol(p1[0],p1[1]):flat]]){pos.push(x,y,z);col.push(cl[0],cl[1],cl[2])}}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();
 const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true}));m.receiveShadow=true;scene.add(m);return m})();

const water=(()=>{const g=new THREE.PlaneGeometry(W,H,24,100);g.rotateX(-Math.PI/2);g.translate(W/2,-.16,H/2);
 const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:0x3f86c0,transparent:true,opacity:.84}));m.receiveShadow=true;scene.add(m);
 m.userData.base=Float32Array.from(g.attributes.position.array);return m})();

// ground beyond the map edge, and far hills that fade into the haze
{const om=mat(0x3d672b);for(const [x,z,w,d] of [[-60,-60,184,60],[-60,H,184,60],[-60,0,60,H],[W,0,60,H]]){const g=new THREE.PlaneGeometry(w,d);g.rotateX(-Math.PI/2);const m=new THREE.Mesh(g,om);m.position.set(x+w/2,.5,z+d/2);m.receiveShadow=true;scene.add(m)}
 const hills=[];for(let k=0;k<60;k++){const side=k%2?1:-1,x=side>0?W+20+rd()*22:-20-rd()*22,z=-30+k/60*(H+60)+rd()*6;hills.push({x,y:-1,z,s:9+rd()*9,sy:4+rd()*6,ry:rd()*6,c:[0x3f6a3a,0x4a7046,0x56785a][k%3]})}
 for(let k=0;k<6;k++){const a=k/6*Math.PI+rd()*.3;hills.push({x:W/2+Math.cos(a)*60,y:-1,z:-40-Math.sin(a)*20,s:12,sy:6,ry:rd()*6,c:0x4a7046})}
 scatter(blob(0,1),WHITE(),hills,false)}

/* pines on the forest border (instanced, three tiers) */
{const pts=[];
 for(let j=0;j<H;j++)for(let i=0;i<W;i++)if(T[ix(i,j)]===ED&&rd()<.8)pts.push([i+.5+(rd()-.5)*.5,j+.5+(rd()-.5)*.5,.85+rd()*.7]);
 for(let k=0;k<520*(H+48)/112;k++){const x=-24+rd()*(W+48),z=-24+rd()*(H+48);if(x>-1&&x<W+1&&z>-1&&z<H+1)continue;pts.push([x,z,1+rd()*1])}
 const tg=part(new THREE.CylinderGeometry(.09,.15,.8,6),0,.4,0);
 const tiers=[[.82,1.2,.95],[.62,1,1.6],[.4,.85,2.2]].map(([r,h,y],n)=>jit(part(new THREE.ConeGeometry(r,h,7),0,y,0),.08));
 const items=pts.map(([x,z,s])=>({x,y:(x>=0&&x<W&&z>=0&&z<H?gy(x,z):.5)-.05,z,s,sy:s*(.9+rd()*.35),ry:rd()*6}));
 const pg=A.geo('tree_pine');if(pg){scatter(pg,VCM2,items.map(it=>({...it,s:it.s*.85,sy:it.sy*.85})),true)}else{
 scatter(tg,mat(0x5a3c22),items,true);
 tiers.forEach((g,n)=>scatter(g,WHITE(),items.map(it=>({...it,c:[0x2c5627,0x33612c,0x3b6c31][n]+(rd()<.3?0x050500:0)})),true))}}

/* ---------- objects ---------- */
const objs=[],objAt=new Array(W*H).fill(null),hits=[];
function place(o,i,j,blocks=true){o.i=i;o.j=j;o.mesh.position.set(i+.5,gy(i+.5,j+.5),j+.5);objs.push(o);objAt[ix(i,j)]=o;if(blocks)blk[ix(i,j)]=1;scene.add(o.mesh);if(o.hit){o.hit.userData.o=o;o.mesh.add(o.hit);hits.push(o.hit)}return o}
function free(i,j){return inb(i,j)&&!blk[ix(i,j)]&&!objAt[ix(i,j)]}
function near(i,j,kind,r){for(let b=-r;b<=r;b++)for(let a=-r;a<=r;a++){const o=inb(i+a,j+b)&&objAt[ix(i+a,j+b)];if(o&&(!kind||o.kind===kind))return true}return false}

const LEAF={tree:[0x3f7f2c,0x4a8c33,0x37722a],oak:[0x4d6b26,0x587a2c,0x435f22],willow:[0x86a640,0x93b24a,0x7a9a3a]};
function foliage(par,type,x,y,z,s){const m=new THREE.Mesh(blob((rd()*3)|0,1),mat(LEAF[type][(rd()*3)|0]));m.position.set(x,y,z);m.scale.set(s*(1+rd()*.2),s*(.8+rd()*.2),s*(1+rd()*.2));m.rotation.y=rd()*6;m.castShadow=true;m.receiveShadow=true;par.add(m);return m}
function makeTree(type){{const a=A('tree_'+type),st=A('stump');if(a&&st){const g=new THREE.Group();a.rotation.y=rd()*6;a.scale.setScalar(.85+rd()*.25);st.visible=false;st.rotation.y=rd()*6;g.add(a,st);return {g,live:a,st}}}
 const g=new THREE.Group(),live=new THREE.Group();g.add(live);
 if(type==='tree'){const bark=0x6b4423;const t=cyl(.1,.17,1.05,7,bark);t.position.y=.52;const fl1=cone(.24,.18,7,bark);fl1.position.y=.06;live.add(t,fl1);
  for(const a of [0,2.4]){const b=cyl(.03,.05,.45,5,bark);b.position.set(Math.sin(a)*.12,.95,Math.cos(a)*.12);b.rotation.set(Math.cos(a)*.7,0,-Math.sin(a)*.7);live.add(b)}
  foliage(live,type,0,1.35,0,.55);foliage(live,type,.32,1.2,.1,.38);foliage(live,type,-.28,1.25,-.12,.4);foliage(live,type,.05,1.75,-.05,.38);foliage(live,type,-.05,1.15,.32,.32)}
 else if(type==='oak'){const bark=0x5a3a1c;const t=cyl(.17,.26,1.05,8,bark);t.position.y=.52;live.add(t);
  for(let k=0;k<4;k++){const r=cone(.09,.35,5,bark);const a=k*1.6+rd();r.position.set(Math.sin(a)*.22,.1,Math.cos(a)*.22);r.rotation.set(Math.cos(a)*1.1,0,-Math.sin(a)*1.1);live.add(r)}
  for(let k=0;k<3;k++){const a=k*2.1+rd()*.5;const b=cyl(.05,.09,.7,6,bark);b.position.set(Math.sin(a)*.25,1.15,Math.cos(a)*.25);b.rotation.set(Math.cos(a)*.85,0,-Math.sin(a)*.85);live.add(b);foliage(live,type,Math.sin(a)*.62,1.55,Math.cos(a)*.62,.5)}
  foliage(live,type,0,1.75,0,.72);foliage(live,type,.2,2.1,-.15,.45);foliage(live,type,-.3,1.4,.3,.42)}
 else{const bark=0x6e5a34;const t=cyl(.12,.2,1.35,7,bark);t.position.y=.67;t.rotation.z=.06;live.add(t);
  foliage(live,type,0,1.75,0,.68);foliage(live,type,.25,2.05,.1,.42);
  for(let k=0;k<11;k++){const a=k/11*Math.PI*2+rd()*.3,rr=.5+rd()*.25,len=.9+rd()*.5;const s=cone(.12,len,4,LEAF.willow[k%3]);s.rotation.x=Math.PI;s.position.set(Math.sin(a)*rr,1.65-len/2+.15,Math.cos(a)*rr);s.rotation.z=Math.sin(a)*.15;live.add(s)}}
 live.rotation.y=rd()*6;const s=.9+rd()*.25;live.scale.set(s,s,s);
 bake(live);const st=new THREE.Group();st.visible=false;const sb=cyl(.19,.24,.24,8,0x7a5530);sb.position.y=.12;const ring=cyl(.165,.165,.01,8,0xd8b27a);ring.position.y=.245;ring.castShadow=false;const chip=box(.08,.03,.05,0xd8b27a);chip.position.set(.3,.02,.1);chip.rotation.y=.6;st.add(sb,ring,chip);bake(st);g.add(st);
 return {g,live,st}}
const ROCKM=new THREE.MeshLambertMaterial({vertexColors:true}),ROCKD=new THREE.MeshLambertMaterial({vertexColors:true,color:0x9a9a9a});
function makeRock(type){{const a=A('rock_'+type),e=A('rock_empty');if(a&&e){const g=new THREE.Group();a.rotation.y=e.rotation.y=rd()*6;e.visible=false;g.add(a,e);return {g,base:null,ore:a,parts:[],empty:e}}}
 const g=new THREE.Group(),body=new THREE.Group();g.add(body);const RC=mat(0x7a766d);const base=new THREE.Mesh(blob(rd()*3|0,1),RC);base.scale.set(.46,.33,.42);base.position.y=.22;base.rotation.y=rd()*6;base.castShadow=base.receiveShadow=true;body.add(base);
 const b2=new THREE.Mesh(blob(rd()*3|0,1),RC);b2.scale.set(.24,.2,.22);b2.position.set(.27,.14,.2);b2.castShadow=b2.receiveShadow=true;body.add(b2);
 const b3=new THREE.Mesh(blob(rd()*3|0,0),mat(0x726e66));b3.scale.set(.16,.12,.16);b3.position.set(-.3,.08,.18);b3.castShadow=true;body.add(b3);
 const ore=new THREE.Group(),om=mat(ROCKS[type].c);for(let k=0;k<7;k++){const o=new THREE.Mesh(blob(k%3,0),om);const a=k*.95+rd()*.4,y=.14+rd()*.22,s=.075+rd()*.04;o.scale.set(s,s*.8,s);o.position.set(Math.cos(a)*.42,y,Math.sin(a)*.37);ore.add(o)}g.add(ore);bake(ore);
 const bm=bake(body,ROCKM);return {g,base:bm,ore,parts:bm?[bm]:[]}}

/* trees (spaced so the woods feel open) */
// trees hang from a pivot at the cut height (CUT, the stump top) so a felled tree hinges off the stump
const CUT=.48,FOLIAGE={tree:1.12,oak:1.06,willow:1.0};  // height where each tree's leaves start (model units)
function addTree(type,i,j){const m=makeTree(type),piv=new THREE.Group(),tilt=new THREE.Group(),off=new THREE.Group();
 m.g.remove(m.live);off.add(m.live);off.position.y=-CUT;tilt.add(off);piv.add(tilt);piv.position.y=CUT;m.g.add(piv);
 place({kind:'tree',type,n:TREES[type].n,mesh:m.g,live:m.live,st:m.st,piv,tilt,hit:hitbox(1.8)},i,j)}
// how far from the stump centre the middle of the felled trunk lies (between the cut end and the leaves)
function trunkMid(o){const sc=o.live.scale.x||1;return FALL_SLIDE+Math.max(.2,(FOLIAGE[o.type]*sc-CUT)*.4)}
// felling: the tree hinges at the cut, topples away from the player (dir), slides off the stump and drops onto the ground.
// The part below the cut is clipped away (the stump stands in for it).
const falling=[],FALL_T=1.25,FALL_A=1.4,FALL_SLIDE=.34,FALL_Y=.16;let shake=0;
renderer.localClippingEnabled=true;
function fellTree(o,dir){o.fallen=true;o.st.visible=true;o.piv.rotation.y=dir;o.fall={t:0,sink:-1};falling.push(o);
 o.clip=new THREE.Plane(new THREE.Vector3(0,1,0),-CUT);
 o.live.traverse(m=>{if(m.isMesh){m.userData.mat0=m.material;m.material=m.material.clone();m.material.clippingPlanes=[o.clip];m.material.clipShadows=true}})}
function clearTrunk(o){if(o.fall)o.fall.sink=0;else o.live.visible=false}
function resetTree(o){o.fallen=false;o.cuts=0;o.left=0;o.fall=null;o.tilt.rotation.set(0,0,0);o.piv.position.set(0,CUT,0);o.live.visible=true;o.st.visible=false;
 o.live.traverse(m=>{if(m.isMesh&&m.userData.mat0){m.material.dispose();m.material=m.userData.mat0;delete m.userData.mat0}})}
const _q=new THREE.Quaternion(),_n=new THREE.Vector3(),_p=new THREE.Vector3();
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
function updateFalling(dt){for(let n=falling.length-1;n>=0;n--){const o=falling[n],f=o.fall;if(!f){falling.splice(n,1);continue}f.t+=dt;
  const u=Math.min(1,f.t/FALL_T);let a=FALL_A*Math.pow(u,2.6);
  if(f.t>FALL_T){const v=f.t-FALL_T;a=FALL_A-.06*Math.sin(v*14)*Math.exp(-v*5)}
  if(f.t>=FALL_T&&!f.landed){f.landed=true;sfx('fall');shake=.25}
  o.tilt.rotation.x=a;
  const sl=ease((u-.45)/.55),dr=ease((u-.35)/.65);   // slide off the stump, then drop to the ground
  o.piv.position.set(0,CUT+(FALL_Y-CUT)*dr,0);
  o.tilt.position.z=FALL_SLIDE*sl;
  if(f.sink>=0){f.sink+=dt;o.piv.position.y-=f.sink*.9;if(f.sink>.8){o.live.visible=false;o.fall=null;falling.splice(n,1)}}
  // keep everything above the cut face (in the tree's own frame) and clip the rest
  o.mesh.updateMatrixWorld(true);o.tilt.getWorldQuaternion(_q);_n.set(0,1,0).applyQuaternion(_q);o.tilt.getWorldPosition(_p);o.clip.setFromNormalAndCoplanarPoint(_n,_p)}}
for(let j=5;j<=25;j++)for(let i=4;i<=25;i++)if(isG(i,j)&&free(i,j)&&!near(i,j,'tree',1)&&rnd()<.42)addTree('tree',i,j);
for(let j=5;j<=20;j++)for(let i=34;i<=46;i++)if(isG(i,j)&&free(i,j)&&!near(i,j,'tree',1)&&rnd()<.28)addTree('oak',i,j);
for(let j=10;j<=50;j++)for(let i=38;i<=52;i++)if(isG(i,j)&&tt(i+1,j)===SA&&free(i,j)&&!near(i,j,'tree',1)&&rnd()<.55)addTree('willow',i,j);
for(let j=4;j<=59;j++)for(let i=4;i<=50;i++){const v=i>=19&&i<=46&&j>=22&&j<=47;if(!v&&isG(i,j)&&free(i,j)&&!near(i,j,null,2)&&rnd()<.03)addTree('tree',i,j)}

/* rocks: copper/tin near the mine entrance, iron further in, coal at the back */
{const c=[];for(let j=46;j<=58;j++)for(let i=5;i<=20;i++)if(T[ix(i,j)]===ST)c.push([i,j]);
 c.sort((a,b)=>Math.hypot(a[0]-20,a[1]-48)-Math.hypot(b[0]-20,b[1]-48));
 const plan=[...Array(7).fill('copper'),...Array(7).fill('tin'),...Array(7).fill('iron'),...Array(5).fill('coal')];
 const picked=[];for(const [i,j] of c){if(picked.length>=plan.length)break;if(picked.some(([a,b])=>Math.abs(a-i)<=1&&Math.abs(b-j)<=1))continue;if(rnd()<.35)continue;picked.push([i,j])}
 const first=picked.slice(0,14).sort(()=>rnd()-.5);
 [...first,...picked.slice(14)].forEach(([i,j],k)=>addRock(plan[k],i,j))}
function addRock(type,i,j){const m=makeRock(type);const o=place({kind:'rock',type,n:ROCKS[type].n,mesh:m.g,base:m.base,ore:m.ore,rparts:m.parts,hit:hitbox(.9)},i,j);
  o.setDep=on=>{if(m.empty){m.ore.visible=!on;m.empty.visible=on}else{m.ore.visible=!on;m.parts.forEach(q=>q.material=on?ROCKD:ROCKM)}};return o}

/* fishing spots on the lake's west shore */
const spots=[];
{const cands=[];for(let j=8;j<=56;j++)for(let i=40;i<W;i++)if(T[ix(i,j)]===WA&&tt(i-1,j)===SA)cands.push([i,j]);
 const pickIn=(a,b,n,type)=>{const c=cands.filter(([i,j])=>j>=a&&j<=b);for(let k=0;k<n&&c.length;k++){const [i,j]=c[Math.floor((k+.5)*c.length/n)];
  addSpot(type,i,j)}};
 pickIn(12,22,3,'lure');pickIn(26,40,4,'net');pickIn(44,52,3,'cage')}
function addSpot(type,i,j){{
  const g=new THREE.Group();const ring=mesh(geo('tor',()=>new THREE.TorusGeometry(.34,.035,4,14)),0xe8f6ff);ring.rotation.x=Math.PI/2;ring.castShadow=false;g.add(ring);
  const ring2=mesh(geo('tor2',()=>new THREE.TorusGeometry(.2,.03,4,12)),0xffffff);ring2.rotation.x=Math.PI/2;ring2.castShadow=false;g.add(ring2);
  const bub=[];for(let q=0;q<4;q++){const b=mesh(geo('bub',()=>new THREE.IcosahedronGeometry(.045,0)),0xffffff);b.castShadow=false;b.position.set((rd()-.5)*.45,0,(rd()-.5)*.45);g.add(b);bub.push(b)}
  if(type==='lure'){const f=mesh(geo('fin',()=>fl(new THREE.ConeGeometry(.05,.14,3))),0x7a8a6a);f.position.y=.05;f.castShadow=false;g.add(f);bub.push(f)}
  const o={kind:'spot',type,n:'Fishing spot',mesh:g,ring,ring2,bub,ph:rd()*6,hit:hitbox(.6)};place(o,i,j);g.position.y=-.14;o.hit.position.y=.1;spots.push(o);return o}}

/* ---------- village ---------- */
let guide,shopO;
const WOOD=0x6a4520,STONE=0x9a9284,THATCH=0xb08a4a;
function prism(len,w,h,c){return mesh(geo('pr'+len+'_'+w+'_'+h,()=>{const q=new THREE.CylinderGeometry(1,1,len,3,1);q.rotateZ(Math.PI/2);q.rotateX(-Math.PI/2);q.scale(1,h/1.5,w/1.732);return fl(q)}),c)}
function addAt(m,x,z,dy){m.position.set(x,gy(x,z)+(dy||0),z);scene.add(m);return m}
const DECO_ASSET={'Standing stone':'standing_stone',Bench:'bench','Inn sign':'inn_sign',Boulder:'rock_empty',Crate:'crate',Barrel:'barrel',Woodpile:'woodpile',Well:'well','Lamp post':'lamp','Chicken coop':'coop',Scarecrow:'scarecrow',Signpost:'signpost'};
function deco(n,x,i,j,m,h){const a=A(DECO_ASSET[n]);if(a)a.rotation.copy(m.rotation);return place({kind:'decor',n,x,mesh:a||m,hit:hitbox(h||1.2)},i,j)}
const CULL=[];  // static scenery hidden when far from the camera (objects are culled too)
function house(i,j,wall,roof,ry){{const a=A('cottage');if(a){a.position.set(i+1.5,gy(i+1.5,j+1.5),j+1.5);a.rotation.y=ry||0;scene.add(a);CULL.push(a);for(let b=0;b<3;b++)for(let c=0;c<3;c++){const q=objAt[ix(i+c,j+b)];if(q)removeObj(q);blk[ix(i+c,j+b)]=1}return}}
 const g=new THREE.Group();
 const plinth=box(2.06,.2,2.06,0x857f74);plinth.position.y=.1;const wb=box(1.9,1.2,1.9,wall);wb.position.y=.8;g.add(plinth,wb);
 for(const [x,z] of [[-.93,-.93],[.93,-.93],[-.93,.93],[.93,.93]]){const p=box(.1,1.24,.1,0x4e321a);p.position.set(x,.8,z);g.add(p)}
 for(const z of [-.96,.96]){const b=box(1.96,.08,.06,0x4e321a);b.position.set(0,1.4,z);g.add(b);const m=box(1.96,.06,.05,0x4e321a);m.position.set(0,.75,z);g.add(m)}
 const rf=prism(2.4,2.5,1.1,roof);rf.position.y=1.42+.37;g.add(rf);
 const ridge=box(2.5,.08,.12,shade(roof,.7));ridge.position.y=2.5;g.add(ridge);
 const ch=box(.28,.8,.28,0x7a746a);ch.position.set(.55,2.25,-.35);const cht=box(.34,.08,.34,0x5a554e);cht.position.set(.55,2.68,-.35);g.add(ch,cht);
 const dr=box(.44,.74,.05,0x4a2e18);dr.position.set(0,.57,.97);const df=box(.54,.82,.03,0x3a2412);df.position.set(0,.6,.955);const kn=sph(.025,5,4,0xd8a830);kn.position.set(.14,.55,1.0);g.add(df,dr,kn);
 for(const [x,z,r] of [[.6,.97,0],[-.6,.97,0],[.97,0,Math.PI/2],[-.97,0,-Math.PI/2]]){const w=new THREE.Group();w.position.set(x,.95,z);w.rotation.y=r;
  const gl=box(.32,.3,.03,0x9ad0e8,0x1a2a3a);const fr=box(.38,.36,.02,0x4e321a);fr.position.z=-.01;const s1=box(.14,.34,.03,0x3f6a3a);s1.position.set(-.25,0,.01);const s2=s1.clone();s2.position.x=.25;const fb=box(.38,.08,.1,0x6a4520);fb.position.set(0,-.22,.05);
  const fls=[0,1,2].map(q=>{const f=sph(.03,4,3,[0xf06a8a,0xffe04a,0xffffff][q]);f.position.set(-.1+q*.1,-.16,.06);return f});w.add(fr,gl,s1,s2,fb,...fls);g.add(w)}
 bake(g);g.position.set(i+1,gy(i+1,j+1),j+1);g.rotation.y=ry||0;scene.add(g);
 for(let b=0;b<2;b++)for(let a=0;a<2;a++){const q=objAt[ix(i+a,j+b)];if(q)removeObj(q);blk[ix(i+a,j+b)]=1}}
function fenceRing(i0,j0,i1,j1,gate){const ring=[];for(let i=i0;i<=i1;i++){ring.push([i,j0]);ring.push([i,j1])}for(let j=j0+1;j<j1;j++){ring.push([i0,j]);ring.push([i1,j])}
 const isGate=([i,j])=>gate&&i===gate[0]&&j===gate[1];const posts=[],rails=[];
 for(const t of ring){if(isGate(t))continue;const [i,j]=t;const q=objAt[ix(i,j)];if(q)removeObj(q);blk[ix(i,j)]=1;posts.push({x:i+.5,y:gy(i+.5,j+.5)+.32,z:j+.5,s:1,ry:rd()});
  for(const [a,b] of [[1,0],[0,1]]){const n=[i+a,j+b];if(n[0]>i1||n[1]>j1||isGate(n))continue;if(!ring.some(([x,y])=>x===n[0]&&y===n[1]))continue;
   for(const h of [.22,.46]){const x=i+.5+a/2,z=j+.5+b/2;rails.push({x,y:gy(x,z)+h,z,s:1,ry:a?0:Math.PI/2})}}}
 const pg=A.geo('fence_post'),rg=A.geo('fence_rail');
 scatter(pg||part(new THREE.CylinderGeometry(.045,.055,.64,5)),pg?VCM2:mat(0x7a5530),pg?posts.map(p=>({...p,y:p.y-.32})):posts,true);
 scatter(rg||new THREE.BoxGeometry(1,.06,.035),rg?VCM2:mat(0x8a6238),rails,true)}

{// bank: open-fronted stone hall on the north side of the plaza
 const [bi,bj]=VIL.bank;const g=new THREE.Group();
 const ch=box(.8,.45,.55,0x6e4520);ch.position.y=.23;const lid=mesh(geo('lid',()=>{const q=new THREE.CylinderGeometry(.29,.29,.84,8,1,false,0,Math.PI);q.rotateZ(Math.PI/2);return fl(q)}),0x7a4e26);lid.position.y=.45;
 const band=box(.86,.05,.6,0xd8a830);band.position.y=.42;const b2=box(.05,.5,.6,0xd8a830);b2.position.set(-.3,.42,0);const b3=b2.clone();b3.position.x=.3;const lock=box(.12,.14,.04,0xd8a830);lock.position.set(0,.4,.3);g.add(ch,lid,band,b2,b3,lock);bake(g);
 place({kind:'bank',n:'Bank chest',mesh:A('chest')||g,hit:hitbox(1)},bi,bj);
 const hall=new THREE.Group();const y0=gy(29.5,26.5);
 for(let i=27;i<=31;i++){blk[ix(i,25)]=1;const w=box(1,2,.35,STONE);w.position.set(i+.5,y0+1,25.3);hall.add(w);const c=box(1.02,.12,.4,0x7d766a);c.position.set(i+.5,y0+.1,25.3);hall.add(c)}
 for(const i of [27,31])for(let j=26;j<=27;j++){blk[ix(i,j)]=1;const w=box(.35,2,1,STONE);w.position.set(i+(i===27?.2:.8),y0+1,j+.5);hall.add(w)}
 for(const i of [27,31]){blk[ix(i,28)]=1;const p=cyl(.16,.19,2.1,10,0xc0b8a8);p.position.set(i+.5,y0+1.05,28.5);const cap=box(.46,.12,.46,0xc0b8a8);cap.position.set(i+.5,y0+2.12,28.5);const base=box(.46,.14,.46,0xc0b8a8);base.position.set(i+.5,y0+.07,28.5);hall.add(p,cap,base)}
 const roof=prism(5.6,4.6,1.2,0x7a3a2a);roof.position.set(29.5,y0+2.2+.4,27);hall.add(roof);
 const tr=box(5.6,.14,.2,0xd8a830);tr.position.set(29.5,y0+2.18,29.05);const coin=cyl(.3,.3,.06,12,0xe8b830);coin.rotation.x=Math.PI/2;coin.position.set(29.5,y0+2.55,29.2);hall.add(tr,coin);
 bake(hall);{const a=A('bank_hall');if(a){a.position.set(29.5,y0-.3,26.5);scene.add(a)}else scene.add(hall)}
 // shop stall
 const [si,sj]=VIL.shop;const sg=new THREE.Group();const ct=box(.96,.62,.6,0x8a5a2b);ct.position.y=.31;const top=box(1.02,.06,.68,0xa8743a);top.position.y=.64;sg.add(ct,top);
 for(let k=0;k<3;k++){const it=box(.12,.08,.16,[0x8c8c8c,0xb07840,0x4a5a9a][k]);it.position.set(-.3+k*.3,.71,0);it.rotation.y=k*.4;sg.add(it)}bake(sg);
 shopO=place({kind:'shop',n:"Mara's stall",mesh:A('stall')||sg,hit:hitbox(1.4)},si,sj);
 const aw=new THREE.Group();for(const [x,z] of [[si-.4,sj-.8],[si+1.4,sj-.8],[si-.4,sj+.8],[si+1.4,sj+.8]]){const p=cyl(.05,.05,1.95,6,WOOD);p.position.set(x,gy(x,z)+.97,z);aw.add(p)}
 for(let k=0;k<5;k++){const s=box(.4,.05,2,k%2?0xf0e6d0:0xb8342a);s.position.set(si-.3+k*.4,gy(si+.5,sj)+1.92,sj);s.rotation.x=.18;aw.add(s)}
 bake(aw);if(!A.has('stall'))scene.add(aw);
 for(const [i,c] of [[si-1,0x8a6a3a],[si+1,0x7a5a30]]){const cr=new THREE.Group();const b=box(.55,.55,.55,c);b.position.y=.28;const s1=box(.57,.06,.57,shade(c,.75));s1.position.y=.45;const s2=s1.clone();s2.position.y=.12;cr.add(b,s1,s2);bake(cr);deco('Crate','A crate of tool handles.',i,sj-1,cr,.7)}
 const bar=new THREE.Group();const bb=cyl(.24,.24,.55,10,0x7a5230);bb.position.y=.28;const h1=cyl(.25,.25,.04,10,0x555555);h1.position.y=.12;const h2=h1.clone();h2.position.y=.44;bar.add(bb,h1,h2);bake(bar);deco('Barrel','Smells of fish.',si+2,sj,bar,.7);
 const keeper=npc('mara')||human({shirt:0x3f6a3a,legs:0x4a3a2a,hair:0x6a3a1a,skin:0xe8b890,apron:0xe8dcc0});keeper.g.position.set(si+.5,gy(si+.5,sj-.5),sj-.5);scene.add(keeper.g);blk[ix(si,sj-1)]=1;shopO.keeper=keeper;
 // range shelter
 const [ri,rj]=VIL.range;const rg=new THREE.Group();const rb=box(.9,.7,.8,0x6d6a64);rb.position.y=.35;const rt=box(.94,.06,.84,0x2a2622);rt.position.y=.72;const mouth=box(.5,.28,.05,0xff6a1a,0xff4a00);mouth.position.set(0,.3,.41);const arch=cyl(.27,.27,.06,8,0x4d4a45);arch.rotation.x=Math.PI/2;arch.position.set(0,.36,.4);
 const chim=box(.25,1.1,.25,0x5d5a54);chim.position.set(.25,1.2,-.25);const pot=cyl(.12,.1,.14,8,0x333333);pot.position.set(-.18,.82,.05);rg.add(rb,rt,arch,mouth,chim,pot);bake(rg);
 {const a=A('range');const o=place({kind:'range',n:'Range',mesh:a||rg,hit:hitbox(1.2),mouth},ri,rj);if(a)o.mesh.rotation.y=Math.PI}
 const sh=new THREE.Group();for(const [x,z] of [[ri-.8,rj-.8],[ri+1.8,rj-.8],[ri-.8,rj+1.8],[ri+1.8,rj+1.8]]){const p=cyl(.07,.08,1.95,6,WOOD);p.position.set(x,gy(x,z)+.97,z);sh.add(p)}
 const sr=prism(3,3.2,.9,THATCH);sr.position.set(ri+.5,gy(ri+.5,rj+.5)+2.2,rj+.5);sh.add(sr);bake(sh);if(!A.has('range'))scene.add(sh);
 const wp=new THREE.Group();for(let k=0;k<6;k++){const l=cyl(.07,.07,.7,6,0x7a5530);l.rotation.z=Math.PI/2;l.position.set(0,.08+Math.floor(k/3)*.13,(k%3-1)*.15+(k>2?.07:0));wp.add(l)}bake(wp);deco('Woodpile','Firewood for the range.',ri-1,rj,wp,.5);
 // well
 const [wi,wj]=VIL.well;const wg=new THREE.Group();const wr=cyl(.42,.47,.5,12,0x8a857a);wr.position.y=.25;const wl=cyl(.44,.44,.06,12,0x9a958a);wl.position.y=.52;const wa=cyl(.33,.33,.02,12,0x2a5a8a);wa.position.y=.45;wa.castShadow=false;
 const wp1=cyl(.04,.04,1.15,6,WOOD);wp1.position.set(-.38,.8,0);const wp2=wp1.clone();wp2.position.x=.38;const axle=cyl(.03,.03,.8,6,WOOD);axle.rotation.z=Math.PI/2;axle.position.y=1.05;const bk=cyl(.08,.07,.13,7,0x7a5230);bk.position.y=.8;
 const wroof=prism(1.1,1,.45,0x7a3a2a);wroof.rotation.y=Math.PI/2;wroof.position.y=1.5;wg.add(wr,wl,wa,wp1,wp2,axle,bk,wroof);bake(wg);
 deco('Well','The water looks cold and clear.',wi,wj,wg,1.4);
 // lamp posts at the plaza corners
 for(const [i,j] of [[27,30],[35,30],[27,36],[35,36]]){const lg=new THREE.Group();const p=cyl(.05,.07,1.7,6,0x3a3a3a);p.position.y=.85;const arm=box(.3,.04,.04,0x3a3a3a);arm.position.set(.12,1.62,0);const ln=box(.16,.2,.16,0xffd27a,0xd8901a);ln.position.set(.25,1.5,0);const lt=cone(.13,.1,4,0x3a3a3a);lt.position.set(.25,1.65,0);lt.rotation.y=Math.PI/4;const b=cyl(.12,.14,.1,6,0x3a3a3a);b.position.y=.05;lg.add(p,arm,ln,lt,b);bake(lg);lg.rotation.y=Math.atan2(31-i,33-j)-Math.PI/2;deco('Lamp post','It lights the square at night.',i,j,lg,1.8)}
 // houses facing the plaza
 for(const [i,j,c,r,ry] of [[22,27,0xe6dcc0,0x7a3a2a,Math.PI/2],[22,37,0xd9cfb0,0x5a4a6a,Math.PI/2],[38,36,0xe0d6bc,0x6a4a2a,-Math.PI/2],[37,23,0xd6cdb4,0x7a3a2a,0],[25,41,0xe2d8c0,0x8a4a2a,Math.PI],[35,41,0xd8cfb8,THATCH,Math.PI]])house(i,j,c,r,ry);
 // chicken pen with coop
 const [pa,pb,pc,pd]=VIL.pen;fenceRing(pa,pb,pc,pd,[pa,pb+2]);
 const coop=new THREE.Group();const cb=box(.8,.55,.7,0x8a6238);cb.position.y=.4;const cr=prism(.9,.9,.4,0x7a3a2a);cr.rotation.y=Math.PI/2;cr.position.y=.88;const legs=[[-.35,-.3],[.35,-.3],[-.35,.3],[.35,.3]].map(([x,z])=>{const l=box(.06,.14,.06,WOOD);l.position.set(x,.07,z);return l});const hole=box(.2,.22,.02,0x2a1a0a);hole.position.set(0,.38,.36);coop.add(cb,cr,hole,...legs);bake(coop);deco('Chicken coop','Warm, smelly and full of feathers.',pc-1,pb+1,coop,1);
 // farm: fenced cabbage patch with a scarecrow
 const [fa,fb,fc,fd]=VIL.farm;fenceRing(fa,fb,fc,fd,[fc,fb+3]);
 const cabs=[];for(let j=fb+1;j<fd;j++)for(let i=fa+1;i<fc;i++)for(let q=0;q<2;q++){const x=i+.3+q*.4,z=j+.5+(rd()-.5)*.1;cabs.push({x,y:gy(x,z)+.08,z,s:.13+rd()*.03,sy:.11,ry:rd()*6,c:[0x7aa84a,0x8ab85a,0x6a9a40][(rd()*3)|0]})}
 scatter(blob(1,1),WHITE(),cabs,true);
 const sc=new THREE.Group();const sp=cyl(.03,.035,1.3,5,WOOD);sp.position.y=.65;const sa=cyl(.025,.025,.9,5,WOOD);sa.rotation.z=Math.PI/2;sa.position.y=1;const ss=cyl(.12,.16,.4,7,0x8a6a3a);ss.position.y=.95;const shd=sph(.11,6,5,0xd8c08a);shd.position.y=1.28;const hat=cone(.18,.18,7,0x6a5a3a);hat.position.y=1.42;const brim=cyl(.22,.22,.02,8,0x6a5a3a);brim.position.y=1.36;sc.add(sp,sa,ss,shd,hat,brim);bake(sc);deco('Scarecrow','The crows do not seem worried.',fa+3,fb+3,sc,1.5);
 // signpost south of the village
 const sgn=new THREE.Group();const spo=cyl(.04,.05,1.4,5,WOOD);spo.position.y=.7;sgn.add(spo);for(const [y,r] of [[1.25,0],[1.05,Math.PI/2],[.85,-.4]]){const pl=box(.5,.12,.03,0x9a7448);pl.position.set(.2,y,0);const pv=new THREE.Group();pv.rotation.y=r;pv.position.y=0;pv.add(pl);sgn.add(pv)}bake(sgn);
 {const o=deco('Signpost','West: the mine. East: the lake. North: the woods. South: the road to Saltmere.',33,45,sgn,1.5);o.kind='sign';o.dest='ashvale'}
 // guide
 const gh=npc('fennick')||human({shirt:0x6a4a8a,legs:0x3a2a4a,hair:0xd8d8d8,skin:0xe0b088,beard:0xe0e0e0,robe:true,hood:0x4a3a6a,staff:true});
 const [gi,gj]=VIL.guide;guide=place({kind:'guide',n:'Old Fennick',mesh:gh.g,hit:hitbox(1.5),h:gh},gi,gj);gh.g.rotation.y=.6}

/* ---------- the road south ---------- */
// Its own random stream, so nothing here moves Ashvale's trees and rocks.
const sr=(()=>{let a=9157;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}})();
function prop(name,x,y,z,ry,sc){const a=A(name);if(!a)return null;a.position.set(x,y,z);a.rotation.y=ry||0;if(sc)a.scale.setScalar(sc);scene.add(a);CULL.push(a);return a}
function sign(dest,i,j,text){const g=A('signpost')||(()=>{const q=new THREE.Group();const p=cyl(.04,.05,1.4,5,WOOD);p.position.y=.7;const b=box(.5,.12,.03,0x9a7448);b.position.set(.2,1.2,0);q.add(p,b);return q})();
 const o=place({kind:'sign',n:'Signpost',x:text,dest,mesh:g,hit:hitbox(1.5)},i,j);return o}
function lampAt(i,j,ry){const g=A('lamp')||(()=>{const q=new THREE.Group();const p=cyl(.05,.07,1.7,6,0x3a3a3a);p.position.y=.85;q.add(p);return q})();g.rotation.y=ry||0;return place({kind:'decor',n:'Lamp post',x:'An iron lamp post.',mesh:g,hit:hitbox(1.8)},i,j)}
function campfire(i,j){return place({kind:'fire',n:'Campfire',mesh:makeFire(),hit:hitbox(.8),until:Infinity},i,j)}
// Southwood: a travellers' camp in a clearing
{const fx=ROADX(84)-6;campfire(fx,84);deco('Bench','A log bench by the fire.',fx,82,box(1.2,.4,.4,0x7a5a36));deco('Bench','A log bench by the fire.',fx-2,84,box(1.2,.4,.4,0x7a5a36)).mesh.rotation.y=Math.PI/2}
// the Ferrow bridge and fishing on the river
let bridgeX=0;{const bx=ROADX(RIVER(ROADX(113))),rc=RIVER(bx);bridgeX=bx;prop('bridge',bx+1,.3,rc+.5,0);
 const bank=(i,j)=>T[ix(i,j)]===WA&&(tt(i,j-1)===SA||tt(i,j+1)===SA);
 for(const [di,type] of [[-9,'lure'],[-5,'net'],[6,'net'],[10,'lure'],[15,'lure']]){const i=bx+di;for(let j=RIVER(i)-1;j<=RIVER(i)+1;j++)if(bank(i,j)&&!objAt[ix(i,j)]){addSpot(type,i,j);break}}}
// the Old Watch: a ruined tower on the eastern hill, with good rock around it
{const ti=47,tj=137;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++)blk[ix(ti+a,tj+b)]=1;
 const r=prop('ruin_tower',ti+.5,gy(ti+.5,tj+.5)-.05,tj+.5,.4);
 const ruin=place({kind:'decor',n:'The Old Watch',x:'A watchtower from before Ashvale was built. Nobody remembers who kept it.',mesh:new THREE.Group(),hit:hitbox(3)},ti,tj);
 const cand=[];for(let j=127;j<=142;j++)for(let i=39;i<=54;i++)if(T[ix(i,j)]===ST&&free(i,j)&&Math.hypot(i-ti,j-tj)>2.2)cand.push([i,j]);
 cand.sort((a,b)=>Math.hypot(a[0]-41,a[1]-133)-Math.hypot(b[0]-41,b[1]-133));
 const plan=['copper','tin','iron','iron','iron','coal','coal','coal','iron','coal'],got=[];
 for(const [i,j] of cand){if(got.length>=plan.length)break;if(got.some(([a,b])=>Math.abs(a-i)<=1&&Math.abs(b-j)<=1))continue;got.push([i,j])}
 got.forEach(([i,j],k)=>addRock(plan[k],i,j))}
// Ferrow Inn: halfway house with a hearth, lamps and a signpost
{const {i,j}=INN;house(i,j,0xe0d6bc,0x2e4a6a,Math.PI/2);
 deco('Inn sign','The Ferrow Inn. Warm beds, warmer stew.',i+3,j+3,box(.1,2,.1,WOOD));campfire(i+4,j+5);
 deco('Bench','A bench worn smooth by travellers.',i+2,j+5,box(1.2,.4,.4,0x7a5a36));deco('Barrel','Ale, by the smell of it.',i,j+3,cyl(.22,.24,.56,8,0x7a5230));
 lampAt(i+3,j-1,0);lampAt(i+3,j+6,0);deco('Well','Cold, clear water.',i-1,j+5,cyl(.5,.5,.8,10,0x8a847a),1.6);
 sign('inn',INN.sign[0],INN.sign[1],'North: Ashvale. South: Saltmere, by the sea.')}
// Bramble Moor: a ring of standing stones and the odd boulder
{const cx=16,cz=190;for(let k=0;k<7;k++){const a=k/7*Math.PI*2,i=Math.round(cx+Math.cos(a)*3.2),j=Math.round(cz+Math.sin(a)*3.2);if(free(i,j)){const o=deco('Standing stone','Old stones, set in a ring by someone who knew why.',i,j,box(.5,1.7,.32,0x8a857a),2);o.mesh.rotation.y=a}}
 for(let k=0;k<14;k++){const i=6+Math.floor(sr()*52),j=172+Math.floor(sr()*38);if(isG(i,j)&&free(i,j)&&Math.abs(i-ROADX(j))>3){const o=deco('Boulder','A big grey boulder.',i,j,ico(.4,0x8a857a),1);o.mesh.rotation.y=sr()*6;o.mesh.scale.setScalar(.8+sr()*.6)}}}
// Saltmere: bank, Wren's fletching stall, houses, the quay and pier, boats and the lighthouse
let wrenO;
{const [bi,bj]=SALT.bank;place({kind:'bank',n:'Bank chest',mesh:A('chest')||box(.8,.5,.55,0x6e4520),hit:hitbox(1)},bi,bj);
 for(let i=bi-2;i<=bi+2;i++)blk[ix(i,bj-1)]=1;for(const i of [bi-2,bi+2]){for(let j=bj;j<=bj+1;j++)blk[ix(i,j)]=1;blk[ix(i,bj+2)]=1}
 prop('bank_hall',bi+.5,gy(bi+.5,bj+.5)-.3,bj+.5,0);
 const [si,sj]=SALT.shop;const st=A('stall')||box(1,.64,.62,0x8a5a2b);
 wrenO=place({kind:'fshop',n:"Wren's fletching stall",mesh:st,hit:hitbox(1.4)},si,sj);
 const wr=npc('wren')||human({shirt:0x3e5a3a,legs:0x4a4238,hair:0x2a1c12,skin:0xb98060});wr.g.position.set(si+.5,gy(si+.5,sj-.5),sj-.5);scene.add(wr.g);blk[ix(si,sj-1)]=1;wrenO.keeper=wr;
 for(const [i,j,ry] of [[19,226,Math.PI/2],[19,231,Math.PI/2],[31,220,0],[24,238,Math.PI],[30,238,Math.PI],[40,226,-Math.PI/2],[40,237,-Math.PI/2],[20,236,Math.PI/2]])house(i,j,0xd8d0c0,0x3a4a5a,ry);
 for(const [i,j] of [[24,226],[37,226],[24,236],[37,233]])lampAt(i,j,0);
 deco('Well','Fresh water for the town.',30,230,cyl(.5,.5,.8,10,0x8a847a),1.6);
 for(const [n,i,j] of [['Crate',44,232],['Barrel',45,235],['Crate',44,236],['Barrel',43,231]])deco(n,n==='Crate'?'Salted fish, packed for the road.':'Rope and tar.',i,j,box(.56,.56,.56,0x8a6a3a));
 const [p0,pj,p1]=SALT.pier;for(let i=p0+1;i<=p1;i++)for(const j of [pj,pj+1])prop('pier',i+.5,.3,j+.5,j===pj?Math.PI/2:-Math.PI/2);
 prop('rowboat',51.5,-.12,231.2,.3);prop('rowboat',55.5,-.12,236.6,-.4);prop('rowboat',48.5,-.12,237.2,1.2);
 const lh=prop('lighthouse',60.5,-.2,252.5,0);const rk=prop('rock_empty',60.5,-.6,252.5,0,4.2);
 let n=0;for(const [i,j] of [[p1+1,pj],[p1+1,pj+1],[p1-2,pj-1],[p1-5,pj+2],[p1-8,pj-1]]){if(T[ix(i,j)]===WA&&!objAt[ix(i,j)]){addSpot(n<2?'cage':n<4?'lure':'net',i,j);n++}}
 sign('saltmere',SALT.sign[0],SALT.sign[1],'North: Ferrow Inn and Ashvale.')}
// trees along the whole way south (willows by the river, oaks on the hills and moor)
for(let j=64;j<=210;j++)for(let i=3;i<=60;i++){if(!isG(i,j)||!free(i,j)||Math.abs(i+.5-ROADX(j)-1)<2.6||near(i,j,null,1))continue;
 const riv=Math.abs(j-RIVER(i))<=3,p=j<104?.3:riv?.35:j<152?.07:j<170?.05:.03;if(sr()>=p)continue;
 addTree(riv?'willow':j<104?(sr()<.12?'oak':'tree'):(sr()<.55?'oak':'tree'),i,j)}
for(let j=212;j<=256;j++)for(let i=3;i<=60;i++)if(isG(i,j)&&free(i,j)&&!near(i,j,null,2)&&(i<18||j>244)&&sr()<.05)addTree('tree',i,j);

/* ---------- ground detail ---------- */
{const tuft=merge([0,1,2,3].map(k=>part(new THREE.ConeGeometry(.028,.24,3,1,true),(k-1.5)*.03,.11,(k%2)*.02,(rd()-.5)*.5,k*1.6,(rd()-.5)*.6)));
 const tufts=[],flowers=[],pebbles=[],bushes=[],reeds=[],tops=[],pads=[],buds=[],stems=[],caps=[],logs=[];
 const GR=[0x5a8a35,0x689c3e,0x4f7d2e,0x77a845];
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){const t=T[ix(i,j)],o=objAt[ix(i,j)];
  if(t===G){for(let q=0;q<3;q++)if(rd()<.45){const x=i+rd(),z=j+rd();tufts.push({x,y:gy(x,z)-.01,z,s:.8+rd()*.7,ry:rd()*6,c:GR[(rd()*4)|0]})}
   if(!o&&rd()<.05){const n=3+(rd()*4|0),cx=i+rd(),cz=j+rd(),c=[0xffe04a,0xf06a8a,0xffffff,0xa07af0,0xff8a3a][(rd()*5)|0];for(let q=0;q<n;q++){const x=cx+(rd()-.5)*.5,z=cz+(rd()-.5)*.5;flowers.push({x,y:gy(x,z)+.12,z,s:.055+rd()*.02,c});stems.push({x,y:gy(x,z)+.05,z,s:1,c:0x4a7a2a})}}
   if(!o&&!blk[ix(i,j)]&&rd()<.022){const x=i+.2+rd()*.6,z=j+.2+rd()*.6,s=.22+rd()*.2;bushes.push({x,y:gy(x,z)+s*.45,z,s,sy:s*.75,ry:rd()*6,c:[0x4a7a30,0x557f35,0x3f6e2a][(rd()*3)|0]})}
   if(!o&&rd()<.03&&i<27&&j<27){const x=i+rd(),z=j+rd();stems.push({x,y:gy(x,z)+.04,z,s:1.4,c:0xeee6d6});caps.push({x,y:gy(x,z)+.1,z,s:.06+rd()*.02,sy:.04,c:rd()<.5?0xc8342a:0x9a6a3a})}}
  if((t===G&&rd()<.04)||(t===ST&&rd()<.5)||(t===D&&rd()<.12)||(t===SA&&rd()<.08)){const x=i+rd(),z=j+rd(),s=.04+rd()*.07;pebbles.push({x,y:gy(x,z)+s*.3,z,s,sy:s*.6,ry:rd()*6,c:[0x8a857a,0x77736b,0x9a9488][(rd()*3)|0]})}
  if(t===SA&&rd()<.45){let w=0;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])if(tt(i+a,j+b)===WA)w=1;if(w){const cx=i+rd(),cz=j+rd(),n=4+(rd()*4|0);for(let q=0;q<n;q++){const x=cx+(rd()-.5)*.35,z=cz+(rd()-.5)*.35,h=.7+rd()*.5;reeds.push({x,y:gy(x,z)+h*.3,z,s:1,sy:h,rx:(rd()-.5)*.2,rz:(rd()-.5)*.2,c:[0x6a8a3a,0x7a9a44][q%2]});if(rd()<.5)tops.push({x,y:gy(x,z)+h*.62,z,s:1,c:0x6a4a2a})}}}
  if(t===WA&&!o&&rd()<.1){const x=i+.2+rd()*.6,z=j+.2+rd()*.6,s=.7+rd()*.6;pads.push({x,y:-.09,z,s,sy:1,ry:rd()*6,c:[0x4a8a3a,0x5a9a44][(rd()*2)|0]});if(rd()<.3)buds.push({x:x+.05,y:-.04,z,s:.05,c:rd()<.5?0xf4a8c8:0xffffff})}}
 // fallen logs in the woods
 for(let k=0;k<10;k++){const i=5+(rd()*20|0),j=5+(rd()*20|0);if(!isG(i,j)||objAt[ix(i,j)])continue;const x=i+.5,z=j+.5;logs.push({x,y:gy(x,z)+.1,z,s:1,ry:rd()*6})}
 scatter(new THREE.IcosahedronGeometry(1,0),WHITE(),flowers,false);
 scatter(part(new THREE.CylinderGeometry(.006,.008,.1,3)),WHITE(),stems,false);
 scatter(blob(2,1),WHITE(),bushes,true);
 scatter(part(new THREE.CylinderGeometry(.008,.014,.6,4)),WHITE(),reeds,false);
 scatter(part(new THREE.CylinderGeometry(.025,.025,.12,6)),WHITE(),tops,false);
 scatter(part(new THREE.CylinderGeometry(.18,.18,.015,8,1,false,.3,Math.PI*2-.4)),WHITE(),pads,false);
 scatter(new THREE.IcosahedronGeometry(1,0),WHITE(),buds,false);
}

/* ---------- player ---------- */
const P={x:SPAWN[0]+.5,z:SPAWN[1]+.5,i:SPAWN[0],j:SPAWN[1],path:[],rot:0,face:0,pending:null,action:null,anim:'idle',moving:false};
/* smithy by the west road: furnace (mouth facing the road) and anvil, with coal and a water barrel */
let furnaceO,anvilO;
{let fm=A('furnace');if(!fm){fm=new THREE.Group();const b=box(1,1.1,1,0x6d6a64);b.position.y=.55;const c=box(.4,1,.4,0x5d5a54);c.position.set(0,1.5,-.2);fm.add(b,c)}
 const mouth=new THREE.Mesh(new THREE.PlaneGeometry(.34,.22),new THREE.MeshBasicMaterial({color:0xff7a2a}));mouth.position.set(0,.36,.57);fm.add(mouth);
 furnaceO=place({kind:'furnace',n:'Furnace',mesh:fm,hit:hitbox(1.6),glow:mouth},22,31);
 let am=A('anvil');if(!am){am=new THREE.Group();const s=cyl(.2,.23,.34,7,0x6a4a2c);s.position.y=.17;const t=box(.4,.12,.17,0x55575b);t.position.y=.56;am.add(s,t)}
 const ag=new THREE.Group();am.rotation.y=Math.PI/2;ag.add(am);
 anvilO=place({kind:'anvil',n:'Anvil',mesh:ag,hit:hitbox(.9)},24,31);
 deco('Crate','A crate heaped with coal for the furnace.',20,31,box(.56,.56,.56,0x3a3a3a));
 deco('Barrel','Quenching water.',25,30,cyl(.22,.24,.56,8,0x7a5230))}

const pl=npc('adventurer')||human({shirt:0x2f5a9a,legs:0x5a4a3a,hair:0x5a3a1c,skin:0xf0c49a});scene.add(pl.g);P.parts=pl.p;P.rig=pl.mixer?pl:null;

/* held tools: built along +z from the hand */
const WIRE=new THREE.MeshBasicMaterial({color:0xd8d0b0,wireframe:true});
const PROP={knife:'prop_knife',hammer:'prop_hammer',axe:'prop_axe',pick:'prop_pickaxe',net:'prop_net',rod:'prop_rod',pot:'prop_pot',pan:'prop_pan',tinderbox:'prop_tinderbox'};
function setTool(k,tier){if(P.rig){if(P.prop){P.prop.parent&&P.prop.parent.remove(P.prop);P.prop=null}const pr=k&&A(PROP[k]);if(pr){attachProp(P.rig,pr);P.prop=pr}return}
 const t=P.parts.tool;while(t.children.length)t.remove(t.children[0]);if(!k)return;
 const hc=TCOL[tier||0];
 const handle=len=>{const h=cyl(.02,.026,len,6,0x6a4520);h.rotation.x=Math.PI/2;h.position.z=len/2-.06;const grip=cyl(.03,.03,.12,6,0x3a2616);grip.rotation.x=Math.PI/2;grip.position.z=0;t.add(h,grip)};
 if(k==='axe'){handle(.6);const head=mesh(geo('axehead',()=>{const s=new THREE.Shape();s.moveTo(0,-.05);s.lineTo(.06,-.06);s.quadraticCurveTo(.16,-.1,.17,0);s.quadraticCurveTo(.16,.1,.06,.06);s.lineTo(0,.05);s.closePath();
   const q=new THREE.ExtrudeGeometry(s,{depth:.025,bevelEnabled:false});q.translate(0,0,-.0125);q.applyMatrix4(new THREE.Matrix4().set(0,0,1,0,1,0,0,0,0,1,0,0,0,0,0,1));return fl(q)}),hc);head.position.set(0,-.02,.48);head.rotation.x=Math.PI;const sock=box(.05,.06,.07,shade(hc,.8));sock.position.set(0,0,.48);t.add(head,sock)}
 else if(k==='pick'){handle(.6);const a=cone(.028,.26,5,hc);a.position.set(0,.13,.5);a.rotation.x=-.25;const b=cone(.028,.26,5,hc);b.position.set(0,-.13,.5);b.rotation.x=Math.PI+.25;const sock=box(.06,.07,.07,shade(hc,.8));sock.position.set(0,0,.5);t.add(a,b,sock)}
 else if(k==='net'){handle(.65);const r=mesh(geo('ntor',()=>new THREE.TorusGeometry(.13,.012,4,12)),0xb8a880);r.position.z=.75;r.rotation.y=Math.PI/2;const bag=new THREE.Mesh(geo('nbag',()=>new THREE.CylinderGeometry(.12,.03,.2,8,2,true)),WIRE);bag.position.set(0,-.1,.75);t.add(r,bag)}
 else if(k==='rod'){const h=cyl(.008,.022,1.5,5,0x7a5a2a);h.rotation.x=Math.PI/2.6;h.position.set(0,.3,.58);const reel=cyl(.035,.035,.025,8,0x888888);reel.rotation.z=Math.PI/2;reel.position.set(.03,.04,.12);t.add(h,reel)}
 else if(k==='pot'){const cg=new THREE.Mesh(geo('pot',()=>new THREE.CylinderGeometry(.13,.13,.32,8,2,true,0,Math.PI)),new THREE.MeshBasicMaterial({color:0x8a6a3a,wireframe:true}));cg.rotation.z=Math.PI/2;cg.position.set(0,-.05,.22);const base=box(.32,.02,.26,0x7a5a30);base.position.set(0,-.06,.22);t.add(cg,base)}}

/* ---------- chickens ---------- */
const chickens=[];
const PEN={i0:VIL.pen[0]+1,j0:VIL.pen[1]+1,i1:VIL.pen[2]-1,j1:VIL.pen[3]-1};
for(let k=0;k<5;k++){const ca=A('chicken');if(ca){const g=new THREE.Group(),hd=new THREE.Group();hd.add(ca);g.add(hd);
  const i=PEN.i0+k%(PEN.i1-PEN.i0+1),j=PEN.j0+((k/2)|0)%(PEN.j1-PEN.j0+1);g.position.set(i+.5,gy(i+.5,j+.5),j+.5);scene.add(g);
  const o={kind:'chicken',n:'Chicken',g,hd,x:i+.5,z:j+.5,tx:i+.5,tz:j+.5,wait:rd()*3,mesh:g,hit:hitbox(.5)};o.hit.userData.o=o;g.add(o.hit);hits.push(o.hit);chickens.push(o);continue}
 const g=new THREE.Group(),Wh=0xf4f0e6,Rd=0xd23a2a,Or=0xe8a33a;
 const b=sph(.16,8,5,Wh);b.scale.set(1,.85,1.25);b.position.y=.3;const br=sph(.11,7,5,Wh);br.position.set(0,.29,.13);
 const wings=[-1,1].map(s=>{const w=sph(.1,6,4,0xe6dfd0);w.scale.set(.35,.7,1.15);w.position.set(s*.15,.32,-.01);return w});
 const t1=cone(.08,.2,5,0xeae4d6);t1.position.set(0,.43,-.2);t1.rotation.x=-.8;const t2=cone(.06,.16,5,0xddd6c6);t2.position.set(0,.4,-.23);t2.rotation.x=-1.1;
 const hd=new THREE.Group();hd.position.set(0,.46,.15);const h=sph(.072,7,5,Wh);
 const comb=[-.02,.01,.04].map((z,q)=>{const c=sph(.024-q*.003,5,4,Rd);c.position.set(0,.075-q*.005,z);return c});
 const wat=sph(.022,5,4,Rd);wat.scale.set(1,1.6,1);wat.position.set(0,-.055,.06);const bk=cone(.022,.07,4,Or);bk.rotation.x=Math.PI/2;bk.position.set(0,0,.085);
 const ey=[-1,1].map(s=>{const e=sph(.012,4,3,0x111111);e.position.set(s*.05,.015,.045);return e});hd.add(h,...comb,wat,bk,...ey);
 const legs=[-1,1].map(s=>{const l=cyl(.011,.011,.18,4,Or);l.position.set(s*.05,.1,0);const f=box(.05,.012,.08,Or);f.position.set(s*.05,.006,.02);return [l,f]}).flat();
 g.add(b,br,...wings,t1,t2,hd,...legs);bake(g,null,[hd]);bake(hd);
 const i=PEN.i0+k%(PEN.i1-PEN.i0+1),j=PEN.j0+((k/2)|0)%(PEN.j1-PEN.j0+1);g.position.set(i+.5,gy(i+.5,j+.5),j+.5);scene.add(g);
 const o={kind:'chicken',n:'Chicken',g,hd,x:i+.5,z:j+.5,tx:i+.5,tz:j+.5,wait:rd()*3,mesh:g,hit:hitbox(.5)};o.hit.userData.o=o;g.add(o.hit);hits.push(o.hit);chickens.push(o)}

/* ---------- fire ---------- */
function makeFire(){const g=new THREE.Group();
 for(let k=0;k<7;k++){const s=new THREE.Mesh(blob(k%3,0),mat(0x77736b));const a=k/7*Math.PI*2;s.scale.set(.07,.05,.07);s.position.set(Math.cos(a)*.28,.03,Math.sin(a)*.28);s.castShadow=true;g.add(s)}
 for(let k=0;k<3;k++){const l=cyl(.05,.055,.5,6,0x5a3a1c);l.rotation.z=Math.PI/2.4;l.rotation.y=k*2.1;l.position.y=.1;g.add(l)}
 const glow=cyl(.2,.2,.02,8,0xff5a1a,0xff3a00);glow.position.y=.04;glow.castShadow=false;
 const f1=cone(.22,.55,6,0xff7a1a,0xff4a00);f1.position.y=.36;f1.castShadow=false;const f2=cone(.13,.38,5,0xffd23a,0xffaa00);f2.position.y=.3;f2.castShadow=false;
 const f3=cone(.1,.3,5,0xff9a2a,0xff6a00);f3.position.set(.1,.25,.05);f3.castShadow=false;g.add(glow,f1,f2,f3);g.userData.f=[f1,f2,f3];return g}
function spawnFire(i,j){const o={kind:'fire',n:'Fire',mesh:makeFire(),hit:hitbox(.8),until:now()+45+Math.random()*30};place(o,i,j);return o}

/* ---------- markers & particles ---------- */
const mark=new THREE.Group();{const mm=new THREE.MeshBasicMaterial({color:0xffff00,transparent:true,depthTest:false});const a=new THREE.Mesh(new THREE.BoxGeometry(.5,.02,.08),mm),b=a.clone();a.rotation.y=Math.PI/4;b.rotation.y=-Math.PI/4;mark.add(a,b);mark.renderOrder=5;mark.visible=false;mark.userData.m=mm;scene.add(mark)}
let markT=0;
function marker(x,z,red){mark.position.set(x,gy(x,z)+.06,z);mark.userData.m.color.setHex(red?0xff2a2a:0xffff00);mark.visible=true;markT=.7}
const parts=[];
function burst(){for(let k=0;k<36;k++){const m=box(.08,.08,.08,[0xffd84a,0xff6a3a,0x6aff8a,0x6ac8ff,0xffffff][k%5],0x333333);m.castShadow=false;m.position.set(P.x,gy(P.x,P.z)+1.2,P.z);const a=Math.random()*6.28,u=Math.random()*3+2;parts.push({m,v:new THREE.Vector3(Math.cos(a)*1.6,u,Math.sin(a)*1.6),life:1.4});scene.add(m)}}
