/* Ashvale: render loop, saving and boot
   Plain script (no modules). Files load in order from index.html and share top-level names. */
/* ---------- loop ---------- */
const ct=new THREE.Vector3(P.x,0,P.z);
function layout(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;const ov=Math.max(0,h-$('ui').getBoundingClientRect().top-60);camera.setViewOffset(w,h,0,Math.round(ov*.5),w,h);camera.updateProjectionMatrix();
 const top=$('modal').getBoundingClientRect().top;$('modal').style.maxHeight=Math.max(160,$('ui').getBoundingClientRect().top-top+90)+'px'}
addEventListener('resize',layout);
let last=performance.now(),acc=0,clk=0,mmT=0;const v3=new THREE.Vector3();
function frame(tn){requestAnimationFrame(frame);const dt=Math.min(.1,(tn-last)/1000);last=tn;clk+=dt;acc+=dt;while(acc>=.6){acc-=.6;tick()}
 // movement
 P.moving=false;if(P.path.length){const n=P.path[0],tx=n%W+.5,tz=((n/W)|0)+.5,dx=tx-P.x,dz=tz-P.z,d=Math.hypot(dx,dz),st=3.4*dt;P.moving=d>.01;
  if(d>.001)P.face=Math.atan2(dx,dz);
  if(d<=st){P.x=tx;P.z=tz;P.path.shift();P.i=n%W;P.j=(n/W)|0;if(!P.path.length){P.moving=false;arrive()}}else{P.x+=dx/d*st;P.z+=dz/d*st}
  if(mode&&(mode==='bank'||mode==='shop')){const o=objs.find(q=>q.kind===mode);if(o&&Math.hypot(o.i+.5-P.x,o.j+.5-P.z)>2.2)closeModal()}}
 let df=P.face-P.rot;df=Math.atan2(Math.sin(df),Math.cos(df));P.rot+=df*Math.min(1,dt*12);
 pl.g.position.set(P.x,gy(P.x,P.z),P.z);pl.g.rotation.y=P.rot;
 // animation
 const p=P.parts,t=clk;let lL=0,lR=0,aL=0,aR=0,by=0,lean=0;
 if(P.moving){const s=Math.sin(t*12);lL=s*.75;lR=-s*.75;aL=-s*.6;aR=s*.6;by=Math.abs(Math.cos(t*12))*.05}
 else if(P.anim==='wc'){aR=-1.35+Math.sin(t*6.5)*1.1;aL=-.4;lean=.1}
 else if(P.anim==='mine'){aR=-1.5+Math.sin(t*7.5)*1.15;aL=-.5;lean=.18}
 else if(P.anim==='fish'){aR=-1.05+Math.sin(t*1.8)*.08;aL=-.8}
 else if(P.anim==='cook'){aR=-1.15+Math.sin(t*5)*.15;aL=-1.15-Math.sin(t*5)*.15;lean=.08}
 else if(P.anim==='fm'){aR=-.9+Math.sin(t*10)*.35;aL=-.9-Math.sin(t*10)*.35;lean=.35;by=-.1;lL=-.6;lR=-.6}
 else{aL=Math.sin(t*2)*.04;aR=-aL}
 const k=Math.min(1,dt*16);p.lL.rotation.x+=(lL-p.lL.rotation.x)*k;p.lR.rotation.x+=(lR-p.lR.rotation.x)*k;p.aL.rotation.x+=(aL-p.aL.rotation.x)*k;p.aR.rotation.x+=(aR-p.aR.rotation.x)*k;p.body.rotation.x+=(lean-p.body.rotation.x)*k;p.body.position.y+=(by-p.body.position.y)*k;
 // npcs
 const gp=guide.h.p;gp.aL.rotation.x=Math.sin(t*1.5)*.05;gp.body.rotation.y=Math.sin(t*.4)*.3;shopO.keeper.p.aR.rotation.x=-.3+Math.sin(t*1.2)*.1;
 for(const c of chickens){if(c.wait>0){c.wait-=dt;c.hd.rotation.x=Math.max(0,Math.sin(t*6+c.x))*.8}else{const dx=c.tx-c.x,dz=c.tz-c.z,d=Math.hypot(dx,dz);
  if(d<.03){c.wait=1+Math.random()*4;const ni=Math.floor(c.x)+((Math.random()*3)|0)-1,nj=Math.floor(c.z)+((Math.random()*3)|0)-1;if(ni>=19&&ni<=26&&nj>=24&&nj<=29&&!blk[ix(ni,nj)]){c.tx=ni+.2+Math.random()*.6;c.tz=nj+.2+Math.random()*.6}}
  else{const s=Math.min(d,1.1*dt);c.x+=dx/d*s;c.z+=dz/d*s;c.g.rotation.y=Math.atan2(dx,dz);c.hd.rotation.x=0}}
  c.g.position.set(c.x,gy(c.x,c.z)+(c.wait>0?0:Math.abs(Math.sin(t*14))*.03),c.z)}
 // world fx
 for(const s of spots){s.ph+=dt;const q=1+Math.sin(s.ph*2.2)*.15;s.ring.scale.set(q,q,q);s.ring2.scale.set(2-q,2-q,2-q);s.bub.forEach((b,n)=>{b.position.y=Math.abs(Math.sin(s.ph*3+n*2))*.12})}
 for(const o of objs)if(o.kind==='fire'){const [f1,f2]=o.mesh.userData.f;f1.scale.y=1+Math.sin(t*13+o.i)*.18;f1.rotation.y+=dt*2;f2.scale.y=1+Math.sin(t*17+o.j)*.22}
 objs.find(o=>o.kind==='range').mouth.material.emissive.setHex(Math.sin(t*9)>0?0xff4a00:0xe03a00);
 {const pa=water.geometry.attributes.position,b=water.userData.base;for(let n=0;n<pa.count;n++){const x=b[n*3],z=b[n*3+2];pa.array[n*3+1]=b[n*3+1]+Math.sin(t*1.4+x*.9)*.03+Math.cos(t*1.1+z*.7)*.03}pa.needsUpdate=true}
 for(let n=parts.length-1;n>=0;n--){const q=parts[n];q.life-=dt;q.v.y-=6*dt;q.m.position.addScaledVector(q.v,dt);q.m.rotation.x+=dt*5;if(q.life<=0){scene.remove(q.m);parts.splice(n,1)}}
 if(markT>0){markT-=dt;mark.userData.m.opacity=Math.min(1,markT*2.5);if(markT<=0)mark.visible=false}
 // camera
 ct.lerp(v3.set(P.x,gy(P.x,P.z)+.8,P.z),Math.min(1,dt*8));const cp=Math.cos(cam.pitch);
 camera.position.set(ct.x+Math.sin(cam.yaw)*cp*cam.dist,ct.y+Math.sin(cam.pitch)*cam.dist,ct.z+Math.cos(cam.yaw)*cp*cam.dist);camera.lookAt(ct);
 sun.position.set(ct.x+9,ct.y+18,ct.z+5);sun.target.position.copy(ct);
 // overheads
 const tn2=now();for(let n=ohs.length-1;n>=0;n--){const o=ohs[n];if(tn2>o.until){o.el.remove();ohs.splice(n,1);continue}o.obj.getWorldPosition(v3);v3.y+=o.obj===pl.g?1.75:1.85;v3.project(camera);
  o.el.style.display=v3.z>1?'none':'';o.el.style.left=((v3.x+1)/2*innerWidth)+'px';o.el.style.top=((1-v3.y)/2*innerHeight)+'px'}
 renderer.render(scene,camera);
 if(clk-mmT>.15){mmT=clk;drawMM()}}

