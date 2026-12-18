// The Parkour board: the paint behind its title, the entrance of the plates, and the plate that is a mimic.
// Without this script the board is complete and still; with reduced motion the paint is drawn once and nothing else moves.
const board = document.querySelector('.board'), still = matchMedia('(prefers-reduced-motion: reduce)');
const rows = [...board.querySelectorAll('li')], mimic = board.querySelector('.mimic'), prey = mimic?.previousElementSibling;
rows.forEach((li, i) => li.style.setProperty('--i', i));

/* ---- paint: the colour splotch of the game's HUD (M_UI_HUD_Splotch), with the numbers it has in a match ---- */
const VS = `#version 300 es
void main() { gl_Position = vec4(vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0, 0.0, 1.0); }`;
const FS = `#version 300 es
precision highp float;
precision highp int;
out vec4 fragColor;

uniform vec2 uCanvas;
uniform vec2 uPx;
uniform float uT;
const float uWobbleSpeed = 1.37;
const float uWobbleAmount = 0.23;
const float uWobbleDrift = 0.72;
const float uRadius = 0.71;
const float uSeed = 0.37;
const float uWarp = 0.22;
const float uWarpScale = 3.0;
const float uArmCount = 9.0;
const float uArmLength = 0.23;
const float uArmWidth = 0.11;
const float uArmPulse = 0.35;
const float uDropletCount = 2.0;
uniform float uFlood;
const float uSoftness = 0.012;
const float uFrontSoftness = 0.01;
const float uFrontRimPx = 2.5;
const float uFrontRimBoost = 1.25;
const float uMottle = 0.16;
const float uPaintSat = 0.95;
const float uPaintValue = 0.85;
uniform vec3 uColour;

float H(ivec2 I)
{
  uvec2 V = uvec2(I) * 1664525u + 1013904223u;
  V.x += V.y * 1664525u;
  V.y += V.x * 1664525u;
  V ^= V >> 16u;
  V.x += V.y * 1664525u;
  V.y += V.x * 1664525u;
  V ^= V >> 16u;
  return float(V.x >> 8u) * (1.0 / 16777216.0);
}

float N(vec2 P)
{
  vec2 F0 = floor(P);
  ivec2 I = ivec2(F0);
  vec2 F = P - F0;
  F = F * F * F * (F * (F * 6.0 - 15.0) + 10.0);
  float A = H(I), B = H(I + ivec2(1, 0)), C = H(I + ivec2(0, 1)), D = H(I + ivec2(1, 1));
  return mix(mix(A, B, F.x), mix(C, D, F.x), F.y);
}

float SMin(float A, float B, float K)
{
  float T = clamp(0.5 + 0.5 * (B - A) / K, 0.0, 1.0);
  return mix(B, A, T) - K * T * (1.0 - T);
}

// Outline radius of the body for one direction (p space). Pure: every knob is an argument.
float Rim(float th, float t, vec4 amp, vec2 drift, float Radius, float Seed, float Warp, float WarpScale, vec2 sd)
{
  vec2 ring = vec2(cos(th), sin(th));
  float rag = (N(ring * WarpScale + sd + drift) - 0.5)
            + 0.35 * (N(ring * WarpScale * 3.1 + sd + 7.3 + drift) - 0.5);
  return Radius * (1.0
      + 0.070 * amp.x * sin(3.0 * th + Seed * 2.1 + 0.6 * t)
      + 0.045 * amp.y * sin(5.0 * th + 1.3 + Seed * 3.7 - 0.9 * t)
      + 0.030 * amp.z * sin(9.0 * th + 0.4 + Seed * 5.3 + 1.3 * t)
      + 0.018 * amp.w * sin(15.0 * th + 2.2 + Seed * 7.9 - 1.7 * t)
      + Warp * rag) / (1.163 + 0.675 * Warp);
}

// One splat arm: a tapered capsule (radius r1 at Base, r2 at the tip, length h along Dir) ending in a round blob of
// radius bR, the blob joined to the capsule by SMin with radius K (K tiny = no blob, plain tip).
float ArmD(vec2 q, vec2 Base, vec2 Dir, float h, float r1, float r2, float bR, float K)
{
  vec2 v = q - Base;
  vec2 lp = vec2(abs(dot(v, vec2(-Dir.y, Dir.x))), dot(v, Dir));
  float b = min((r1 - r2) / h, 0.95);
  float a = sqrt(1.0 - b * b);
  float k = dot(lp, vec2(-b, a));
  float cap;
  if (k < 0.0)
    cap = length(lp) - r1;
  else if (k > a * h)
    cap = length(lp - vec2(0.0, h)) - r2;
  else
    cap = dot(lp, vec2(a, b)) - r1;
  float blob = length(lp - vec2(0.0, h)) - bR;
  return SMin(cap, blob, K);
}

vec3 ToHSV(vec3 C)
{
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 P = mix(vec4(C.bg, K.wz), vec4(C.gb, K.xy), step(C.b, C.g));
  vec4 Q = mix(vec4(P.xyw, C.r), vec4(C.r, P.yzx), step(P.x, C.r));
  float D = Q.x - min(Q.w, Q.y);
  return vec3(abs(Q.z + (Q.w - Q.y) / (6.0 * D + 1e-5)), D / (Q.x + 1e-5), Q.x);
}

vec3 ToRGB(vec3 C)
{
  vec3 P = abs(fract(C.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
  return C.z * mix(vec3(1.0), clamp(P - 1.0, 0.0, 1.0), C.y);
}

vec3 Paint(vec3 Lin, float Nz, float Sat, float Val, float Mot)
{
  vec3 Hsv = ToHSV(pow(max(Lin, 0.0), vec3(1.0 / 2.2)));
  Hsv.y *= Sat;
  Hsv.z *= Val;
  Hsv.z = clamp(Hsv.z * (1.0 + Mot * (Nz - 0.5) * 2.0), 0.0, 1.0);
  return pow(ToRGB(Hsv), vec3(2.2));
}

vec4 splotch(vec2 uv)
{
  vec2 p = (uv - 0.5) * 2.0;
  float asp = uPx.x / max(uPx.y, 1.0);
  vec2 q = p * vec2(asp, 1.0);
  vec2 sd = uSeed * vec2(17.0, 31.7);
  float th = atan(p.y, p.x);

  // Motion: t is the scaled clock; each harmonic amplitude breathes with its own phase.
  float t = uT * uWobbleSpeed;
  vec4 amp = 1.0 + uWobbleAmount * sin(0.37 * t + vec4(0.0, 1.0, 2.0, 3.0));
  vec2 drift = uWobbleDrift * vec2(cos(0.23 * t), sin(0.31 * t));

  float r = Rim(th, t, amp, drift, uRadius, uSeed, uWarp, uWarpScale, sd);
  float d = length(p) - r;

  // Splat arms: hashed angles round the whole circle (stratified and jittered, never a regular star). q is the
  // pixel-round plane, so each arm runs along the radial line (cos * asp, sin) from the rim point.
  int si = int(floor(uSeed * 977.0));
  float ArmRun = smoothstep(0.35, 1.0, uFlood);
  float dF = d;
  float dN = d;
  int nArm = int(uArmCount);
  float armF = max(uArmCount, 1.0);
  float arm0 = 6.2831853 * H(ivec2(si, 91));
  float m = 0.03;
  for (int i = 0; i < 14; i++)
  {
    if (i >= nArm) break;
    float fi = float(i);
    float ang = arm0 + 6.2831853 * (fi + 0.5 + 0.9 * (H(ivec2(i, si)) - 0.5)) / armF
              + 0.12 * uWobbleAmount * sin(0.8 * t + 6.2831853 * H(ivec2(si, i + 40)));
    vec2 qr = Rim(ang, t, amp, drift, uRadius, uSeed, uWarp, uWarpScale, sd) * vec2(cos(ang) * asp, sin(ang));
    float rimD = length(qr);
    vec2 dir = qr / max(rimD, 1e-4);

    // Length breathes: sin(k * t + phase), k and phase hashed per arm.
    float pulse = max(1.0 + 0.5 * uArmPulse * sin((1.3 + 1.7 * H(ivec2(si, i + 20))) * t + 6.2831853 * H(ivec2(si, i + 60))), 0.2);
    float len = uArmLength * (0.4 + 0.6 * H(ivec2(si, i + 3))) * pulse;
    float r1 = uArmWidth * (0.8 + 0.5 * H(ivec2(i + 7, si)));
    float r2 = 0.3 * uArmWidth;
    float blobOn = step(0.3, H(ivec2(si, i + 80)));
    float bR = mix(r2, uArmWidth * (0.6 + 0.5 * H(ivec2(i + 11, si))), blobOn);
    float K = mix(1e-4, 0.9 * uArmWidth, blobOn);
    float inset = 1.2 * uArmWidth;

    // The tip and its blob stay inside the quad, like the drip bottom did.
    vec2 ad = abs(dir);
    float tmax = min((asp - m) / max(ad.x, 1e-4), (1.0 - m) / max(ad.y, 1e-4));
    float tip = min(rimD + len, tmax - bR);
    float h = max(tip - (rimD - inset), 0.6 * inset);
    float hN = mix(0.6 * inset, h, ArmRun);
    vec2 base = qr - dir * inset;

    float kn = 1.6 * uArmWidth;
    dF = SMin(dF, ArmD(q, base, dir, h, r1, r2, bR, K), kn);
    dN = SMin(dN, ArmD(q, base, dir, hN, r1, r2, bR * mix(0.4, 1.0, ArmRun), K), kn);

    // Detached droplets: spread over the arms, each beyond an arm tip, drifting a little.
    float dropNow = step(floor(fi * uDropletCount / armF) + 0.5, floor((fi + 1.0) * uDropletCount / armF));
    if (dropNow > 0.5)
    {
      float dr = uArmWidth * (0.35 + 0.4 * H(ivec2(i + 17, si)));
      float gap = uArmWidth * (2.2 + 2.0 * H(ivec2(si, i + 100)));
      vec2 nrm = vec2(-dir.y, dir.x);
      vec2 dc = base + dir * (h + gap) + nrm * (uArmWidth * 1.2 * (H(ivec2(i + 23, si)) - 0.5))
              + 0.025 * vec2(sin(0.9 * t + fi * 2.3), cos(1.1 * t + fi * 1.7));
      dc = clamp(dc, vec2(-asp + m + dr, -1.0 + m + dr), vec2(asp - m - dr, 1.0 - m - dr));
      dF = min(dF, length(q - dc) - dr);
      dN = min(dN, length(q - dc) - dr * ArmRun);
    }
  }

  float a = clamp(0.5 - dF / max(max(fwidth(dF), 1e-4), uSoftness), 0.0, 1.0);
  float aNew = clamp(0.5 - dN / max(max(fwidth(dN), 1e-4), uSoftness), 0.0, 1.0);
  float n = 0.6 * N(q * 2.2 + sd * 0.3) + 0.4 * N(q * 4.5 + sd * 0.7);

  // Flood front and wet rim
  float FloodReach = 1.2;
  float pxP = 2.0 / max(uPx.y, 1.0);
  float fd = length(p) - uFlood * FloodReach;
  float FloodMask = 1.0 - smoothstep(-uFrontSoftness, uFrontSoftness, fd);
  float rimW = uFrontRimPx * pxP;
  float rim = FloodMask * smoothstep(-rimW - pxP, -rimW, fd);
  vec3 newC = Paint(uColour, n, uPaintSat, uPaintValue, uMottle);
  newC = mix(newC, clamp(newC * uFrontRimBoost, 0.0, 1.0), rim);
  float newShare = FloodMask * clamp(aNew / max(a, 1e-4), 0.0, 1.0);

  return vec4(newC, a * newShare);
}

void main() {
  vec4 s = splotch(vec2(gl_FragCoord.x / uCanvas.x, 1.0 - gl_FragCoord.y / uCanvas.y));
  fragColor = vec4(pow(s.rgb, vec3(1.0 / 2.2)) * s.a, s.a);
}`;
function paint() {
  const c = document.createElement('canvas'), gl = c.getContext('webgl2', { alpha: true, antialias: false }); if (!gl) return null;
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  gl.useProgram(p); const u = n => gl.getUniformLocation(p, n), at = { canvas: u('uCanvas'), px: u('uPx'), t: u('uT'), flood: u('uFlood') };
  gl.uniform3f(u('uColour'), .86, .012, .03);
  const h = board.querySelector('h4'); h.append(c); c.addEventListener('webglcontextlost', () => c.remove());
  return (t, flood) => {
    const w = h.clientWidth, k = h.clientHeight, d = Math.min(devicePixelRatio || 1, 2), W = Math.round(w * d), H = Math.round(k * d); if (!W) return;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; gl.viewport(0, 0, W, H); }
    gl.uniform2f(at.canvas, W, H); gl.uniform2f(at.px, w, k); gl.uniform1f(at.t, t); gl.uniform1f(at.flood, flood); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
const draw = paint();

/* ---- the bite ---- */
let biting = false;
const maw = document.createElement('div'); maw.className = 'maw'; maw.ariaHidden = 'true';
if (mimic) { maw.innerHTML = '<div class="throat"><i class="tongue"></i></div><div class="half"></div><div class="half"></div>'; for (const h of maw.querySelectorAll('.half')) h.append(mimic.querySelector('.plate').cloneNode(true)); mimic.append(maw); }
const go = (el, frames, duration, o = {}) => el.animate(frames, { duration, easing: 'ease-in-out', ...o }).finished;
async function bite() {
  if (biting || still.matches) return; biting = true;
  const plate = mimic.querySelector('.plate'), [up, low] = maw.querySelectorAll('.half'), throat = maw.querySelector('.throat'), runner = prey.querySelector('.who'), face = runner.firstElementChild, own = mimic.querySelector('.who');
  const reach = mimic.offsetTop - prey.offsetTop; // as far as the mouth, where it disappears
  // the tell: it cannot keep perfectly still
  await go(plate, [0, -1, 1, -1.4, 1.2, -.6, 0].map(a => ({ transform: `rotate(${a * .7}deg) translateX(${a * 1.5}px)` })), 620);
  mimic.classList.add('biting');
  const open = [{ transform: 'none' }, { transform: 'rotate(-8.5deg)' }], drop = [{ transform: 'none' }, { transform: 'rotate(1.5deg)' }], deep = [{ transform: 'scaleY(.1)' }, { transform: 'none' }];
  const hold = { duration: 240, fill: 'forwards', easing: 'cubic-bezier(.2, 1.6, .4, 1)' };
  const a = [up.animate(open, hold), low.animate(drop, hold), throat.animate(deep, hold), own.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 80, fill: 'forwards' })];
  go(face, [{ transform: 'none' }, { transform: 'translateY(-17%) scaleY(1.05)' }, { transform: 'translateY(-9%)' }], 260, { fill: 'forwards', composite: 'add' });
  await a[0].finished; await new Promise(r => setTimeout(r, 190));
  // in it goes: out of its own frame, so that the mouth takes it and not the plate
  runner.style.overflow = 'visible'; runner.style.clipPath = 'inset(-60% -20% 0)';
  const gone = runner.animate([{ transform: 'none' }, { transform: `translateY(${reach * .5}px) scale(.8)`, opacity: 1, offset: .8 }, { transform: `translateY(${reach * .6}px) scale(.6)`, opacity: 0 }], { duration: 190, easing: 'ease-in', fill: 'forwards' });
  await gone.finished; a.slice(0, 3).forEach(x => { x.effect.updateTiming({ duration: 110, easing: 'ease-in' }); x.reverse(); }); await a[0].finished;
  mimic.classList.remove('biting'); a.forEach(x => x.cancel());
  await go(plate, [{ transform: 'none' }, { transform: 'scale(1.05, 1.22)' }, { transform: 'scale(.98, .92)' }, { transform: 'scale(1.03, 1.1)' }, { transform: 'none' }], 620);
  await new Promise(r => setTimeout(r, 1500)); // and nobody sits out: the runner is back
  for (const e of [runner, face]) e.getAnimations().forEach(x => x.cancel()); runner.style.overflow = runner.style.clipPath = '';
  await go(face, [{ transform: 'translateY(60%)' }, { transform: 'none' }], 420, { easing: 'cubic-bezier(.2, 1.7, .4, 1)', composite: 'add' }); biting = false;
}

