// The pace graph. Faster is higher. Drag along it and the runner on the map moves with your finger.

import { html, distance } from './html.js';
import { pace, clock, pointAtDistance } from './core/track.js';

const [W, H, TOP, BOTTOM] = [350, 150, 14, 22];

/** Average speed over a stretch around each spot, so the line shows effort and not GPS noise. */
function smoothSpeeds(points, count = 70) {
  const total = points.at(-1).d;
  const half = Math.max(40, total / 40);
  return Array.from({ length: count + 1 }, (_, i) => {
    const d = (total * i) / count;
    const [a, b] = [pointAtDistance(points, Math.max(0, d - half)), pointAtDistance(points, Math.min(total, d + half))];
    return { d, v: b.t > a.t ? (b.d - a.d) / (b.t - a.t) : 0 };
  });
}

export function paceChart(points) {
  const series = smoothSpeeds(points);
  const total = points.at(-1).d;
  const average = total / points.at(-1).t;
  const speeds = series.map((s) => s.v);
  const [low, high] = [Math.min(...speeds, average) * 0.85, Math.max(...speeds, average) * 1.08];
  const x = (d) => (d / total) * W;
  const y = (v) => TOP + (1 - (v - low) / (high - low || 1)) * (H - TOP - BOTTOM);
  const line = series.map((s) => `${x(s.d).toFixed(1)},${y(s.v).toFixed(1)}`).join(' ');
  const best = series.reduce((a, b) => (b.v > a.v ? b : a));
  const bestAt = Math.max(34, Math.min(W - 34, x(best.d)));

  return {
    html: html`
      <div class="chart" id="chart">
        <div class="row"><h2>Pace</h2><p class="small" id="readout"><span class="muted">Average</span> ${pace(average)}</p></div>
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Pace along the run. Average ${pace(average)}, fastest ${pace(best.v)} minutes per kilometre. The splits below list each kilometre.">
          <polygon points="0,${H - BOTTOM} ${line} ${W},${H - BOTTOM}" fill="#B7FF00" fill-opacity=".1"/>
          <line x1="0" x2="${W}" y1="${y(average)}" y2="${y(average)}" stroke="#A4AEA5" stroke-opacity=".5" stroke-dasharray="3 4"/>
          <polyline points="${line}" fill="none" stroke="#B7FF00" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
          <text x="${bestAt}" y="${Math.max(10, y(best.v) - 6)}" text-anchor="middle" class="best">${pace(best.v)}</text>
          <text x="0" y="${H - 4}">Start</text><text x="${W}" y="${H - 4}" text-anchor="end">${distance(total)}</text>
          <g id="cursor" visibility="hidden"><line y1="${TOP}" y2="${H - BOTTOM}" stroke="#F4F7F2" stroke-width="1"/><circle r="6" fill="#B7FF00" stroke="#0E1410" stroke-width="2"/></g>
        </svg>
      </div>`,

    /** Listen for a finger or mouse on the graph. onScrub gets a point on the run, or null when let go. */
    connect(root, onScrub) {
      const svg = root.querySelector('#chart svg');
      const cursor = svg.querySelector('#cursor');
      const readout = root.querySelector('#readout');
      const resting = readout.innerHTML;
      const move = (event) => {
        const box = svg.getBoundingClientRect();
        const d = Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)) * total;
        const at = series[Math.round((d / total) * (series.length - 1))];
        const spot = pointAtDistance(points, d);
        cursor.setAttribute('visibility', 'visible');
        cursor.setAttribute('transform', `translate(${x(d)} 0)`);
        cursor.querySelector('circle').setAttribute('cy', y(at.v));
        readout.textContent = `${pace(at.v)} at ${distance(d)}, ${clock(spot.t)}`;
        onScrub({ ...spot, v: at.v });
      };
      const end = () => { cursor.setAttribute('visibility', 'hidden'); readout.innerHTML = resting; onScrub(null); };
      svg.addEventListener('pointerdown', (e) => { svg.setPointerCapture(e.pointerId); move(e); });
      svg.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) move(e); });
      for (const event of ['pointerup', 'pointerleave', 'pointercancel']) svg.addEventListener(event, end);
    },
  };
}

/** Each kilometre as a row with a bar. Longer bar, faster kilometre. */
export function splitsTable({ splits, metres, seconds }) {
  const done = splits.reduce((a, b) => a + b, 0);
  const rest = metres - splits.length * 1000;
  const rows = splits.map((s, i) => ({ name: `${i + 1}`, speed: 1000 / s }));
  if (rest > 50 && seconds > done) rows.push({ name: (rest / 1000).toFixed(1), speed: rest / (seconds - done) });
  const top = Math.max(...rows.map((r) => r.speed));
  return html`<table class="splits"><caption>Splits</caption><thead><tr><th scope="col">Km</th><th scope="col">Pace</th><th aria-hidden="true"></th></tr></thead>
    <tbody>${rows.map((r) => html`<tr><td>${r.name}</td><td>${pace(r.speed)}</td><td><i style="width:${Math.round((r.speed / top) * 100)}%"></i></td></tr>`)}</tbody></table>`;
}
