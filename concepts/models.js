/* Ashvale concept models (v3). Two art directions share the same builders:
   A = crisp low-poly (faceted, standard shading)
   B = storybook (smooth, cel-shaded, outlined)
   Call setStyle('A'|'B') before building. Everything is procedural so it can move straight into the game. */
const STYLES={A:{name:'A',flat:true,toon:false,outline:false,seg:1,jit:1},B:{name:'B',flat:false,toon:true,outline:true,seg:2,jit:.45}};
let STY=STYLES.A;
let _sd=1;function R(){_sd=_sd+0x6D2B79F5|0;let t=Math.imul(_sd^_sd>>>15,1|_sd);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
function setStyle(s){STY=STYLES[s];_sd=7}
const V3=(x,y,z)=>new THREE.Vector3(x,y,z),UP=V3(0,1,0);
const n=x=>Math.max(3,Math.round(x*STY.seg));

/* ---------- materials ---------- */
const TOONGRAD=(()=>{const d=new Uint8Array([110,185,255]);const t=new THREE.DataTexture(d,3,1,THREE.LuminanceFormat);t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;return t})();
const MATS={};
function M(c,o={}){const k=STY.name+c+JSON.stringify(o);if(MATS[k])return MATS[k];
 const col=new THREE.Color(c).convertSRGBToLinear(),p={color:col,...o};
 if(p.emissive!=null)p.emissive=new THREE.Color(p.emissive).convertSRGBToLinear();
 let m;if(STY.toon){delete p.roughness;delete p.metalness;m=new THREE.MeshToonMaterial({...p,gradientMap:TOONGRAD})}
 else m=new THREE.MeshStandardMaterial({roughness:.82,metalness:0,flatShading:STY.flat,...p});
 return MATS[k]=m}
const OUTM=new THREE.MeshBasicMaterial({color:0x3a2a1e,side:THREE.BackSide});

/* ---------- geometry helpers ---------- */
function prep(g){if(!STY.flat&&!g.index){g.deleteAttribute('normal');g.deleteAttribute('uv');g=THREE.BufferGeometryUtils.mergeVertices(g)}g.computeVertexNormals();return g}
function jitter(g,amt){const p=g.attributes.position,m=new Map();for(let k=0;k<p.count;k++){const x=p.getX(k),y=p.getY(k),z=p.getZ(k),key=Math.round(x*400)+','+Math.round(y*400)+','+Math.round(z*400);let o=m.get(key);if(!o){o=[(R()-.5)*amt,(R()-.5)*amt,(R()-.5)*amt];m.set(key,o)}p.setXYZ(k,x+o[0],y+o[1],z+o[2])}g.computeVertexNormals();return g}
function mk(g,c,o){const m=new THREE.Mesh(g,c&&c.isMaterial?c:M(c,o));m.castShadow=m.receiveShadow=true;return m}
const Cyl=(rt,rb,h,s,c,o)=>mk(prep(new THREE.CylinderGeometry(rt,rb,h,n(s))),c,o);
const Cone=(r,h,s,c,o)=>mk(prep(new THREE.ConeGeometry(r,h,n(s))),c,o);
const Sph=(r,c,o,ws,hs)=>mk(STY.flat?new THREE.IcosahedronGeometry(r,r>.09?1:0):prep(new THREE.SphereGeometry(r,ws||12,hs||9)),c,o);
const Box=(w,h,d,c,o)=>mk(new THREE.BoxGeometry(w,h,d),c,o);
const Tor=(r,t,c,o,arc)=>mk(prep(new THREE.TorusGeometry(r,t,n(4),n(12),arc||Math.PI*2)),c,o);
function Blob(r,c,o,amt,detail){let g=new THREE.IcosahedronGeometry(1,detail!=null?detail:(STY.flat?1:3));if(!STY.flat){g.deleteAttribute('normal');g.deleteAttribute('uv');g=THREE.BufferGeometryUtils.mergeVertices(g)}g=jitter(g,(amt!=null?amt:.3)*(STY.flat?1:.6));const m=mk(g,c,o);m.scale.setScalar(r);return m}
function Lathe(pts,c,o,phi0,phiLen,seg){return mk(prep(new THREE.LatheGeometry(pts.map(([r,y])=>new THREE.Vector2(r,y)),n(seg||10),phi0||0,phiLen||Math.PI*2)),c,o)}
function at(m,x,y,z,rx,ry,rz,sx,sy,sz){m.position.set(x||0,y||0,z||0);m.rotation.set(rx||0,ry||0,rz||0);if(sx!=null)m.scale.set(sx,sy!=null?sy:sx,sz!=null?sz:sx);return m}
// a cylinder from a to b (branches, limbs, roots)
function limb(a,b,ra,rb,c,s){const d=b.clone().sub(a),len=d.length();const m=Cyl(rb,ra,len,s||6,c);m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(UP,d.normalize());return m}
// paint per-vertex shading: fn(worldPos, normal) -> brightness multiplier
function paint(m,fn,tint){const g=m.geometry,p=g.attributes.position,nm=g.attributes.normal,col=new Float32Array(p.count*3),v=V3(),nv=V3();m.updateMatrixWorld(true);
 for(let k=0;k<p.count;k++){v.set(p.getX(k),p.getY(k),p.getZ(k)).applyMatrix4(m.matrixWorld);nv.set(nm.getX(k),nm.getY(k),nm.getZ(k)).transformDirection(m.matrixWorld);const r=fn(v,nv);const t=Array.isArray(r)?r:[r,r,r];col[k*3]=t[0];col[k*3+1]=t[1];col[k*3+2]=t[2]}
 g.setAttribute('color',new THREE.BufferAttribute(col,3));m.material=M('#'+m.material.color.clone().convertLinearToSRGB().getHexString(),{vertexColors:true})}
function outline(root,t){if(!STY.outline)return root;const list=[];root.traverse(o=>{if(o.isMesh&&!o.userData.noOutline&&o.material!==OUTM)list.push(o)});
 for(const o of list){const g=o.geometry.clone(),p=g.attributes.position,nm=g.attributes.normal;const s=new THREE.Vector3();o.getWorldScale(s);const k=(t||.012)/Math.max(.001,(s.x+s.y+s.z)/3);
  for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)+nm.getX(i)*k,p.getY(i)+nm.getY(i)*k,p.getZ(i)+nm.getZ(i)*k);const ol=new THREE.Mesh(g,OUTM);ol.userData.isOutline=true;o.add(ol)}return root}
