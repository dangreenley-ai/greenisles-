/* Ashvale: tile map generation, walkability and ground heights
   Plain script (no modules). Files load in order from index.html and share top-level names. */
/* ---------- map ---------- */
// 64 wide. Rows 0-63 are Ashvale (village in the middle, forest NW, oaks N, lake E, mine SW, farm SW of the village).
// Rows 64-263 are the road south: Southwood, the Ferrow river, the Old Watch hills, Ferrow Inn, Bramble Moor, and the harbour town of Saltmere.
const W=64,H0=64,H=264,G=0,D=1,SA=2,WA=3,ST=4,FL=5,ED=6,SO=7,PL=8;
const T=new Uint8Array(W*H),blk=new Uint8Array(W*H);
const ix=(i,j)=>j*W+i,inb=(i,j)=>i>=0&&j>=0&&i<W&&j<H,tt=(i,j)=>inb(i,j)?T[ix(i,j)]:ED;
const SPAWN=[31,35];
// key places (used by world.js and game.js)
const VIL={bank:[29,26],shop:[34,27],range:[27,39],well:[33,32],guide:[30,34],pen:[41,38,46,43],farm:[16,40,23,46],pond:[41.5,30.5,1.9]};

// the south road's centre line (2 tiles wide), from Ashvale's south gate to Saltmere
const ROADX=j=>30+Math.round(5*Math.sin((j-60)*.05)+2*Math.sin((j-60)*.13));
const RIVER=i=>113+Math.round(2*Math.sin(i*.21)+Math.sin(i*.53));
const COAST=j=>j<240?47+Math.round(3*Math.sin(j*.2)):47-Math.round((j-240)*1.25);
// named areas along the way (minimap toasts and travel)
const REGIONS=[[0,'Ashvale'],[60,'Southwood'],[104,'The Ferrow'],[122,'The Old Watch'],[152,'Ferrow Inn'],[170,'Bramble Moor'],[212,'Saltmere']];
const regionAt=j=>{let n=REGIONS[0][1];for(const [a,b] of REGIONS)if(j>=a)n=b;return n};
const SALT={bank:[27,221],shop:[35,227],guide:[30,232],plaza:[24,225,37,236],pier:[47,233,58,234],sign:[33,218]};
const INN={i:ROADX(160)-6,j:157,sign:[ROADX(160)-1,163]};

// lake
for(let j=8;j<=56;j++){let l=46+Math.round(1.6*Math.sin(j*.3)+.8*Math.sin(j*1.1));if(j<13)l+=13-j;if(j>51)l+=j-51;
 let r=57-(j<11?11-j:0)-(j>53?j-53:0);for(let i=l+1;i<=r;i++)T[ix(i,j)]=WA}
// village pond
{const [cx,cz,r]=VIL.pond;for(let j=27;j<=35;j++)for(let i=38;i<=45;i++)if(Math.hypot(i+.5-cx,j+.5-cz)<r)T[ix(i,j)]=WA}
// ragged forest border
// Ashvale's edge forest is exactly as before (the south road later cuts a 2-tile gap through it), so its random layout is unchanged
const edge0=(i,j)=>{if(j>=H0||i<0||i>=W||j<0)return true;const e=Math.min(i,j,W-1-i,H0-1-j);return e<2+Math.round(1.2+Math.sin(i*.5)*.8+Math.cos(j*.45)*.8)};
for(let j=0;j<H0;j++)for(let i=0;i<W;i++)if(edge0(i,j))T[ix(i,j)]=ED;
const rs=(()=>{let a=777;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}})();  // the south lands' own random stream
for(let j=H0;j<H;j++){const wide=j<100?7:j<170?4:3,rl=wide+Math.round(1.5*Math.sin(j*.07)+1.2*Math.cos(j*.31)),rr=wide+Math.round(1.5*Math.cos(j*.06+1)+1.2*Math.sin(j*.27));
 for(let i=0;i<W;i++)if(i<rl||W-1-i<rr||H-1-j<3)T[ix(i,j)]=ED}
// the Ferrow river, the sea off Saltmere
for(let i=0;i<W;i++){const c=RIVER(i);for(let j=c-1;j<=c+1;j++)if(T[ix(i,j)]!==ED||i>2&&i<W-3)T[ix(i,j)]=WA}
for(let j=208;j<H;j++)for(let i=0;i<W;i++){if(i>COAST(j)+(rs()<.3?1:0))T[ix(i,j)]=WA}
// Old Watch: a stony crown on the eastern hill
for(let j=126;j<=142;j++)for(let i=38;i<=54;i++){const d=Math.hypot((i-46)/6.5,(j-134)/6);if(T[ix(i,j)]===G&&d<1+Math.sin(i*1.3+j)*.1-rs()*.15)T[ix(i,j)]=ST}
// sand around water
{const s=[];for(let j=0;j<H;j++)for(let i=0;i<W;i++){if(T[ix(i,j)]!==G)continue;let w=0;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++)if(tt(i+a,j+b)===WA)w=1;if(w)s.push(ix(i,j))}s.forEach(k=>T[k]=SA)}
// mine: a ragged stony bowl
for(let j=45;j<=59;j++)for(let i=4;i<=21;i++){const d=Math.hypot((i-12.5)/8.5,(j-52.5)/7);if(T[ix(i,j)]===G&&d<1+Math.sin(i*1.7+j)*.08-rnd()*.12)T[ix(i,j)]=ST}
// roads (gently wobbling outside the village)
for(let i=4;i<=47;i++){const jj=(i>=24&&i<=38)?33:33+Math.round(Math.sin(i*.15)*1.3);for(const j of [jj])if(T[ix(i,j)]===G||T[ix(i,j)]===SA)T[ix(i,j)]=D}
for(let j=4;j<=59;j++){const ii=(j>=24&&j<=40)?31:31+Math.round(Math.sin(j*.17)*1.3);if(T[ix(ii,j)]===G)T[ix(ii,j)]=D}
for(let i=17;i<=31;i++){const j=48+Math.round(Math.sin(i*.4));if(T[ix(i,j)]===G)T[ix(i,j)]=D}
// the south road (crosses the river on a plank bridge)
{let px=30;for(let j=58;j<=SALT.plaza[1];j++){const x=ROADX(j);for(let i=Math.min(px,x);i<=Math.max(px,x)+1;i++){const t=T[ix(i,j)];if(t===WA)T[ix(i,j)]=PL;else if(t!==ST)T[ix(i,j)]=D}px=x}
 const bx=ROADX(RIVER(ROADX(113))),rc=RIVER(bx);for(let j=rc-2;j<=rc+2;j++)for(let i=bx;i<=bx+1;i++)T[ix(i,j)]=PL}