/* ---------- save & boot ---------- */
const KEY='ashvale-rpg-v1',DEF=JSON.stringify(S);
function snap(){S.pos=[P.i,P.j];return JSON.parse(JSON.stringify(S))}
function save(){if(!dirtyF)return;dirtyF=false;try{localStorage.setItem(KEY,JSON.stringify(snap()))}catch(e){}}
setInterval(()=>{dirtyF=dirtyF||!!P.moving;save()},4000);
addEventListener('visibilitychange',()=>{if(document.hidden){dirtyF=true;save()}});
addEventListener('pagehide',()=>{dirtyF=true;save()});
function boot(d){let s=d&&d.xp?d:null;if(!s){try{s=JSON.parse(localStorage.getItem(KEY))}catch(e){}}
 const fresh=!(s&&s.xp);
 if(!fresh){Object.assign(S,s);S.xp=Object.assign({wc:0,fm:0,fish:0,cook:0,mine:0},s.xp);S.tools=Object.assign({axe:0,pick:0,rod:false,pot:false},s.tools);S.inv=(s.inv||[]).slice(0,28).map(v=>ITEMS[v]?v:null);while(S.inv.length<28)S.inv.push(null);S.bank=s.bank||{}}
 let [i,j]=S.pos||[16,22];if(!inb(i,j)||blk[ix(i,j)]){i=16;j=22}P.i=i;P.j=j;P.x=i+.5;P.z=j+.5;ct.set(P.x,gy(P.x,P.z)+.8,P.z);
 renderInv();renderSet();layout();
 if(fresh){chat('Welcome to Ashvale.','g');chat('Tap to walk. Tap a tree, rock or fishing spot to train. Hold for more options.');chat('Drag to turn the camera, pinch to zoom. Talk to Old Fennick for tips.','n');setTimeout(()=>say(guide.mesh,'Over here, traveller!',4),900)}
 else chat('Welcome back to Ashvale.','g');
 $('load').remove();requestAnimationFrame(t=>{last=t;frame(t)})}
const hot=window.claude&&window.claude.hot;
if(hot&&hot.snapshot)hot.snapshot(()=>snap());
if(hot&&hot.ready)hot.ready(boot);else boot(hot&&hot.data||{});
