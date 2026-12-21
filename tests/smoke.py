"""Smoke test: runs the game in headless Chrome with three.js stubbed out,
then drives every skill, the shop and the bank through the game's own functions.

    python3 tests/smoke.py            # needs: pip install playwright && playwright install chromium

It checks logic only (pathing, actions, items, XP, UI panels), not graphics.
"""
import os, sys, pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
STUB = (ROOT / "tests" / "stub-three.js").read_text()
CHROME = os.environ.get("CHROME")  # optional path to a Chrome binary

SCRIPT = """async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),out=[];S.rate=10;
const go=async()=>{for(let n=0;n<300&&P.path.length;n++)await w(50)};
const run=async(k,op,f,want)=>{const o=objs.filter(f).sort((a,b)=>Math.hypot(a.i-P.i,a.j-P.j)-Math.hypot(b.i-P.i,b.j-P.j))[0];
 interact(o,op);await go();for(let n=0;n<400&&!S.inv.some(want);n++){tick();if(!P.action&&!S.inv.some(want)){interact(o,op);await go()}}out.push([k,S.inv.some(want)])};
await run('woodcutting','Chop down',o=>o.type==='tree'&&!o.dep,i=>i==='logs');
{const tr=objs.filter(o=>o.type==='tree'&&!o.dep&&!o.fallen).sort((a,b)=>Math.hypot(a.i-P.i,a.j-P.j)-Math.hypot(b.i-P.i,b.j-P.j))[0];let fell=false,n0=S.inv.filter(i=>i==='logs').length;
 interact(tr,'Chop down');await go();for(let n=0;n<600&&!tr.dep;n++){tick();fell=fell||!!tr.fallen;if(!P.action&&!tr.dep){interact(tr,tr.fallen?'Chop up':'Chop down');await go()}}
 out.push(['tree falls, then chops into logs',fell&&tr.dep&&S.inv.filter(i=>i==='logs').length>n0]);for(let n=0;n<40;n++)tick();}
await run('mining','Mine',o=>o.type==='copper'&&!o.dep,i=>i==='copper_ore');
await run('fishing','Net',o=>o.type==='net',i=>i==='raw_shrimps');
const before=objs.filter(o=>o.kind==='fire').length;lightLog(S.inv.indexOf('logs'));for(let n=0;n<40;n++)tick();
out.push(['firemaking',objs.filter(o=>o.kind==='fire').length>before]);await go();
for(let q=0;q<6;q++)addItem('raw_shrimps');cookNearest();await go();for(let n=0;n<80;n++)tick();out.push(['cooking',S.xp.cook>0]);
interact(objs.find(o=>o.kind==='shop'),'Trade');await go();await w(100);out.push(['shop opens',!$('modal').hidden]);
const c0=S.coins;slotTap(S.inv.findIndex(Boolean));out.push(['selling',S.coins>=c0]);
S.coins=500;renderShop();$('mb').querySelector('[data-buy="axe"]').click();out.push(['buying',S.tools.axe===1]);
for(let q=0;q<3;q++){addItem('copper_ore');addItem('tin_ore')}
interact(furnaceO,'Smelt');await go();await w(100);out.push(['furnace opens',mode==='smelt']);
$('mb').querySelector('[data-q="All"]').click();$('mb').querySelector('[data-sm="bronze_bar"]').click();for(let n=0;n<14;n++)tick();
out.push(['smelting bronze',S.inv.filter(i=>i==='bronze_bar').length===3&&S.xp.smith>0]);
interact(anvilO,'Smith');await go();await w(100);out.push(['anvil opens',mode==='smith']);
$('mb').querySelector('[data-q="1"]').click();$('mb').querySelector('[data-mk="bronze_dagger"]').click();for(let n=0;n<8;n++)tick();
out.push(['smithing a dagger',S.inv.includes('bronze_dagger')&&S.inv.filter(i=>i==='bronze_bar').length===2]);
S.xp.wc=1e4;addItem('steel_axe');slotTap(S.inv.indexOf('steel_axe'));out.push(['wielding a smithed axe',S.tools.axe===2&&!S.inv.includes('steel_axe')]);
addItem('logs');itemDo(S.inv.indexOf('logs'),'Fletch');out.push(['fletching menu opens',mode==='fletch']);
$('mb').querySelector('[data-q="1"]').click();$('mb').querySelector('[data-fl="arrow_shaft"]').click();for(let n=0;n<6;n++)tick();
out.push(['carving arrow shafts',invN('arrow_shaft')===15&&S.xp.fletch>0]);
addItem('feather',20);itemDo(S.inv.indexOf('feather'),'Fletch');$('mb').querySelector('[data-fl="headless_arrow"]').click();for(let n=0;n<6;n++)tick();
out.push(['stacking headless arrows',invN('headless_arrow')===15&&invN('feather')===5&&S.inv.filter(v=>v==='headless_arrow').length===1]);
{const sg=objs.find(o=>o.kind==='sign'&&o.dest==='ashvale');interact(sg,'Travel');await go();await w(100);out.push(['signpost opens travel',mode==='travel']);
 $('mb').querySelector('[data-go="saltmere"]').click();const ok=!!S.travel&&S.travel.path.length>150;S.travel.t0=Date.now()-1e7;await w(400);
 out.push(['auto-travel reaches Saltmere',ok&&!S.travel&&P.j>=212&&regionAt(P.j)==='Saltmere']);
 interact(wrenO,'Trade');await go();await w(100);out.push(["Wren's stall opens",mode==='fshop']);const c0=S.coins;S.coins=500;$('mb').querySelector('[data-wb="bowstring:1"]').click();out.push(['buying a bowstring',S.inv.includes('bowstring')]);
 const bk=objs.find(o=>o.kind==='bank'&&o.j>200);interact(bk,'Bank');await go();await w(100);out.push(['Saltmere bank stays open',mode==='bank'])}
interact(objs.find(o=>o.kind==='bank'&&o.j>200),'Bank');await go();await w(100);$('dep').click();out.push(['banking',Object.keys(S.bank).length>0&&!S.inv.some(Boolean)]);
return out}"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"]) if CHROME else p.chromium.launch()
    pg = b.new_page(viewport={"width": 390, "height": 800}, has_touch=True)
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.route("**/*three*.js", lambda r: r.fulfill(body=STUB, content_type="application/javascript"))
    pg.route("https://fonts.**", lambda r: r.abort())
    pg.goto((ROOT / "index.html").as_uri())
    pg.wait_for_timeout(1000)
    results = pg.evaluate(SCRIPT)
    b.close()

ok = True
for name, passed in results:
    print(("PASS " if passed else "FAIL ") + name); ok &= passed
for e in errors:
    print("PAGE ERROR", e); ok = False
sys.exit(0 if ok else 1)
