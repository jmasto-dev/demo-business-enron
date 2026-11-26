import { clamp, lerp, ss, track } from '/core/lib.js';
import {
  W, H, P, drawPaper, applyCam, w2s, pencilStroke, inkLine, dataDot,
  handText, setType, leader, ringPath, drawPencil, valueColor
} from './engine.js';
import { DUR, DATA, VO } from './timeline.js';

const step01 = (a, b, x) => ss((x - a) / (b - a));
const canvas = document.getElementById('c');
const g = canvas.getContext('2d');
window.DUR = DUR;

// Plot box in world coordinates
const PLOT = { x0: 240, x1: 1680, y0: 190, y1: 860 };
const yrToX = (yr) => lerp(PLOT.x0, PLOT.x1, (yr - 1996.0) / 6.0);
const valToY = (v, yMax) => lerp(PLOT.y1, PLOT.y0, v / yMax);

// Camera path {x, y, zoom, roll}
const CAM_KEYS = [
  [0.0,  [240,  710, 2.1,  0.0]],
  [4.5,  [520,  680, 1.45, 0.0]],
  [10.5, [960,  600, 1.15, 0.0]],
  [15.0, [1310, 380, 1.18, -0.015]],
  [19.5, [1420, 420, 1.32, 0.0]],
  [21.2, [1460, 680, 1.38, 0.02]],
  [24.2, [1540, 790, 1.45, 0.0]],
  [26.8, [960,  540, 1.0,  0.0]],
  [30.0, [960,  540, 1.0,  0.0]],
];
const camTrack = track(CAM_KEYS);

// Load voice durations if generated
let voDurs = null;
try {
  const r = await fetch('./voices/dur.json');
  if (r.ok) voDurs = await r.json();
} catch {}

await document.fonts.ready;

window.EV = [
  ...DATA.map(d => ({ t: d.t, type: 'mark', val: d.val, lead: d.lead })),
  { t: 10.5, type: 'note', text: 'innovante' },
  { t: 14.5, type: 'peak', val: 90.56 },
  { t: 19.5, type: 'flip' },
  { t: 21.2, type: 'crash_start' },
  { t: 23.5, type: 'bankrupt' },
];

function drawAxes(yMax, t) {
  const axGrow = step01(1.5, 4.0, t);
  if (axGrow <= 0) return;
  const xEnd = lerp(PLOT.x0, PLOT.x1, axGrow);
  const yTop = lerp(PLOT.y1, PLOT.y0, axGrow);
  inkLine(g, [[PLOT.x0, PLOT.y1], [xEnd, PLOT.y1]], { width: 2.2, color: P.ink });
  inkLine(g, [[PLOT.x0, PLOT.y1], [PLOT.x0, yTop]], { width: 2.2, color: P.ink });

  // Y ticks
  const ticks = yMax > 65 ? [0, 25, 50, 75, 100] : [0, 25, 50];
  for (const v of ticks) {
    const yy = valToY(v, yMax);
    if (yy < yTop - 5) continue;
    inkLine(g, [[PLOT.x0 - 8, yy], [PLOT.x1, yy]], { width: 1, color: v === 0 ? P.ink : P.grid, alpha: v === 0 ? 0.4 : 0.6 });
    setType(g, `$${v}`, PLOT.x0 - 20, yy + 5, { font: 'IBM Plex Mono', size: 20, weight: 600, align: 'right', color: P.inkSoft });
  }
  // X ticks
  for (let yr = 1996; yr <= 2002; yr++) {
    const xx = yrToX(yr);
    if (xx > xEnd + 5) continue;
    inkLine(g, [[xx, PLOT.y1], [xx, PLOT.y1 + 8]], { width: 1.8, color: P.ink });
    setType(g, String(yr), xx, PLOT.y1 + 32, { font: 'IBM Plex Mono', size: 20, weight: 600, align: 'center', color: P.inkSoft });
  }
}

function drawSubtitles(t) {
  let active = null;
  for (const v of VO) {
    const d = voDurs?.[v.id] ?? (v.text.length / 15 + 1.0);
    if (t >= v.t && t <= v.t + d + 0.35) { active = v.text; break; }
  }
  if (!active) return;
  g.save();
  g.fillStyle = 'rgba(246, 243, 236, 0.92)';
  g.fillRect(100, 938, 1720, 108);
  g.strokeStyle = 'rgba(28, 28, 30, 0.25)';
  g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(120, 944); g.lineTo(1800, 944); g.stroke();
  setType(g, active, 120, 992, { font: 'Newsreader', size: 30, weight: 500, align: 'left', color: P.ink });
  g.restore();
}

