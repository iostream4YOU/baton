// Liquid glass. Three things make it feel real:
//   1. refraction: the edge of the glass bends what is behind it, like a lens
//   2. light: a highlight on the rim that moves when you tilt or scroll, and blooms where you touch
//   3. springs: things settle instead of stopping
// CSS does the blur and the rim. This file does the parts CSS cannot.

const SVG = 'http://www.w3.org/2000/svg';
// Only Chromium can bend the background today. Everyone else gets the same glass without the bend.
const canRefract = Boolean(window.chrome) && CSS.supports('backdrop-filter', 'url(#x)') && !matchMedia('(prefers-reduced-transparency: reduce)').matches;

/** A picture that tells the browser how far to shift each pixel: nothing in the middle, a lot near the rim. */
function lensMap(width, height, radius, rim) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Distance to the edge of a rounded rectangle, and which way that edge faces.
      const [px, py] = [x + 0.5 - width / 2, y + 0.5 - height / 2];
      const [qx, qy] = [Math.abs(px) - width / 2 + radius, Math.abs(py) - height / 2 + radius];
      const corner = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
      const inside = radius - corner - Math.min(Math.max(qx, qy), 0);
      const bend = Math.max(0, 1 - inside / rim) ** 2.2;
      const flat = qx > 0 && qy > 0 ? [qx / corner, qy / corner] : qx > qy ? [1, 0] : [0, 1];
      const at = (y * width + x) * 4;
      image.data[at] = 128 - Math.sign(px) * flat[0] * bend * 127;
      image.data[at + 1] = 128 - Math.sign(py) * flat[1] * bend * 127;
      image.data[at + 2] = 128;
      image.data[at + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

let count = 0;
/** Give one element a lens that fits its exact shape, and refit it when the size changes. */
export function refract(element, { strength = 46, rim = 22, blur = 2 } = {}) {
  if (!canRefract) return () => {};
  const id = `lens-${++count}`;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'lens-source');
  document.body.append(svg);
  const fit = () => {
    const [w, h] = [Math.round(element.offsetWidth), Math.round(element.offsetHeight)];
    if (!w || !h) return;
    const radius = Math.min(parseFloat(getComputedStyle(element).borderRadius) || 0, w / 2, h / 2);
    svg.innerHTML = `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
      <feImage href="${lensMap(w, h, radius, rim)}" x="0" y="0" width="${w}" height="${h}" result="map" preserveAspectRatio="none"/>
      <feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" result="soft"/>
      <feDisplacementMap in="soft" in2="map" scale="${strength}" xChannelSelector="R" yChannelSelector="G"/></filter>`;
    element.style.backdropFilter = `url(#${id}) saturate(1.7) brightness(1.12)`;
  };
  const observer = new ResizeObserver(fit);
  observer.observe(element);
  return () => { observer.disconnect(); svg.remove(); };
}

/** Light blooms where you touch, and the rim highlight follows tilt, mouse and scroll. */
export function startLight(root) {
  root.addEventListener('pointerdown', (e) => {
    const target = e.target.closest('button, .btn');
    if (!target) return;
    const box = target.getBoundingClientRect();
    target.style.setProperty('--tx', `${e.clientX - box.left}px`);
    target.style.setProperty('--ty', `${e.clientY - box.top}px`);
  }, { passive: true });

  let [goal, now, frame] = [0, 0, 0];
  const settle = () => {
    now += (goal - now) * 0.12;
    root.style.setProperty('--light', `${(135 + now * 60).toFixed(1)}deg`);
    frame = Math.abs(goal - now) > 0.004 ? requestAnimationFrame(settle) : 0;
  };
  const lean = (value) => { goal = Math.max(-1, Math.min(1, value)); frame ||= requestAnimationFrame(settle); };
  window.addEventListener('deviceorientation', (e) => { if (e.gamma !== null) lean(e.gamma / 35); }, { passive: true });
  window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') lean((e.clientX / innerWidth - 0.5) * 2); }, { passive: true });
  root.addEventListener('scroll', (e) => lean(Math.sin((e.target.scrollTop ?? 0) / 160)), { passive: true, capture: true });
}

/** Moves one number like a weight on a spring. draw gets the value and its speed. */
export class Spring {
  constructor(value, draw, { stiffness = 260, damping = 24 } = {}) {
    Object.assign(this, { value, goal: value, speed: 0, draw, stiffness, damping });
  }

  jump(value) { this.value = value; this.goal = value; this.speed = 0; this.draw(value, 0); }

  to(goal) {
    this.goal = goal;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { this.jump(goal); return; }
    if (this.running) return;
    this.running = true;
    let last = performance.now();
    const step = (now) => {
      let dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      for (; dt > 0; dt -= 0.008) {
        const h = Math.min(dt, 0.008);
        this.speed += ((this.goal - this.value) * this.stiffness - this.speed * this.damping) * h;
        this.value += this.speed * h;
      }
      const resting = Math.abs(this.goal - this.value) < 0.2 && Math.abs(this.speed) < 2;
      if (resting) { this.value = this.goal; this.speed = 0; }
      this.draw(this.value, this.speed);
      this.running = !resting;
      if (this.running) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}
