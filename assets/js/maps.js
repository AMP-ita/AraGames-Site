// The maps on one screen: picking a small picture throws a splash of that map's colour over the screen, and the new map shows where it dries.
// The page walks through the maps by itself: a bar of paint fills on the small picture, and when it is full the next map comes.
// It waits while the pointer or the focus is on the strip, out of view, and with reduced motion. A map somebody picked stays longer. Markup and fallback (links to the pictures) are in _layouts/game.html.
// The canvas exists only while paint is moving; at rest the screen is the plain picture.

const screen = document.querySelector('.map-screen');
if (screen) {
  const links = [...document.querySelectorAll('.map-list a')], list = document.querySelector('.map-list'), shot = screen.querySelector('img');
  const [tag, name, text] = ['.tag', 'h3', 'h3 + p'].map((s) => screen.querySelector(s));
  const still = matchMedia('(prefers-reduced-motion: reduce)'), TIME = 1.7, STAY = 7000, PICKED = 14000;
  const bar = document.createElement('i'), busy = new Set(); bar.className = 'bar'; const drop = bar.appendChild(document.createElement('i'));
  let at = 0, ask = 0, fill = null, shown = false, paint = null;

  function load(src) { const i = new Image(); i.src = src; return i.decode().then(() => i); }

  async function go(n, from) {
    if (n === at && from) return;
    const mine = ++ask, a = links[n], next = await load(a.href).catch(() => null); if (mine !== ask || !next) return;
    const old = shot.cloneNode(); at = n;
    links.forEach((l, i) => i === n ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'));
    const strip = a.parentNode; list.scrollTo({ left: strip.offsetLeft - (list.clientWidth - strip.offsetWidth) / 2, behavior: still.matches ? 'auto' : 'smooth' });
    tag.textContent = a.querySelector('span').textContent; tag.classList.toggle('new', 'new' in a.dataset);
    name.textContent = shot.alt = a.querySelector('b').textContent; text.textContent = a.dataset.text;
    const box = screen.getBoundingClientRect(), r = a.getBoundingClientRect(); // the paint comes from the picture that was picked
    const x = from ? (r.left + r.width / 2 - box.left) / box.width : .25 + Math.random() * .5, y = from ? .04 : .35 + Math.random() * .4;
    paint?.stop(); paint = still.matches || !shown ? null : splash(old.complete && old.naturalWidth ? old : shot, next, a.dataset.paint, [Math.min(.95, Math.max(.05, x)), y]);
    shot.src = a.href; wait(from ? PICKED : STAY);
  }
  // the bar is the clock: its animation ends, the next map comes
  function wait(ms) {
    if (fill) { fill.onfinish = null; fill.cancel(); fill = null; } bar.remove(); if (still.matches) return;
    links[at].firstElementChild.after(bar); links[at].style.setProperty('--paint', links[at].dataset.paint);
    fill = drop.animate({ transform: ['translateX(-100%)', 'translateX(0)'] }, { duration: ms, fill: 'both' }); fill.onfinish = () => go((at + 1) % links.length);
    load(links[(at + 1) % links.length].href).catch(() => {}); run();
  }
  function run() { if (fill && fill.playState !== 'finished') shown && !document.hidden && !busy.size ? fill.play() : fill.pause(); }
  const hold = (what, on) => { on ? busy.add(what) : busy.delete(what); run(); };

  links.forEach((a, i) => a.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); if (i === at) wait(PICKED); else go(i, true);
  }));
  list.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hold('pointer', true); }); list.addEventListener('pointerleave', () => hold('pointer', false));
  list.addEventListener('focusin', () => hold('focus', list.matches(':has(:focus-visible)'))); list.addEventListener('focusout', () => hold('focus', false));
  document.addEventListener('visibilitychange', run); still.addEventListener('change', () => wait(STAY));
  new IntersectionObserver(([e]) => { shown = e.isIntersecting; if (shown && !fill) wait(STAY); else run(); }, { threshold: .4 }).observe(screen);

  function splash(a, b, colour, from) {
    const canvas = document.createElement('canvas'), k = Math.min(devicePixelRatio, 1.75); canvas.width = screen.clientWidth * k; canvas.height = screen.clientHeight * k; canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false }); if (!gl) return null;
    const part = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn('maps:', gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram(); gl.attachShader(p, part(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 v; void main() { v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }')); gl.attachShader(p, part(gl.FRAGMENT_SHADER, SPLASH)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'p'), 2, gl.FLOAT, false, 0, 0);
    const u = (n) => gl.getUniformLocation(p, n), c = parseInt(colour.slice(1), 16), W = canvas.width / canvas.height;
    [a, b].forEach((img, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); for (const [q, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, q, v); gl.uniform1i(u(i ? 'B' : 'A'), i); });
    const I = b.naturalWidth / b.naturalHeight; gl.uniform2f(u('fit'), Math.min(1, W / I), Math.min(1, I / W)); // same crop as object-fit: cover
    gl.uniform1f(u('wide'), W); gl.uniform2f(u('from'), from[0] * W, from[1]); gl.uniform3f(u('colour'), (c >> 16) / 255, (c >> 8 & 255) / 255, (c & 255) / 255); gl.uniform1f(u('seed'), Math.random() * 40);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const far = Math.hypot(Math.max(from[0], 1 - from[0]) * W, Math.max(from[1], 1 - from[1])); gl.uniform1f(u('far'), far);
    let frame = 0, start = 0; const time = u('t');
    const stop = () => { cancelAnimationFrame(frame); canvas.remove(); gl.getExtension('WEBGL_lose_context')?.loseContext(); };
    const draw = (now) => { start ||= now; const t = (now - start) / 1000 / TIME; if (t >= 1) return stop(); gl.uniform1f(time, t); gl.drawArrays(gl.TRIANGLES, 0, 3); frame = requestAnimationFrame(draw); };
    gl.uniform1f(time, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); shot.after(canvas); frame = requestAnimationFrame(draw);
    return { stop };
  }
}

const SPLASH = `
precision highp float; varying vec2 v; uniform sampler2D A, B; uniform vec2 fit, from; uniform vec3 colour; uniform float t, wide, seed, far;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + seed) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
// how deep inside the paint a point is: a blob with fingers, and drops thrown ahead of it
float blob(vec2 p, float r) {
  vec2 d = p - from; float a = atan(d.y, d.x), l = length(d); vec2 ring = vec2(cos(a), sin(a));
  float finger = noise(ring * 3.2 + 7.) * .6 + pow(noise(ring * 8.5 + 3.), 3.) * .9; float inside = r * (.74 + finger * .5) - l + (noise(p * 7.) - .5) * .06;
  vec2 cell = p * 6.5, id = floor(cell); float drop = -1.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = id + vec2(x, y), o = c + .2 + .6 * vec2(hash(c), hash(c + 9.)); float reach = length(o / 6.5 - from), born = smoothstep(0., .16, r * 1.22 - reach) * step(.52, hash(c + 4.));
    if (born > 0.) drop = max(drop, (born * (.1 + .3 * hash(c + 2.)) - length(cell - o)) / 6.5);
  }
  return max(inside, drop);
}
void main() {
  vec2 p = vec2(v.x * wide, v.y), uv = (v - .5) * fit + .5;
  float R = smoothstep(-.12, .66, t) * far * 1.8 - .05, wet = blob(p, R), dry = blob(p, smoothstep(.3, 1.05, t) * far * 1.9);
  float e = .004; vec3 old = texture2D(A, uv).rgb, map = texture2D(B, uv).rgb;
  vec2 slope = vec2(blob(p + vec2(e, 0.), R) - wet, blob(p + vec2(0., e), R) - wet) / e; float rim = smoothstep(.035, 0., wet);
  vec2 w = (p - from) * vec2(3.4) + noise(p * 2.6) * 1.7; vec2 run = vec2(noise(w + vec2(.06, 0.)) - noise(w), noise(w + vec2(0., .06)) - noise(w)) / .06; // thick paint still flowing
  vec3 n = normalize(vec3(-slope * rim * 1.3 - run * .34, 1.)); float shine = pow(max(dot(n, normalize(vec3(-.4, .55, .75))), 0.), 26.);
  vec3 coat = colour * (.62 + .42 * n.z + .3 * n.y) + shine * .5;
  vec3 c = mix(old * (1. - .4 * smoothstep(-.05, 0., wet)), coat, smoothstep(0., .004, wet));
  c = mix(c, map, smoothstep(0., .02, dry)); gl_FragColor = vec4(c, 1.);
}`;
