/* Ashvale: three.js renderer, lights, mesh helpers, sky and the humanoid builder
   Plain script (no modules). Files load in order from index.html and share top-level names. */
/* ---------- renderer ---------- */
const cv=$('c');
const renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
renderer.shadowMap.enabled=true;
const scene=new THREE.Scene();
const SKY=0xaad6ee;scene.background=new THREE.Color(SKY);scene.fog=new THREE.Fog(SKY,30,82);
const camera=new THREE.PerspectiveCamera(45,1,.1,220);
scene.add(new THREE.HemisphereLight(0xe2f1ff,0x4d5a32,.62));
const sun=new THREE.DirectionalLight(0xfff0d0,.62);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
{const c=sun.shadow.camera;c.left=-16;c.right=16;c.top=16;c.bottom=-16;c.near=1;c.far=60}
sun.shadow.bias=-.0015;scene.add(sun,sun.target);

/* ---------- materials & geometry helpers ---------- */
const MC={};
function mat(c,em){const k=c+'|'+(em||0);return MC[k]||(MC[k]=new THREE.MeshLambertMaterial({color:c,emissive:em||0}))}
function fl(g){const n=g.index?g.toNonIndexed():g;n.computeVertexNormals();return n}
const GC={};
function geo(k,f){return GC[k]||(GC[k]=f())}
function mesh(g,c,em){const m=new THREE.Mesh(g,typeof c==='object'?c:mat(c,em));m.castShadow=true;m.receiveShadow=true;return m}
function box(w,h,d,c,em){return mesh(geo('b'+w+'_'+h+'_'+d,()=>new THREE.BoxGeometry(w,h,d)),c,em)}
function cyl(rt,rb,h,s,c,em){return mesh(geo('c'+rt+'_'+rb+'_'+h+'_'+s,()=>fl(new THREE.CylinderGeometry(rt,rb,h,s))),c,em)}
function cone(r,h,s,c,em){return mesh(geo('k'+r+'_'+h+'_'+s,()=>fl(new THREE.ConeGeometry(r,h,s))),c,em)}
function sph(r,ws,hs,c){return mesh(geo('s'+r+'_'+ws+'_'+hs,()=>fl(new THREE.SphereGeometry(r,ws,hs))),c)}
function ico(r,c){return mesh(geo('i'+r,()=>new THREE.IcosahedronGeometry(r,0)),c)}
function dod(r,c){return mesh(geo('d'+r,()=>new THREE.DodecahedronGeometry(r,0)),c)}
// nudge every corner of a faceted geometry by the same random offset, so shapes look hand-made without tearing
function jit(g,amt){const p=g.attributes.position,m=new Map();for(let k=0;k<p.count;k++){const x=p.getX(k),y=p.getY(k),z=p.getZ(k),key=Math.round(x*500)+','+Math.round(y*500)+','+Math.round(z*500);let o=m.get(key);if(!o){o=[(rd()-.5)*amt,(rd()-.5)*amt,(rd()-.5)*amt];m.set(key,o)}p.setXYZ(k,x+o[0],y+o[1],z+o[2])}g.computeVertexNormals();return g}
// a few lumpy blobs (foliage, rocks, clouds), reused everywhere
function blob(n,detail){return geo('blob'+n+'_'+detail,()=>jit(fl(new THREE.IcosahedronGeometry(1,detail)),detail?.28:.38))}
const HITM=new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false});
function hitbox(h){const m=new THREE.Mesh(geo('h'+h,()=>new THREE.BoxGeometry(.96,h,.96)),HITM);m.position.y=h/2;m.layers.set(1);return m}
// Merge the plain-coloured meshes under `root` into one vertex-coloured mesh (one draw call).
// Skips emissive, transparent and wireframe parts, hitboxes, and anything under `skip` groups.
// shallow=true only merges root's direct children (used for animated joints).
const VCM=new THREE.MeshLambertMaterial({vertexColors:true});
function bake(root,material,skip,shallow){root.updateMatrixWorld(true);const inv=new THREE.Matrix4().copy(root.matrixWorld).invert(),M=new THREE.Matrix4(),list=[],drop=[];
 const walk=o=>{for(const c of o.children){if(skip&&skip.includes(c))continue;
  if(c.isMesh&&!c.isInstancedMesh){const m=c.material;if(m!==HITM&&!m.vertexColors&&!m.wireframe&&!m.transparent&&!(m.emissive&&m.emissive.getHex())){
   const g=c.geometry.index?c.geometry.toNonIndexed():c.geometry.clone();M.multiplyMatrices(inv,c.matrixWorld);g.applyMatrix4(M);
   const n=g.attributes.position.count,col=new Float32Array(n*3);for(let k=0;k<n;k++){col[k*3]=m.color.r;col[k*3+1]=m.color.g;col[k*3+2]=m.color.b}list.push([g,col]);drop.push(c);continue}}
  if(!shallow&&!c.isMesh)walk(c)}};
 walk(root);if(!list.length)return null;drop.forEach(c=>c.parent.remove(c));
 let n=0;for(const [g] of list)n+=g.attributes.position.count;const P=new Float32Array(n*3),C=new Float32Array(n*3);let o=0;for(const [g,col] of list){P.set(g.attributes.position.array,o);C.set(col,o);o+=col.length}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('color',new THREE.BufferAttribute(C,3));g.computeVertexNormals();
 const m=new THREE.Mesh(g,material||VCM);m.castShadow=m.receiveShadow=true;root.add(m);return m}