function group(...a){const g=new THREE.Group();a.flat().forEach(x=>x&&g.add(x));return g}

/* ---------- characters ---------- */
// o: skin hair hairStyle shirt sleeve vest legs boots belt gloves scarf apron robe hood beard staff satchel tool
function character(o){const G=new THREE.Group(),sk=o.skin,dark=c=>'#'+new THREE.Color(c).multiplyScalar(.72).getHexString();
 // legs
 for(const s of [-1,1]){const x=s*.09;
  G.add(at(Cyl(.078,.064,.28,8,o.legs),x,.47,0),at(Sph(.064,o.legs),x,.33,0),at(Cyl(.062,.052,.17,8,o.legs),x,.25,0));
  G.add(at(Cyl(.068,.074,.17,8,o.boots),x,.1,0),at(Cyl(.08,.08,.04,8,dark(o.boots)),x,.185,0),at(Sph(.07,o.boots),x,.05,.06,0,0,0,1,.62,1.5),at(Box(.14,.03,.27,'#2a1c12'),x,.015,.035))}
 // hips & torso
 G.add(at(Cyl(.16,.145,.14,10,o.legs),0,.6,0,0,0,0,1,1,.76));
 const TL=[[.165,0],[.17,.06],[.155,.16],[.157,.25],[.18,.33],[.192,.4],[.17,.45],[.11,.48],[.06,.49]];
 G.add(at(Lathe(TL,o.shirt),0,.6,0,0,0,0,1,1,.7));
 G.add(at(Cyl(.168,.2,.13,12,o.shirt),0,.57,0,0,0,0,1,1,.76));
 if(o.vest){const VL=[[.176,0],[.172,.12],[.17,.24],[.192,.34],[.2,.4],[.18,.44]];G.add(at(Lathe(VL,o.vest,{},.5,Math.PI*2-1),0,.64,0,0,0,0,1,1,.74))}
 if(o.robe){G.add(at(Lathe([[.27,0],[.25,.15],[.2,.35],[.17,.5],[.17,.62]],o.shirt),0,0,0,0,0,0,1,1,.82),at(Tor(.27,.02,dark(o.shirt)),0,.02,0,Math.PI/2,0,0,1,.82,1))}
 G.add(at(Cyl(.168,.168,.055,12,o.belt||'#3a2616'),0,.66,0,0,0,0,1,1,.71),at(Box(.055,.05,.02,'#d8a830',{metalness:.6,roughness:.4}),0,.66,.122));
 if(o.sash)G.add(at(Box(.06,.5,.02,o.sash),0,.86,.115,0,0,.6),at(Box(.08,.2,.02,o.sash),.1,.6,.13,0,0,-.2));
 if(o.satchel){G.add(at(Box(.035,.55,.015,'#5a3a1e'),-.02,.86,.118,0,0,-.62),at(Box(.16,.15,.07,'#7a5030'),.16,.6,-.04,0,-.6,0),at(Box(.165,.06,.075,'#6a4426'),.16,.66,-.04,0,-.6,0))}
 if(o.apron){G.add(at(Box(.25,.4,.015,o.apron),0,.6,.128),at(Box(.12,.08,.012,dark(o.apron)),0,.58,.137),at(Box(.2,.018,.02,o.apron),0,.86,.12))}
 G.add(at(Cyl(.05,.056,.09,8,sk),0,1.12,0));
 if(o.scarf){G.add(at(Tor(.075,.03,o.scarf),0,1.08,.005,Math.PI/2),at(Box(.06,.18,.025,o.scarf),.05,.98,.1,.15,0,.2))}
 // arms
 for(const s of [-1,1]){const A=new THREE.Group();A.position.set(s*.225,1.0,0);A.rotation.z=s*.13;
  A.add(at(Sph(.074,o.shirt),0,0,0),at(Cyl(.06,.052,.24,8,o.sleeve||o.shirt),0,-.13,0),at(Sph(.052,o.sleeve||o.shirt),0,-.25,0));
  const fore=o.robe?o.shirt:(o.gloves?o.gloves:sk);A.add(at(Cyl(.05,.042,.2,8,fore),0,-.35,0),at(Tor(.052,.016,dark(o.sleeve||o.shirt)),0,-.27,0,Math.PI/2));
  const hand=o.gloves||sk;A.add(at(Sph(.05,hand),0,-.48,.005,0,0,0,.88,1.15,.8),at(Sph(.022,hand),-s*.035,-.46,.03));
  G.add(A);if(s>0)G.userData.rArm=A;else G.userData.lArm=A}
 // head
 const H=new THREE.Group();H.position.y=1.31;H.scale.setScalar(1.1);G.add(H);G.userData.head=H;
 H.add(at(Sph(.152,sk,{},16,12),0,0,0,0,0,0,1,1.08,1.02));
 const face=[at(Sph(.06,sk),0,-.085,.06,0,0,0,1.3,.8,1.1),at(Sph(.03,sk),0,-.012,.152,0,0,0,.8,.85,1.05)];face.forEach(f=>{f.userData.noOutline=true;H.add(f)});
 for(const s of [-1,1]){const ew=at(Sph(.028,'#f6f2ea',{}),s*.055,.02,.128,0,0,0,1,1.1,.6);ew.userData.noOutline=true;H.add(ew);const ir=at(Sph(.017,o.eyes||'#3a2a1a'),s*.055,.018,.142);ir.userData.noOutline=true;H.add(ir);
  if(!STY.flat){const hl=at(Sph(.006,'#ffffff',{emissive:'#ffffff'}),s*.05+.005,.026,.156);hl.userData.noOutline=true;H.add(hl);const ck=at(Sph(.03,'#f09a8a'),s*.085,-.04,.12,0,0,0,1,.6,.3);ck.userData.noOutline=true;H.add(ck)}
  const br=at(Box(.06,.016,.022,o.hair),s*.055,.068,.135,0,0,-s*.12),ea=at(Sph(.036,sk),s*.152,0,0,0,0,0,.45,1,.8);br.userData.noOutline=ea.userData.noOutline=true;H.add(br,ea);
  const wh=H.children[H.children.length-1];}
 {const mo=at(Box(.055,.012,.012,'#8a4a3a'),0,-.072,.142);mo.userData.noOutline=true;H.add(mo)}
 if(o.hood){H.add(at(Lathe([[.0,.2],[.12,.17],[.18,.08],[.19,-.04],[.17,-.14],[.21,-.2]],o.hood,{},.9,Math.PI*2-1.8,14),0,.03,-.02,-.15),at(Cone(.05,.14,6,o.hood),0,.2,-.12,-.9))}
 else if(o.hairStyle==='bun'){H.add(at(Sph(.158,o.hair),0,.03,-.015,-.25,0,0,1,1.02,1.05),at(Sph(.075,o.hair),0,.08,-.15))}
 else if(o.hairStyle==='scarf'){H.add(at(Sph(.162,o.hair),0,.035,-.01,-.15,0,0,1,1,1.05),at(Sph(.04,o.hair),.04,.0,-.16))}
 else{H.add(at(Sph(.157,o.hair),0,.04,-.02,-.22,0,0,1,1,1.05));for(let k=0;k<6;k++){const a=-1+k*.4;H.add(at(Blob(.05,o.hair,{},.35,STY.flat?0:2),Math.sin(a)*.1,.13+Math.cos(k)*.02,.05+Math.cos(a)*.06,R(),R(),R(),.05,.035,.06))}}
 if(o.beard){H.add(at(Blob(.1,o.beard,{},.25),0,-.12,.075,0,0,0,.115,o.beardLen||.13,.075));H.add(at(Sph(.03,o.beard),-.035,-.055,.14,0,0,.4,1.3,.6,.7),at(Sph(.03,o.beard),.035,-.055,.14,0,0,-.4,1.3,.6,.7))}
 // props
 if(o.staff){const S=group(at(Cyl(.022,.028,1.55,6,'#6a4a2a'),0,0,0),at(new THREE.Mesh(new THREE.OctahedronGeometry(.07,0),M('#7fe0ff',{emissive:'#2a8aa8'})),0,.84,0,0,0,0,1,1.6,1),at(Tor(.05,.012,'#b08a3a'),0,.76,0,Math.PI/2));S.position.set(0,-.1,.04);G.userData.lArm.add(at(S,0,-.48,.04))}
 if(o.tool==='axe')G.userData.rArm.add(at(axe('#b07840'),0,-.48,.02,1.1,0,0));
 return outline(G)}
