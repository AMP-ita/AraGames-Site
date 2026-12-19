// The flock: thousands of feathers that take the shape of each chapter's emblem and rebuild themselves on scroll.
//
// A chapter is a .chapter inside [data-flock]:
//   data-shape  image with a transparent background (svg, webp, png). Empty: the feathers stay a loose swarm.
//               An svg needs width and height on its root: without them Firefox draws it squeezed to 2:1 on the canvas.
//   data-relief optional height map of that image (red = height, green and blue = the way the feathers lie), for parts that
//               stand in front of others. Below it in the same file: the colours behind those parts, their heights,
//               and colours that replace the image's own.
//               Without it the whole outline swells into one form.
//   data-place  left | right, the side the shape sits on (on phones it sits above the text)
//   data-eye    optional "x y r" in image pixels, a circle that ends inside the ring around the pupil: the feathers there stay
//               where they are and change colour, so the pupil slides over them after the pointer
//   --ground, --accent   colours read from the chapter's own style
// Without WebGL 2 nothing here runs and the chapters keep their still images.

const root = document.querySelector('[data-flock]');
const canvas = document.createElement('canvas');
canvas.setAttribute('aria-hidden', 'true');
if (root && document.createElement('canvas').getContext('webgl2')) start().catch((e) => { root.classList.remove('gl', 'live'); canvas.remove(); console.warn('flock off:', e); });

