/* Concept sheet renderer: concept.html?style=A|B&sheet=chars|nature|village|scene */
{
const q=new URLSearchParams(location.search),style=q.get('style')||'A',sheet=q.get('sheet')||'chars';
setStyle(style);document.body.className=style;
const NAMES={A:'Direction A · Crisp low-poly',B:'Direction B · Storybook'},SHEETS={chars:'Characters',nature:'Nature & resources',village:'Village',scene:'In-game look'};
document.getElementById('t1').textContent=NAMES[style];document.getElementById('t2').textContent=SHEETS[sheet];
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputEncoding=THREE.sRGBEncoding;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=style==='B'?1.15:1.05;
document.body.appendChild(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(30,innerWidth/innerHeight,.1,200);
scene.add(new THREE.HemisphereLight(0xdcecff,0x6a5a3a,style==='B'?.75:.6));
const sun=new THREE.DirectionalLight(0xfff0d8,style==='B'?1.15:1.35);sun.position.set(6,10,7);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
const sc=sun.shadow.camera;sc.left=-9;sc.right=9;sc.top=9;sc.bottom=-9;sc.near=1;sc.far=40;sun.shadow.bias=-.0006;sun.shadow.radius=3;scene.add(sun);
const fill=new THREE.DirectionalLight(0xbcd4ff,.35);fill.position.set(-6,4,-3);scene.add(fill);
const labels=[];const lab=(t,x,y,z)=>labels.push([t,new THREE.Vector3(x,y,z)]);
function plinth(r,c){const top=new THREE.Mesh(new THREE.CylinderGeometry(r,r*1.02,.18,64),M(c||'#8dbb5a'));top.position.y=-.09;top.receiveShadow=true;
 const side=new THREE.Mesh(new THREE.CylinderGeometry(r*1.02,r*.96,.5,64),M('#7a5a3a'));side.position.y=-.43;scene.add(top,side);return top}
function put(o,x,z,ry,s){o.position.set(x,0,z);o.rotation.y=ry||0;if(s)o.scale.setScalar(s);scene.add(o);return o}
let AVOID=null;function scatterGrass(r,nn){for(let k=0;k<nn;k++){const a=R()*6.28,d=Math.sqrt(R())*r;if(AVOID&&Math.hypot(Math.cos(a)*d-AVOID[0],Math.sin(a)*d-AVOID[1])<AVOID[2])continue;const g=grassTuft(['#5f9a3a','#6aa844','#548a32'][k%3]);g.position.set(Math.cos(a)*d,0,Math.sin(a)*d);g.scale.setScalar(.8+R()*.6);scene.add(g)}}
function flowers(r,nn){const C=['#f06a8a','#ffe04a','#ffffff','#b07af0'];for(let k=0;k<nn;k++){const a=R()*6.28,d=Math.sqrt(R())*r;if(AVOID&&Math.hypot(Math.cos(a)*d-AVOID[0],Math.sin(a)*d-AVOID[1])<AVOID[2])continue;const f=flower(C[k%4]);f.position.set(Math.cos(a)*d,0,Math.sin(a)*d);scene.add(f)}}
const PLAYER={skin:'#f0c49a',hair:'#7a4422',shirt:'#e8dcc0',sleeve:'#e8dcc0',vest:'#2f5a9a',legs:'#5a4a3a',boots:'#4a2e18',belt:'#3a2616',scarf:'#b8342a',satchel:true,gloves:'#7a5030',eyes:'#3a5a7a',tool:'axe'};
const MARA={skin:'#e8b890',hair:'#c8a040',hairStyle:'scarf',shirt:'#5a8a4a',legs:'#4a3a2a',boots:'#3a2616',apron:'#eee2c6',eyes:'#4a3a2a'};
const FENNICK={skin:'#e8b890',hair:'#dadada',shirt:'#5a4a8a',legs:'#3a2a4a',boots:'#3a2616',hood:'#3e3266',robe:true,beard:'#ececec',beardLen:.2,staff:true,sash:'#c8a040',eyes:'#3a4a6a'};
let exportRoots=[];
if(sheet==='chars'){plinth(3.4);scatterGrass(3.1,45);flowers(3,12);scene.traverse(o=>{if(o.userData&&o.children.length&&o.children[0].geometry&&o.children[0].geometry.type==='ConeGeometry')o.scale.multiplyScalar(.6)});
 const a=put(character(PLAYER),-1.7,.3,.35),b=put(character(MARA),-.55,-.1,.1),c=put(character(FENNICK),.6,-.1,-.15),d=put(chicken(),1.55,.5,-.6,1.4),e=put(character(PLAYER),2.55,.1,-2.6);
 lab('Adventurer',-1.7,-.12,.3);lab('Mara',-.55,-.12,-.1);lab('Old Fennick',.6,-.12,-.1);lab('Chicken',1.55,-.12,.5);lab('Back view',2.55,-.12,.1);
 camera.position.set(.4,1.5,7.6);camera.lookAt(.4,.75,0);exportRoots=[a,b,c,d]}
else if(sheet==='nature'){plinth(5.2);scatterGrass(5,140);flowers(5,26);
 const T=[put(tree('tree'),-3.3,-1.4,.3),put(tree('oak'),-1.0,-1.7,1),put(tree('willow'),1.35,-1.5,2),put(tree('pine'),3.4,-1.3,0)];
 const Rk=['copper','tin','iron','coal'].map((t,k)=>put(rock(t),-2.7+k*1.75,1.5,k));const bsh=put(bush(true),4.0,1.0);
 ['Tree','Oak','Willow','Pine'].forEach((t,k)=>lab(t,[-3.3,-1.0,1.35,3.4][k],3.35,[-1.4,-1.7,-1.5,-1.3][k]));['Copper','Tin','Iron','Coal'].forEach((t,k)=>lab(t,-2.7+k*1.75,-.25,1.5));lab('Berry bush',4.0,-.25,1.0);
 camera.position.set(0,4.2,14);camera.lookAt(0,1.0,0);exportRoots=[...T,...Rk,bsh]}
else if(sheet==='village'){plinth(5.4,'#94bb60');scatterGrass(5.2,120);flowers(5,20);
 const path=new THREE.Mesh(new THREE.BoxGeometry(1.2,.02,7),M('#9a7c56'));path.position.set(-.1,.005,1.2);path.receiveShadow=true;scene.add(path);
 const h=put(house(),-2.2,-1.4,.35),w=put(well(),1.1,1.3),s=put(stall(),2.6,-1.2,-.45),m=put(character(MARA),2.75,-1.85,-.45),l=put(lamp(),-.9,1.4,1.2),f=put(fence(3),-4.4,2.5,0);
 lab('Cottage',-2.2,-.3,-.2);lab('Well',1.1,-.3,1.3);lab("Mara's stall",2.6,-.3,-.4);lab('Lamp post',-.9,-.3,1.6);lab('Fence',-2.9,-.3,2.5);
 camera.position.set(0,4.6,13.5);camera.lookAt(0,1.0,0);exportRoots=[h,w,s,l,f]}
else{// in-game look: a little diorama seen from the game camera
 const top=plinth(6,'#8dbb5a');
 const pond=new THREE.Mesh(new THREE.CylinderGeometry(1.6,1.6,.04,40),new THREE.MeshStandardMaterial({color:new THREE.Color('#3f86c0').convertSRGBToLinear(),roughness:.15,metalness:.1,transparent:true,opacity:.88}));pond.position.set(2.6,.01,1.8);scene.add(pond);
 const sand=new THREE.Mesh(new THREE.CylinderGeometry(1.95,1.95,.02,40),M('#d8c68e'));sand.position.set(2.6,0,1.8);sand.receiveShadow=true;scene.add(sand);
 for(let k=0;k<14;k++){const a=k/14*6.28;const r=group();for(let q=0;q<5;q++){const c=Cyl(.008,.014,.6+R()*.4,4,'#6a8a3a');c.position.set((R()-.5)*.15,.3,(R()-.5)*.15);c.rotation.set((R()-.5)*.2,0,(R()-.5)*.2);r.add(c)}r.position.set(2.6+Math.cos(a)*1.7,0,1.8+Math.sin(a)*1.7);if(k%3)scene.add(r)}
 for(let k=0;k<5;k++){const p=Cyl(.2,.2,.015,10,'#4a8a3a');p.position.set(2.6+(R()-.5)*1.8,.04,1.8+(R()-.5)*1.8);scene.add(p)}
 const path=new THREE.Mesh(new THREE.BoxGeometry(1.1,.02,12),M('#9a7c56'));path.position.set(-.2,.005,0);path.rotation.y=.5;path.receiveShadow=true;scene.add(path);
 AVOID=[2.6,1.8,2.0];scatterGrass(5.8,260);flowers(5.6,40);
 put(house(),-2.8,-2.4,.6);put(tree('tree'),1.4,-2.6,.2);put(tree('oak'),3.6,-1.2,1);put(tree('tree'),-4.4,.6,2);put(tree('pine'),-1.6,-4.6,0);
 const pl=put(character(PLAYER),.75,-1.55,-.6);pl.userData.rArm.rotation.x=-1.9;pl.userData.lArm.rotation.x=-.9;
 put(rock('copper'),-1.9,1.9,.5);put(rock('tin'),-3.3,2.6,1.5);put(chicken(),-.5,.9,2.4,1.1);put(chicken(),-1.1,1.5,-1,1.1);put(fence(3),-1.2,3.6,-.15);put(well(),-1.9,.0,0,.9);put(bush(false),4.4,.6);put(lamp(),.5,.2,1);
 camera.position.set(7.5,8.2,9.5);camera.lookAt(0,.4,0);camera.fov=34;camera.updateProjectionMatrix()}
camera.updateMatrixWorld();renderer.render(scene,camera);
const lb=document.getElementById('lbs');for(const [t,v] of labels){const p=v.clone().project(camera);const d=document.createElement('div');d.className='lb';d.textContent=t;d.style.left=((p.x+1)/2*innerWidth)+'px';d.style.top=((1-p.y)/2*innerHeight+6)+'px';lb.appendChild(d)}
window.__done=true;
// export the models on this sheet as a .glb (no outlines). Minimal glTF 2.0 writer:
// one node per model, one primitive per material colour, vertex colours kept as COLOR_0.
window.exportGLB=()=>{const json={asset:{version:'2.0',generator:'Ashvale concepts'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],accessors:[],bufferViews:[],buffers:[]};
 const chunks=[];let off=0;const matIx=new Map();
 const view=(arr,target)=>{const b=new Uint8Array(arr.buffer,arr.byteOffset,arr.byteLength);chunks.push(b);const pad=(4-b.length%4)%4;if(pad)chunks.push(new Uint8Array(pad));json.bufferViews.push({buffer:0,byteOffset:off,byteLength:b.length,target});off+=b.length+pad;return json.bufferViews.length-1};
 const acc=(arr,type,minmax)=>{const a={bufferView:view(arr,34962),componentType:5126,count:arr.length/(type==='VEC3'?3:4),type};if(minmax){const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(let k=0;k<arr.length;k+=3)for(let c=0;c<3;c++){mn[c]=Math.min(mn[c],arr[k+c]);mx[c]=Math.max(mx[c],arr[k+c])}a.min=mn;a.max=mx}json.accessors.push(a);return json.accessors.length-1};
 const names={chars:['adventurer','mara','old-fennick','chicken'],nature:['tree','oak','willow','pine','copper-rock','tin-rock','iron-rock','coal-rock','berry-bush'],village:['cottage','well','stall','lamp-post','fence']}[sheet]||[];
 exportRoots.forEach((root,ri)=>{root.updateMatrixWorld(true);const groups=new Map(),nm=new THREE.Matrix3(),v=new THREE.Vector3();
  root.traverse(o=>{if(!o.isMesh||o.userData.isOutline||o.material===OUTM)return;let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry;if(!g.attributes.normal)g.computeVertexNormals();
   const m=o.material,key=m.color.getHexString(),P=g.attributes.position,N=g.attributes.normal,C=g.attributes.color;nm.getNormalMatrix(o.matrixWorld);
   if(!groups.has(key))groups.set(key,{p:[],n:[],c:[],col:m.color.clone()});const G=groups.get(key);
   for(let k=0;k<P.count;k++){v.fromBufferAttribute(P,k).applyMatrix4(o.matrixWorld);G.p.push(v.x,v.y,v.z);v.fromBufferAttribute(N,k).applyMatrix3(nm).normalize();G.n.push(v.x,v.y,v.z);if(C)G.c.push(C.getX(k),C.getY(k),C.getZ(k),1);else G.c.push(1,1,1,1)}});
  const prims=[];for(const [key,G] of groups){if(!matIx.has(key)){json.materials.push({name:'#'+G.col.clone().convertLinearToSRGB().getHexString(),pbrMetallicRoughness:{baseColorFactor:[G.col.r,G.col.g,G.col.b,1],metallicFactor:0,roughnessFactor:.85}});matIx.set(key,json.materials.length-1)}
   prims.push({attributes:{POSITION:acc(new Float32Array(G.p),'VEC3',true),NORMAL:acc(new Float32Array(G.n),'VEC3'),COLOR_0:acc(new Float32Array(G.c),'VEC4')},material:matIx.get(key)})}
  json.meshes.push({name:names[ri]||('model-'+ri),primitives:prims});json.nodes.push({name:names[ri]||('model-'+ri),mesh:json.meshes.length-1});json.scenes[0].nodes.push(json.nodes.length-1)});
 json.buffers.push({byteLength:off});
 const enc=new TextEncoder(),js=enc.encode(JSON.stringify(json)),jpad=(4-js.length%4)%4,total=12+8+js.length+jpad+8+off;
 const out=new Uint8Array(total),dv=new DataView(out.buffer);dv.setUint32(0,0x46546C67,true);dv.setUint32(4,2,true);dv.setUint32(8,total,true);
 dv.setUint32(12,js.length+jpad,true);dv.setUint32(16,0x4E4F534A,true);out.set(js,20);for(let k=0;k<jpad;k++)out[20+js.length+k]=0x20;
 let p=20+js.length+jpad;dv.setUint32(p,off,true);dv.setUint32(p+4,0x004E4942,true);p+=8;for(const c of chunks){out.set(c,p);p+=c.length}
 let s='';for(let i=0;i<out.length;i+=32768)s+=String.fromCharCode.apply(null,out.subarray(i,i+32768));return btoa(s)};
}