function axe(c){const sh=new THREE.Shape();sh.moveTo(0,-.05);sh.lineTo(.06,-.06);sh.quadraticCurveTo(.17,-.11,.18,0);sh.quadraticCurveTo(.17,.11,.06,.06);sh.lineTo(0,.05);sh.closePath();
 const hg=new THREE.ExtrudeGeometry(sh,{depth:.024,bevelEnabled:true,bevelSize:.006,bevelThickness:.006,bevelSegments:1});hg.translate(0,0,-.012);
 const head=mk(hg,c,{metalness:.5,roughness:.45});head.rotation.y=-Math.PI/2;head.position.set(0,.3,0);
 return group(at(Cyl(.02,.026,.68,6,'#7a5430'),0,.08,0),at(Cyl(.028,.028,.13,6,'#3a2616'),0,-.18,0),at(Box(.05,.065,.07,'#7a5a3a'),0,.3,0),head)}
function chicken(){const W='#f6f2e8',Rd='#d8342a',Or='#e8a33a',G=new THREE.Group();
 G.add(at(Sph(.17,W),0,.33,0,0,0,0,1,.85,1.25),at(Sph(.12,W),0,.31,.14));
 for(const s of [-1,1])for(let k=0;k<3;k++)G.add(at(Sph(.1,k?'#ece4d4':W),s*(.15-k*.005),.34-k*.03,-.02-k*.05,0,0,0,.32,.6-k*.1,1.05-k*.15));
 for(let k=0;k<5;k++){const a=(k-2)*.25;G.add(at(Cone(.05,.22,5,k%2?'#ece4d4':W),Math.sin(a)*.06,.48,-.2,-.75,0,a))}
 const H=new THREE.Group();H.position.set(0,.5,.16);G.add(H);
 H.add(Sph(.075,W),at(Cone(.025,.07,4,Or),0,.005,.09,Math.PI/2),at(Cone(.018,.04,4,'#c88a2a'),0,-.02,.075,Math.PI/2+.4));
 for(let k=0;k<4;k++)H.add(at(Sph(.024-k*.002,Rd),0,.072+Math.sin(k*.9)*.01,-.03+k*.025));
 H.add(at(Sph(.022,Rd),.012,-.06,.06,0,0,0,1,1.5,1),at(Sph(.022,Rd),-.012,-.06,.06,0,0,0,1,1.5,1));
 for(const s of [-1,1]){const e=at(Sph(.014,'#111'),s*.052,.015,.045);e.userData.noOutline=true;H.add(e)}
 for(const s of [-1,1]){G.add(at(Cyl(.012,.012,.2,5,Or),s*.05,.12,0));for(const a of [-.5,0,.5])G.add(at(Box(.012,.01,.07,Or),s*.05+Math.sin(a)*.02,.006,.025,0,a,0))}
 return outline(G,.008)}

