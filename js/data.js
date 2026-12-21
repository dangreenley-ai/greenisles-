/* Ashvale: constants, items, skills, resources, XP table and default save state
   Plain script (no modules). Files load in order from index.html and share top-level names. */
const $=id=>document.getElementById(id);
if(!window.THREE){$('lmsg').textContent='Could not load the 3D engine. Check your connection and reload.';throw new Error('no three')}

/* ---------- seeded random for the map ---------- */
let seed=20261221;
function rnd(){seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
// second stream for decoration, so scenery changes never move gameplay objects
let seed2=4242;
function rd(){seed2=seed2+0x6D2B79F5|0;let t=Math.imul(seed2^seed2>>>15,1|seed2);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}

/* ---------- data ---------- */
const ITEMS={
 logs:{n:'Logs',k:'log',c:'#8a5a2b',c2:'#d8b27a',v:4,x:'A bundle of freshly cut logs.'},
 oak_logs:{n:'Oak logs',k:'log',c:'#6a4520',c2:'#c79c5c',v:10,x:'Heavy logs from an oak.'},
 willow_logs:{n:'Willow logs',k:'log',c:'#857540',c2:'#e3d79e',v:16,x:'Pale, springy willow logs.'},
 copper_ore:{n:'Copper ore',k:'ore',c:'#d0773a',v:3,x:'Soft orange ore. Needs smelting.'},
 tin_ore:{n:'Tin ore',k:'ore',c:'#d6d6cc',v:3,x:'Dull grey ore. Needs smelting.'},
 iron_ore:{n:'Iron ore',k:'ore',c:'#9a4a30',v:12,x:'Rusty, heavy ore.'},
 coal:{n:'Coal',k:'ore',c:'#1a1a1a',v:20,x:'A black lump. Burns hot.'},
 raw_shrimps:{n:'Raw shrimps',k:'fish',c:'#d8a7a0',v:2,x:'A handful of grey shrimps.'},
 shrimps:{n:'Shrimps',k:'fish',c:'#ea7b4a',v:6,x:'Pink, cooked and ready.'},
 raw_anchovies:{n:'Raw anchovies',k:'fish',c:'#9aa9bc',v:4,x:'Tiny silver fish.'},
 anchovies:{n:'Anchovies',k:'fish',c:'#7d6a58',v:10,x:'Salty little things.'},
 raw_trout:{n:'Raw trout',k:'fish',c:'#a9ba88',v:10,x:'A speckled river trout.'},
 trout:{n:'Trout',k:'fish',c:'#c08a4a',v:22,x:'Nicely cooked trout.'},
 raw_salmon:{n:'Raw salmon',k:'fish',c:'#e6a48c',v:16,x:'A fat, pink salmon.'},
 salmon:{n:'Salmon',k:'fish',c:'#d4703a',v:34,x:'Smells wonderful.'},
 raw_lobster:{n:'Raw lobster',k:'fish',c:'#3f63a8',v:40,x:'Snappy and blue.'},
 lobster:{n:'Lobster',k:'lob',c:'#dc432a',v:80,x:'Bright red and delicious.'},
 burnt_fish:{n:'Burnt fish',k:'fish',c:'#2a2420',v:0,x:'Well, that went badly.'}
};
ITEMS.raw_lobster.k='lob';
// Smithing: smelt ore into bars at the furnace, hammer bars into tools and gear at the anvil.
// Metal index = tool tier (TIER below), so a smithed iron axe is tier 1 on the tool belt.
const METALS=[['bronze','Bronze',1,'#b07840',12,12.5],['iron','Iron',15,'#8c8c8c',40,25],['steel','Steel',30,'#c0c0c8',90,37.5]]; // id, name, level, colour, bar value, xp per bar
const BARS={bronze_bar:{ores:{copper_ore:1,tin_ore:1},lvl:1,xp:6.5,ok:()=>1},
 iron_bar:{ores:{iron_ore:1},lvl:15,xp:12.5,ok:l=>Math.min(.8,.5+(l-15)*.01)},   // iron is temperamental
 steel_bar:{ores:{iron_ore:1,coal:2},lvl:30,xp:17.5,ok:()=>1}};
const GEAR=[['dagger','Dagger',1,0],['axe','Axe',1,1],['arrowtips','Arrowtips',1,2,15],['pickaxe','Pickaxe',2,2],['sword','Sword',2,4],['shield','Square shield',3,7],['platebody','Platebody',5,11]]; // kind, name, bars, level above the metal's, how many you get
const SMITH={};
METALS.forEach(([m,mn,lv,c,bv,bx],tier)=>{ITEMS[m+'_bar']={n:mn+' bar',k:'bar',c,v:bv,x:`A bar of ${m}. Hammer it into something at an anvil.`};
 for(const [g,gn,bars,off,q] of GEAR){const id=m+'_'+g;SMITH[id]={m,tier,g,bars,lvl:lv+off,xp:bars*bx,bar:m+'_bar',q:q||1};
  ITEMS[id]=g==='arrowtips'?{n:mn+' arrowtips',k:'tips',c,v:[1,3,6][tier],stack:1,x:`Sharp ${m} tips for arrows.`}
   :{n:mn+' '+gn.toLowerCase(),k:'gear',g,c,v:Math.round(bv*bars*1.5),x:g==='axe'||g==='pickaxe'?`Hand-made ${m} ${g}. Tap it to put it on your tool belt.`:`Hand-made ${m} ${gn.toLowerCase()}. Mara will buy it.`}}
 ITEMS[m+'_arrows']={n:mn+' arrows',k:'arrows',c,v:[3,7,14][tier],stack:1,x:`Feathered arrows with ${m} tips.`}});
// Fletching: carve logs with a knife, string bows, and put arrows together. Stackable items share one pack slot.
Object.assign(ITEMS,{arrow_shaft:{n:'Arrow shafts',k:'shaft',c:'#c8a070',v:1,stack:1,x:'Straight wooden shafts. Add feathers.'},
 feather:{n:'Feathers',k:'feather',c:'#f0ece0',v:2,stack:1,x:'Light, clean feathers for fletching.'},
 headless_arrow:{n:'Headless arrows',k:'headless',c:'#c8a070',v:2,stack:1,x:'Shafts with feathers. They need arrowtips.'},
 bowstring:{n:'Bowstring',k:'string',c:'#e8e0c8',v:8,x:'Waxed cord, ready to string a bow.'}});
const FLETCH=[{id:'arrow_shaft',out:15,need:{logs:1},lvl:1,xp:5}];
[['logs','','#b08850',5,5,10,10,[12,20,40,60]],['oak_logs','Oak ','#8a6a3a',20,16.5,25,25,[30,45,90,130]],['willow_logs','Willow ','#b8a860',35,33,40,41.5,[55,80,160,220]]].forEach(([log,wn,c,ls,xs,ll,xl,v])=>{
 const p=wn.toLowerCase().replace(' ','_');
 for(const [b,bn,lvl,xp,vu,vs] of [['shortbow','shortbow',ls,xs,v[0],v[2]],['longbow','longbow',ll,xl,v[1],v[3]]]){
  ITEMS[p+b+'_u']={n:(wn?wn+bn:bn[0].toUpperCase()+bn.slice(1))+' (unstrung)',k:'bow',c,v:vu,x:'Carved and ready for a bowstring.'};
  ITEMS[p+b]={n:wn?wn+bn:bn[0].toUpperCase()+bn.slice(1),k:'bow',strung:1,c,v:vs,x:'A strung bow. Wren in Saltmere pays well for these.'};
  FLETCH.push({id:p+b+'_u',out:1,need:{[log]:1},lvl,xp},{id:p+b,out:1,need:{[p+b+'_u']:1,bowstring:1},lvl,xp,string:1})}});
FLETCH.push({id:'headless_arrow',out:1,batch:15,need:{arrow_shaft:1,feather:1},lvl:1,xp:1});
METALS.forEach(([m],tier)=>FLETCH.push({id:m+'_arrows',out:1,batch:15,need:{headless_arrow:1,[m+'_arrowtips']:1},lvl:[1,15,30][tier],xp:[1.3,2.5,5][tier]}));
const ORDER=Object.keys(ITEMS);
const COOK={raw_shrimps:['shrimps',1,30,34],raw_anchovies:['anchovies',1,30,34],raw_trout:['trout',15,70,50],raw_salmon:['salmon',25,90,58],raw_lobster:['lobster',40,120,74]};
const FMK={logs:[1,40],oak_logs:[15,60],willow_logs:[30,90]};
// fell: successful cuts to bring the tree down; logs: [min,max] logs from chopping up the felled trunk
const TREES={tree:{n:'Tree',lvl:1,xp:25,item:'logs',lo:.35,hi:.95,fell:1,logs:[1,2],resp:9},oak:{n:'Oak',lvl:15,xp:37.5,item:'oak_logs',lo:.15,hi:.75,fell:2,logs:[3,6],resp:15},willow:{n:'Willow',lvl:30,xp:67.5,item:'willow_logs',lo:.1,hi:.6,fell:2,logs:[4,7],resp:16}};
const ROCKS={copper:{n:'Copper rocks',lvl:1,xp:17.5,item:'copper_ore',lo:.4,hi:.98,resp:4,c:0xd0773a},tin:{n:'Tin rocks',lvl:1,xp:17.5,item:'tin_ore',lo:.4,hi:.98,resp:4,c:0xdadad0},iron:{n:'Iron rocks',lvl:15,xp:35,item:'iron_ore',lo:.25,hi:.9,resp:8,c:0x9a4a30},coal:{n:'Coal rocks',lvl:30,xp:50,item:'coal',lo:.12,hi:.65,resp:20,c:0x161616}};
const SPOTS={net:{opt:'Net',tool:null,fish:[['raw_anchovies',15,40,.15,.5],['raw_shrimps',1,10,.3,.85]]},lure:{opt:'Lure',tool:'rod',fish:[['raw_salmon',30,70,.12,.45],['raw_trout',20,50,.2,.6]]},cage:{opt:'Cage',tool:'pot',fish:[['raw_lobster',40,90,.15,.5]]}};
const SK=[['wc','Woodcutting'],['fm','Firemaking'],['fish','Fishing'],['cook','Cooking'],['mine','Mining'],['smith','Smithing'],['fletch','Fletching']];
const SKN=Object.fromEntries(SK);
const TIER=['Bronze','Iron','Steel','Mithril','Adamant','Rune'],TLV=[1,1,6,21,31,41],TPR=[0,60,250,900,2500,8000],AXM=[1,1.15,1.3,1.5,1.7,2],PKI=[6,5,4,3,3,2];
const TCOL=[0xb07840,0x8c8c8c,0xc0c0c8,0x4a5a9a,0x4a8a5a,0x4ab0c8];
const XPT=[0,0];{let p=0;for(let l=1;l<99;l++){p+=Math.floor(l+300*Math.pow(2,l/7));XPT[l+1]=Math.floor(p/4)}}
const lvl=xp=>{let l=1;while(l<99&&xp>=XPT[l+1])l++;return l};

const S={xp:{wc:0,fm:0,fish:0,cook:0,mine:0,smith:0,fletch:0},dn:true,qty:Array(28).fill(0),travel:null,inv:Array(28).fill(null),bank:{},coins:25,tools:{axe:0,pick:0,rod:false,pot:false},pos:[31,35],mapv:2,rate:1,snd:true,talk:0};