async function start() {
  const T = await import('/assets/lib/three.min.js');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const small = Math.min(innerWidth, innerHeight) < 600;
  const W = 128, H = small ? 72 : 128, N = W * H;
  const chapters = [...root.querySelectorAll('.chapter')].map((el) => {
    const css = getComputedStyle(el);
    return { el, wrap: el.firstElementChild, copy: el.querySelector('.copy'), src: el.dataset.shape, relief: el.dataset.relief, left: el.dataset.place === 'left',
      eye: (el.dataset.eye || '').split(' ').map(Number), ground: new T.Color(css.getPropertyValue('--ground').trim()), accent: new T.Color(css.getPropertyValue('--accent').trim()) };
  });

  // ---- shapes: image -> feather positions, directions, colours
  const S = chapters.length, pos = new Float32Array(N * S * 4), col = new Float32Array(N * S * 4), nrm = new Float32Array(N * S * 4);
  const rand = mulberry(7);
  const iris = document.createElement('canvas'), IRIS = 3; iris.width = iris.height = 128; // the eye alone, cut out IRIS times as wide as its radius
  await Promise.all(chapters.map(async (c, s) => { c.swarm = !c.src; c.swarm ? swarm(s, c) : shape(s, c, ...await Promise.all([load(c.src), c.relief && load(c.relief)])); }));

  function load(src) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('cannot load ' + src)); i.src = src; }); }

  function shape(s, c, img, relief) {
    const R = 384, cv = document.createElement('canvas'); cv.width = cv.height = R;
    const g = cv.getContext('2d', { willReadFrequently: true }), iw = img.naturalWidth || R, ih = img.naturalHeight || R, k = R / Math.max(iw, ih) * .985;
    g.drawImage(img, (R - iw * k) / 2, (R - ih * k) / 2, iw * k, ih * k);
    const px = g.getImageData(0, 0, R, R).data, solid = (i) => px[i * 4 + 3] > 140;
    const [ex, ey, er] = c.eye, cut = er * IRIS; if (er) iris.getContext('2d').drawImage(img, ex - cut / 2, ey - cut / 2, cut, cut, 0, 0, 128, 128);
    // distance to the edge, two passes: gives the shape its volume and the feathers their direction
    const d = new Float32Array(R * R).fill(0), list = [];
    for (let y = 1; y < R - 1; y++) for (let x = 1; x < R - 1; x++) { const i = y * R + x; if (solid(i)) d[i] = Math.min(d[i - 1] + 1, d[i - R] + 1, d[i - R - 1] + 1.41, d[i - R + 1] + 1.41); }
    for (let y = R - 2; y > 0; y--) for (let x = R - 2; x > 0; x--) { const i = y * R + x; if (solid(i)) { d[i] = Math.min(d[i], d[i + 1] + 1, d[i + R] + 1, d[i + R + 1] + 1.41, d[i + R - 1] + 1.41); list.push(i); } }
    list.reverse();
    const z = new Float32Array(R * R * 2); let max = 0; for (const i of list) max = Math.max(max, d[i]);
    for (const i of list) { const q = Math.min(1, d[i] / (max * .8)); z[i] = Math.sqrt(1 - (1 - q) * (1 - q)) * .42; }
    for (let pass = 0; pass < 3; pass++) for (const i of list) z[i] = (z[i] * 2 + z[i - 2] + z[i + 2] + z[i - 2 * R] + z[i + 2 * R]) / 6;
    let lie = null;
    let ink = px;
    if (relief) { // four squares in one file: the front, the colours behind it, the heights behind it, colours painted over the image. A place behind has its index past the first square
      cv.height = R * 4; g.drawImage(relief, 0, 0); const sheet = g.getImageData(0, 0, R, R * 4).data, A = R * R * 4; lie = new Uint8ClampedArray(A * 2); lie.set(sheet.subarray(0, A)); lie.set(sheet.subarray(A * 2, A * 3), A);
      ink = new Uint8ClampedArray(A * 2); ink.set(px); ink.set(sheet.subarray(A, A * 2), A); for (let i = A * 3; i < A * 4; i += 4) if (sheet[i + 3] > 140) ink.set(sheet.subarray(i, i + 3), i - A * 3); for (let i = 0; i < R * R * 2; i++) z[i] = lie[i * 4] / 255;
      for (let k = list.length - 1; k >= 0; k--) if (!lie[list[k] * 4 + 1] && !lie[list[k] * 4 + 2]) list.splice(k, 1); // no direction at all: no feather here
      for (let i = 0; i < R * R; i++) if (sheet[A + i * 4 + 3] > 140) list.push(i + R * R);
      list.sort((a, b) => a % (R * R) - b % (R * R));
    }
    const tint = new T.Color(), size = Math.sqrt(list.length / N) * 2 / R;
    for (let n = 0; n < N; n++) {
      const i = list[Math.min(list.length - 1, Math.floor((n + rand()) * list.length / N))], x = i % R, y = ((i / R) | 0) % R, o = (s * N + n) * 4;
      const gx = z[i + 2] - z[i - 2], gy = z[i + 2 * R] - z[i - 2 * R], X = x + rand() - .5, Y = y + rand() - .5;
      pos[o] = X / R * 2 - 1; pos[o + 1] = 1 - Y / R * 2; pos[o + 2] = z[i] + (rand() - .5) * .03;
      // feathers lie along the outline, all turning the same way round, like plumage
      const e = Math.hypot(d[i + 1] - d[i - 1], d[i + R] - d[i - R]);
      const lies = lie && Math.atan2(lie[i * 4 + 2] - 127.5, lie[i * 4 + 1] - 127.5);
      const around = Math.atan2(-(y - R / 2), x - R / 2) + Math.PI / 2;
      const along = Math.atan2(d[i + 1] - d[i - 1], d[i + R] - d[i - R]);
      pos[o + 3] = (lie ? lies : e > .5 && Math.cos(along - around) < 0 ? along + Math.PI : e > .5 ? along : around) + (rand() - .5) * .5;
      const flat = 2 / R * 4; let nx = -gx / flat, ny = gy / flat; const l = Math.hypot(nx, ny, 1); nrm[o] = nx / l; nrm[o + 1] = ny / l;
      tint.setRGB(ink[i * 4] / 255, ink[i * 4 + 1] / 255, ink[i * 4 + 2] / 255, T.SRGBColorSpace);
      const v = .86 + rand() * .28; col[o] = tint.r * v; col[o + 1] = tint.g * v; col[o + 2] = tint.b * v;
      const u = ((X - R / 2) / k + iw / 2 - ex) / cut, w = ((Y - R / 2) / k + ih / 2 - ey) / cut, inEye = er && Math.hypot(u, w) < 1 / IRIS; // its place on the cut out eye
      nrm[o + 2] = inEye ? u + .5 : 0; nrm[o + 3] = inEye ? w + .5 : 0; col[o + 3] = size * (inEye ? .7 : 1);
    }
  }

  function swarm(s, c) {
    const a = c.accent, g = c.ground;
    for (let n = 0; n < N; n++) { // three loose arms winding out from an empty middle
      const o = (s * N + n) * 4, q = Math.pow(rand(), .75), r = .16 + q * .9, arm = Math.floor(rand() * 3) / 3 * Math.PI * 2, off = (rand() + rand() + rand() - 1.5) * (.5 + (1 - q) * .5);
      const t = arm + q * 3.6 + off, y = (rand() + rand() - 1) * (.03 + .16 * (1 - q) + (rand() < .08 ? .3 : 0));
      pos[o] = Math.cos(t) * r; pos[o + 1] = y; pos[o + 2] = Math.sin(t) * r; pos[o + 3] = t + Math.PI / 2 + (rand() - .5);
      nrm[o] = Math.cos(t) * .6; nrm[o + 1] = .5;
      const m = .1 + Math.exp(-off * off * 5) * (.35 + rand() * .65); col[o] = g.r + (a.r - g.r) * m; col[o + 1] = g.g + (a.g - g.g) * m; col[o + 2] = g.b + (a.b - g.b) * m; col[o + 3] = .0032 + Math.pow(rand(), 5) * .011;
    }
  }

  // ---- scene
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  root.prepend(canvas);
  root.classList.add('gl');
  const scene = new T.Scene(); scene.background = new T.Color().copy(chapters[0].ground);
  const camera = new T.PerspectiveCamera(28, 1, .1, 30), group = new T.Group(); scene.add(group);
  camera.position.z = 8;
  const tex = (a) => { const t = new T.DataTexture(a, W, H * S, T.RGBAFormat, T.FloatType); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t; };
  const eye = new T.CanvasTexture(iris); eye.colorSpace = T.SRGBColorSpace; eye.flipY = false; eye.generateMipmaps = false; eye.minFilter = T.LinearFilter;
  const feather = new T.InstancedBufferGeometry();
  { // a blade of 5 rows: rounded base, widest near the middle, pointed tip
    const rows = [[-.5, .16], [-.22, .4], [.08, .46], [.34, .3], [.56, .02]], v = [], ix = [];
    for (const [y, w] of rows) v.push(-w, y, 0, 0, y, 0, w, y, 0);
    for (let r = 0; r < 4; r++) for (let q = 0; q < 2; q++) { const a = r * 3 + q; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    feather.setAttribute('position', new T.BufferAttribute(new Float32Array(v), 3)); feather.setIndex(ix);
    const id = new Float32Array(N), sd = new Float32Array(N * 3); for (let i = 0; i < N; i++) { id[i] = i; sd[i * 3] = rand(); sd[i * 3 + 1] = rand(); sd[i * 3 + 2] = rand(); }
    feather.setAttribute('aId', new T.InstancedBufferAttribute(id, 1)); feather.setAttribute('aSeed', new T.InstancedBufferAttribute(sd, 3)); feather.instanceCount = N;
  }
  const u = { uPos: { value: tex(pos) }, uCol: { value: tex(col) }, uNrm: { value: tex(nrm) }, uEye: { value: eye }, uFrom: { value: 0 }, uTo: { value: 0 }, uT: { value: 0 }, uTime: { value: 0 }, uSpin: { value: new T.Vector2() },
    uMouse: { value: new T.Vector3(9, 9, 0) }, uLook: { value: new T.Vector2() }, uIntro: { value: still.matches ? 1 : 0 }, uWind: { value: still.matches ? 0 : 1 }, uGround: { value: scene.background } };
  const material = new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, uniforms: u, defines: { W, H }, vertexShader: `
    precision highp float; precision highp sampler2D;
    uniform sampler2D uPos, uCol, uNrm, uEye; uniform float uFrom, uTo, uT, uTime, uIntro, uWind; uniform vec2 uSpin, uLook; uniform vec3 uMouse;
    in float aId; in vec3 aSeed; out vec3 vCol, vN, vView; out vec2 vUv; out float vLift;
    mat2 rot(float a) { float s = sin(a), c = cos(a); return mat2(c, s, -s, c); }
    vec3 flow(vec3 p, float t) { return vec3(sin(p.y * 2.7 + t) + cos(p.z * 2.1 - t * .7), sin(p.z * 2.3 + t * .8) + cos(p.x * 2.9 + t), sin(p.x * 2.5 - t) + cos(p.y * 2.2 + t * .6)); }
    void main() {
      ivec2 c = ivec2(int(aId) % W, int(aId) / W), from = c + ivec2(0, H * int(uFrom)), to = c + ivec2(0, H * int(uTo));
      vec4 a = texelFetch(uPos, from, 0), b = texelFetch(uPos, to, 0), ca = texelFetch(uCol, from, 0), cb = texelFetch(uCol, to, 0), na = texelFetch(uNrm, from, 0), nb = texelFetch(uNrm, to, 0);
      a.xz = rot(uSpin.x * uTime * .12) * a.xz; b.xz = rot(uSpin.y * uTime * .12) * b.xz;
      a.yz = rot(uSpin.x * -.62) * a.yz; b.yz = rot(uSpin.y * -.62) * b.yz; // seen from above
      float wait = aSeed.x * .34 + (a.y * .5 + .5) * .3, t = clamp((uT * 1.64 - wait), 0., 1.); t = t * t * (3. - 2. * t);
      float away = sin(t * 3.14159), intro = 1. - smoothstep(0., 1., clamp(uIntro * 1.7 - aSeed.y * .7, 0., 1.));
      vec3 p = mix(a.xyz, b.xyz, t), n = vec3(mix(na.xy, nb.xy, t), 0.);
      float lift = max(away, intro);
      p.xy = rot(away * .7 * (aSeed.z - .2)) * p.xy;
      p += flow(p * 1.3 + aSeed * .5, uTime * .5) * lift * (.16 + aSeed.z * .34) + vec3(0., 0., lift * (aSeed.x - .3) * 1.1);
      p += normalize(p + vec3(.001)) * intro * (.6 + aSeed.x * 1.6);
      if (na.z > 0.) ca.rgb = texture(uEye, na.zw - uLook).rgb * (.86 + aSeed.z * .28);
      if (nb.z > 0.) cb.rgb = texture(uEye, nb.zw - uLook).rgb * (.86 + aSeed.z * .28);
      vec2 dm = p.xy - uMouse.xy; float push = exp(-dot(dm, dm) * 13.) * uMouse.z;
      p.xy += dm * push * .7; p.z += push * (.16 + aSeed.y * .34);
      float gust = sin(p.x * 3.1 + p.y * 1.9 - uTime * 1.5) * .5 + sin(p.x * 7. - p.y * 5. + uTime * 2.3 + aSeed.x * 2.) * .25;
      n.z = sqrt(max(.05, 1. - dot(n.xy, n.xy)));
      float ang = mix(a.w, b.w, t) + lift * (aSeed.y - .5) * 9. + gust * .1 * uWind + push * (aSeed.z - .5) * 3.;
      vec3 dir = vec3(cos(ang), sin(ang), 0.); dir = normalize(dir - n * dot(dir, n)); vec3 side = normalize(cross(dir, n));
      float tilt = .34 + gust * .3 * uWind + push * .9 + lift * (aSeed.x * 4. - 1.); // raised off the surface like real plumage
      vec3 d2 = dir * cos(tilt) + n * sin(tilt), n2 = normalize(cross(side, d2)) * -1.;
      float size = mix(ca.a, cb.a, t) * (2.5 + aSeed.y * 1.3);
      vec3 q = p + side * position.x * size * .62 + d2 * (position.y + .3) * size - n2 * position.x * position.x * size * .5;
      vCol = mix(ca.rgb, cb.rgb, smoothstep(.2, .8, t)); vUv = position.xy; vLift = lift;
      vN = normalize(normalMatrix * normalize(n2 + side * position.x * .7)); vec4 mv = modelViewMatrix * vec4(q, 1.); vView = -mv.xyz; gl_Position = projectionMatrix * mv;
    }`, fragmentShader: `
    precision highp float; in vec3 vCol, vN, vView; in vec2 vUv; in float vLift; uniform vec3 uGround; out vec4 outColor;
    void main() {
      vec3 n = normalize(vN), v = normalize(vView); if (dot(n, v) < 0.) n = -n;
      vec3 key = normalize(vec3(-.55, .75, .6)), rim = normalize(vec3(.8, .1, -.35));
      float dif = max(dot(n, key), 0.), spec = pow(max(dot(n, normalize(key + v)), 0.), 34.), edge = pow(max(dot(n, rim), 0.), 1.5);
      float barbs = .93 + .07 * sin((vUv.y * 1.2 + abs(vUv.x)) * 46.), quill = 1. - smoothstep(.015, .045, abs(vUv.x)) * 1.;
      vec3 c = vCol * (.24 + dif * 1.12) * barbs + vCol * edge * .55 + (vCol * .6 + .25) * spec * .5 + vCol * quill * .12;
      c = mix(c, c * .62, smoothstep(.1, -.5, vUv.y)); // the base sits in the shade of the feather above
      outColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`.replace('#include <colorspace_fragment>', 'outColor.rgb = mix(pow(outColor.rgb, vec3(.41666)) * 1.055 - .055, outColor.rgb * 12.92, vec3(lessThanEqual(outColor.rgb, vec3(.0031308))));') });
  const mesh = new T.Mesh(feather, material); mesh.frustumCulled = false; group.add(mesh);

  // ---- layout: where each chapter's shape sits
  let vw = 1, vh = 1, phone = false;
  function resize() {
    vw = document.documentElement.clientWidth; vh = canvas.clientHeight || innerHeight; phone = vw <= 860;
    renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 2 : 1.75)); renderer.setSize(vw, vh, false);
    chapters.forEach((c) => { c.over = Math.max(0, c.wrap.offsetHeight - vh); c.wrap.style.top = -c.over + 'px'; }); // text taller than the screen scrolls to its end, then pins
    camera.aspect = vw / vh; camera.updateProjectionMatrix(); wake();
  }
  const unit = () => 2 * Math.tan(camera.fov * Math.PI / 360) * camera.position.z; // world height of the viewport
  function place(c, out) {
    const h = unit(), w = h * vw / vh, side = c.left ? -1 : 1;
    if (phone) { const s = Math.min(w * .43, h * (vh <= 700 ? .168 : .222)); out.set(0, h * .5 - h * 72 / vh - s * 1.02, s); }
    else { const s = Math.min(w * .235, h * .41); out.set(side * Math.min(w * .25, h * .62), -h * .01, s * (c.swarm ? .95 : 1)); }
    const up = -c.wrap.getBoundingClientRect().top; out.y += Math.min(Math.max(0, up), c === chapters[S - 1] ? 1e5 : c.over) / vh * h; // and the shape moves with it
    return out;
  }
  const A = new T.Vector3(), B = new T.Vector3();

  // ---- scroll decides which two shapes are mixed, and how far
  function read() {
    let i = 0, t = 0;
    for (let k = 1; k < S; k++) { const y = chapters[k].el.getBoundingClientRect().top, p = 1 - (y - vh * .06) / (vh * .82); if (p > 0) { i = k - 1; t = Math.min(1, p); } }
    chapters.forEach((c) => {
      const r = c.el.getBoundingClientRect(), leave = c === chapters[S - 1] ? 1 : clamp((r.bottom - vh * .82) / (vh * .3)), enter = c === chapters[0] ? 1 : clamp((vh * .42 - r.top) / (vh * .3));
      if (!still.matches) { const o = Math.min(leave, enter); c.copy.style.opacity = o; c.copy.style.pointerEvents = o < .3 ? 'none' : ''; }
    });
    return [i, still.matches ? Math.round(t) : t];
  }
  // a hidden link must still be reachable with Tab: focusing jumps to its chapter
  root.addEventListener('focusin', (e) => { const c = e.target.closest('.chapter'); if (c) { const r = c.getBoundingClientRect(); if (r.top > vh * .2 || r.bottom < vh * .8) c.scrollIntoView(); } });

  // ---- pointer
  const aim = new T.Vector3(9, 9, 0), look = new T.Vector2(); let px = 0, py = 0, power = 0;
  addEventListener('pointermove', (e) => { if (e.pointerType === 'touch' || still.matches) return; px = e.clientX / vw * 2 - 1; py = 1 - e.clientY / vh * 2; power = 1; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { power = 0; });

  let shown = true, frame = 0, last = 0, time = 0, level = 0; const smooth = { t: -1 };
  function tick(now) {
    frame = 0; if (!shown || document.hidden) { last = 0; return; }
    const dt = Math.min(.05, last ? (now - last) / 1000 : .016); last = now;
    if (!still.matches) { time += dt; u.uIntro.value = Math.min(1, u.uIntro.value + dt / 2.1); }
    const [i, t] = read(), goal = i + t; smooth.t = smooth.t < 0 || still.matches ? goal : smooth.t + (goal - smooth.t) * (1 - Math.exp(-dt * 7));
    const from = Math.min(S - 1, Math.floor(smooth.t)), to = Math.min(S - 1, from + 1), mix = to === from ? 0 : smooth.t - from;
    u.uFrom.value = from; u.uTo.value = to; u.uT.value = mix; u.uTime.value = time;
    u.uSpin.value.set(chapters[from].swarm ? 1 : 0, chapters[to].swarm ? 1 : 0);
    place(chapters[from], A); place(chapters[to], B); const e = mix * mix * (3 - 2 * mix); A.lerp(B, e);
    group.position.set(A.x, A.y, 0); group.scale.setScalar(A.z);
    // the camera faces the shape wherever it sits and the lens is shifted instead: seen from the side, what stands out would slide over the rest
    camera.position.set(A.x, A.y, 8); const ph = unit(); camera.projectionMatrix.elements[8] = -A.x / (ph * vw / vh / 2); camera.projectionMatrix.elements[9] = -A.y / (ph / 2); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    scene.background.copy(chapters[from].ground).lerp(chapters[to].ground, e);
    const turn = still.matches ? 0 : 1 - Math.exp(-dt * 4);
    group.rotation.y += (px * .15 + Math.sin(time * .35) * .06 * u.uWind.value - group.rotation.y) * turn; group.rotation.x += (-py * .1 - group.rotation.x) * turn;
    const h = unit(), w = h * vw / vh; aim.set((px * w / 2 - A.x) / A.z, (py * h / 2 - A.y) / A.z, 0);
    level += (power - level) * (1 - Math.exp(-dt * 5)); const m = u.uMouse.value; if (m.x > 8) m.copy(aim); m.x += (aim.x - m.x) * (1 - Math.exp(-dt * 9)); m.y += (aim.y - m.y) * (1 - Math.exp(-dt * 9)); m.z = level;
    const ex = aim.x + .23, ey = aim.y - .5, el = Math.hypot(ex, ey) || 1, reach = Math.min(1, el) * .055 * level; look.set(ex / el * reach, -ey / el * reach); u.uLook.value.lerp(look, 1 - Math.exp(-dt * 8));
    renderer.render(scene, camera); root.classList.add('live');
    if (!still.matches) wake();
  }
  function wake() { if (!frame) frame = requestAnimationFrame(tick); }
  new IntersectionObserver(([e]) => { shown = e.isIntersecting; canvas.style.visibility = shown ? '' : 'hidden'; wake(); }).observe(root);
  document.addEventListener('visibilitychange', wake); addEventListener('scroll', wake, { passive: true }); addEventListener('resize', resize);
  still.addEventListener('change', () => { u.uWind.value = still.matches ? 0 : 1; u.uIntro.value = 1; chapters.forEach((c) => { c.copy.style.opacity = c.copy.style.pointerEvents = ''; }); wake(); });
  canvas.addEventListener('webglcontextlost', () => { shown = false; root.classList.remove('gl', 'live'); canvas.style.display = 'none'; chapters.forEach((c) => { c.copy.style.opacity = c.copy.style.pointerEvents = ''; }); });
  resize(); document.fonts.ready.then(resize);
}

function clamp(x) { return Math.min(1, Math.max(0, x)); }
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