/* ---------- nature ---------- */
const LEAVES={tree:['#4a8a30','#3a7426'],oak:['#4f6e22','#3f5a1a'],willow:['#97b84c','#7c9c3c'],pine:['#2f6a32','#26552a'],bush:['#4c7f30','#3c6a26']};
function foliage(par,type,pos,r){const [c1]=LEAVES[type];const b=Blob(r,c1,{},.32);b.position.copy(pos);b.rotation.set(R(),R()*6,R());b.scale.set(r*(1+R()*.2),r*(.82+R()*.15),r*(1+R()*.2));par.add(b);
 paint(b,(p,nm)=>{const up=nm.y*.5+.5,h=(p.y-(pos.y-r))/(2*r);const k=.62+up*.32+h*.18;return STY.flat?[k*.96,k,k*.9]:[k,k,k*.95]});return b}
function bark(m,base){paint(m,(p)=>{const k=.55+Math.min(1,p.y/1.2)*.45;return k})}
function tree(type){_sd=type.length*31+7;const T=new THREE.Group();const BK={tree:'#6b4423',oak:'#5a3a1c',willow:'#6e5a34',pine:'#5a3c22'}[type];
 const pts=type==='oak'?[V3(0,0,0),V3(.04,.5,.02),V3(-.03,1.0,.05),V3(0,1.35,0)]:type==='willow'?[V3(0,0,0),V3(.08,.6,0),V3(.16,1.2,.05),V3(.1,1.7,0)]:[V3(0,0,0),V3(.03,.55,0),V3(-.02,1.05,.03),V3(0,1.4,0)];
 const rad=type==='oak'?[.27,.21,.16,.12]:type==='willow'?[.19,.15,.12,.09]:[.17,.13,.1,.07];
 for(let k=0;k<3;k++){const m=limb(pts[k],pts[k+1],rad[k],rad[k+1],BK,8);T.add(m)}
 for(let k=0;k<5;k++){const a=k/5*Math.PI*2+R()*.4;T.add(limb(V3(0,.12,0),V3(Math.sin(a)*(type==='oak'?.45:.32),-.04,Math.cos(a)*(type==='oak'?.45:.32)),rad[0]*.55,.03,BK,5))}
 if(type==='pine'){for(const [r,h,y] of [[.95,1.1,.9],[.78,1,1.45],[.58,.9,1.95],[.36,.7,2.4]]){const c=Cone(r,h,STY.flat?8:16,LEAVES.pine[0]);jitter(c.geometry,.09*STY.jit);c.position.y=y;T.add(c);paint(c,(p,nm)=>.6+(nm.y*.5+.5)*.35+((p.y-y+h/2)/h)*.15)}}
 else if(type==='willow'){foliage(T,type,V3(.1,2.0,0),.7);foliage(T,type,V3(.35,2.2,.2),.42);foliage(T,type,V3(-.25,2.15,-.15),.45);
  for(let k=0;k<44;k++){const a=k/44*Math.PI*2+R()*.15,rr=.5+R()*.35,len=.7+R()*.8;let p=V3(.1+Math.sin(a)*rr,2.05+R()*.15,Math.cos(a)*rr);const segs=4;
   for(let q=0;q<segs;q++){const nx=p.clone().add(V3(Math.sin(a)*.05*(q<2?1:.3),-len/segs,Math.cos(a)*.05*(q<2?1:.3)));const st=limb(p,nx,.045*(1-q/segs)+.015,.04*(1-(q+1)/segs)+.01,LEAVES.willow[(k+q)%2],4);st.scale.x=1.6;st.userData.noOutline=true;T.add(st);p=nx}}}
 else{const crown=pts[3];const nB=type==='oak'?5:4;
  for(let k=0;k<nB;k++){const a=k/nB*Math.PI*2+R()*.5,from=pts[2].clone().lerp(pts[3],R()*.6),len=type==='oak'?.75:.5,to=from.clone().add(V3(Math.sin(a)*len,.35+R()*.25,Math.cos(a)*len));T.add(limb(from,to,rad[2]*.55,.03,BK,6));foliage(T,type,to.clone().add(V3(0,.12,0)),type==='oak'?.48:.4)}
  foliage(T,type,crown.clone().add(V3(0,.45,0)),type==='oak'?.75:.58);foliage(T,type,crown.clone().add(V3(.15,.85,-.1)),type==='oak'?.45:.38);if(type==='oak')foliage(T,type,crown.clone().add(V3(-.35,.65,.3)),.45)}
 T.traverse(o=>{if(o.isMesh&&o.material.color&&o.material.color.getHexString()===new THREE.Color(BK).convertSRGBToLinear().getHexString())bark(o)});
 return outline(T,.012)}