function shade(c,f){const k=new THREE.Color(c);k.multiplyScalar(f);return k.getHex()}

/* ---------- sky ---------- */
const sky=(()=>{const g=new THREE.SphereGeometry(180,16,12),p=g.attributes.position,col=[],a=new THREE.Color(0x4f9ad8),b=new THREE.Color(SKY),c=new THREE.Color();
 for(let k=0;k<p.count;k++){const t=Math.max(0,Math.min(1,p.getY(k)/120));c.copy(b).lerp(a,Math.pow(t,.7));col.push(c.r,c.g,c.b)}
 g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
 const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,depthWrite:false}));m.renderOrder=-1;scene.add(m);return m})();
const clouds=[];
{const cm=new THREE.MeshLambertMaterial({color:0xffffff,emissive:0x8a9aa8,fog:false});
 for(let k=0;k<16;k++){const g=new THREE.Group();const n=4+((rd()*3)|0);for(let q=0;q<n;q++){const b=new THREE.Mesh(blob(q%3,1),cm);const s=1.2+rd()*1.4;b.scale.set(s*1.4,s*.7,s);b.position.set((q-n/2)*1.7+rd(),rd()*.6,(rd()-.5)*1.6);g.add(b)}
  g.position.set(-20+rd()*104,20+rd()*6,-20+rd()*104);scene.add(g);clouds.push(g)}}

/* ---------- characters ----------
   human(o) returns {g, p}. p holds the joints the animation drives:
   lL/lR hips, kL/kR knees, aL/aR shoulders, eL/eR elbows, body, head, tool (in the right hand).
   Options: shirt, legs, skin, hair, boots, beard, robe, apron, hood, staff */