/* ---- in view: paint moves, plates have come in, the mimic bites now and then ---- */
let seen = false, shown = false, from = 0, next = 0, frame = 0;
const BITE = 9000;
function tick(now) {
  frame = 0; if (!shown || still.matches) return;
  draw?.(now / 1000, Math.min(1, ((now - from) / 520)) ** .6);
  if (mimic && now > next) { next = now + BITE; bite(); }
  frame = requestAnimationFrame(tick);
}
const rest = () => draw?.(0, 1);
const wake = () => { if (still.matches) { board.classList.remove('wait', 'in'); rest(); } else if (shown && !frame) { next = Math.max(next, performance.now() + 2500); frame = requestAnimationFrame(tick); } };
if (!still.matches) board.classList.add('wait');
new IntersectionObserver(([e]) => {
  shown = e.isIntersecting;
  if (shown && !seen && !still.matches) { if (e.intersectionRatio < .2) { shown = false; return; } seen = true; from = performance.now(); next = from + 5500; board.classList.replace('wait', 'in'); }
  wake();
}, { threshold: [0, .2] }).observe(board);
new ResizeObserver(() => { if (still.matches) rest(); }).observe(board);
still.addEventListener('change', wake);
mimic?.addEventListener('click', bite);
for (const li of rows) if (li !== mimic) li.addEventListener('click', () => { if (!still.matches && !(biting && li === prey)) go(li.querySelector('.who img'), [{ transform: 'none' }, { transform: 'translateY(-9%) scaleY(1.04)' }, { transform: 'scaleY(.97)' }, { transform: 'none' }], 380, { composite: 'add' }); });