function bush(berries){_sd=99;const B=new THREE.Group();for(const [x,y,z,r] of [[0,.22,0,.3],[.25,.17,.08,.22],[-.22,.16,-.05,.21],[.05,.35,-.08,.2]])foliage(B,'bush',V3(x,y,z),r);
 if(berries)for(let k=0;k<12;k++){const a=R()*6.28,h=.15+R()*.3;B.add(at(Sph(.025,'#c8243a'),Math.cos(a)*.3,h,Math.sin(a)*.25))}return outline(B,.01)}
const ORE={copper:['#d8773a',{metalness:.35,roughness:.5}],tin:['#d8dcd4',{metalness:.55,roughness:.35}],iron:['#9a4a30',{metalness:.3,roughness:.6}],coal:['#1c1c1e',{roughness:.95}]};
function rock(type){_sd=type.length*13+3;const G=new THREE.Group();const base='#827c72';
 const parts=[[0,.24,0,.5,.34,.45],[.3,.15,.22,.26,.21,.24],[-.32,.1,.2,.18,.13,.18],[-.1,.12,-.33,.22,.15,.2]];
 for(const [x,y,z,a,b,c] of parts){const m=Blob(1,base,{},.38,STY.flat?1:2);m.position.set(x,y,z);m.scale.set(a,b,c);m.rotation.y=R()*6;G.add(m);
  paint(m,(p,nm)=>{const moss=Math.max(0,nm.y-.55)*2.2*(type==='coal'?.3:1);const k=.7+Math.min(.3,p.y*.6);return [k*(1-moss*.35),k*(1+moss*.15),k*(1-moss*.45)]})}
 if(type){const [c,o]=ORE[type];for(let k=0;k<10;k++){const a=k*.63+R()*.3,y=.1+R()*.3,r=(.5-y*.35)*(.95+R()*.1);
  const g=type==='coal'?Blob(1,c,o,.4,0):mk(new THREE.OctahedronGeometry(1,0),c,o);g.scale.set(.07+R()*.04,(.1+R()*.06)*(type==='coal'?.75:1.35),.07+R()*.04);g.position.set(Math.cos(a)*r,y,Math.sin(a)*r*.92);g.rotation.set(R()-.5,R()*6,(R()-.5)*.8+Math.cos(a)*.5);G.add(g)}}
 return outline(G,.012)}
