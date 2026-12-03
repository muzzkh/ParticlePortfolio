import * as THREE from 'three';
import { STYLES, styleById, nextStyleId, pickStyleId } from './registry.js';
import { StylePass } from './pass.js';

// The look of the desert, picked by the visitor. The styles themselves are plain
// objects in registry.js; this applies one, and puts back whatever the last one changed
// first, so going back to the default leaves everything exactly as it was.

const STORE_KEY = 'arrakis.style';

function remembered() {
  try {
    return localStorage.getItem(STORE_KEY);
  } catch {
    return null; // storage can be blocked (private windows, sandboxed frames)
  }
}
function remember(id) {
  try {
    localStorage.setItem(STORE_KEY, id);
  } catch {
    /* not remembered, then */
  }
}

export function createStyles({ post, renderer, scene, camera, atmos, terrain, ui, params, edit }) {
  const { composer, grade, bloom } = post;

  // The styled frame's last pass takes the place of the default grade pass. It is added
  // once and stays switched off until a style wants it.
  const pass = new StylePass({ shared: grade.uniforms, camera, scene, atmos, renderer });
  composer.addPass(pass);

  // The lines are found from the scene's depth, so the pass must know which of the
  // composer's two buffers the scene was last drawn into.
  const renderPass = composer.passes.find((p) => p.isRenderPass);
  const drawScene = renderPass.render.bind(renderPass);
  renderPass.render = (r, writeBuffer, readBuffer, ...rest) => {
    pass.sceneTarget = readBuffer;
    drawScene(r, writeBuffer, readBuffer, ...rest);
  };

  // Depth as a texture the pass can read. Only made once a style first needs it: the
  // default look never pays for it. (three already resolves the multisampled depth
  // every frame; this only gives the resolved copy somewhere readable to land.)
  let depthReady = false;
  function ensureDepth() {
    if (depthReady) return;
    depthReady = true;
    for (const rt of [composer.renderTarget1, composer.renderTarget2]) {
      rt.depthTexture = new THREE.DepthTexture(rt.width, rt.height, THREE.UnsignedIntType);
      rt.dispose(); // three sets the target up again, with the texture, when it is next drawn to
    }
  }

  // Everything a style changes is changed through these, which note how to put it back.
  const undo = [];
  const set = (object, key, value) => {
    const before = object[key];
    undo.push(() => (object[key] = before));
    object[key] = value;
  };
  const setUniform = (uniform, value) => {
    if (uniform.value && uniform.value.isColor) {
      const before = uniform.value.clone();
      undo.push(() => uniform.value.copy(before));
      uniform.value.set(value);
    } else set(uniform, 'value', value);
  };

  const body = document.body;
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  let current = null;

  // Apply a style by id. `remember` keeps the choice for the next visit; `announce`
  // names it in a toast (for the key, where there is no picker in view to show it).
  function apply(id, { remember: keep = true, announce = false } = {}) {
    const style = styleById(id);
    if (!style || style === current) return;
    while (undo.length) undo.pop()();
    current = style;

    // the picture
    const drawn = !!style.post;
    if (drawn) {
      ensureDepth();
      pass.setStyle(style);
    }
    grade.enabled = !drawn;
    pass.enabled = drawn;

    // the world
    const world = style.scene || {};
    for (const [key, value] of Object.entries(world.bloom || {})) set(bloom, key, value);
    if (world.shadowRadius !== undefined) set(atmos.sun.shadow, 'radius', world.shadowRadius);
    for (const [name, value] of Object.entries(world.terrain || {})) setUniform(terrain.uniforms[name], value);

    // the interface
    for (const [name, value] of Object.entries(style.hud || {})) {
      body.style.setProperty(name, value);
      undo.push(() => body.style.removeProperty(name));
    }
    body.dataset.style = style.id;
    if (themeMeta && style.theme) themeMeta.content = style.theme;

    ui.setStyle(style.id);
    if (keep) remember(style.id);
    if (announce) ui.toast(`Style: ${style.name}`, 2.2);
  }

  ui.setStyles(STYLES);
  // A style named in the address wins over the one remembered from last time. The
  // placement editor (?edit) shows the default look unless the address says otherwise.
  apply(pickStyleId(params.get('style'), edit ? null : remembered()), { remember: false });

  return {
    list: STYLES,
    pass,
    get current() {
      return current.id;
    },
    apply,
    cycle(dir = 1) {
      apply(nextStyleId(current.id, dir), { announce: true });
    },
  };
}
