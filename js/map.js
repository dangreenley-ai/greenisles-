/* Ashvale: tile map generation, walkability and ground heights
   Plain script (no modules). Files load in order from index.html and share top-level names. */
/* ---------- map ---------- */
const W=40,H=40,G=0,D=1,SA=2,WA=3,ST=4,FL=5,ED=6;
const T=new Uint8Array(W*H),blk=new Uint8Array(W*H);
const ix=(i,j)=>j*W+i,inb=(i,j)=>i>=0&&j>=0&&i<W&&j<H,tt=(i,j)=>inb(i,j)?T[ix(i,j)]:ED;
for(let j=3;j<=36;j++){let l=29+Math.round(1.3*Math.sin(j*.45)+.6*Math.sin(j*1.3));if(j<7)l+=7-j;if(j>32)l+=j-32;for(let i=l+1;i<=36;i++)T[ix(i,j)]=WA}
for(let j=0;j<H;j++)for(let i=0;i<W;i++)if(i<2||j<2||i>W-3||j>H-3)T[ix(i,j)]=ED;
{const s=[];for(let j=0;j<H;j++)for(let i=0;i<W;i++){if(T[ix(i,j)]!==G)continue;let w=0;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++)if(tt(i+a,j+b)===WA)w=1;if(w)s.push(ix(i,j))}s.forEach(k=>T[k]=SA)}
for(let j=28;j<=37;j++)for(let i=3;i<=13;i++){const e=i===3||i===13||j===28||j===37;if(!e||rnd()<.6)T[ix(i,j)]=ST}
for(let i=2;i<=31;i++)if(T[ix(i,20)]===G)T[ix(i,20)]=D;
for(let j=2;j<=37;j++)if(T[ix(16,j)]===G)T[ix(16,j)]=D;
for(let i=13;i<=16;i++)if(T[ix(i,29)]===G)T[ix(i,29)]=D;
for(let j=18;j<=23;j++)for(let i=12;i<=20;i++)T[ix(i,j)]=D;
for(let j=14;j<=17;j++)for(let i=11;i<=15;i++)T[ix(i,j)]=FL;
for(let k=0;k<W*H;k++)if(T[k]===WA||T[k]===ED)blk[k]=1;

const hv=new Float32Array((W+1)*(H+1));
for(let j=0;j<=H;j++)for(let i=0;i<=W;i++){let w=0,f=0,e=0;for(let b=-1;b<=0;b++)for(let a=-1;a<=0;a++){const t=tt(i+a,j+b);if(t===WA)w++;if(t===FL)f++;if(t===ED)e++}
 let h=.14+.07*Math.sin(i*.7+j*.3)*Math.cos(j*.5)+rnd()*.05;
 if(w)h=w===4?-.6:-.34;else if(f)h=.3;else if(e===4)h+=.2+rnd()*.35;
 hv[j*(W+1)+i]=h}
function gy(x,z){x=Math.max(0,Math.min(W-.001,x));z=Math.max(0,Math.min(H-.001,z));const i=x|0,j=z|0,fx=x-i,fz=z-j,r=W+1;const a=hv[j*r+i],b=hv[j*r+i+1],c=hv[(j+1)*r+i],d=hv[(j+1)*r+i+1];return a*(1-fx)*(1-fz)+b*fx*(1-fz)+c*(1-fx)*fz+d*fx*fz}