const LATHE=[[.17,0],[.168,.08],[.152,.18],[.156,.26],[.182,.36],[.19,.42],[.152,.47],[.07,.49]];
function human(o){const g=new THREE.Group(),p={},sk=o.skin,tr=o.legs,sh=o.shirt,bt=o.boots||0x3a2616,dk=shade(sh,.72);
 const leg=x=>{const hip=new THREE.Group();hip.position.set(x,.56,0);
  const th=cyl(.078,.064,.27,7,tr);th.position.y=-.135;
  const knee=new THREE.Group();knee.position.y=-.27;
  const kj=sph(.062,7,4,tr);const sn=cyl(.062,.05,.2,7,tr);sn.position.y=-.1;
  const boot=cyl(.062,.068,.11,7,bt);boot.position.y=-.235;const cuff=cyl(.071,.071,.03,7,shade(bt,1.25));cuff.position.y=-.18;
  const toe=sph(.064,7,4,bt);toe.scale.set(1,.55,1.45);toe.position.set(0,-.262,.05);
  knee.add(kj,sn,boot,cuff,toe);hip.add(th,knee);g.add(hip);return [hip,knee]};
 [p.lL,p.kL]=leg(-.092);[p.lR,p.kR]=leg(.092);
 const body=new THREE.Group();g.add(body);p.body=body;
 const pel=cyl(.15,.135,.12,9,tr);pel.scale.z=.72;pel.position.y=.6;
 const tor=mesh(geo('torso',()=>{const q=fl(new THREE.LatheGeometry(LATHE.map(([r,y])=>new THREE.Vector2(r,y)),10));q.scale(1,1,.68);q.translate(0,.58,0);q.computeVertexNormals();return q}),sh);
 const hem=cyl(.168,.2,.12,10,sh);hem.scale.z=.74;hem.position.y=.56;
 const belt=cyl(.164,.164,.05,10,0x3a2616);belt.scale.z=.7;belt.position.y=.65;
 const buck=box(.05,.045,.02,0xd8a830);buck.position.set(0,.65,.117);
 const pouch=box(.07,.08,.05,0x6a4a2a);pouch.position.set(.13,.6,.07);pouch.rotation.y=-.5;
 const collar=cyl(.07,.1,.04,9,dk);collar.position.y=1.06;
 const neck=cyl(.045,.05,.09,7,sk);neck.position.y=1.11;
 body.add(pel,tor,hem,belt,buck,pouch,collar,neck);
 if(o.robe){const r=cyl(.18,.27,.52,11,sh);r.scale.z=.8;r.position.y=.31;const tr2=cyl(.272,.272,.03,11,dk);tr2.scale.z=.8;tr2.position.y=.06;body.add(r,tr2)}
 if(o.apron){const a=box(.22,.38,.02,o.apron);a.position.set(0,.58,.125);const st=box(.2,.02,.02,o.apron);st.position.set(0,.88,.105);body.add(a,st)}
 const arm=x=>{const s=new THREE.Group();s.position.set(x,.99,0);
  const ball=sph(.07,7,5,sh);const up=cyl(.058,.05,.24,7,sh);up.position.y=-.12;
  const el=new THREE.Group();el.position.y=-.24;
  const ej=sph(.05,6,4,sh);const fa=cyl(.048,.04,.19,7,o.robe?sh:sk);fa.position.y=-.095;const cf=cyl(.054,.054,.035,7,dk);cf.position.y=-.02;
  const hand=sph(.046,6,5,sk);hand.scale.set(.9,1.15,.8);hand.position.y=-.235;const th=sph(.02,4,3,sk);th.position.set(x>0?-.03:.03,-.22,.03);
  el.add(ej,fa,cf,hand,th);s.add(ball,up,el);body.add(s);return [s,el]};
 [p.aL,p.eL]=arm(-.215);[p.aR,p.eR]=arm(.215);
 const head=new THREE.Group();head.position.y=1.27;body.add(head);p.head=head;
 const skull=mesh(geo('skull',()=>{const q=new THREE.IcosahedronGeometry(.14,1);q.scale(1,1.1,1.04);return q}),sk);
 const nose=cone(.024,.06,4,shade(sk,.95));nose.rotation.x=Math.PI/2;nose.position.set(0,-.015,.15);
 const eyes=[-.05,.05].map(x=>{const w=sph(.024,6,4,0xf4f0e8);w.position.set(x,.02,.122);const pu=sph(.014,5,4,0x1a1410);pu.position.set(x,.02,.138);return [w,pu]}).flat();
 const brows=[-.05,.05].map(x=>{const b=box(.058,.014,.02,o.hair);b.position.set(x,.065,.13);b.rotation.z=x>0?-.12:.12;return b});
 const ears=[-.142,.142].map(x=>{const e=sph(.034,5,4,sk);e.scale.set(.45,1,.8);e.position.set(x,0,0);return e});
 const mouth=box(.05,.01,.012,0x8a4a3a);mouth.position.set(0,-.07,.13);
 head.add(skull,nose,...eyes,...brows,...ears,mouth);
 if(o.hood){const hd=mesh(geo('hood',()=>fl(new THREE.SphereGeometry(.18,10,7,0,Math.PI*2,0,Math.PI*.62))),o.hood);hd.position.set(0,.01,-.025);hd.rotation.x=-.35;const cape=cyl(.12,.24,.22,10,o.hood);cape.scale.z=.75;cape.position.set(0,-.17,-.02);head.add(hd,cape)}
 else{const hair=mesh(geo('hair',()=>fl(new THREE.SphereGeometry(.152,10,6,0,Math.PI*2,0,Math.PI*.5))),o.hair);hair.scale.set(1,1.15,1.08);hair.position.set(0,.02,-.008);hair.rotation.x=-.18;
  const back=sph(.135,8,5,o.hair);back.scale.set(1.04,.85,.75);back.position.set(0,-.01,-.05);const fr=box(.2,.035,.05,o.hair);fr.position.set(0,.105,.11);fr.rotation.x=.4;head.add(hair,back,fr)}
 if(o.beard){const bd=sph(.11,8,5,o.beard);bd.scale.set(1.05,1.25,.7);bd.position.set(0,-.12,.07);const mu=box(.1,.022,.03,o.beard);mu.position.set(0,-.045,.135);head.add(bd,mu)}
 p.tool=new THREE.Group();p.tool.position.y=-.235;p.eR.add(p.tool);
 if(o.staff){const s=new THREE.Group();s.position.y=-.235;const pole=cyl(.022,.026,1.45,6,0x6a4a2a);pole.position.y=.15;const knob=sph(.05,6,4,0x8a6a3a);knob.position.y=.88;s.add(pole,knob);p.eL.add(s);p.eL.rotation.x=-.6}
 for(const n of [p.lL,p.kL,p.lR,p.kR,p.body,p.aL,p.eL,p.aR,p.eR,p.head])bake(n,null,null,true);
 return {g,p}}

function removeObj(o){scene.remove(o.mesh);const k=objs.indexOf(o);if(k>=0)objs.splice(k,1);if(objAt[ix(o.i,o.j)]===o)objAt[ix(o.i,o.j)]=null;blk[ix(o.i,o.j)]=0;const h=hits.indexOf(o.hit);if(h>=0)hits.splice(h,1)}