window.render = (t) => {
  t = clamp(t, 0, DUR);
  const ck = camTrack(t);
  const cam = { x: ck[0], y: ck[1], zoom: ck[2], roll: ck[3] };

  // Dynamic Y-axis rescale from $55 to $100 as stock climbs past $50
  const yMax = lerp(55, 105, step01(11.5, 14.2, t));

  drawPaper(g, cam, { dots: 1, dotStep: 28 });

  g.save();
  applyCam(g, cam);

  // World-space headline above chart
  const headAlpha = clamp(1 - step01(0.5, 2.0, t) * 0.4 + step01(24.5, 26.8, t) * 0.4, 0.25, 1);
  setType(g, 'ENRON CORP. (NYSE: ENE) · 1996–2001', PLOT.x0, 96, { font: 'IBM Plex Mono', size: 20, weight: 600, color: P.inkSoft, alpha: headAlpha });
  setType(g, 'Enron : L’illusion à 90 dollars', PLOT.x0, 148, { font: 'Newsreader', size: 46, weight: 700, color: P.ink, alpha: headAlpha });

  drawAxes(yMax, t);

  // Build visible curve segments up to time t
  let tipX = yrToX(DATA[0].yr), tipY = valToY(DATA[0].val, yMax), activeLead = 'blue', pencilLift = 0.2;
  const pts = DATA.map(d => [yrToX(d.yr), valToY(d.val, yMax)]);

  for (let i = 0; i < DATA.length; i++) {
    const d = DATA[i];
    if (t < d.t) break;
    if (i > 0) {
      const prev = DATA[i - 1];
      const segU = clamp((t - prev.t) / Math.max(0.4, d.t - prev.t), 0, 1);
      const p0 = pts[i - 1], p1 = pts[i];
      const curX = lerp(p0[0], p1[0], segU);
      const curY = lerp(p0[1], p1[1], segU);
      const col = d.lead === 'red' ? P.red : P.blue;
      pencilStroke(g, [p0, [curX, curY]], { color: col, width: 4.5, seed: 10 + i });
      tipX = curX; tipY = curY; activeLead = d.lead;
      pencilLift = segU < 1 ? 0.05 : 0.35;
    }
    if (t >= d.t) {
      const dotCol = d.lead === 'red' ? P.red : valueColor(d.val / 100, { center: 0.35, half: 0.5 });
      const pop = 1 + 0.35 * Math.sin(clamp((t - d.t) / 0.25, 0, 1) * Math.PI);
      dataDot(g, pts[i][0], pts[i][1], (d.id === 'p4' || d.id === 'p7' ? 10 : 7) * pop, dotCol, { ring: true });
    }
  }

  // Handwritten pinned annotations (Caveat)
  const note1 = step01(10.8, 12.2, t);
  if (note1 > 0) {
    const [px, py] = pts[3];
    leader(g, [px - 180, py - 85], [px - 10, py - 10], { color: P.blue, progress: note1, seed: 21 });
    handText(g, '« Société la plus innovante »', px - 360, py - 95, { size: 32, color: P.blue, progress: note1, seed: 22 });
  }

  const notePeak = step01(14.6, 16.0, t);
  if (notePeak > 0) {
    const [px, py] = pts[4];
    pencilStroke(g, ringPath(px, py, 24, 5), { color: P.red, width: 2.5, progress: notePeak });
    handText(g, '$90,56 (août 2000)', px - 220, py - 32, { size: 34, weight: 700, color: P.red, progress: notePeak, seed: 25 });
  }

  const noteCrash = step01(23.6, 25.2, t);
  if (noteCrash > 0) {
    const [px, py] = pts[7];
    pencilStroke(g, ringPath(px, py, 22, 9), { color: P.red, width: 3.0, progress: noteCrash });
    handText(g, 'Faillite : $0,26', px - 220, py - 38, { size: 36, weight: 700, color: P.red, progress: noteCrash, seed: 29 });
    handText(g, '2 déc. 2001', px - 180, py - 6, { size: 26, color: P.inkSoft, progress: noteCrash, seed: 30 });
  }

  g.restore();

  // Pencil performer in screen space (exits smoothly at t = 25.8..27.6)
  const exitU = step01(25.8, 27.6, t);
  if (exitU < 1) {
    const scr = w2s(cam, tipX, tipY);
    drawPencil(g, {
      tip: [scr[0] + exitU * 380, scr[1] - exitU * 220],
      lift: pencilLift + exitU * 2.5,
      flip: step01(14.0, 14.4, t),
      ang: 0.62,
      alpha: 1 - exitU,
    });
  }

  // Bottom figure caption / subtitles
  drawSubtitles(t);
};

window.TEXTS = (t) => {
  const out = [];
  if (t >= 11.2 && t <= 14.2) out.push({ id: 'n1', text: 'Société la plus innovante', x0: 400, y0: 200, x1: 900, y1: 300 });
  if (t >= 15.0 && t <= 19.0) out.push({ id: 'n2', text: '$90,56', x0: 900, y0: 150, x1: 1300, y1: 250 });
  if (t >= 24.0 && t <= 29.5) out.push({ id: 'n3', text: 'Faillite : $0,26', x0: 1100, y0: 700, x1: 1600, y1: 820 });
  return out;
};

window.READY = true;
