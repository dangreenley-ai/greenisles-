/* Minimal stand-in for three.js so the game logic can run in headless Chrome without WebGL.
   Every property and call returns another stub; groups keep a real children list. */
(function(){function mk(){const f=function(){};const px=new Proxy(f,{get(t,k){
 if(k==='length'||k==='count')return 0;
 if(k==='children'){if(!t.__c)t.__c=[];return t.__c}
 if(k==='add')return(...a)=>{(t.__c||(t.__c=[])).push(...a);a.forEach(c=>{try{c.parent=px}catch(e){}});return px};
 if(k==='remove')return(...a)=>{const c=t.__c||[];a.forEach(x=>{const i=c.indexOf(x);if(i>=0)c.splice(i,1)});return px};
 if(k===Symbol.toPrimitive)return()=>0;if(k===Symbol.iterator||k==='then'||k==='toJSON')return undefined;
 if(k in t&&k!=='name'&&k!=='prototype')return t[k];return t[k]=mk()},
 apply(){return mk()},construct(){return mk()},set(t,k,v){t[k]=v;return true}});return px}window.THREE=mk()})();