function grassTuft(c){const G=new THREE.Group();for(let k=0;k<6;k++){const b=Cone(.02,.22+R()*.12,3,c||'#5f9a3a');b.position.set((R()-.5)*.08,.11,(R()-.5)*.08);b.rotation.set((R()-.5)*.5,R()*6,(R()-.5)*.5);b.userData.noOutline=true;G.add(b)}return G}
function flower(c){const G=new THREE.Group();G.add(at(Cyl(.006,.008,.18,4,'#4a7a2a'),0,.09,0));for(let k=0;k<5;k++){const a=k/5*6.28;G.add(at(Sph(.022,c),Math.cos(a)*.025,.18,Math.sin(a)*.025,0,0,0,1,.4,1))}G.add(at(Sph(.016,'#ffd23a'),0,.19,0));G.traverse(o=>o.userData.noOutline=true);return G}

/* ---------- village ---------- */
function house(o={}){_sd=11;const G=new THREE.Group(),wall=o.wall||'#ece2c8',wood='#5a3a1e',roofC=o.roof||'#a44a32',stone='#8e887c';
 // stone footing
 G.add(at(Box(2.1,.16,2.1,stone),0,.08,0));for(let k=0;k<28;k++){const side=k%4,t=(Math.floor(k/4)/7)*2-1+.14;const x=side<2?t:(side===2?-1.06:1.06),z=side<2?(side?1.06:-1.06):t;G.add(at(Blob(.12,k%3?stone:'#7a756a',{},.3,STY.flat?0:2),x,.16,z,0,R()*6,0,.14,.1,.11))}
 G.add(at(Box(1.92,1.25,1.92,wall),0,.82,0));
 for(const [x,z] of [[-.96,-.96],[.96,-.96],[-.96,.96],[.96,.96]])G.add(at(Box(.11,1.3,.11,wood),x,.82,z));
 for(const z of [-.975,.975]){G.add(at(Box(2.02,.09,.06,wood),0,1.44,z),at(Box(2.02,.07,.05,wood),0,.84,z),at(Box(2.02,.08,.06,wood),0,.2,z))}
 for(const x of [-.975,.975]){G.add(at(Box(.06,.09,2.02,wood),x,1.44,0),at(Box(.05,.07,2.02,wood),x,.84,0))}
 for(const s of [-1,1]){G.add(at(Box(.05,.72,.05,wood),s*.7,1.14,.99,0,0,s*.55),at(Box(.05,.72,.05,wood),s*1.0,1.14,.0,s*.6,0,0))}
 // gable ends and roof
 const gab=new THREE.Shape();gab.moveTo(-1,0);gab.lineTo(1,0);gab.lineTo(0,.95);gab.closePath();for(const z of [-.96,.96]){const gm=mk(new THREE.ShapeGeometry(gab),wall,{side:THREE.DoubleSide});gm.position.set(0,1.48,z);G.add(gm)}
 const pitch=Math.atan2(.95,1),slope=Math.hypot(1,.95)+.3;
 const ang=Math.atan2(1.14,1.2),rowL=Math.hypot(1.2,1.14)/6+.05;
 for(const s of [-1,1])for(let r=0;r<6;r++){const t=(r+.5)/6;const c=r%2?roofC:'#'+new THREE.Color(roofC).multiplyScalar(.86).getHexString();
  G.add(at(Box(rowL,.075,2.46,c),s*t*1.2,2.43-t*1.14+.05+r*.006,0,0,0,-s*ang))}
 G.add(at(Cyl(.07,.07,2.5,8,'#7a3a28'),0,2.45,0,Math.PI/2));
 // chimney
 G.add(at(Box(.34,1.1,.34,'#7d776c'),.55,2.25,-.4));for(let k=0;k<5;k++)G.add(at(Box(.36,.03,.36,'#6a655c'),.55,1.8+k*.22,-.4));G.add(at(Box(.42,.08,.42,'#5a554e'),.55,2.84,-.4));
 // door
 G.add(at(Box(.56,.86,.04,'#3a2412'),0,.6,.975));for(let k=0;k<4;k++)G.add(at(Box(.11,.76,.045,k%2?'#5e3a1c':'#6a4422'),-.165+k*.11,.57,.99));
 for(const y of [.35,.8])G.add(at(Box(.4,.035,.05,'#2e2e30',{metalness:.6}),0,y,1.01));G.add(at(Sph(.025,'#d8a830',{metalness:.7,roughness:.3}),.14,.58,1.02),at(Box(.7,.06,.25,stone),0,.17,1.1));
 // windows
 for(const [x,z,ry] of [[.62,.975,0],[-.62,.975,0],[.975,.3,Math.PI/2],[-.975,-.3,-Math.PI/2],[.975,-.4,Math.PI/2]]){const Wn=new THREE.Group();Wn.position.set(x,1.02,z);Wn.rotation.y=ry;
  Wn.add(at(Box(.36,.34,.03,'#ffe7a8',{emissive:'#8a6a2a'})),at(Box(.42,.04,.05,wood),0,.18,.01),at(Box(.42,.04,.05,wood),0,-.18,.01),at(Box(.04,.38,.05,wood),.19,0,.01),at(Box(.04,.38,.05,wood),-.19,0,.01),at(Box(.025,.34,.04,wood),0,0,.015),at(Box(.36,.025,.04,wood),0,0,.015));
  Wn.add(at(Box(.16,.38,.03,'#3f6a3a'),-.3,0,.02,0,.25),at(Box(.16,.38,.03,'#3f6a3a'),.3,0,.02,0,-.25),at(Box(.44,.09,.12,'#6a4520'),0,-.24,.06));
  for(let k=0;k<5;k++)Wn.add(at(Sph(.032,['#f06a8a','#ffe04a','#ffffff','#b07af0','#ff8a3a'][k]),-.16+k*.08,-.17,.08));Wn.add(at(Box(.4,.05,.08,'#4a7a2a'),0,-.19,.07));G.add(Wn)}
 // lantern and barrel
 G.add(at(Box(.05,.05,.18,'#2e2e30'),.42,1.3,1.06),at(Box(.12,.16,.12,'#ffd27a',{emissive:'#d8901a'}),.42,1.2,1.15),at(Cone(.1,.08,4,'#2e2e30'),.42,1.32,1.15,0,Math.PI/4));
 G.add(barrel(),at(barrel(),0,0,0));G.children[G.children.length-1].position.set(-.7,0,1.25);G.children[G.children.length-2].position.set(-.95,0,1.05);
 return outline(G,.015)}
