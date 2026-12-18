// The outfits on a lazy Susan. The figures stand round a disc that turns by itself.
// Swipe spins it and lets it run on, a tap or the arrow keys bring a figure to the front. The look is in site.css (.outfits.turn).
// Without this file the row scrolls sideways. With reduced motion the disc only moves when asked to.

const ul = document.querySelector('.outfits');
if (ul) {
  const items = [...ul.children], n = items.length, step = Math.PI * 2 / n, first = Math.max(0, items.findIndex((li) => li.classList.contains('latest')));
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const IDLE = .16, REST = 3.5, DRAG = 1.9; // rad/s by itself, seconds at rest after a touch, how fast a spin dies
  let shown = false, radius = 1, tilt = '24deg', frame = 0, last = 0;
  let turn = -first * step, speed = IDLE, way = 1, goal = null, rest = 0, held = null;

  function measure() { const css = getComputedStyle(ul, '::before'); radius = parseFloat(css.width) / 2.62; tilt = getComputedStyle(ul).getPropertyValue('--tilt').trim() || tilt; draw(); }
  function draw() {
    ul.style.setProperty('--turn', -turn + 'rad');
    items.forEach((li, i) => {
      const a = i * step + turn, c = Math.cos(a), off = Math.abs(Math.atan2(Math.sin(a), c)) / step;
      li.style.transform = `translateX(-50%) rotateX(-${tilt}) translate3d(${(Math.sin(a) * radius).toFixed(2)}px,0,${(c * radius).toFixed(2)}px) rotateX(${tilt})`;
      li.style.zIndex = 10 + Math.round((c + 1) * 50);
      li.style.setProperty('--lit', ((c + 1) / 2).toFixed(3));
      li.style.setProperty('--near', Math.max(0, Math.min(1, 2 - off * 4)).toFixed(3)); // only the front one shows its name
    });
  }
  const nearest = (t) => Math.round(t / step) * step;
  function go(t) { goal = t; speed = 0; if (still.matches) { turn = goal; goal = null; draw(); } else wake(); }

  function tick(now) {
    frame = 0; if (!shown || document.hidden) { last = 0; return; }
    const dt = Math.min(.05, last ? (now - last) / 1000 : .016); last = now;
    if (!held) {
      if (goal !== null) { turn += (goal - turn) * (1 - Math.exp(-dt * 6)); if (Math.abs(goal - turn) < .002) { turn = goal; goal = null; rest = REST; } }
      else if (rest > 0) { speed = 0; rest -= dt; }
      else if (Math.abs(speed) > IDLE * 1.5) { speed *= Math.exp(-dt * DRAG); turn += speed * dt; if (Math.abs(speed) <= IDLE * 1.5) goal = nearest(turn + speed * .6); }
      else if (!still.matches && !ul.matches(':focus-visible')) { speed += (IDLE * way - speed) * (1 - Math.exp(-dt * 2)); turn += speed * dt; }
      draw();
    }
    if (!still.matches || goal !== null) wake(); else last = 0;
  }
  function wake() { if (!frame) frame = requestAnimationFrame(tick); }

  ul.addEventListener('pointerdown', (e) => { if (held || e.button) return; held = { id: e.pointerId, x: e.clientX, from: turn, at: e.timeStamp, px: e.clientX, v: 0, far: 0 }; goal = null; });
  ul.addEventListener('pointermove', (e) => {
    if (!held || e.pointerId !== held.id) return;
    const dx = e.clientX - held.x, dt = Math.max(1, e.timeStamp - held.at) / 1000;
    held.far = Math.max(held.far, Math.abs(dx)); if (held.far < 6) return;
    if (!ul.hasPointerCapture(held.id)) ul.setPointerCapture(held.id);
    held.v += ((e.clientX - held.px) / radius / dt - held.v) * .5; held.px = e.clientX; held.at = e.timeStamp;
    turn = held.from + dx / radius / 1.3; draw(); // the front edge follows the finger
  });
  // the figure whose middle is nearest: wings and hats overlap their neighbours, so the element under the finger is often the wrong one
  function tapped(e) {
    const far = items.map((li) => { const r = li.getBoundingClientRect(); return Math.hypot(r.left + r.width / 2 - e.clientX, r.top + r.height / 2 - e.clientY); });
    return far.indexOf(Math.min(...far));
  }
  function release(e) {
    if (!held || e.pointerId !== held.id) return;
    const h = held; held = null;
    if (e.type === 'pointerup' && h.far < 6) { const a = tapped(e) * step + turn; go(turn - Math.atan2(Math.sin(a), Math.cos(a))); return; }
    speed = e.timeStamp - h.at > 90 ? 0 : Math.max(-9, Math.min(9, h.v)); if (Math.abs(speed) > .3) way = Math.sign(speed);
    if (still.matches || Math.abs(speed) <= IDLE * 1.5) go(nearest(turn)); else wake();
  }
  ul.addEventListener('pointerup', release); ul.addEventListener('pointercancel', release);
  ul.addEventListener('keydown', (e) => { const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (!d) return; e.preventDefault(); go(nearest(goal ?? turn) + d * step); });

  still.addEventListener('change', () => { goal = null; if (still.matches) turn = nearest(turn); draw(); wake(); });
  addEventListener('resize', measure);
  document.addEventListener('visibilitychange', wake);
  new IntersectionObserver(([e]) => { shown = e.isIntersecting; wake(); }).observe(ul);
  ul.classList.add('turn'); measure();
}
