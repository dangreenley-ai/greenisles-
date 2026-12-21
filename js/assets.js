/* Ashvale: loads the Blender-made models (assets/models/*.glb), then starts the rest of the game.
   Plain script (no modules). Every model is optional: if one fails to load, world.js falls back to
   the code-built version, so the game still runs offline or in tests. */
const ASSETS = {};
const MODEL_LIST = ['adventurer', 'fennick', 'mara',
  'tree_tree', 'tree_oak', 'tree_willow', 'tree_pine', 'stump', 'rock_copper', 'rock_tin', 'rock_iron', 'rock_coal', 'rock_empty',
  'cottage', 'bank_hall', 'chest', 'stall', 'well', 'range', 'lamp', 'barrel', 'crate', 'woodpile', 'coop', 'scarecrow', 'signpost', 'chicken',
  'fence_post', 'fence_rail', 'furnace', 'anvil', 'prop_hammer', 'prop_knife', 'wren', 'bridge', 'ruin_tower', 'standing_stone', 'rowboat', 'pier', 'lighthouse', 'bench', 'inn_sign', 'prop_axe', 'prop_pickaxe', 'prop_net', 'prop_rod', 'prop_pot', 'prop_pan', 'prop_tinderbox'];
const CHARACTERS = ['adventurer', 'fennick', 'mara', 'wren'];
const SCALE = { adventurer: .85, fennick: .85, mara: .85, wren: .85, chicken: .6, rock_copper: .8, rock_tin: .8, rock_iron: .8, rock_coal: .8, rock_empty: .8 };
const VCM2 = new THREE.MeshLambertMaterial({ vertexColors: true });

// Blender exports vertex colours in linear space; the rest of the game uses sRGB-style colours directly.
function lin2srgb(v) { return v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055 }
function prepAsset(name, gltf) {
  const skinned = CHARACTERS.includes(name);
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    const c = o.geometry.attributes.color;
    if (c && !o.geometry.userData.srgb) {
      // r128's getX() doesn't undo normalisation, so read the raw array and scale it ourselves
      const src = c.array, n = c.count, sz = c.itemSize, div = c.normalized ? ({ 1: 255, 2: 65535 }[src.BYTES_PER_ELEMENT] || 1) : 1;
      const out = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = lin2srgb(src[i * sz + k] / div);
      o.geometry.setAttribute('color', new THREE.BufferAttribute(out, 3)); o.geometry.userData.srgb = true;
    }
    o.material = o.isSkinnedMesh ? new THREE.MeshLambertMaterial({ vertexColors: true, skinning: true }) : VCM2;
    o.castShadow = true; o.receiveShadow = true;
    if (o.isSkinnedMesh) o.frustumCulled = false;  // skinned bounds don't follow the animation
  });
  const sc = SCALE[name]; if (sc) gltf.scene.scale.setScalar(sc);
  return { scene: gltf.scene, animations: gltf.animations || [], static: !skinned };
}

// A('tree_oak') -> a fresh copy of a static model (geometry shared), or null if it didn't load
function A(n) { const a = ASSETS[n]; return a && a.static ? a.scene.clone() : null }
A.has = n => !!ASSETS[n];
A.geo = n => {  // first mesh geometry with its transform baked in (for instancing)
  const a = ASSETS[n]; if (!a) return null; let g = null;
  a.scene.updateMatrixWorld(true);
  a.scene.traverse(o => { if (o.isMesh && !g) g = o.geometry.clone().applyMatrix4(o.matrixWorld) });
  return g;
};

// npc('fennick') -> {g, mixer, acts, hand, handInv} for an animated character, or null
function npc(name) {
  const a = ASSETS[name]; if (!a) return null;
  const g = a.scene, mixer = new THREE.AnimationMixer(g), acts = {};
  for (const clip of a.animations) acts[clip.name] = mixer.clipAction(clip);
  let hand = null, handInv = null;
  g.traverse(o => {
    if (o.isSkinnedMesh && !hand) {
      const i = o.skeleton.bones.findIndex(b => /^hand\.?R$/.test(b.name));
      if (i >= 0) { hand = o.skeleton.bones[i]; handInv = o.skeleton.boneInverses[i] }
    }
  });
  if (acts.idle) { acts.idle.play(); acts.idle.time = Math.random() * 2 }
  return { g, p: null, mixer, acts, hand, handInv, clip: 'idle' };
}

// tools sit at the right hand's tip (model space at the bind pose)
const HAND_TIP = [-.2651, .64, .032];
function attachProp(who, prop) {
  if (!who.hand) return;
  prop.matrixAutoUpdate = false;
  prop.matrix.copy(who.handInv).multiply(new THREE.Matrix4().makeTranslation(...HAND_TIP));
  who.hand.add(prop);
}

function loadAssets(done) {
  const msg = document.getElementById('lmsg');
  const noAssets = /noassets/.test(location.search) || !THREE.GLTFLoader || location.protocol === 'file:';
  if (noAssets) return done();
  const loader = new THREE.GLTFLoader(); let left = MODEL_LIST.length, finished = false;
  const finish = () => { if (finished) return; finished = true; clearTimeout(timer); done() };
  const timer = setTimeout(finish, 20000);
  const tick = () => { left--; if (msg) msg.textContent = `Loading models… ${MODEL_LIST.length - left}/${MODEL_LIST.length}`; if (left <= 0) finish() };
  for (const n of MODEL_LIST) loader.load('assets/models/' + n + '.json', g => { try { ASSETS[n] = prepAsset(n, g) } catch (e) { console.warn(n, e) } tick() }, undefined, () => tick());
}

// load models, then the scripts that build the world and run the game, in order
loadAssets(() => {
  const files = ['js/world.js', 'js/game.js', 'js/daynight.js', 'js/main.js'];
  const next = () => { const f = files.shift(); if (!f) return; const s = document.createElement('script'); s.src = f; s.onload = next; document.body.appendChild(s) };
  next();
});