function barrel(){const B=new THREE.Group();B.add(at(Lathe([[.18,0],[.21,.1],[.225,.25],[.21,.4],[.18,.5]],'#8a5a30',{},0,0,12)),at(Tor(.205,.012,'#4a4a4c',{metalness:.5}),0,.1,0,Math.PI/2),at(Tor(.205,.012,'#4a4a4c',{metalness:.5}),0,.4,0,Math.PI/2),at(Cyl(.18,.18,.02,12,'#7a4e28'),0,.5,0));return B}
function well(){_sd=21;const G=new THREE.Group(),stone='#8e887c';
 for(let r=0;r<3;r++)for(let k=0;k<12;k++){const a=(k+(r%2)*.5)/12*Math.PI*2;G.add(at(Box(.24,.16,.16,(k+r)%3?stone:'#7d776c'),Math.cos(a)*.45,.08+r*.16,Math.sin(a)*.45,0,-a,0))}
 G.add(at(Cyl(.4,.4,.02,16,'#2a5a8a',{emissive:'#0a2030'}),0,.32,0));
 for(const s of [-1,1])G.add(at(Box(.08,1.3,.08,'#6a4520'),s*.48,.95,0));
 G.add(at(Cyl(.035,.035,1.1,8,'#6a4520'),0,1.3,0,0,0,Math.PI/2),at(Cyl(.06,.06,.2,8,'#c8b08a'),0,1.3,0,0,0,Math.PI/2),at(Box(.04,.18,.04,'#6a4520'),.62,1.22,0),at(Cyl(.006,.006,.4,4,'#c8b08a'),0,1.08,0));
 const bk=group(at(Lathe([[.07,0],[.09,.16]],'#7a5230',{side:THREE.DoubleSide},0,0,10)),at(Tor(.09,.008,'#4a4a4c'),0,.16,0,Math.PI/2));bk.position.set(0,.74,0);G.add(bk);
 for(const s of [-1,1]){const RG=new THREE.Group();RG.position.y=1.92;RG.rotation.x=s*.75;for(let k=0;k<4;k++)RG.add(at(Box(1.3,.05,.17,k%2?'#a44a32':'#8e3e2a'),0,0,s*(.08+k*.13)));G.add(RG)}
 return outline(G,.012)}
