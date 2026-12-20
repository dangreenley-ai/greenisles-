/* Ashvale: tile map generation, walkability and ground heights
   Plain script (no modules). Files load in order from index.html and share top-level names. */
/* ---------- map ---------- */
// 64x64 tiles. Village in the middle, forest NW, oaks N, lake E, mine SW, farm SW of the village.
const W=64,H=64,G=0,D=1,SA=2,WA=3,ST=4,FL=5,ED=6,SO=7;
const T=new Uint8Array(W*H),blk=new Uint8Array(W*H);
const ix=(i,j)=>j*W+i,inb=(i,j)=>i>=0&&j>=0&&i<W&&j<H,tt=(i,j)=>inb(i,j)?T[ix(i,j)]:ED;
const SPAWN=[31,35];
// key places (used by world.js and game.js)
const VIL={bank:[29,26],shop:[34,27],range:[27,39],well:[33,32],guide:[30,34],pen:[41,38,46,43],farm:[16,40,23,46],pond:[41.5,30.5,1.9]};

// lake
for(let j=8;j<=56;j++){let l=46+Math.round(1.6*Math.sin(j*.3)+.8*Math.sin(j*1.1));if(j<13)l+=13-j;if(j>51)l+=j-51;
 let r=57-(j<11?11-j:0)-(j>53?j-53:0);for(let i=l+1;i<=r;i++)T[ix(i,j)]=WA}
// village pond
{const [cx,cz,r]=VIL.pond;for(let j=27;j<=35;j++)for(let i=38;i<=45;i++)if(Math.hypot(i+.5-cx,j+.5-cz)<r)T[ix(i,j)]=WA}
// ragged forest border
for(let j=0;j<H;j++)for(let i=0;i<W;i++){const e=Math.min(i,j,W-1-i,H-1-j),r=2+Math.round(1.2+Math.sin(i*.5)*.8+Math.cos(j*.45)*.8);if(e<r)T[ix(i,j)]=ED}
// sand around water
{const s=[];for(let j=0;j<H;j++)for(let i=0;i<W;i++){if(T[ix(i,j)]!==G)continue;let w=0;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++)if(tt(i+a,j+b)===WA)w=1;if(w)s.push(ix(i,j))}s.forEach(k=>T[k]=SA)}
// mine: a ragged stony bowl
for(let j=45;j<=59;j++)for(let i=4;i<=21;i++){const d=Math.hypot((i-12.5)/8.5,(j-52.5)/7);if(T[ix(i,j)]===G&&d<1+Math.sin(i*1.7+j)*.08-rnd()*.12)T[ix(i,j)]=ST}
// roads (gently wobbling outside the village)
for(let i=4;i<=47;i++){const jj=(i>=24&&i<=38)?33:33+Math.round(Math.sin(i*.15)*1.3);for(const j of [jj])if(T[ix(i,j)]===G||T[ix(i,j)]===SA)T[ix(i,j)]=D}
for(let j=4;j<=59;j++){const ii=(j>=24&&j<=40)?31:31+Math.round(Math.sin(j*.17)*1.3);if(T[ix(ii,j)]===G)T[ix(ii,j)]=D}
for(let i=17;i<=31;i++){const j=48+Math.round(Math.sin(i*.4));if(T[ix(i,j)]===G)T[ix(i,j)]=D}
// plaza, bank floor, farm soil
for(let j=29;j<=37;j++)for(let i=26;i<=36;i++){const corner=(i===26||i===36)&&(j===29||j===37);if(!corner)T[ix(i,j)]=D}
for(let j=25;j<=28;j++)for(let i=27;i<=31;i++)T[ix(i,j)]=FL;
{const [a,b,c,d]=VIL.farm;for(let j=b+1;j<d;j++)for(let i=a+1;i<c;i++)T[ix(i,j)]=SO}
for(let k=0;k<W*H;k++)if(T[k]===WA||T[k]===ED)blk[k]=1;

// vertex heights: gentle hills, a raised forest knoll, dips under water, flat bank floor
const hv=new Float32Array((W+1)*(H+1));
for(let j=0;j<=H;j++)for(let i=0;i<=W;i++){let w=0,f=0,e=0;for(let b=-1;b<=0;b++)for(let a=-1;a<=0;a++){const t=tt(i+a,j+b);if(t===WA)w++;if(t===FL)f++;if(t===ED)e++}
 let h=.16+.09*Math.sin(i*.21+.5)*Math.cos(j*.17)+.04*Math.sin(i*.7+j*.3)+rnd()*.04+.45*Math.exp(-((i-12)**2+(j-13)**2)/70)+.25*Math.exp(-((i-40)**2+(j-10)**2)/50);
 if(w)h=w===4?-.6:-.34;else if(f)h=.34;else if(e===4)h+=.25+rnd()*.4;
 hv[j*(W+1)+i]=h}
function gy(x,z){x=Math.max(0,Math.min(W-.001,x));z=Math.max(0,Math.min(H-.001,z));const i=x|0,j=z|0,fx=x-i,fz=z-j,r=W+1;const a=hv[j*r+i],b=hv[j*r+i+1],c=hv[(j+1)*r+i],d=hv[(j+1)*r+i+1];return a*(1-fx)*(1-fz)+b*fx*(1-fz)+c*(1-fx)*fz+d*fx*fz}
