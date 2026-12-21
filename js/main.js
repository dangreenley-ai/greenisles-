/* Ashvale: render loop, saving and boot
   Plain script (no modules). Files load in order from index.html and share top-level names. */
/* ---------- loop ---------- */
const ct=new THREE.Vector3(P.x,0,P.z);
function layout(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;const ov=Math.max(0,h-$('ui').getBoundingClientRect().top-60);camera.setViewOffset(w,h,0,Math.round(ov*.5),w,h);camera.updateProjectionMatrix();
 const top=$('modal').getBoundingClientRect().top;$('modal').style.maxHeight=Math.max(160,$('ui').getBoundingClientRect().top-top+90)+'px'}
addEventListener('resize',layout);
let last=performance.now(),acc=0,clk=0,mmT=0;const v3=new THREE.Vector3();
function frame(tn){requestAnimationFrame(frame);const dt=Math.min(.1,(tn-last)/1000);last=tn;clk+=dt;acc+=dt;while(acc>=.6){acc-=.6;tick()}
 updateFalling(dt);
 // movement
 P.moving=false;if(P.path.length){const n=P.path[0],tx=n%W+.5,tz=((n/W)|0)+.5,dx=tx-P.x,dz=tz-P.z,d=Math.hypot(dx,dz),st=3.4*dt;P.moving=d>.01;
  if(d>.001)P.face=Math.atan2(dx,dz);
  if(d<=st){P.x=tx;P.z=tz;P.path.shift();P.i=n%W;P.j=(n/W)|0;if(!P.path.length){P.moving=false;arrive()}}else{P.x+=dx/d*st;P.z+=dz/d*st}
  if(mode){const o=modalO;if(o&&Math.hypot(o.i+.5-P.x,o.j+.5-P.z)>2.2)closeModal()}}
 // auto-travel: position comes from the clock, so it carries on while the game is closed
 if(S.travel){const tr=S.travel,f=(Date.now()-tr.t0)/1000*TRAVEL_SPD,n=tr.path.length-1;
  if(f>=n)travelArrived(tr,false);
  else{const k=Math.floor(f),u=f-k,a=tr.path[k],b=tr.path[k+1],ax=a%W+.5,az=((a/W)|0)+.5,bx=b%W+.5,bz=((b/W)|0)+.5;
   P.x=ax+(bx-ax)*u;P.z=az+(bz-az)*u;const c=u<.5?a:b;P.i=c%W;P.j=(c/W)|0;P.face=Math.atan2(bx-ax,bz-az);P.moving=true;
   if(clk-(P.trvT||0)>.5){P.trvT=clk;showTravelBar()}}}
 // name the area when you walk into a new one
 if(clk-(P.regT||0)>.5){P.regT=clk;const r=regionAt(P.j);if(r!==P.region){if(P.region)areaToast(r);P.region=r}
  for(const o of objs)if(o.mesh){const v=Math.abs(o.i+.5-ct.x)<44&&Math.abs(o.j+.5-ct.z)<58;if(o.mesh.visible!==v)o.mesh.visible=v}
  for(const m of CULL)m.visible=Math.abs(m.position.x-ct.x)<44&&Math.abs(m.position.z-ct.z)<58}
 let df=P.face-P.rot;df=Math.atan2(Math.sin(df),Math.cos(df));P.rot+=df*Math.min(1,dt*12);
 {const st=P.action&&!P.path.length&&(P.action.k==='smith'||P.action.k==='smelt')?.32:0;P.step=(P.step||0)+(st-(P.step||0))*Math.min(1,dt*5);
  const sx=P.x+Math.sin(P.rot)*P.step,sz=P.z+Math.cos(P.rot)*P.step;pl.g.position.set(sx,gy(sx,sz),sz);pl.g.rotation.y=P.rot}
 // animation
 const t=clk;
 if(P.rig){const R=P.rig,want=P.moving?(S.travel?'stroll':'walk'):({fletch:'fletch',wc:'chop',buck:'buck',mine:'mine',fish:'fish',cook:'cook',fm:'firemaking',smelt:'cook',smith:'smith'}[P.anim]||'idle');
  if(want!==R.clip&&R.acts[want]){const from=R.acts[R.clip],to=R.acts[want];to.reset().play();if(from)to.crossFadeFrom(from,.2,false);R.clip=want}
  if(R.acts.stroll)R.acts.stroll.timeScale=TRAVEL_SPD/1.02;R.mixer.update(dt)}
 else{const p=P.parts;let lL=0,lR=0,kL=0,kR=0,aL=0,aR=0,eL=-.12,eR=-.12,by=0,lean=0,hy=0;
 if(P.moving){const s=Math.sin(t*11);lL=s*.6;lR=-s*.6;kL=Math.max(0,Math.sin(t*11+1.6))*1.0+.08;kR=Math.max(0,Math.sin(t*11+1.6+Math.PI))*1.0+.08;aL=-s*.5;aR=s*.5;eL=-.35-Math.max(0,s)*.3;eR=-.35-Math.max(0,-s)*.3;by=Math.abs(Math.cos(t*11))*.045;lean=.06}
 else if(P.anim==='wc'||P.anim==='buck'){const w=Math.sin(t*6.5);aR=-1.4+w*1.05;eR=-.25-Math.max(0,w)*.4;aL=-.7+w*.35;eL=-.9;lean=.1+w*.05;kL=kR=.15}
 else if(P.anim==='mine'){const w=Math.sin(t*7.5);aR=-1.55+w*1.1;eR=-.2-Math.max(0,w)*.5;aL=-1.1+w*.4;eL=-.8;lean=.2+w*.08;kL=kR=.25;by=-.03}
 else if(P.anim==='fish'){aR=-1.0+Math.sin(t*1.8)*.08;eR=-.5;aL=-.7;eL=-1.0;hy=-.15}
 else if(P.anim==='cook'||P.anim==='smelt'||P.anim==='smith'){aR=-.9+Math.sin(t*5)*.12;aL=-.9-Math.sin(t*5)*.12;eL=eR=-.9;lean=.12;hy=-.25}
 else if(P.anim==='fm'){aR=-.6+Math.sin(t*10)*.3;aL=-.6-Math.sin(t*10)*.3;eL=eR=-.9;lean=.4;by=-.24;lL=lR=-1.25;kL=kR=1.9;hy=-.2}
 else{const b=Math.sin(t*2);aL=b*.03;aR=-b*.03;eL=eR=-.15-b*.02;by=b*.004;hy=Math.sin(t*.7)*.08}
 const k=Math.min(1,dt*16),ease=(o,v)=>{o.x+=(v-o.x)*k};
 ease(p.lL.rotation,lL);ease(p.lR.rotation,lR);ease(p.kL.rotation,kL);ease(p.kR.rotation,kR);ease(p.aL.rotation,aL);ease(p.aR.rotation,aR);ease(p.eL.rotation,eL);ease(p.eR.rotation,eR);ease(p.body.rotation,lean);
 p.body.position.y+=(by-p.body.position.y)*k;p.head.rotation.y+=(hy-p.head.rotation.y)*k*.5;p.head.rotation.x+=((P.anim==='cook'||P.anim==='fm'?.3:0)-p.head.rotation.x)*k*.5;}
 // npcs
 if(guide.h.mixer)guide.h.mixer.update(dt);else{const gp=guide.h.p;gp.aL.rotation.x=-.15+Math.sin(t*1.5)*.04;gp.head.rotation.y=Math.sin(t*.4)*.4;gp.body.rotation.y=Math.sin(t*.25)*.15}
 if(shopO.keeper.mixer)shopO.keeper.mixer.update(dt);else{shopO.keeper.p.head.rotation.y=Math.sin(t*.5+1)*.35;shopO.keeper.p.aR.rotation.x=-.3+Math.sin(t*1.2)*.1}
 for(const c of chickens){if(c.wait>0){c.wait-=dt;c.hd.rotation.x=Math.max(0,Math.sin(t*6+c.x))*.8}else{const dx=c.tx-c.x,dz=c.tz-c.z,d=Math.hypot(dx,dz);
  if(d<.03){c.wait=1+Math.random()*4;const ni=Math.floor(c.x)+((Math.random()*3)|0)-1,nj=Math.floor(c.z)+((Math.random()*3)|0)-1;if(ni>=PEN.i0&&ni<=PEN.i1&&nj>=PEN.j0&&nj<=PEN.j1&&!blk[ix(ni,nj)]){c.tx=ni+.2+Math.random()*.6;c.tz=nj+.2+Math.random()*.6}}
  else{const s=Math.min(d,1.1*dt);c.x+=dx/d*s;c.z+=dz/d*s;c.g.rotation.y=Math.atan2(dx,dz);c.hd.rotation.x=0}}
  c.g.position.set(c.x,gy(c.x,c.z)+(c.wait>0?0:Math.abs(Math.sin(t*14))*.03),c.z)}
 // world fx
 for(const s of spots){s.ph+=dt;const q=1+Math.sin(s.ph*2.2)*.15;s.ring.scale.set(q,q,q);s.ring2.scale.set(2-q,2-q,2-q);s.bub.forEach((b,n)=>{b.position.y=Math.abs(Math.sin(s.ph*3+n*2))*.12})}
 for(const o of objs)if(o.kind==='fire'){const [f1,f2]=o.mesh.userData.f;f1.scale.y=1+Math.sin(t*13+o.i)*.18;f1.rotation.y+=dt*2;f2.scale.y=1+Math.sin(t*17+o.j)*.22}
 objs.find(o=>o.kind==='range').mouth.material.emissive.setHex(Math.sin(t*9)>0?0xff4a00:0xe03a00);
 {const pa=water.geometry.attributes.position,b=water.userData.base;for(let n=0;n<pa.count;n++){const x=b[n*3],z=b[n*3+2];pa.array[n*3+1]=b[n*3+1]+Math.sin(t*1.4+x*.9)*.03+Math.cos(t*1.1+z*.7)*.03}pa.needsUpdate=true}
 for(let n=parts.length-1;n>=0;n--){const q=parts[n];q.life-=dt;q.v.y-=6*dt;q.m.position.addScaledVector(q.v,dt);q.m.rotation.x+=dt*5;if(q.life<=0){scene.remove(q.m);parts.splice(n,1)}}
 if(markT>0){markT-=dt;mark.userData.m.opacity=Math.min(1,markT*2.5);if(markT<=0)mark.visible=false}
 // sky follows the camera; clouds drift east
 sky.position.copy(camera.position);for(const c of clouds){c.position.x+=dt*.35;if(c.position.x>W+40)c.position.x=-40}
 // camera
 ct.lerp(v3.set(P.x,gy(P.x,P.z)+.8,P.z),Math.min(1,dt*8));const cp=Math.cos(cam.pitch);
 camera.position.set(ct.x+Math.sin(cam.yaw)*cp*cam.dist,ct.y+Math.sin(cam.pitch)*cam.dist,ct.z+Math.cos(cam.yaw)*cp*cam.dist);camera.lookAt(ct);
 if(shake>0){shake=Math.max(0,shake-dt);const q=shake*.25;camera.position.x+=(Math.random()-.5)*q;camera.position.y+=(Math.random()-.5)*q}
 updateDayNight(dt);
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
let areaT=0;function areaToast(n){const e=$('area');if(!e)return;e.textContent=n;e.hidden=false;e.style.animation='none';void e.offsetWidth;e.style.animation='';clearTimeout(areaT);areaT=setTimeout(()=>e.hidden=true,2600)}
function boot(d){let s=d&&d.xp?d:null;if(!s){try{s=JSON.parse(localStorage.getItem(KEY))}catch(e){}}
 const fresh=!(s&&s.xp);
 if(!fresh){Object.assign(S,s);S.xp=Object.assign({wc:0,fm:0,fish:0,cook:0,mine:0,smith:0,fletch:0},s.xp);S.qty=(s.qty||[]).slice(0,28);while(S.qty.length<28)S.qty.push(0);if(s.dn===undefined)S.dn=true;S.tools=Object.assign({axe:0,pick:0,rod:false,pot:false},s.tools);S.inv=(s.inv||[]).slice(0,28).map(v=>ITEMS[v]?v:null);while(S.inv.length<28)S.inv.push(null);S.bank=s.bank||{}}
 if((s&&s.mapv||1)<2)S.pos=SPAWN.slice();S.mapv=2;let [i,j]=S.pos||SPAWN;if(!inb(i,j)||blk[ix(i,j)]){[i,j]=SPAWN}P.i=i;P.j=j;P.x=i+.5;P.z=j+.5;ct.set(P.x,gy(P.x,P.z)+.8,P.z);
 renderInv();renderSet();layout();
 if(S.travel){const tr=S.travel;if((Date.now()-tr.t0)/1000*TRAVEL_SPD>=tr.path.length-1)setTimeout(()=>travelArrived(tr,true),300);else{chat(`You are on the road to ${DEST[tr.to].n}.`,'g');showTravelBar()}}
 if(fresh){chat('Welcome to Ashvale.','g');chat('Tap to walk. Tap a tree, rock or fishing spot to train. Hold for more options.');chat('Drag to turn the camera, pinch to zoom. Talk to Old Fennick for tips.','n');setTimeout(()=>say(guide.mesh,'Over here, traveller!',4),900)}
 else chat('Welcome back to Ashvale.','g');
 $('load').remove();requestAnimationFrame(t=>{last=t;frame(t)})}
const hot=window.claude&&window.claude.hot;
if(hot&&hot.snapshot)hot.snapshot(()=>snap());
if(hot&&hot.ready)hot.ready(boot);else boot(hot&&hot.data||{});