function stall(){_sd=31;const G=new THREE.Group(),wood='#7a5430';
 G.add(at(Box(1.5,.08,.7,'#a8743a'),0,.72,0));for(let k=0;k<7;k++)G.add(at(Box(.2,.68,.04,k%2?'#8a5a2b':'#7d5226'),-.62+k*.205,.36,.33));G.add(at(Box(1.5,.68,.6,'#6a4422'),0,.36,0));
 for(const [x,z] of [[-.72,.36],[.72,.36],[-.72,-.5],[.72,-.5]])G.add(at(Box(.07,2.0,.07,wood),x,1.0,z));
 const AW=new THREE.Group();AW.position.set(0,1.95,-.05);AW.rotation.x=.28;for(let k=0;k<8;k++)AW.add(at(Box(.2,.03,1.2,k%2?'#f2e8d2':'#c0362a'),-.7+k*.2,0,0));
 for(let k=0;k<8;k++)AW.add(at(Cone(.1,.14,STY.flat?3:8,k%2?'#f2e8d2':'#c0362a'),-.7+k*.2,-.06,.62,Math.PI));G.add(AW);
 G.add(at(axe('#8c8c8c'),-.45,.85,0,0,0,1.4),at(axe('#b07840'),-.2,.8,.05,0,.3,1.5));
 for(let k=0;k<3;k++)G.add(at(Blob(.12,'#c8a868',{},.15,STY.flat?1:2),.35+k*.14,.83,-.05+k*.05,0,0,0,.12,.1,.12));
 G.add(at(Box(.42,.42,.42,'#8a6a3a'),.95,.21,-.2),at(Box(.44,.05,.44,'#6a4e2a'),.95,.4,-.2),at(barrel(),-1.0,0,-.15));
 return outline(G,.012)}
function lamp(){const G=group(at(Cyl(.05,.07,1.8,8,'#2e2e30',{metalness:.5}),0,.9,0),at(Cyl(.12,.14,.1,8,'#2e2e30'),0,.05,0),at(Box(.32,.04,.04,'#2e2e30'),.13,1.72,0),at(Box(.16,.22,.16,'#ffd27a',{emissive:'#e8a03a'}),.27,1.56,0),at(Cone(.14,.12,4,'#2e2e30'),.27,1.73,0,0,Math.PI/4),at(Box(.18,.03,.18,'#2e2e30'),.27,1.44,0));return outline(G,.01)}
function fence(len){_sd=41;const G=new THREE.Group();for(let k=0;k<=len;k++)G.add(at(Cyl(.045,.055,.75,6,'#7a5530'),k,.37,0,(R()-.5)*.08,0,(R()-.5)*.08),at(Cone(.05,.06,6,'#7a5530'),k,.78,0));
 for(const y of [.25,.52])for(let k=0;k<len;k++)G.add(at(Box(1.02,.06,.035,'#8a6238'),k+.5,y+(R()-.5)*.03,0,0,0,(R()-.5)*.04));return outline(G,.01)}