// a side path from the road up to the Old Watch, and to the river bank
for(let i=ROADX(134)+2;i<=41;i++){const j=134+Math.round(Math.sin(i*.5));if(T[ix(i,j)]===G)T[ix(i,j)]=D}
// Ferrow Inn yard
for(let j=INN.j-1;j<=INN.j+6;j++)for(let i=INN.i-2;i<=ROADX(j)-1;i++)if(T[ix(i,j)]===G)T[ix(i,j)]=D;
// Saltmere: plaza, bank floor, a stone quay and the pier
{const [a,b,c,d]=SALT.plaza;for(let j=b;j<=d;j++)for(let i=a;i<=c;i++)if(T[ix(i,j)]!==WA)T[ix(i,j)]=(i===a||i===c||j===b||j===d)?D:FL
 const [bi,bj]=SALT.bank;for(let j=bj-1;j<=bj+2;j++)for(let i=bi-2;i<=bi+2;i++)T[ix(i,j)]=FL;
 for(let i=c;i<=SALT.pier[0];i++)for(let j=SALT.pier[1];j<=SALT.pier[3];j++)T[ix(i,j)]=T[ix(i,j)]===WA?PL:D;
 for(let i=SALT.pier[0];i<=SALT.pier[2];i++)for(let j=SALT.pier[1];j<=SALT.pier[3];j++)T[ix(i,j)]=PL}
// plaza, bank floor, farm soil
for(let j=29;j<=37;j++)for(let i=26;i<=36;i++){const corner=(i===26||i===36)&&(j===29||j===37);if(!corner)T[ix(i,j)]=D}
for(let j=25;j<=28;j++)for(let i=27;i<=31;i++)T[ix(i,j)]=FL;
{const [a,b,c,d]=VIL.farm;for(let j=b+1;j<d;j++)for(let i=a+1;i<c;i++)T[ix(i,j)]=SO}
for(let k=0;k<W*H;k++)if(T[k]===WA||T[k]===ED)blk[k]=1;


// vertex heights: gentle hills, a raised forest knoll, dips under water, flat bank floor
const hv=new Float32Array((W+1)*(H+1));
for(let j=0;j<=H;j++)for(let i=0;i<=W;i++){let w=0,f=0,e=0,pl=0,e0=0;for(let b=-1;b<=0;b++)for(let a=-1;a<=0;a++){const t=tt(i+a,j+b);if(t===WA)w++;if(t===FL)f++;if(t===ED)e++;if(t===PL)pl++;if(j<=H0&&edge0(i+a,j+b))e0++}
 const R=j<=H0?rnd:rs;if(j<=H0){const bump=e0===4,real=e===4;e=e0;if(bump&&!real){let h0=.16+.09*Math.sin(i*.21+.5)*Math.cos(j*.17)+.04*Math.sin(i*.7+j*.3)+R()*.04+.45*Math.exp(-((i-12)**2+(j-13)**2)/70)+.25*Math.exp(-((i-40)**2+(j-10)**2)/50);R();hv[j*(W+1)+i]=h0;continue}}
 let h=.16+.09*Math.sin(i*.21+.5)*Math.cos(j*.17)+.04*Math.sin(i*.7+j*.3)+R()*.04+.45*Math.exp(-((i-12)**2+(j-13)**2)/70)+.25*Math.exp(-((i-40)**2+(j-10)**2)/50);
 if(j>H0){h+=.22*Math.sin(i*.13+1)*Math.cos(j*.09)+.18*Math.sin(j*.05)+1.3*Math.exp(-((i-46)**2+(j-134)**2)/45)+.5*Math.exp(-((i-16)**2+(j-190)**2)/80);
  if(j>214||Math.abs(j-INN.j-2)<6&&i<ROADX(j)+3&&i>INN.i-4)h=.18+.04*Math.sin(i*.4+j*.3)}   // flat ground for the town and the inn
 if(pl)h=.32;else if(w)h=w===4?-.6:-.34;else if(f)h=.34;else if(e===4)h+=.25+R()*.4;
 hv[j*(W+1)+i]=h}
function gy(x,z){x=Math.max(0,Math.min(W-.001,x));z=Math.max(0,Math.min(H-.001,z));const i=x|0,j=z|0,fx=x-i,fz=z-j,r=W+1;const a=hv[j*r+i],b=hv[j*r+i+1],c=hv[(j+1)*r+i],d=hv[(j+1)*r+i+1];return a*(1-fx)*(1-fz)+b*fx*(1-fz)+c*(1-fx)*fz+d*fx*fz}
