/* Ashvale: three.js renderer, lights, mesh helpers and the humanoid builder
   Plain script (no modules). Files load in order from index.html and share top-level names. */
/* ---------- renderer ---------- */
const cv=$('c');
const renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
renderer.shadowMap.enabled=true;
const scene=new THREE.Scene();
const SKY=0x9fd0ea;scene.background=new THREE.Color(SKY);scene.fog=new THREE.Fog(SKY,26,56);
const camera=new THREE.PerspectiveCamera(45,1,.1,200);
scene.add(new THREE.HemisphereLight(0xdcefff,0x4d5a32,.8));
const sun=new THREE.DirectionalLight(0xfff0d0,.85);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
{const c=sun.shadow.camera;c.left=-16;c.right=16;c.top=16;c.bottom=-16;c.near=1;c.far=60}
sun.shadow.bias=-.0015;scene.add(sun,sun.target);

const MC={};
function mat(c,em){const k=c+'|'+(em||0);return MC[k]||(MC[k]=new THREE.MeshLambertMaterial({color:c,emissive:em||0}))}
function fl(g){const n=g.toNonIndexed();n.computeVertexNormals();return n}
const GC={};
function geo(k,f){return GC[k]||(GC[k]=f())}
function mesh(g,c,em){const m=new THREE.Mesh(g,mat(c,em));m.castShadow=true;m.receiveShadow=true;return m}
function box(w,h,d,c,em){return mesh(geo('b'+w+'_'+h+'_'+d,()=>new THREE.BoxGeometry(w,h,d)),c,em)}
function cyl(rt,rb,h,s,c,em){return mesh(geo('c'+rt+'_'+rb+'_'+h+'_'+s,()=>fl(new THREE.CylinderGeometry(rt,rb,h,s))),c,em)}
function cone(r,h,s,c,em){return mesh(geo('k'+r+'_'+h+'_'+s,()=>fl(new THREE.ConeGeometry(r,h,s))),c,em)}
function ico(r,c){return mesh(geo('i'+r,()=>new THREE.IcosahedronGeometry(r,0)),c)}
function dod(r,c){return mesh(geo('d'+r,()=>new THREE.DodecahedronGeometry(r,0)),c)}
const HITM=new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false});
function hitbox(h){const m=new THREE.Mesh(geo('h'+h,()=>new THREE.BoxGeometry(.96,h,.96)),HITM);m.position.y=h/2;m.layers.set(1);return m}


function human(o){const g=new THREE.Group(),p={};
 const leg=x=>{const pv=new THREE.Group();pv.position.set(x,.5,0);const l=box(.15,.42,.17,o.legs);l.position.y=-.21;const b=box(.16,.1,.21,0x3a2616);b.position.set(0,-.45,.02);pv.add(l,b);g.add(pv);return pv};
 p.lL=leg(-.1);p.lR=leg(.1);
 const body=new THREE.Group();g.add(body);p.body=body;
 const tor=box(.44,.5,.26,o.shirt);tor.position.y=.76;const belt=box(.46,.07,.28,0x3a2616);belt.position.y=.54;const buck=box(.08,.06,.02,0xd8a830);buck.position.set(0,.54,.145);body.add(tor,belt,buck);
 const arm=x=>{const pv=new THREE.Group();pv.position.set(x,.98,0);const a=box(.13,.42,.14,o.shirt);a.position.y=-.2;const hd=box(.12,.11,.12,o.skin);hd.position.y=-.47;pv.add(a,hd);body.add(pv);return pv};
 p.aL=arm(-.29);p.aR=arm(.29);
 const head=new THREE.Group();head.position.y=1.17;body.add(head);
 const hb=box(.3,.3,.3,o.skin);const hair=box(.32,.1,.32,o.hair);hair.position.y=.16;const back=box(.32,.22,.06,o.hair);back.position.set(0,.04,-.15);
 const e1=box(.05,.05,.02,0x111111);e1.position.set(-.07,.03,.151);const e2=e1.clone();e2.position.x=.07;head.add(hb,hair,back,e1,e2);
 if(o.beard){const bd=box(.3,.18,.08,o.beard);bd.position.set(0,-.12,.14);head.add(bd)}
 p.tool=new THREE.Group();p.tool.position.y=-.47;p.aR.add(p.tool);
 return {g,p}}

function removeObj(o){scene.remove(o.mesh);const k=objs.indexOf(o);if(k>=0)objs.splice(k,1);if(objAt[ix(o.i,o.j)]===o)objAt[ix(o.i,o.j)]=null;blk[ix(o.i,o.j)]=0;const h=hits.indexOf(o.hit);if(h>=0)hits.splice(h,1)}
