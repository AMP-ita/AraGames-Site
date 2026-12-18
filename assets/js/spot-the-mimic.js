// Chromimic demo: three potions and a character. One potion is a mimic: it cannot keep still, and it has a long tongue.
// The character and the teeth are the game's own models, the potion is remade here after the game's. Markup and texts: _includes/demos/spot-the-mimic.html.
// The section stays hidden until the scene is ready, so without WebGL 2 the page simply does not have it.

const section = document.querySelector('[data-demo]');
if (section && document.createElement('canvas').getContext('webgl2')) start().catch((e) => { section.hidden = true; toggleLinks(true); console.warn('demo off:', e); });
function toggleLinks(hide) { document.querySelectorAll('[data-demo-link]').forEach((a) => { a.hidden = hide; }); }

async function start() {
  // the scene is heavy: load it once the visitor is past the first paint
  await new Promise((r) => (document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true })));
  const T = await import('/assets/lib/three.min.js');
  const dir = section.dataset.models, still = matchMedia('(prefers-reduced-motion: reduce)');
  const loader = new T.GLTFLoader();
  const [runner, row] = await Promise.all(['runner', 'teeth'].map((n) => loader.loadAsync(dir + n + '.glb')));

  const stage = section.querySelector('.stage'), canvas = stage.querySelector('canvas'), picks = [...stage.querySelectorAll('.pick')];
  const say = section.querySelector('[data-say]'), scoreLine = section.querySelector('[data-score-line]'), again = section.querySelector('[data-again]');
  const names = section.dataset.colours.split('|'), hues = [0xc8161d, 0x1f9d3a, 0x1c55d8, 0xe08a12];
  const ground = new T.Color(getComputedStyle(section).getPropertyValue('--ground').trim());

  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, .1, 40);
  const pmrem = new T.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new T.RoomEnvironment(), .04).texture; scene.environmentIntensity = .22; pmrem.dispose();

  // ---- light: one warm lamp from the left, cold light from a window behind, like the library in the game
  const lamp = new T.SpotLight(0xffb868, 175, 0, .6, .75, 2); lamp.position.set(-3.2, 5.2, 3.4); lamp.target.position.set(0, .4, -.3);
  lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -.0004; lamp.shadow.normalBias = .02; lamp.shadow.radius = 5; lamp.shadow.camera.near = 2; lamp.shadow.camera.far = 14;
  const moon = new T.SpotLight(0x8c9aff, 46, 0, .5, .9, 2); moon.position.set(2.6, 4.6, -2.4); moon.target.position.set(.6, .8, -.6);
  scene.add(lamp, lamp.target, moon, moon.target);

  // ---- the room, after the library in the game: everything in it fades into the page's ground colour at the edges
  const dice = (a) => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, rnd = dice(11);
  const room = new T.Group(); scene.add(room);
  const faded = (m) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.uGround = { value: ground };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoom;').replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 inRoom = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          inRoom = instanceMatrix * inRoom;
        #endif
        vRoom = (modelMatrix * inRoom).xyz;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoom; uniform vec3 uGround;')
        .replace('#include <colorspace_fragment>', `#include <colorspace_fragment>
        float away = max(smoothstep(3.1, 6.1, abs(vRoom.x)), max(smoothstep(1.9, 3.35, vRoom.y), smoothstep(1.35, 2.55, vRoom.z)));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, sRGBTransferOETF(vec4(uGround, 1.)).rgb, away);`);
    };
    return m;
  };
  const std = (color, roughness = .8, more = {}) => faded(new T.MeshStandardMaterial({ color, roughness, ...more }));
  const add = (geo, mat, x, y, z, ry = 0, to = room) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  function painted(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; }

  const boards = painted(1024, 1024, (g, w, h) => { // worn planks
    for (let r = 0; r < 8; r++) { let x = -rnd() * 300; while (x < w) { const l = 260 + rnd() * 260, v = 34 + rnd() * 16; g.fillStyle = `hsl(${22 + rnd() * 8} ${30 + rnd() * 10}% ${v}%)`; g.fillRect(x, r * h / 8, l, h / 8); for (let k = 0; k < 16; k++) { g.strokeStyle = `rgba(20,8,10,${.05 + rnd() * .14})`; g.lineWidth = 1 + rnd() * 2; g.beginPath(); const y = r * h / 8 + rnd() * h / 8; g.moveTo(x, y); g.bezierCurveTo(x + l * .3, y + rnd() * 10 - 5, x + l * .6, y + rnd() * 10 - 5, x + l, y); g.stroke(); } g.fillStyle = 'rgba(8,3,8,.8)'; g.fillRect(x + l - 3, r * h / 8, 4, h / 8); x += l; } g.fillStyle = 'rgba(8,3,8,.85)'; g.fillRect(0, r * h / 8, w, 5); }
  }); boards.repeat.set(3.2, 3.2);
  const floor = add(new T.PlaneGeometry(14, 14), std(0xb9a3b4, .58, { map: boards }), 0, 0, 0); floor.rotation.x = -Math.PI / 2; floor.castShadow = false;

  // the wall: courses of cut stone, the same drawing once in colour and once as relief
  const W = { x: .35, y: 1.02, w: .64, h: 1.16, rise: .13, z: -2.75 }; // the window: middle, sill, half width, height of the sides, curve of the top
  const stones = (relief) => painted(2048, 1024, (g, w, h) => {
    const r = dice(5), rows = 12, rh = h / rows; g.fillStyle = relief ? '#000' : '#2b2433'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < rows; y++) { let x = -r() * 150; const first = x; while (x < w) { let l = 130 + r() * 150; if (w - x - l < 90) l = w - x + 150 + first; const v = r(), a = r(), in2 = 4; g.fillStyle = relief ? `hsl(0 0% ${58 + v * 30}%)` : `hsl(${264 + a * 26} ${8 + a * 7}% ${33 + v * 9}%)`; g.beginPath(); g.roundRect(x + in2, y * rh + in2, l - in2 * 2, rh - in2 * 2, 9); g.fill(); x += l; } }
    for (let k = 0; k < 5200; k++) { const a = r(), c = r() > .5; g.fillStyle = relief ? `rgba(${c ? '255,255,255' : '0,0,0'},${a * .16})` : `rgba(${c ? '190,176,205' : '20,12,30'},${a * .09})`; g.beginPath(); g.ellipse(r() * w, r() * h, 1 + a * a * 26, 1 + r() * 9, r() * 3, 0, 7); g.fill(); }
  });
  const stoneMap = stones(false), stoneRelief = stones(true); stoneRelief.colorSpace = T.NoColorSpace; for (const t of [stoneMap, stoneRelief]) t.repeat.set(1 / 7.5, 1 / 3.75);
  const opening = (w, h, S = T.Shape, d = 0) => { const q = new S(); q.moveTo(-w, d); q.lineTo(w, d); q.lineTo(w, h); q.quadraticCurveTo(0, h + W.rise * 2, -w, h); q.lineTo(-w, d); return q; };
  const face = new T.Shape(); face.moveTo(-7.5 - W.x, -W.y); face.lineTo(7.5 - W.x, -W.y); face.lineTo(7.5 - W.x, 5 - W.y); face.lineTo(-7.5 - W.x, 5 - W.y); face.holes.push(opening(W.w + .03, W.h, T.Path));
  const wall = add(new T.ShapeGeometry(face, 24), std(0xb3a6bd, .93, { map: stoneMap, bumpMap: stoneRelief, bumpScale: 5 }), W.x, W.y, W.z); wall.castShadow = false;
  const wood = std(0x5a3420, .66), woodDark = std(0x2c1712, .8), brass = std(0xb98a3c, .35, { metalness: .8 });
  add(box(15, .22, .12), woodDark, 0, .11, -2.68); add(box(15, .16, .2), woodDark, 0, 3.1, -2.66);

  const V2 = (l) => l.map(([x, y]) => new T.Vector2(x, y));
  // bookcases in carved oak: moulded plinth and cornice, reeded posts, an arched apron, and small things between the books
  const woodGrain = (up) => painted(512, 512, (c, w, h) => { const r = dice(up ? 4 : 9); if (up) { c.translate(w, 0); c.rotate(Math.PI / 2); } c.fillStyle = '#cdbba9'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) { const y = r() * h, a = r(); c.strokeStyle = `rgba(${a > .3 ? '46,22,12' : '255,232,200'},${.04 + r() * .2})`; c.lineWidth = .5 + r() * r() * 4; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * .3, y + r() * 22 - 11, w * .7, y + r() * 22 - 11, w, y + r() * 6 - 3); c.stroke(); }
    for (let i = 0; i < 4; i++) { const x = r() * w, y = r() * h; for (let k = 5; k > 0; k--) { c.strokeStyle = `rgba(46,20,10,${.3 - k * .04})`; c.lineWidth = 1.6; c.beginPath(); c.ellipse(x, y, k * 9, k * 3.2, 0, 0, 7); c.stroke(); } } });
  const along = woodGrain(false), upright = woodGrain(true), oakish = (map, color, more = {}) => std(color, .58, { map, bumpMap: map, bumpScale: 1.6, ...more }), rail = oakish(along, 0x7a4526), post = oakish(upright, 0x7a4526), inner = oakish(upright, 0x3a2016, { roughness: .85 }), carved = oakish(along, 0x8c5330), mould = oakish(upright, 0x8c5330);
  const books = [], tones = [0x6b1f28, 0x2a3c69, 0x1f4d3f, 0x74501f, 0x4b2a60, 0x8a4022, 0x30303f, 0x5b5a2a, 0x7d2d3c, 0x224c5c, 0x9a7a4a];
  const book = (x, y, z, w, h, d, rz = 0, ry = 0, rx = 0) => books.push({ x, y, z, w, h, d, rz, ry, rx, c: tones[Math.floor(rnd() * tones.length)] });
  // a moulding: its outline (how far out, how high) drawn along x
  const moulding = (line, len, mat, x, y, z, g) => { const q = new T.Shape(); q.moveTo(0, line[0][1]); line.forEach(([a, b]) => q.lineTo(a, b)); q.lineTo(0, line[line.length - 1][1]); const m = add(new T.ExtrudeGeometry(q, { depth: len, bevelEnabled: false, curveSegments: 8 }), mat, x - len / 2, y, z, 0, g); m.rotation.y = 0; m.geometry.rotateY(-Math.PI / 2).translate(len, 0, 0); return m; };
  const curve = (x0, y0, x1, y1, out) => Array.from({ length: 7 }, (_, i) => { const t = i / 6 * Math.PI / 2; return out ? [x0 + (x1 - x0) * Math.sin(t), y0 + (y1 - y0) * (1 - Math.cos(t))] : [x0 + (x1 - x0) * (1 - Math.cos(t)), y0 + (y1 - y0) * Math.sin(t)]; });
  const globeMap = painted(512, 256, (c, w, h) => { const r = dice(14); c.fillStyle = '#2f5a6e'; c.fillRect(0, 0, w, h); c.fillStyle = '#b79a5c'; for (let i = 0; i < 9; i++) { const x = r() * w, y = h * (.25 + r() * .5); for (let k = 0; k < 16; k++) { c.beginPath(); c.ellipse(x + (r() - .5) * 90, y + (r() - .5) * 50, 6 + r() * 20, 4 + r() * 13, r() * 3, 0, 7); c.fill(); } } c.strokeStyle = 'rgba(30,16,10,.35)'; c.lineWidth = 1; for (let i = 0; i <= 12; i++) { c.beginPath(); c.moveTo(i * w / 12, 0); c.lineTo(i * w / 12, h); c.moveTo(0, i * h / 12); c.lineTo(w, i * h / 12); c.stroke(); } });
  const turn1 = (l, n = 28) => new T.LatheGeometry(V2(l), n), parchment = std(0xd8c193, .9), orbMat = faded(new T.MeshPhysicalMaterial({ color: 0x6a48d8, roughness: .08, clearcoat: 1, emissive: 0x3a1ca8, emissiveIntensity: .8, envMapIntensity: 3 })), glassy = (c) => faded(new T.MeshPhysicalMaterial({ color: c, roughness: .12, clearcoat: 1, emissive: c, emissiveIntensity: .28, envMapIntensity: 2.5 }));
  const things = { // each stands on a shelf at 0, about .3 wide
    globe: (g) => { const b = add(new T.SphereGeometry(.115, 32, 20), std(0xffffff, .5, { map: globeMap }), 0, .2, 0, .8, g); b.rotation.z = .4; const ring = add(new T.TorusGeometry(.13, .007, 10, 40), brass, 0, .2, 0, .5, g); ring.rotation.z = .4; add(turn1([[0, 0], [.08, 0], [.08, .012], [.03, .028], [.014, .05], [.02, .07], [0, .08]]), brass, 0, 0, 0, 0, g); },
    orb: (g) => { add(new T.SphereGeometry(.1, 32, 20), orbMat, 0, .17, 0, 0, g); add(turn1([[0, 0], [.085, 0], [.09, .014], [.05, .03], [.04, .055], [.07, .082], [.066, .095], [0, .09]]), brass, 0, 0, 0, 0, g); },
    flasks: (g) => { const body = [[0, 0], [.05, 0], [.066, .02], [.062, .06], [.02, .12], [.018, .165], [.026, .17], [.026, .18], [0, .18]]; for (const [x, z, k, c] of [[-.085, .02, 1.05, 0x2f9a4c], [.03, -.05, 1.35, 0x8a3fc0], [.1, .05, .85, 0xc8801e]]) { const m = add(turn1(body), glassy(c), x, 0, z, 0, g); m.scale.setScalar(k); const q = add(new T.CylinderGeometry(.017 * k, .014 * k, .04 * k, 12), std(0x8a5a30, .9), x, .19 * k, z, 0, g); } },
    scrolls: (g) => { for (const [x, y, z, a] of [[-.07, .032, 0, .1], [.0, .032, .02, -.06], [.07, .032, -.01, .12], [-.035, .088, .01, .03], [.035, .088, 0, -.1]]) { const m = add(new T.CylinderGeometry(.031, .031, .3, 18), parchment, x, y, z, 0, g); m.rotation.set(Math.PI / 2, 0, a); const t = add(new T.CylinderGeometry(.0325, .0325, .022, 18), std(0x8c1f2c, .6), x, y, z, 0, g); t.rotation.copy(m.rotation); } },
    hourglass: (g) => { add(turn1([[0, .022], [.052, .03], [.058, .07], [.012, .135], [.058, .2], [.052, .24], [0, .248]]), faded(new T.MeshPhysicalMaterial({ color: 0xb9cfe0, roughness: .05, transparent: true, opacity: .34, clearcoat: 1, envMapIntensity: 4 })), 0, 0, 0, 0, g); add(turn1([[0, .03], [.045, .034], [.03, .07], [0, .095]]), std(0xe0b566, .9), 0, 0, 0, 0, g); for (const y of [.01, .26]) add(turn1([[0, -.011], [.076, -.011], [.082, 0], [.076, .011], [0, .011]]), carved, 0, y, 0, 0, g); for (let k = 0; k < 3; k++) add(new T.CylinderGeometry(.007, .007, .25, 8), brass, Math.cos(k * 2.09 + .5) * .064, .135, Math.sin(k * 2.09 + .5) * .064, 0, g); },
    casket: (g) => { const o = add(box(.24, .11, .16), carved, 0, .055, 0, 0, g); const lid = add(new T.CylinderGeometry(.08, .08, .24, 20, 1, false, 0, Math.PI), carved, 0, .11, 0, 0, g); lid.rotation.z = Math.PI / 2; lid.rotation.order = 'ZXY'; for (const x of [-.08, .08]) { add(box(.02, .114, .166), brass, x, .057, 0, 0, g); const b = add(new T.CylinderGeometry(.083, .083, .02, 20, 1, false, 0, Math.PI), brass, x, .11, 0, 0, g); b.rotation.z = Math.PI / 2; } add(box(.034, .04, .012), brass, 0, .1, .084, 0, g); },
  };
  function bookcase(x, w, h, shown) {
    const z = -2.4, d = .5, f = d / 2, foot = .2, top = h - .12, rows = shown.length, g = new T.Group(); g.position.set(x, 0, z); room.add(g);
    for (let k = 0; k < 7; k++) add(box(w / 7 - .006, h, .04), inner, -w / 2 + (k + .5) * w / 7, h / 2, -f + .02, 0, g);
    for (const q of [-1, 1]) { const px = q * (w / 2 + .01); add(box(.09, h, d), post, px, h / 2, 0, 0, g); add(box(.17, h - .02, .05), post, px, h / 2, f + .005, 0, g); // a post with three reeds, a base and a capital
      for (const k of [-1, 0, 1]) { const m = add(new T.CylinderGeometry(.0165, .0165, top - foot - .3, 12), post, px + k * .042, (top + foot) / 2, f + .032, 0, g); for (const e of [-1, 1]) add(new T.SphereGeometry(.0165, 12, 8), post, px + k * .042, (top + foot) / 2 + e * (top - foot - .3) / 2, f + .032, 0, g); }
      for (const [y, a, b] of [[foot + .07, .19, .05], [foot + .115, .18, .022], [top - .075, .18, .022], [top - .03, .2, .05]]) add(box(a, b, .075), carved, px, y, f + .012, 0, g);
      const rose = add(new T.CylinderGeometry(.034, .04, .02, 24), brass, px, top - .115, f + .03, 0, g); rose.rotation.x = Math.PI / 2; }
    moulding([[0, 0], [.1, 0], [.1, .12], ...curve(.1, .125, .05, .18, false), [.04, .2]], w + .3, mould, 0, 0, f, g); add(box(w + .12, foot - .01, d), rail, 0, foot / 2, 0, 0, g);
    moulding([[.02, 0], [.045, 0], [.045, .025], ...curve(.05, .03, .12, .1, true), [.15, .105], [.15, .13], ...curve(.155, .135, .19, .165, false), [.19, .18]], w + .5, mould, 0, h - .07, f - .01, g); add(box(w + .34, .18, d), rail, 0, h + .02, 0, 0, g);
    for (let k = 0; k < 19; k++) add(box(.04, .032, .03), carved, (k - 9) * (w + .12) / 19, h - .095, f + .03, 0, g); // dentils
    { const a = w / 2 - .075, y0 = top - .25, q = new T.Shape(); q.moveTo(-a, top); q.lineTo(a, top); q.lineTo(a, y0); q.bezierCurveTo(a - .02, y0 + .11, a - .16, y0 + .05, a - .24, y0 + .11); q.bezierCurveTo(a * .5, y0 + .2, a * .2, y0 + .12, 0, y0 + .16); q.bezierCurveTo(-a * .2, y0 + .12, -a * .5, y0 + .2, -a + .24, y0 + .11); q.bezierCurveTo(-a + .16, y0 + .05, -a + .02, y0 + .11, -a, y0); q.lineTo(-a, top);
      const apron = add(new T.ExtrudeGeometry(q, { depth: .03, bevelEnabled: true, bevelSize: .008, bevelThickness: .01, bevelSegments: 3, curveSegments: 20 }), carved, 0, 0, f - .035, 0, g); const uv = apron.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .6, uv.getY(i) * .6 + .3); const boss = add(new T.SphereGeometry(.035, 20, 12), brass, 0, y0 + .2, f + .0, 0, g); boss.scale.z = .5; }
    const step = (top - foot - .04) / rows, ww = w / 2 - .07;
    for (let r = 0; r < rows; r++) { const y = foot + r * step, room1 = step - .075 - (r === rows - 1 ? .1 : 0);
      add(box(w - .06, .045, d - .06), rail, 0, y, 0, 0, g); const lip = add(new T.CylinderGeometry(.028, .028, w - .1, 14), mould, 0, y, f - .03, 0, g); lip.rotation.z = Math.PI / 2; lip.scale.z = .7;
      const [at, thing] = shown[r], hole = thing ? [at * ww - .18, at * ww + .18] : [9, 9]; if (thing) { const t = new T.Group(); t.position.set(at * ww, y + .0225, .06); t.scale.setScalar(Math.min(1.25, room1 / .31)); t.rotation.y = -at * .3; g.add(t); things[thing](t); }
      let bx = -ww, stack = rnd() > .45; while (bx < ww - .05) { if (bx > hole[0] - .04 && bx < hole[1]) { bx = hole[1]; continue; }
        if (stack && bx + .34 < ww && (bx + .34 < hole[0] || bx >= hole[1])) { stack = false; const n = 2 + Math.floor(rnd() * 3); let sy = y + .0225; for (let k = 0; k < n; k++) { const t = .045 + rnd() * .025, l = .3 - k * .015; book(x + bx + .16 + rnd() * .02, sy + t / 2, z + .03, t, l, .27, Math.PI / 2, (rnd() - .5) * .16); sy += t + .001; } bx += .35; continue; }
        const set = rnd() > .74 ? 3 + Math.floor(rnd() * 3) : 1, bw = .042 + rnd() * .05, bh = room1 * (.68 + rnd() * .3), tint1 = tones[Math.floor(rnd() * tones.length)], design = Math.floor(rnd() * 8);
        for (let k = 0; k < set && bx + bw < ww && !(bx + bw > hole[0] && bx < hole[1]); k++) { const last = set === 1 && rnd() > .9; book(x + bx + bw / 2 + (last ? .03 : 0), y + .0225 + bh / 2 - (last ? .004 : 0), z + .02 + rnd() * .025, bw, bh, .3, last ? .13 : 0); if (set > 1) Object.assign(books[books.length - 1], { c: tint1, k: design }); bx += bw + .003 + (last ? .06 : 0); }
        if (bx + bw >= ww || (bx + bw > hole[0] && bx < hole[0])) bx += bw; } }
  }
  bookcase(-3.15, 1.75, 2.5, [[.35, 'casket'], [-.45, 'globe'], [.5, 'flasks'], [-.1, 'hourglass']]); bookcase(3.5, 1.75, 2.5, [[-.2, 'scrolls'], [.45, 'orb'], [-.35, 'casket'], [.3, 'globe']]);
  const pile = (x, z, n, r = 0) => { for (let k = 0; k < n; k++) book(x + rnd() * .04, .04 + k * .075, z + rnd() * .04, .07, .4 - k * .02, .3, Math.PI / 2, r + rnd() * .7); return .005 + n * .075; };
  const p1 = pile(-3.05, -.55, 4), p2 = pile(3.35, .35, 3, .8), p3 = pile(3.0, -1.35, 5, .3);
  // every book in the room is two instanced meshes: a leather cover with a rounded, gilded spine, and its pages
  const coverGeo = (() => { const q = new T.Shape(); q.moveTo(-.5, .5); q.lineTo(-.5, -.38); q.bezierCurveTo(-.48, -.54, .48, -.54, .5, -.38); q.lineTo(.5, .5); q.lineTo(.4, .5); q.lineTo(.4, -.34); q.lineTo(-.4, -.34); q.lineTo(-.4, .5); q.closePath(); const e = new T.ExtrudeGeometry(q, { depth: 1, bevelEnabled: false, curveSegments: 7 }).translate(0, 0, -.5).rotateX(-Math.PI / 2).rotateY(Math.PI).rotateX(Math.PI), a = e.attributes.position, b = e.attributes.normal; let front = 0; for (let i = 0; i < a.count; i++) front += a.getZ(i) * Math.max(0, b.getZ(i)); if (front < 0) e.rotateY(Math.PI); const uv = e.attributes.uv; for (let i = 0; i < a.count; i++) uv.setXY(i, b.getZ(i) > .2 ? Math.min(.97, Math.max(.03, a.getX(i) + .5)) : .02, a.getY(i) + .5); return e; })();
  const spines = painted(1024, 512, (c, cw, h) => { // red: leather, green: gilding, blue: a darker label
    const r = dice(31), w = cw / 8; c.fillStyle = 'rgb(200,0,0)'; c.fillRect(0, 0, cw, h); for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${r() > .5 ? 255 : 90},0,0,${r() * .16})`; c.beginPath(); c.ellipse(r() * cw, r() * h, 1 + r() * 7, 1 + r() * 16, r() - .5, 0, 7); c.fill(); }
    const gilt1 = (f) => { c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = c.strokeStyle = 'rgb(0,235,0)'; f(); c.restore(); };
    for (let i = 0; i < 8; i++) { const x = i * w; c.save(); c.beginPath(); c.rect(x, 0, w, h); c.clip(); const bands = [[.12, .3, .7, .88], [.16, .36, .56, .76, .9], [.1, .9], [.2, .8], [.14, .32, .5, .68, .86], [.08, .24, .76, .92], [.3, .7], [.12, .5, .88]][i];
      for (const b of bands) { const k = c.createLinearGradient(0, b * h - 11, 0, b * h + 13); k.addColorStop(0, 'rgba(255,0,0,0)'); k.addColorStop(.35, 'rgba(255,0,0,.9)'); k.addColorStop(.7, 'rgba(70,0,0,.9)'); k.addColorStop(1, 'rgba(60,0,0,0)'); c.fillStyle = k; c.fillRect(x, b * h - 11, w, 24); gilt1(() => { c.fillRect(x, b * h - 17, w, 3); c.fillRect(x, b * h + 15, w, 3); }); }
      if (i !== 4) { const ly = h * [.36, .41, .2, .28, 0, .3, .4, .2][i], lh = h * [.16, .1, .2, .14, 0, .14, .2, .16][i]; c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgb(0,0,190)'; c.fillRect(x + w * .08, ly, w * .84, lh); c.globalCompositeOperation = 'source-over'; gilt1(() => { c.lineWidth = 3; c.strokeRect(x + w * .12, ly + 5, w * .76, lh - 10); for (let k = 0; k < Math.floor(lh / 22); k++) { const l = w * (.3 + r() * .26); for (let q = 0; q < l; q += 9) c.fillRect(x + w / 2 - l / 2 + q, ly + 16 + k * 18, 4 + r() * 3, 8); } }); }
      gilt1(() => { const y = h * [.79, .83, .62, .56, .41, .5, .84, .68][i]; c.translate(x + w / 2, y); for (let k = 0; k < 4; k++) { c.rotate(Math.PI / 2); c.beginPath(); c.ellipse(0, -15, 6, 14, 0, 0, 7); c.fill(); } c.beginPath(); c.arc(0, 0, 5, 0, 7); c.fill(); }); c.restore();
      const e = c.createLinearGradient(x, 0, x + w, 0); e.addColorStop(0, 'rgba(0,0,0,.6)'); e.addColorStop(.22, 'rgba(0,0,0,0)'); e.addColorStop(.78, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,.6)'); c.fillStyle = e; c.fillRect(x, 0, w, h); }
  }); spines.colorSpace = T.NoColorSpace;
  const leather = std(0xffffff, .5, { map: spines }), base1 = leather.onBeforeCompile; leather.onBeforeCompile = (s) => { base1(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float design; varying float vDesign;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDesign = design;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vDesign; float gilded;').replace('#include <map_fragment>', 'vec3 hide = texture2D(map, vec2((floor(vDesign + .5) + vMapUv.x) / 8., vMapUv.y)).rgb; gilded = hide.g;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb * (.25 + hide.r * 1.15) * (1. - hide.b * .75), vec3(.85, .55, .17), gilded);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .3, gilded);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = gilded * .6;'); };
  const edges = painted(64, 64, (c) => { c.fillStyle = '#e6d8b8'; c.fillRect(0, 0, 64, 64); for (let i = 0; i < 64; i += 2) { c.fillStyle = `rgba(90,60,30,${.12 + (i * 7 % 5) * .06})`; c.fillRect(i, 0, 1, 64); } });
  const shelf = new T.InstancedMesh(coverGeo, leather, books.length), pages = new T.InstancedMesh(box(.82, .95, .9).translate(0, 0, -.04), std(0xffffff, .95, { map: edges }), books.length), dummy = new T.Object3D(), tone = new T.Color(), designs = new Float32Array(books.length);
  books.forEach((b, i) => { dummy.position.set(b.x, b.y, b.z); dummy.rotation.set(0, b.ry, b.rz, 'YXZ'); dummy.scale.set(b.w, b.h, b.d); dummy.updateMatrix(); shelf.setMatrixAt(i, dummy.matrix); pages.setMatrixAt(i, dummy.matrix); shelf.setColorAt(i, tone.setHex(b.c).multiplyScalar(.95 + rnd() * .4)); designs[i] = b.k ?? Math.floor(rnd() * 8); });
  coverGeo.setAttribute('design', new T.InstancedBufferAttribute(designs, 1)); for (const m of [shelf, pages]) { m.castShadow = m.receiveShadow = true; room.add(m); }

  // the window: an old timber casement set deep in the wall, clear panes on a moonlit valley, velvet curtains on a brass rail
  { const g = new T.Group(), r = dice(3), { w, h, rise } = W, high = h + rise; g.position.set(W.x, W.y, W.z); room.add(g);
    const grain = painted(512, 512, (c, cw, ch) => { c.fillStyle = '#c9b8a8'; c.fillRect(0, 0, cw, ch); for (let i = 0; i < 260; i++) { const y = r() * ch; c.strokeStyle = `rgba(${r() > .35 ? '50,26,16' : '255,236,210'},${.05 + r() * .22})`; c.lineWidth = .6 + r() * 2.4; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(cw * .3, y + r() * 16 - 8, cw * .7, y + r() * 16 - 8, cw, y); c.stroke(); } });
    const oak = std(0x6a3f26, .62, { map: grain, bumpMap: grain, bumpScale: 1.5 }), oakDark = std(0x40241a, .7, { map: grain, bumpMap: grain, bumpScale: 1.5 });
    const solid = (shape, depth, z, mat, bevel = .012) => { const m = add(new T.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 24 }), mat, 0, 0, z, 0, g); return m; };
    const hollow = (a, b, c, d) => { const q = opening(a, b); q.holes.push(opening(c, d, T.Path, .0)); return q; };
    const reveal = solid(hollow(w + .06, h, w, h), .36, -.37, std(0x5d5068, .95), 0); reveal.castShadow = false;
    solid((() => { const f = new T.Shape(); f.moveTo(-w - .2, h - .04); f.lineTo(-w - .02, h - .04); f.lineTo(-w - .02, h); f.quadraticCurveTo(0, h + rise * 2, w + .02, h); f.lineTo(w + .02, h - .04); f.lineTo(w + .2, h - .04); f.lineTo(w + .2, h + .17); f.quadraticCurveTo(0, h + .17 + rise * 1.9, -w - .2, h + .17); f.closePath(); return f; })(), .13, -.02, oakDark, .014); // the lintel
    for (const m of [-1, 1]) add(box(.12, h, .09), oakDark, m * (w + .07), h / 2 - .02, .03, 0, g);
    add(box(w * 2 + .56, .075, .42), oak, 0, -.04, .05, 0, g); add(box(w * 2 + .4, .1, .1), oakDark, 0, -.125, .05, 0, g);
    // two leaves, each with two by three panes, glazed behind the bars
    const frame = solid((() => { const q = opening(w, h); const hole = new T.Path(); hole.moveTo(-w + .065, .07); hole.lineTo(w - .065, .07); hole.lineTo(w - .065, h - .05); hole.quadraticCurveTo(0, h - .05 + rise * 2, -w + .065, h - .05); hole.closePath(); q.holes.push(hole); return q; })(), .07, -.27, oak, .008); frame.castShadow = false;
    add(box(.1, high - .06, .075), oak, 0, high / 2, -.232, 0, g); add(box(.012, high - .1, .08), oakDark, 0, high / 2, -.231, 0, g);
    const bars = [.42, .79]; for (const m of [-1, 1]) { const mid = m * (w - .065 + .05) / 2; add(box(.026, high - .14, .04), oak, mid, (high - .05) / 2, -.235, 0, g); for (const y of bars) add(box(w - .1, .026, .04), oak, mid, y, -.235, 0, g); add(box(.018, .11, .02), brass, m * .03, .56, -.18, 0, g); for (const y of [.2, .98]) add(box(.07, .05, .02), std(0x17141c, .5, { metalness: .7 }), m * (w - .05), y, -.185, 0, g); }
    const view = painted(1280, 1360, (c, cw, ch) => { // the valley at night
      const k = c.createLinearGradient(0, 0, 0, ch); k.addColorStop(0, '#0b1238'); k.addColorStop(.42, '#24387f'); k.addColorStop(.72, '#6a80c6'); k.addColorStop(1, '#8e9ed6'); c.fillStyle = k; c.fillRect(0, 0, cw, ch);
      const glow = (x, y, b, col, o) => { const f = c.createRadialGradient(x, y, 0, x, y, b); f.addColorStop(0, `rgba(${col},${o})`); f.addColorStop(.35, `rgba(${col},${o * .36})`); f.addColorStop(1, `rgba(${col},0)`); c.fillStyle = f; c.fillRect(x - b, y - b, b * 2, b * 2); };
      for (let i = 0; i < 150; i++) { c.fillStyle = `rgba(230,236,255,${.15 + r() * .6})`; c.beginPath(); c.arc(r() * cw, r() * ch * .55, .7 + r() * r() * 2.4, 0, 7); c.fill(); }
      const mx = cw * .655, my = ch * .31; glow(mx, my, 640, '190,208,255', .8); c.fillStyle = '#eef2ff'; c.beginPath(); c.arc(mx, my, 74, 0, 7); c.fill(); c.save(); c.clip(); for (const [x, y, q, o] of [[-26, -20, 26, .4], [20, 18, 20, .35], [28, -30, 13, .3], [-16, 34, 15, .3], [-44, 12, 12, .25]]) glow(mx + x, my + y, q * 1.7, '120,138,190', o); c.restore();
      for (let i = 0; i < 54; i++) { const x = r() * cw, y = ch * (.4 + r() * .24), q = 50 + r() * 170; c.save(); c.translate(x, y); c.scale(2.6, .3); c.translate(-x, -y); glow(x, y, q, r() > .4 ? '176,192,238' : '34,48,108', .2); c.restore(); }
      const ridge = (y, a, f, col, rough) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, ch); for (let x = 0; x <= cw; x += 4) c.lineTo(x, ch * y - Math.sin(x * f + y * 60) * a - Math.sin(x * f * 2.7 + y * 13) * a * .4 - Math.sin(x * f * 7.1) * a * .12 - r() * rough); c.lineTo(cw, ch); c.fill(); };
      ridge(.66, 60, .0048, '#4a5ea6', 2); ridge(.73, 44, .0062, '#31427f', 3); for (let i = 0; i < 12; i++) { c.save(); const x = r() * cw, y = ch * .78; c.translate(x, y); c.scale(3, .22); c.translate(-x, -y); glow(x, y, 190, '170,188,240', .3); c.restore(); } ridge(.82, 30, .0075, '#1c2858', 4);
      const pine = (x, y, t) => { for (let i = 0; i < 6; i++) { const q = t * (.1 + i * .055), v = y - t + i * t * .16; c.beginPath(); c.moveTo(x, v - t * .07); c.lineTo(x + q, v + t * .2); c.lineTo(x - q, v + t * .2); c.fill(); } }; c.fillStyle = '#0c1230'; for (let i = 0; i < 46; i++) { const x = i / 45 * cw + r() * 20, side = Math.abs(i / 45 - .5) * 2; pine(x, ch * (.95 - side * .05) + r() * 20, 70 + side * 170 * (.6 + r() * .6)); } c.fillRect(0, ch * .95, cw, ch);
    });
    const glass = add(new T.PlaneGeometry(w * 2, high + .02), faded(new T.MeshBasicMaterial({ map: view, color: 0xc4cff2 })), 0, high / 2, -.262, 0, g); glass.castShadow = glass.receiveShadow = false;
    const shine = painted(512, 512, (c, cw) => { c.clearRect(0, 0, cw, cw); for (const [x, q, o] of [[.12, .16, .5], [.34, .05, .34], [.7, .1, .26]]) { const k = c.createLinearGradient(x * cw, 0, (x + q) * cw, q * cw * .6); k.addColorStop(0, 'rgba(200,215,255,0)'); k.addColorStop(.5, `rgba(200,215,255,${o})`); k.addColorStop(1, 'rgba(200,215,255,0)'); c.fillStyle = k; c.fillRect(0, 0, cw, cw); } });
    const sheen = new T.Mesh(new T.PlaneGeometry(w * 2 - .14, high - .1), faded(new T.MeshBasicMaterial({ map: shine, transparent: true, opacity: .3, depthWrite: false }))); sheen.position.set(0, high / 2, -.25); g.add(sheen);
    const inside = new T.PointLight(0x8ea4ff, .7, 1.7, 2); inside.position.set(0, .7, .16); g.add(inside);
    // curtains, gathered to the sides and held by a cord
    const velvet = faded(new T.MeshPhysicalMaterial({ color: 0x5b1430, roughness: .86, sheen: 1, sheenRoughness: .38, sheenColor: new T.Color(0xd06a8c), side: T.DoubleSide })), railY = high + .3, long = railY + .46;
    for (const m of [-1, 1]) { const q = new T.PlaneGeometry(1, 1, 110, 46), a = q.attributes.position; for (let i = 0; i < a.count; i++) { const u = a.getX(i) + .5, v = .5 - a.getY(i), tie = Math.exp(-(((v - .66) / .13) ** 2)), wide = .5 - v * .06 - tie * .24 + Math.max(0, v - .7) * .12, fold = Math.sin(u * Math.PI * 2 * 6.5 + Math.sin(v * 5 + m) * .5) * (.034 - tie * .014) + Math.sin(u * 23 + v * 3) * .008; a.setXYZ(i, m * (w + .36 - u * wide + (v > .5 ? tie * .05 : 0)), railY - .02 - v * long, .2 + fold); } q.computeVertexNormals(); add(q, velvet, 0, 0, 0, 0, g);
      const cord = add(new T.TorusGeometry(.125, .014, 10, 36), brass, m * (w + .235), railY - .02 - long * .66, .2, 0, g); cord.rotation.x = Math.PI / 2; cord.scale.set(1.05, .55, 1); for (let i = 0; i < 7; i++) { const ringM = add(new T.TorusGeometry(.03, .006, 8, 20), brass, m * (w + .34 - i * .075), railY + .015, .2, Math.PI / 2, g); ringM.castShadow = false; } }
    const rail = add(new T.CylinderGeometry(.018, .018, w * 2 + .92, 16), brass, 0, railY + .035, .2, 0, g); rail.rotation.z = Math.PI / 2; for (const m of [-1, 1]) add(new T.SphereGeometry(.042, 20, 14), brass, m * (w + .47), railY + .035, .2, 0, g);
    for (const [x, hh, z] of [[-.46, .05, .1], [-.445, .04, .1]]) { const y = x === -.46 ? .022 : .068; const b = add(box(.3, hh, .2), std(x === -.46 ? 0x27375f : 0x6a4a22, .7), x, y, z, x === -.46 ? .2 : -.15, g); b.castShadow = true; }
    // moonlight through the room: soft slices from the glass to the floor, and the panes printed on the rug
    const print = painted(384, 384, (c, cw, ch) => { c.fillStyle = '#000'; c.fillRect(0, 0, cw, ch); const k = cw / (w * 2 + .3), pane = (x, y, a, b) => { c.beginPath(); c.roundRect(cw / 2 + x * k, ch - (y + b + .12) * k, a * k, b * k, 3); c.fill(); }; c.fillStyle = c.shadowColor = '#fff'; c.shadowBlur = 12; for (const x of [-.56, -.295, .06, .325]) for (const [y, b] of [[.08, .32], [.44, .33], [.82, .34]]) pane(x, y, .235, b); });
    const side = w * 2 + .3, low = W.y - .12, ray = new T.Vector3(.5, -1.7, 2), far = (low + side) / -ray.y, N = 44; // ray: the way the moonlight travels, the same for the haze and for the print
    for (let i = 0; i < N; i++) { const t = (i + .5) / N * far, m = new T.Mesh(new T.PlaneGeometry(side, side), new T.MeshBasicMaterial({ map: print, color: 0x7f97ff, transparent: true, opacity: .022 * Math.min(1, t * 3) * (1 - t * .4), blending: T.AdditiveBlending, depthWrite: false })); m.position.set(W.x + ray.x * t, low + side / 2 + ray.y * t, W.z + ray.z * t); m.renderOrder = 2; room.add(m); }
    const cast = (x, y) => [W.x + x + ray.x * y / -ray.y, .012, W.z + ray.z * y / -ray.y], q = new T.PlaneGeometry(1, 1, 1, 1); [[-1, 1], [1, 1], [-1, 0], [1, 0]].forEach(([m, v], i) => q.attributes.position.setXYZ(i, ...cast(m * side / 2, low + v * side))); // top of the window lands nearest to us
    const spot = new T.Mesh(q, new T.MeshBasicMaterial({ map: print, color: 0x6f88ff, transparent: true, opacity: .3, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); spot.frustumCulled = false; room.add(spot);
  }

  // rug, cauldron, candles
  const weave = painted(1024, 1024, (g, w) => { const ring = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(w / 2, w / 2, r * w / 2, 0, 7); g.fill(); }; ring(1, '#3a1226'); ring(.95, '#a8763a'); ring(.93, '#54182c'); ring(.74, '#a8763a'); ring(.725, '#2b1238'); ring(.36, '#a8763a'); ring(.345, '#54182c'); g.translate(w / 2, w / 2); for (let k = 0; k < 24; k++) { g.rotate(Math.PI / 12); g.fillStyle = k % 2 ? '#a8763a' : '#7a3040'; g.beginPath(); g.ellipse(0, -w * .418, 13, 34, 0, 0, 7); g.fill(); } for (let k = 0; k < 8; k++) { g.rotate(Math.PI / 4); g.strokeStyle = '#a8763a'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, -w * .18); g.bezierCurveTo(70, -w * .25, 60, -w * .33, 0, -w * .345); g.bezierCurveTo(-60, -w * .33, -70, -w * .25, 0, -w * .18); g.stroke(); } });
  const rug = add(new T.CircleGeometry(2.1, 72), std(0xc9b7c4, .96, { map: weave }), .35, .006, -.15); rug.rotation.x = -Math.PI / 2; rug.scale.set(1.35, 1, 1); rug.castShadow = false;
  // the cauldron, on a fire: flames, a boiling brew with bubbles that swell and burst, steam and rising sparks
  const iron = std(0x1d1a24, .42, { metalness: .75 }), P = { x: -1.5, y: .17, z: -1.75 }, TOP = P.y + .805; iron.side = T.DoubleSide;
  add(new T.LatheGeometry(V2([[0, .1], [.2, .11], [.4, .24], [.48, .46], [.42, .66], [.36, .74], [.42, .8], [.44, .83], [.38, .83], [.33, .74], [.38, .62]]), 48), iron, P.x, P.y, P.z);
  for (let k = 0; k < 3; k++) { const a = k / 3 * 6.28 + .5; add(new T.CylinderGeometry(.045, .03, .38, 12), iron, P.x + Math.cos(a) * .3, .19, P.z + Math.sin(a) * .3); }
  add(new T.CylinderGeometry(.68, .72, .035, 40), std(0x4f4658, .95, { bumpMap: stoneRelief, bumpScale: 3 }), P.x, .017, P.z); // a stone hearth, so the fire is not on the rug
  const char = std(0x1a0d0a, .95, { emissive: 0xff4a10, emissiveIntensity: .22 }); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI + .2, m = add(new T.CylinderGeometry(.035, .045, .62, 9), char, P.x, .045 + k * .012, P.z, 0); m.rotation.set(Math.PI / 2, 0, a); }
  const NOISE = `float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }`;
  const clock = { value: 4 }, fx = (body, more = {}) => new T.ShaderMaterial({ uniforms: { t: clock }, transparent: true, depthWrite: false, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 u; uniform float t; ${NOISE} void main() { ${body}\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`, ...more });
  const sheet = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); room.add(m); return m; };
  const fire = (seed) => fx(`float x = (u.x - .5) * 2., y = u.y; float n = fbm(vec2(x * 2.6 + ${seed}, y * 1.7 - t * 1.9)), m = fbm(vec2(x * 5. - ${seed}, y * 3. - t * 3.1));
    float f = (1. - x * x) * 1.05 - y * 1.55 + (n - .5) * 2.1 + (m - .5) * .9; f *= smoothstep(1., .45, abs(x)) * smoothstep(0., .16, y + (1. - x * x) * .08); float a = smoothstep(.16, .42, f);
    vec3 c = mix(vec3(.75, .05, .0), vec3(1., .3, .02), smoothstep(.2, .55, f)); c = mix(c, vec3(1., .68, .2), smoothstep(.62, 1.15, f)); gl_FragColor = vec4(c, a * .85);`, { blending: T.AdditiveBlending });
  sheet(new T.PlaneGeometry(1.0, .5), fire('3.1'), P.x, .27, P.z - .16); sheet(new T.PlaneGeometry(.86, .3), fire('9.7'), P.x, .16, P.z + .33);
  const fireLight = new T.PointLight(0xff7a24, 1.5, 2.4, 2); fireLight.position.set(P.x, .24, P.z + .62); room.add(fireLight);
  const brew = sheet(new T.CircleGeometry(.385, 48), fx(`vec2 p = (u - .5) * 2.; float r = length(p), a = atan(p.y, p.x) + t * .5 + (1. - r) * 2.4; vec2 q = vec2(cos(a), sin(a)) * r;
    float n = fbm(q * 3.2 + t * .22), w = fbm(q * 6. + n * 3. - t * .35); vec3 c = mix(vec3(.01, .16, .09), vec3(.07, .72, .36), smoothstep(.25, .7, n)); c += vec3(.5, 1., .6) * pow(smoothstep(.42, .78, w), 2.) * 1.1; c += vec3(.1, .6, .3) * smoothstep(.75, 1., r) * .6; gl_FragColor = vec4(c * 1.35, 1.);`, { transparent: false, depthWrite: true }), P.x, TOP, P.z); brew.rotation.x = -Math.PI / 2;
  const brewLight = new T.PointLight(0x46e09a, 1.9, 2.8, 2); brewLight.position.set(P.x, TOP + .34, P.z + .08); room.add(brewLight);
  const steam = (seed, power) => fx(`float y = u.y, x = (u.x - .5) * 2.; x += (fbm(vec2(y * 2.1 - t * .24, ${seed})) - .5) * 1.5 * y; float wide = .26 + y * .5, body = smoothstep(wide, 0., abs(x));
    float n = fbm(vec2(x * 2.2 + ${seed}, y * 3.2 - t * .42)), k = fbm(vec2(x * 4.5, y * 5.5 - t * .7) + n * 1.8); float a = body * smoothstep(.3, .68, n * .6 + k * .55) * smoothstep(0., .07, y) * pow(1. - y, 1.35);
    gl_FragColor = vec4(mix(vec3(.1, .85, .4), vec3(.24, .56, .5), smoothstep(0., .75, y)), a * ${power});`);
  for (const [q, w, z] of [['1.7', '1.', .05], ['8.3', '.85', .24]]) sheet(new T.PlaneGeometry(1.25, 1.75), steam(q, w), P.x, TOP + .85, P.z + z).renderOrder = 1;
  const skin = new T.MeshPhysicalMaterial({ color: 0x0b7a3a, roughness: .14, clearcoat: 1, emissive: 0x0c8a45, emissiveIntensity: .75, envMapIntensity: 2 }), dome = new T.SphereGeometry(1, 20, 12, 0, 6.2832, 0, 1.75);
  const bubbles = Array.from({ length: 18 }, (_, i) => { const m = sheet(dome, skin, 0, -9, 0); m.userData = { at: i * .1, life: 1, size: .05 }; return m; });
  const dotArt = painted(64, 64, (g, w) => { const k = g.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, '#fff'); k.addColorStop(.3, 'rgba(255,255,255,.6)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, w, w); });
  const specks = (n, color, size) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3).fill(-9), 3)); const m = new T.Points(g, new T.PointsMaterial({ color, size, map: dotArt, transparent: true, opacity: .9, depthWrite: false, blending: T.AdditiveBlending })); m.frustumCulled = false; room.add(m); return m; };
  const splash = specks(60, 0x3dff8c, .06), drops = Array.from({ length: 60 }, () => ({ v: new T.Vector3(), t: 9 })), sprites = specks(24, 0x2cff80, .055), embers = specks(18, 0xff6a14, .045); let nextDrop = 0;
  const wander = (m, t, speed, base, high, r0, r1) => { const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const k = (t * speed * (.7 + (i * .37 % 1) * .6) + i * .618) % 1, w = i * 2.4 + t * .9 + k * 4, r = r0 + k * r1 * (.4 + (i * .73 % 1)); a.setXYZ(i, P.x + Math.cos(w) * r, base + k * high * (.6 + (i * .41 % 1) * .4), P.z + Math.sin(w) * r); } a.needsUpdate = true; };
  function boil(t, dt) {
    clock.value = t; wander(sprites, t, .2, TOP, 1.15, .16, .3); wander(embers, t, .42, .1, .75, .42, .22);
    const a = splash.geometry.attributes.position;
    for (const b of bubbles) { const d = b.userData; d.at -= dt; if (d.at <= 0) { // it bursts, and another one starts elsewhere
      if (d.on) for (let k = 0; k < 4; k++) { const i = nextDrop++ % drops.length, w = Math.random() * 6.28; drops[i].t = 0; drops[i].v.set(Math.cos(w) * .22, .55 + Math.random() * .5, Math.sin(w) * .22); a.setXYZ(i, b.position.x, TOP + d.size * .7, b.position.z); }
      const w = Math.random() * 6.28, r = Math.sqrt(Math.random()) * .27; d.on = true; d.size = .035 + Math.random() ** 2 * .085; d.life = d.at = .5 + Math.random() * 1.3; b.position.set(P.x + Math.cos(w) * r, TOP - .012, P.z + Math.sin(w) * r); }
      const k = 1 - d.at / d.life, g = Math.max(.001, d.size * Math.min(1, k * 1.5) ** .6 * (1 + Math.sin(t * 14 + d.size * 90) * .04)); b.scale.set(g, g * (.8 + k * .35), g); }
    drops.forEach((q, i) => { if (q.t > 1) return; q.t += dt; q.v.y -= 3.4 * dt; const y = a.getY(i) + q.v.y * dt; if (y < TOP - .05 || q.t > 1) { q.t = 9; a.setY(i, -9); } else a.setXYZ(i, a.getX(i) + q.v.x * dt, y, a.getZ(i) + q.v.z * dt); }); a.needsUpdate = true;
    fireLight.intensity = 1.5 * (1 + Math.sin(t * 11) * .12 + Math.sin(t * 17.3) * .1); brewLight.intensity = 1.9 * (1 + Math.sin(t * 2.3) * .16 + Math.sin(t * 5.9) * .07);
  }
  for (let k = 0; k < 40; k++) boil(4 + k * .05, .05); // already boiling in the still version
  const wax = std(0xe8d9b8, .6, { emissive: 0x7a3c10, emissiveIntensity: .5 }), flameGeo = new T.LatheGeometry(V2([[0, 0], [.02, .012], [.028, .035], [.018, .075], [0, .12]]), 14), flameMat = faded(new T.MeshBasicMaterial({ color: 0xffd58a })); flameMat.toneMapped = false;
  const flames = [[-3.0, p1, -.5, .17], [-3.2, p1, -.62, .1], [3.35, p2, .35, .16], [2.95, p3, -1.35, .2], [-2.45, 0, -.2, .13], [2.72, 0, .62, .1], [-3.05, 2.6, -2.35, .16], [3.25, 2.6, -2.35, .2], [3.75, 2.6, -2.35, .12]].map(([x, y, z, h]) => { add(new T.CylinderGeometry(.042, .048, h, 16), wax, x, y + h / 2, z); add(new T.CylinderGeometry(.085, .07, .016, 20), brass, x, y + .008, z); const f = add(flameGeo, flameMat, x, y + h + .012, z); f.castShadow = false; return f; });
  const candle = [[-2.95, .9, -.3, 5], [3.15, .95, -.4, 5], [-3.1, 2.75, -2.0, 2.4], [3.4, 2.75, -2.0, 2.4]].map(([x, y, z, k]) => { const l = new T.PointLight(0xff9c48, k, 5, 2); l.position.set(x, y, z); l.userData.k = k; room.add(l); return l; });
  const motes = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ color: 0xffd9a8, size: .016, transparent: true, opacity: .5, depthWrite: false })); { const a = new Float32Array(210); for (let i = 0; i < 70; i++) a.set([(rnd() - .5) * 6.4, .2 + rnd() * 2.2, -2 + rnd() * 2.8], i * 3); motes.geometry.setAttribute('position', new T.BufferAttribute(a, 3)); } scene.add(motes);
  function liveRoom(t) { flames.forEach((f, i) => { const k = Math.sin(t * 9 + i * 2.1) * .5 + Math.sin(t * 15.7 + i * 4) * .5; f.scale.set(1 + k * .06, 1 + k * .14, 1 + k * .06); f.rotation.z = Math.sin(t * 3.1 + i) * .07; }); candle.forEach((l, i) => { l.intensity = l.userData.k * (1 + Math.sin(t * 8.3 + i * 3) * .05 + Math.sin(t * 13.1 + i) * .04); }); motes.rotation.y = Math.sin(t * .07) * .12; motes.position.y = Math.sin(t * .23) * .12; }

  // ---- the character, coloured cyan to green like in the game
  const hero = new T.Group(), body = runner.scene; hero.add(body); scene.add(hero);
  const bones = {}, skins = [], low = new T.Color(0x0fd23f), high = new T.Color(0x0eaee6), m = new T.Color(); let tall = 0;
  body.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
    if (!o.isMesh) return;
    o.frustumCulled = false; o.castShadow = true;
    if (/Eyes/.test(o.name)) { o.material = new T.MeshStandardMaterial({ color: 0x07060c, roughness: .18 }); return; }
    skins.push(o); o.geometry.computeBoundingBox(); tall = Math.max(tall, o.geometry.boundingBox.max.y);
  });
  const flesh = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .46, sheen: .5, sheenRoughness: .5, sheenColor: new T.Color(0x9fefff) });
  for (const o of skins) {
    const p = o.geometry.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { m.copy(low).lerp(high, T.MathUtils.smoothstep(p.getY(i) / tall, .18, .52)); c.set([m.r, m.g, m.b], i * 3); }
    o.geometry.setAttribute('color', new T.BufferAttribute(c, 3)); o.material = flesh;
  }
  body.scale.setScalar(2.05 / tall);
  const WAIST = { x: .49, z: .45, y: .55, rise: .4 }; // the part of the body the tongue winds round
  hero.updateMatrixWorld(true);
  const rest = {};
  const q = new T.Quaternion(), pq = new T.Quaternion();
  function turn(name, axis, angle) { const b = bones[name]; if (!b) return; b.parent.getWorldQuaternion(pq); q.setFromAxisAngle(axis, angle); b.quaternion.premultiply(pq.clone().invert().multiply(q).multiply(pq)); b.updateMatrixWorld(true); }
  const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
  turn('upperarm_l', Z, -.62); turn('upperarm_r', Z, .62);
  for (const n in bones) rest[n] = bones[n].quaternion.clone();

  // ---- the potion, modelled after the one in the game: straight-sided flask, plain gold foot, flared collar, six-sided stopper, all painted by hand here
  const only = (g) => { let m; g.scene.traverse((o) => { if (o.isMesh) m = o; }); return m; };
  const TALL = 1.24, BELLY = .39, rowMesh = only(row); rowMesh.geometry.computeBoundingBox();
  // a turned part from straight lines with tight rounded corners; the texture runs along the line, top of the canvas at the top
  const turned = (list, n = 48, r = .012) => { const l = []; list.forEach(([x, y], i) => { const a = list[i - 1], b = list[i + 1]; if (!a || !b) return l.push([x, y]); const to = (q) => { const d = Math.hypot(q[0] - x, q[1] - y), k = Math.min(.45, r / d); return [x + (q[0] - x) * k, y + (q[1] - y) * k]; }, p = to(a), q = to(b); for (const t of [0, .25, .5, .75, 1]) l.push([0, 1].map((c) => p[c] * (1 - t) ** 2 + [x, y][c] * 2 * t * (1 - t) + q[c] * t * t)); });
    const full = []; l.forEach((v, i) => { if (i) { const u = l[i - 1], m = Math.hypot(v[0] - u[0], v[1] - u[1]) > .1 ? 6 : 1; for (let k = 1; k <= m; k++) full.push([u[0] + (v[0] - u[0]) * k / m, u[1] + (v[1] - u[1]) * k / m]); } else full.push(v); });
    const g = new T.LatheGeometry(V2(full), n), uv = g.attributes.uv, len = [0]; for (let i = 1; i < full.length; i++) len.push(len[i - 1] + Math.hypot(full[i][0] - full[i - 1][0], full[i][1] - full[i - 1][1])); for (let i = 0; i < uv.count; i++) uv.setY(i, len[i % full.length] / len[len.length - 1]); return g; };
  const H = TALL, bodyGeo = turned([[.2 * H, .085 * H], [.316 * H, .285 * H], [.308 * H, .362 * H], [.08 * H, .622 * H], [.08 * H, .672 * H]], 48, .02);
  const footGeo = turned([[.02, 0], [.252 * H, 0], [.252 * H, .063 * H], [.212 * H, .093 * H], [.16 * H, .095 * H]]), neckGeo = turned([[.07 * H, .664 * H], [.109 * H, .668 * H], [.082 * H, .757 * H], [.02, .759 * H]]);
  const stopGeo = new T.LatheGeometry(V2([[.058 * H, .755 * H], [.085 * H, .837 * H], [0, H]]), 6).toNonIndexed(); stopGeo.computeVertexNormals();
  const liquidMap = painted(1536, 640, (g, w, h) => { // red: light in the liquid, green: sparks
    const r = dice(21), k = g.createLinearGradient(0, 0, 0, h); for (const [a, v] of [[0, 92], [.14, 118], [.34, 138], [.5, 112], [.64, 88], [.76, 104], [.88, 190], [1, 255]]) k.addColorStop(a, `rgb(${v},0,0)`); g.fillStyle = k; g.fillRect(0, 0, w, h);
    const dot = (x, y, q, c, o, hard = 0) => { for (const s of [-w, 0, w]) { const f = g.createRadialGradient(x + s, y, 0, x + s, y, q); f.addColorStop(0, `rgba(${c},${o})`); if (hard) f.addColorStop(hard, `rgba(${c},${o * .7})`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; g.fillRect(x + s - q, y - q, q * 2, q * 2); } };
    for (let i = 0; i < 40; i++) dot(r() * w, h * (.45 + r() * .4), 40 + r() * 90, '50,0,0', .1 + r() * .22); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 44; i++) dot(r() * w, h * (.08 + r() * .86), 26 + r() * 62, '150,0,0', .1 + r() * .26); for (let i = 0; i < 46; i++) { const x = r() * w, y = h * (.1 + r() * .84), q = r(); dot(x, y, 14 + q * 28, '90,70,0', .5); dot(x, y, 3 + q * 7, '60,200,0', .3 + r() * .5, .35); } for (let i = 0; i < 60; i++) dot(r() * w, h * (.06 + r() * .9), 2 + r() * 2.5, '0,170,0', .3 + r() * .5);
  }); liquidMap.colorSpace = T.NoColorSpace;
  const tint = { value: new T.Color() }, potionGlass = new T.MeshPhysicalMaterial({ map: liquidMap, roughness: .34, transmission: 1, thickness: .3, ior: 1.2, clearcoat: .3, clearcoatRoughness: .3, envMapIntensity: 1.2 });
  potionGlass.onBeforeCompile = (s) => { s.uniforms.uTint = tint; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTint;').replace('#include <map_fragment>', `
    vec3 paint = texture2D(map, vMapUv).rgb; vec3 inside = uTint * (.04 + paint.r * paint.r * 2.1); diffuseColor.rgb = mix(inside, mix(uTint, vec3(1.), .55) * 1.1, paint.g);`)
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * (.05 + paint.r * paint.r * .4 + paint.g * .9);')
    .replace('#include <transmission_fragment>', T.ShaderChunk.transmission_fragment // the room behind stays sharp and bright, tinted by the liquid; only the rim and the sparks are solid
      .replace('material.transmission = transmission;', `float rim = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.2); material.transmission = mix(.8, .3, rim) * (1. - paint.g * .7);
        vec3 seen = mix(vec3(1.), uTint / max(uTint.r, max(uTint.g, uTint.b)), .87) * (1.6 + paint.r * 1.6);`)
      .replace('material.roughness, material.diffuseContribution', '.04, seen')); };
  const giltPaint = (stops, streak) => painted(512, 256, (g, w, h) => { const r = dice(8), k = g.createLinearGradient(0, 0, 0, h); for (const [a, c] of stops) k.addColorStop(a, c); g.fillStyle = k; g.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { const x = r() * w, y = h * (streak + r() * .12 - .06), q = 30 + r() * 80; for (const s of [-w, 0, w]) { g.save(); g.translate(x + s, y); g.scale(1, .07); const f = g.createRadialGradient(0, 0, 0, 0, 0, q); f.addColorStop(0, `rgba(255,236,150,${.1 + r() * .3})`); f.addColorStop(1, 'rgba(255,236,150,0)'); g.fillStyle = f; g.fillRect(-q, -q, q * 2, q * 2); g.restore(); } } });
  const gold = (map, more = {}) => new T.MeshPhysicalMaterial({ map, color: 0xaeb08e, metalness: .35, roughness: .46, envMapIntensity: 1.5, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .05, ...more });
  const footGold = gold(giltPaint([[0, '#7a4d06'], [.2, '#a8740c'], [.28, '#d9a92e'], [.36, '#a06c08'], [.6, '#8a5a04'], [1, '#5e3c03']], .28)), neckGold = gold(giltPaint([[0, '#7e5206'], [.35, '#8f5f07'], [.48, '#e0b445'], [.62, '#a8740c'], [.9, '#c8952a'], [1, '#6e4604']], .48));
  const stopGold = gold(painted(768, 256, (g, w, h) => { for (let i = 0; i < 6; i++) { const x = i * w / 6, q = w / 6, k = g.createLinearGradient(x, 0, x + q, h); k.addColorStop(0, '#d9ab3c'); k.addColorStop(.5, i % 2 ? '#a06e0e' : '#b98418'); k.addColorStop(1, '#7c5208'); g.fillStyle = k; g.fillRect(x, 0, q, h); } g.strokeStyle = g.shadowColor = '#ffe9a0'; g.shadowBlur = 10; g.lineWidth = 5; for (let i = 0; i <= 6; i++) { g.beginPath(); g.moveTo(i * w / 6, 0); g.lineTo(i * w / 6, h); g.stroke(); } g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); }));

  // ---- the mouth: two rows of teeth on one hinge inside the potion, the lower one mirrored. Sizes and angles are the game's
  const enamel = new T.MeshPhysicalMaterial({ map: rowMesh.material.map, roughness: .42, clearcoat: .35, side: T.DoubleSide });
  const ROW = { wide: TALL * .655, open: 35 * Math.PI / 180 }, rowBox = rowMesh.geometry.boundingBox, rowScale = ROW.wide / (rowBox.max.z - rowBox.min.z);
  const HINGE = { y: TALL / 2, z: BELLY - rowBox.max.x * rowScale / 2 };
  const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const snap = (f) => { f -= Math.floor(f); return f < .7 ? ease(f / .7) : 1 - ((f - .7) / .3) ** 2; }; // opens slowly, bites shut like a trap

  // ---- the snap: the game's effect between the teeth (NS_MimicTeethSnap), in the potion's colour. Six sharp chips and one short glow; lengths are its centimetres
  const CM = ROW.wide * 1.26 / 35, chipArt = painted(512, 512, (g, w) => { g.clearRect(0, 0, w, w); g.fillStyle = g.shadowColor = '#fff'; g.shadowBlur = 26; for (const [x, y, l] of [[0, 0, [[-4, -82], [66, 30], [-18, 64], [-64, 32]]], [1, 0, [[14, -88], [54, 42], [8, 78], [-46, 46], [-46, -24]]], [0, 1, [[-14, -84], [72, 40], [-62, 60]]], [1, 1, [[4, -90], [48, 22], [6, 76], [-40, 80]]]]) { g.beginPath(); l.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](128 + x * 256 + a, 128 + y * 256 + b)); g.closePath(); g.fill(); } });
  const glowArt = painted(128, 128, (g, w) => { const k = g.createRadialGradient(64, 64, 0, 64, 64, 64); k.addColorStop(0, '#fff'); k.addColorStop(.35, 'rgba(255,255,255,.55)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, w, w); });
  const flat = (map, geo) => { const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map, transparent: true, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false })); m.visible = false; m.renderOrder = 5; scene.add(m); return m; };
  const chips = Array.from({ length: 30 }, (_, i) => { const q = new T.PlaneGeometry(2, 2), uv = q.attributes.uv; for (let j = 0; j < 4; j++) uv.setXY(j, uv.getX(j) / 2 + (i % 2) / 2, uv.getY(j) / 2 + (i >> 1 & 1) / 2); const m = flat(chipArt, q); m.userData = { v: new T.Vector3(), t: 1, life: 1 }; return m; });
  const flash = flat(glowArt, new T.PlaneGeometry(1, 1)); flash.userData = { t: 1 }; let nextChip = 0;
  function bite(p) {
    const at = new T.Vector3(0, HINGE.y, HINGE.z + rowBox.max.x * rowScale / 2); p.inner.updateWorldMatrix(true, false); at.applyMatrix4(p.inner.matrixWorld); flash.position.copy(at); flash.userData.t = 0;
    for (const m of [flash, ...chips]) m.material.color.copy(tint.value).lerp(new T.Color(1, 1, 1), m === flash ? .08 : .12).multiplyScalar(m === flash ? 1.3 : 1.9);
    for (let i = 0; i < 6; i++) { const c = chips[nextChip++ % chips.length], d = c.userData; d.v.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(); c.position.copy(at).addScaledVector(d.v, 4 * CM); d.v.multiplyScalar(260 * CM); d.t = 0; d.life = .15 + Math.random() * .15; d.size = (3 + Math.random() * 4) * CM; d.spin = Math.random() * 6.28; }
  }
  function flySnap(dt) {
    const f = flash.userData; f.t += dt; flash.visible = f.t < .15; if (flash.visible) { const k = 1 - f.t / .15; flash.quaternion.copy(camera.quaternion); flash.scale.setScalar(16 * CM * (1.5 - k * .5)); flash.material.opacity = k; }
    for (const c of chips) { const d = c.userData; d.t += dt; c.visible = d.t < d.life; if (!c.visible) continue; d.v.multiplyScalar(Math.exp(-12 * dt)); c.position.addScaledVector(d.v, dt); c.quaternion.copy(camera.quaternion); c.rotateZ(d.spin); c.scale.setScalar(d.size); c.material.opacity = Math.min(1, Math.max(0, (d.v.length() / CM - 15) / 185)) * .6 + .4 * (1 - d.t / d.life); }
  }

  // ---- the tongue: a rope. Its free part is simulated (gravity, stretch limits), its end winds round the character
  const LINKS = 84, SIDES = 12, RIM = SIDES + 1, TURNS = 2.6, STEP = TURNS * Math.PI * 2 / 56; // radians between two wound links
  const rope = { on: false, at: Array.from({ length: LINKS }, () => new T.Vector3()), was: Array.from({ length: LINKS }, () => new T.Vector3()), geo: new T.BufferGeometry() };
  { const ix = []; for (let r = 0; r < LINKS - 1; r++) for (let j = 0; j < SIDES; j++) { const a = r * RIM + j, b = a + 1; ix.push(a, b, a + RIM, b, b + RIM, a + RIM); }
    rope.geo.setIndex(ix); const uv = new Float32Array(LINKS * RIM * 2); for (let i = 0; i < LINKS * RIM; i++) uv.set([i % RIM / SIDES * 5, Math.floor(i / RIM) * .42], i * 2); rope.geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); for (const n of ['position', 'normal']) { const a = new T.BufferAttribute(new Float32Array(LINKS * RIM * 3), 3); a.setUsage(T.DynamicDrawUsage); rope.geo.setAttribute(n, a); } }
  // the game's tongue material: deep red, paler round bumps, a pink edge
  const meat = new T.MeshPhysicalMaterial({ color: new T.Color().setRGB(.8, .1, .18), roughness: .42, clearcoat: .5, clearcoatRoughness: .3 }); meat.defines.USE_UV = '';
  meat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    float bump = 1. - clamp(distance(fract(vUv), vec2(.5)) / .36, 0., 1.); bump *= bump * .6; float rim = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.5) * .55;
    diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(1., .36, .42), bump), vec3(1., .62, .66), rim);`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .26, bump);'); };
  const tongue = new T.Mesh(rope.geo, meat); tongue.castShadow = true; tongue.frustumCulled = false; tongue.visible = false; scene.add(tongue);
  const from = new T.Vector3(), hit = new T.Vector3(), tmp = new T.Vector3();
  function coil(a, o) { // a point on the winding, angle a past the first touch; the torso is wider than it is deep
    const k = a / (TURNS * Math.PI * 2), t = Math.PI * .78 + a, r = 1 - k * .1; // close to the skin, never in it: the torso narrows upwards
    return o.set(Math.cos(t) * WAIST.x * r, WAIST.y + k * WAIST.rise, Math.sin(t) * WAIST.z * r).applyQuaternion(hero.quaternion).add(hero.position); // it leans with the body
  }
  function pullTongue(dt, reach, wound) {
    const { at, was } = rope, lead = wound * TURNS * Math.PI * 2; coil(0, hit);
    if (!rope.on) { rope.on = true; at.forEach((p, i) => { p.copy(from); was[i].copy(from); }); }
    let free = LINKS; for (let i = LINKS - 1; i > 1; i--) { const a = lead - (LINKS - 1 - i) * STEP; if (a < 0) break; coil(a, at[i]); was[i].copy(at[i]); free = i; }
    if (wound <= 0) { tmp.copy(from).lerp(hit, reach); tmp.y += Math.sin(reach * Math.PI) * .42; at[LINKS - 1].copy(tmp); was[LINKS - 1].copy(tmp); free = LINKS - 1; }
    const len = from.distanceTo(at[free]) * (1.012 + .06 * (1 - wound)) / free, steps = 3, h = dt / steps;
    for (let s = 0; s < steps; s++) {
      for (let i = 1; i < free; i++) { tmp.copy(at[i]).sub(was[i]).multiplyScalar(.985); was[i].copy(at[i]); at[i].add(tmp); at[i].y -= 7 * h * h; }
      for (let k = 0; k < 26; k++) { at[0].copy(from); for (let i = 0; i < free; i++) { const a = at[i], b = at[i + 1]; tmp.copy(b).sub(a); const d = tmp.length() || 1e-6; tmp.multiplyScalar((d - len) / d * .5); if (i > 0) a.add(tmp); if (i + 1 < free) b.sub(tmp); else if (i > 0) a.add(tmp); } }
    }
    skinTongue();
  }
  const dirA = new T.Vector3(), up = new T.Vector3(), sideV = new T.Vector3(), nv = new T.Vector3();
  function skinTongue() {
    const P = rope.geo.attributes.position, Q = rope.geo.attributes.normal, at = rope.at; up.set(0, 1, 0);
    for (let r = 0; r < LINKS; r++) {
      dirA.copy(at[Math.min(LINKS - 1, r + 1)]).sub(at[Math.max(0, r - 1)]).normalize(); up.addScaledVector(dirA, -up.dot(dirA)).normalize(); sideV.crossVectors(dirA, up);
      const u = r / (LINKS - 1), w = (.112 - .04 * u) * Math.sqrt(Math.max(0, 1 - Math.pow(u, 22)));
      for (let j = 0; j < RIM; j++) { const a = j / SIDES * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); nv.set(0, 0, 0).addScaledVector(up, c).addScaledVector(sideV, q * .72); Q.setXYZ(r * RIM + j, nv.x, nv.y, nv.z); P.setXYZ(r * RIM + j, at[r].x + (up.x * c + sideV.x * q * .72) * w, at[r].y + (up.y * c + sideV.y * q * .72) * w, at[r].z + (up.z * c + sideV.z * q * .72) * w); }
    }
    P.needsUpdate = Q.needsUpdate = true;
  }
  const potions = picks.map((button, i) => {
    const g = new T.Group(), inner = new T.Group(); g.add(inner); scene.add(g);
    const maw = new T.Group(); for (const [geo, mat] of [[bodyGeo, potionGlass], [footGeo, footGold], [neckGeo, neckGold], [stopGeo, stopGold]]) { const m = new T.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = mat !== potionGlass; inner.add(m); }
    const rows = [1, -1].map((up) => { const m = new T.Mesh(rowMesh.geometry, enamel); m.castShadow = true; m.userData.up = up; return m; });
    maw.add(...rows); maw.position.set(0, HINGE.y, HINGE.z); maw.rotation.y = -Math.PI / 2; maw.visible = false; inner.add(maw);
    return { i, button, g, inner, maw, rows, bite: 0, lift: 0, hover: 0, tell: 0, phase: 0 };
  });

  // ---- play
  let mimic = 0, hue = -1, streak = 0, over = false, nextTell = 1.2, time = 0, act = null;
  const set = { x: -1.5, gap: 1.14, z: .7, hero: new T.Vector3(1.95, 0, .1) }; // potions on the left, the character on the right
  const home = (p, o) => o.set(set.x + (p.i - 1) * set.gap, 0, set.z);
  const fill = (s, k, v) => s.replace(k, v);
  function deal() {
    over = false; act = null; rope.on = tongue.visible = false; hue = (hue + 1 + Math.floor(Math.random() * (hues.length - 1))) % hues.length; tint.value.setHex(hues[hue]); mimic = Math.floor(Math.random() * 3); nextTell = time + 1.1;
    for (const p of potions) { Object.assign(p, { bite: 0, lift: 0, hover: 0, tell: 0, phase: Math.random() * 6 }); p.maw.visible = false; p.button.disabled = false; }
    say.textContent = fill(section.dataset.call, '%c', names[hue]); again.hidden = true; score(); wake();
  }
  function score() { scoreLine.textContent = streak ? fill(section.dataset.score, '%n', streak) : ''; }
  function take(p) {
    if (over) return; over = true; const eaten = p.i === mimic; streak = eaten ? 0 : streak + 1;
    act = { p, eaten, t: 0 }; potions.forEach((o) => { o.button.disabled = true; }); potions[mimic].maw.visible = true;
    say.textContent = section.dataset[eaten ? 'eaten' : 'safe']; score(); again.hidden = false; wake();
    if (document.activeElement === document.body || document.activeElement === p.button) again.focus({ preventScroll: true });
  }
  for (const p of potions) { p.button.addEventListener('click', () => take(p)); for (const [e, v] of [['pointerenter', 1], ['pointerleave', 0], ['focus', 1], ['blur', 0]]) p.button.addEventListener(e, () => { p.over = v; wake(); }); }
  again.addEventListener('click', () => { deal(); potions[0].button.focus({ preventScroll: true }); potions[0].over = 0; });

  let px = 0, py = 0; stage.addEventListener('pointermove', (e) => { const r = stage.getBoundingClientRect(); px = (e.clientX - r.left) / r.width * 2 - 1; py = 1 - (e.clientY - r.top) / r.height * 2; }, { passive: true });

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(w, h, false);
    const a = w / h; camera.aspect = a; const tight = a < 1.25; set.x = tight ? -.76 : -1.5; set.gap = tight ? .87 : 1.14; set.z = tight ? 1 : .7; set.hero.set(tight ? 1.42 : 1.95, 0, tight ? -.35 : .1); camera.fov = 2 * Math.atan(Math.max(.268, (tight ? .372 : .42) / a)) * 180 / Math.PI; camera.updateProjectionMatrix(); wake();
  }
  const v = new T.Vector3(), w2 = new T.Vector3();
  let shown = false, frame = 0, last = 0, headX = 0, headY = 0;
  function tick(now) {
    frame = 0; if (!shown || document.hidden) { last = 0; return; }
    const dt = Math.min(.05, last ? (now - last) / 1000 : .016), calm = still.matches; last = now; time += dt;
    const k = (r) => (calm ? 1 : 1 - Math.exp(-dt * r));
    if (!over && !calm && time > nextTell) { potions[mimic].tell = 1; nextTell = time + 1.7 + Math.random() * 2.2; }
    // eaten: 0.25 s the mouth opens, 0.55 s the tongue is across, 1.35 s it is wound tight, then it tugs
    let hop = 0, pull = 0, lean = 0, armsUp = 0, reach = 0, wound = 0;
    if (act) { act.t += calm ? 9 : dt; const t = act.t; if (act.eaten) { reach = ease((t - .22) / .34); wound = ease((t - .56) / .85); const tug = calm ? .5 : Math.max(0, Math.sin((t - 1.35) * 3.4)); pull = wound * .18 + (t > 1.35 ? Math.min(1, (t - 1.35) * .5) * (.28 + tug * .16) : 0); lean = wound * (.1 + (t > 1.35 ? tug * .13 : 0)); armsUp = ease((t - .5) * 3) * (1.75 + (calm ? 0 : Math.sin(t * 13) * .16 * wound)); } else { hop = t > .55 && t < 2.6 ? Math.abs(Math.sin((t - .55) * 4.5)) * .2 : 0; armsUp = ease(t * 3) * (1 - ease((t - 2.4) * 2)) * 1.5; } }
    hero.position.copy(set.hero); hero.position.x -= pull; hero.position.y = hop; hero.rotation.set(0, -.42, -lean);
    for (const p of potions) {
      const isMimic = p.i === mimic; p.hover += ((p.over && !over ? 1 : 0) - p.hover) * k(12); p.tell = Math.max(0, p.tell - dt * 1.9);
      const shake = Math.sin(p.tell * 19) * p.tell * .11 * Math.max(.4, 1 - streak * .09);
      home(p, v); v.y += p.hover * .07 + Math.abs(Math.sin(p.tell * Math.PI)) * .05; let s = 1, face = .1;
      if (act && isMimic) { const t = act.t, e = ease((t - .05) * 3.5); p.bite = e; face = .42 * e; if (act.eaten) { v.y += Math.sin(Math.min(1, t * 1.9) * Math.PI) * .26 + e * .1; v.z += e * .62; if (set.gap < 1) v.x += e * .16 * (2 - p.i); s = 1 + e * .26; face = .72 * e; } }
      else if (act && act.eaten) v.z -= ease(act.t * 3) * .45; // the others make room for the tongue
      if (act && !act.eaten && act.p === p) { const e = ease(act.t * 1.5); w2.copy(set.hero); w2.x -= .28; w2.y = .5 + hop; w2.z += .72; v.lerp(w2, e); v.y += Math.sin(e * Math.PI) * .7; s = 1 - e * .3; }
      p.g.position.copy(v); p.g.scale.setScalar(s); p.g.rotation.y = face;
      p.inner.rotation.z = shake + (calm && isMimic && !over ? .13 : 0);
      if (p.maw.visible) { // a trap: about one bite a second, faster as the tongue gets shorter
        const was = act.phase ?? .25; act.phase = was + dt * (act.eaten ? 1 + Math.min(1.4, Math.max(0, act.t - 1.35) * .5) : .8); if (!calm && Math.floor(act.phase) > Math.floor(was)) bite(p);
        const wide = ROW.open * (calm ? .9 : snap(act.phase)) * p.bite;
        for (const m of p.rows) { const up = m.userData.up, k = rowScale * Math.max(.001, p.bite); m.scale.set(k, k * up, k); m.rotation.z = wide * up; } }
    }
    const focus = act ? act.p : potions.find((p) => p.over); const tx = act && !act.eaten ? .25 : focus ? -.5 + focus.i * .14 : calm ? -.3 : px * .4 - .2, ty = focus ? -.16 : py * .14;
    headX += (tx - headX) * k(6); headY += (ty - headY) * k(6);
    for (const n in rest) bones[n].quaternion.copy(rest[n]); hero.updateMatrixWorld(true);
    const breathe = calm ? 0 : Math.sin(time * 1.9); turn('spine_02', Y, headX * .35); turn('head', Y, headX * .65); turn('head', X, -headY + (act && act.eaten ? -.15 : 0)); turn('spine_01', Z, calm ? 0 : Math.sin(time * 1.1) * .025);
    turn('upperarm_l', Z, breathe * .03 + armsUp); turn('upperarm_r', Z, -breathe * .03 - armsUp);
    if (act && act.eaten && reach > 0) { const m = potions[mimic]; m.g.updateMatrixWorld(true); from.set(0, HINGE.y, HINGE.z + .2).applyMatrix4(m.inner.matrixWorld); tongue.visible = true; for (let i = calm ? 90 : 1; i > 0; i--) pullTongue(calm ? .016 : dt, reach, wound); }
    camera.position.set((calm ? 0 : px * .22), 1.95 + (calm ? 0 : py * .08), 6.8); camera.lookAt(0, .92, 0); camera.updateMatrixWorld();
    if (!calm) { liveRoom(time); boil(time + 6, dt); flySnap(dt); }
    renderer.render(scene, camera);
    const cw = stage.clientWidth, ch = stage.clientHeight;
    for (const p of potions) { home(p, v); w2.copy(v); v.y = .58; w2.x += .48; w2.y = 1.25; v.project(camera); w2.project(camera); const s = p.button.style; s.left = (v.x + 1) / 2 * cw + 'px'; s.top = (1 - v.y) / 2 * ch + 'px'; s.width = Math.max(48, Math.abs(w2.x - v.x) * cw) + 'px'; s.height = Math.max(48, Math.abs(w2.y - v.y) * ch) + 'px'; }
    if (!calm) wake();
  }
  function wake() { if (!frame) frame = requestAnimationFrame(tick); }

  section.hidden = false; toggleLinks(false); renderer.setClearColor(ground, 1); resize(); deal();
  if (location.hash === '#demo') section.scrollIntoView();
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([e]) => { shown = e.isIntersecting; wake(); }, { rootMargin: '80px' }).observe(stage);
  document.addEventListener('visibilitychange', wake);
  canvas.addEventListener('webglcontextlost', () => { section.hidden = true; toggleLinks(true); });
}
