'use strict';
/* กระดาษคำตอบแบบฝน: ผังกระดาษ (หน่วย มม.) การวาด PDF และตัวอ่านจากรูปถ่าย  ใช้ผังเดียวกันทั้งตอนพิมพ์และตอนอ่าน */
const LETTERS = ['ก', 'ข', 'ค', 'ง', 'จ'];
const PITCH = 4, TOP = 30.6, COLW = 30.5, LEFT = 6.6;

/* ---------- ผังกระดาษ ---------- */
/* cfg: {n จำนวนข้อ, ch ตัวเลือก 2-5, digits หลักเลขที่ 1-5, up แผ่นต่อ A4 (8|4)} */
function maxN(up) { return up === 4 ? 50 : 20; }
function layout(cfg) {
  const big = cfg.up === 4 && cfg.n > 20, C = big ? 3 : 2;
  /* แถวของจุดดำห่างไม่เท่ากัน กระดาษกลับหัวจึงไม่มีทางเข้ากันพอดี */
  const rows = big ? [0, 3, 7, 11, 16, 22, 24] : [0, 3, 6, 10, 13, 17];
  const W = big ? 105 : 74.25, H = big ? 148.5 : 105, dx = cfg.ch < 5 ? 5.2 : 4.4;
  const y = r => TOP + r * PITCH;
  const L = { W: W, H: H, r: 1.65, dx: dx, big: big, cols: [], marks: [], id: [], q: [], heads: [] };
  for (let c = 0; c <= C; c++) {
    const x = LEFT + c * COLW, m = rows.map(r => ({ x: x, y: y(r), s: 2 }));
    if (c === 0 || c === C) m.unshift({ x: x, y: 6.6, s: 3.2 });
    L.cols.push(x); L.marks.push(m);
  }
  const mid = c => LEFT + c * COLW + 17.4;
  for (let d = 0; d < cfg.digits; d++) {
    const x = mid(0) + (d - (cfg.digits - 1) / 2) * 4.4;
    L.id.push(Array.from({ length: 10 }, (_, k) => ({ x: x, y: y(2 + k) })));
  }
  const slots = [];
  for (let c = 0; c < C; c++) for (let r = c ? 0 : 12; r + 5 < rows[rows.length - 1] + 1; r += 6) slots.push([c, r]);
  for (let i = 0; i < cfg.n; i++) {
    const s = slots[Math.floor(i / 5)], x0 = mid(s[0]) - (cfg.ch - 1) / 2 * dx;
    const row = r => Array.from({ length: cfg.ch }, (_, k) => ({ x: x0 + k * dx, y: y(r) }));
    if (i % 5 === 0) L.heads.push(row(s[1]));
    L.q.push(row(s[1] + 1 + i % 5));
  }
  return L;
}

/* ---------- วาดกระดาษหนึ่งแผ่น ---------- */
/* head: {title, logo, subject, name, room, no, date, score, subjectText, roomText}  k = พิกเซลต่อ มม. */
function drawSheet(g, cfg, head, ox, oy, k, logo) {
  const L = layout(cfg), X = v => ox + v * k, Y = v => oy + v * k, R = L.W - 5;
  g.fillStyle = '#000'; g.textBaseline = 'alphabetic';
  const text = (x, y, t, z, al, bold, max) => {
    g.textAlign = al || 'left'; g.fillStyle = '#000';
    do { g.font = (bold ? '700 ' : '400 ') + z * k + 'px Sheet, sans-serif'; z *= .95; } while (max && g.measureText(t).width > max * k && z > 1.4);
    g.fillText(t, X(x), Y(y)); return g.measureText(t).width / k;
  };
  const dots = (a, b, y) => { if (b - a < 2) return; g.save(); g.strokeStyle = '#555'; g.lineWidth = .18 * k; g.setLineDash([.25 * k, .55 * k]); g.beginPath(); g.moveTo(X(a), Y(y)); g.lineTo(X(b), Y(y)); g.stroke(); g.restore(); };
  L.marks.forEach(c => c.forEach(m => g.fillRect(X(m.x - m.s / 2), Y(m.y - m.s / 2), m.s * k, m.s * k)));
  let hx = 10;
  if (head.logo && logo) {
    const f = Math.min(9.5 / logo.width, 11.6 / logo.height), w = logo.width * f, h = logo.height * f;
    g.drawImage(logo, X(9.4 + (9.5 - w) / 2), Y(4.6 + (11.6 - h) / 2), w * k, h * k); hx = 20.5;
  }
  const field = (label, x, end, y, val) => { const w = text(x, y, label, 2.7); dots(x + w + 1, end, y + .5); if (val) text(x + w + 2, y, val, 2.7, 'left', false, end - x - w - 3); };
  if (head.title) text(hx, 8.7, head.title, 3.6, 'left', true, L.W - 9.5 - hx);
  if (head.subject) field('วิชา', hx, R, 14.6, head.subjectText);
  if (head.name) field('ชื่อ-สกุล', 5.4, R, 20.6);
  const F = [['room', 'ชั้น', 1.2, head.roomText], ['no', 'เลขที่', .95], ['date', 'วันที่', 1.35], ['score', 'คะแนน', 1.2]].filter(f => head[f[0]]);
  let x = 5.4; const tot = F.reduce((s, f) => s + f[2], 0);
  F.forEach(f => { const w = (R - 5.4) * f[2] / tot; field(f[1], x, x + w - 1.2, 26.6, f[3]); x += w; });
  g.strokeStyle = '#222'; g.lineWidth = .2 * k;
  const bub = b => { g.beginPath(); g.arc(X(b.x), Y(b.y), L.r * k, 0, 7); g.stroke(); };
  const cx = LEFT + 17.4;
  text(cx, TOP + 1, 'เลขที่', 2.6, 'center');
  L.id.forEach(c => { g.strokeRect(X(c[0].x - 2.2), Y(TOP + PITCH - 1.95), 4.4 * k, 3.7 * k); c.forEach(bub); });
  L.id[0].forEach((b, i) => text(b.x - 2.8, b.y + .85, String(i), 2.4, 'right'));
  L.heads.forEach(h => h.forEach((b, i) => text(b.x, b.y + 1.05, LETTERS[i], 2.5, 'center')));
  L.q.forEach((row, i) => { text(row[0].x - 2.6, row[0].y + .9, String(i + 1), 2.5, 'right'); row.forEach(bub); });
}
/* หน้า A4 ทั้งหน้า พร้อมเส้นตัด */
function drawPage(cv, cfg, head, logo, dpi) {
  const L = layout(cfg), land = cfg.up === 8, pw = land ? 297 : 210, ph = land ? 210 : 297, k = dpi / 25.4;
  cv.width = Math.round(pw * k); cv.height = Math.round(ph * k);
  const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
  const nx = land ? 4 : 2, sw = pw / nx, sh = ph / 2, f = Math.min(sw / L.W, sh / L.H);
  for (let r = 0; r < 2; r++) for (let c = 0; c < nx; c++) drawSheet(g, cfg, head, c * sw * k, r * sh * k, f * k, logo);
  g.strokeStyle = '#999'; g.lineWidth = .2 * k; g.setLineDash([2 * k, 2 * k]); g.beginPath();
  for (let c = 1; c < nx; c++) { g.moveTo(c * sw * k, 0); g.lineTo(c * sw * k, cv.height); }
  g.moveTo(0, sh * k); g.lineTo(cv.width, sh * k); g.stroke(); g.setLineDash([]);
  return { w: pw, h: ph };
}
/* PDF หนึ่งหน้าจากภาพ JPEG */
function pdfFromJpeg(jpg, iw, ih, wmm, hmm) {
  const enc = new TextEncoder(), parts = [], off = []; let len = 0;
  const add = b => { if (typeof b === 'string') b = enc.encode(b); parts.push(b); len += b.length; };
  const obj = (n, s) => { off[n] = len; add(n + ' 0 obj\n' + s); };
  const w = (wmm * 72 / 25.4).toFixed(2), h = (hmm * 72 / 25.4).toFixed(2), draw = 'q ' + w + ' 0 0 ' + h + ' 0 0 cm /I Do Q';
  add('%PDF-1.4\n');
  obj(1, '<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</PrintScaling/None>>>>\nendobj\n');
  obj(2, '<</Type/Pages/Kids[3 0 R]/Count 1>>\nendobj\n');
  obj(3, '<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + w + ' ' + h + ']/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>\nendobj\n');
  obj(4, '<</Type/XObject/Subtype/Image/Width ' + iw + '/Height ' + ih + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + jpg.length + '>>\nstream\n');
  add(jpg); add('\nendstream\nendobj\n');
  obj(5, '<</Length ' + draw.length + '>>\nstream\n' + draw + '\nendstream\nendobj\n');
  const x = len;
  add('xref\n0 6\n0000000000 65535 f \n' + [1, 2, 3, 4, 5].map(n => String(off[n]).padStart(10, '0') + ' 00000 n \n').join(''));
  add('trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n' + x + '\n%%EOF\n');
  const out = new Uint8Array(len); let p = 0; parts.forEach(b => { out.set(b, p); p += b.length; });
  return out;
}

/* ---------- คณิตศาสตร์ ---------- */
function solve(A, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    if (Math.abs(A[p][i]) < 1e-12) return null;
    [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; if (f) { for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; } }
  }
  for (let i = n - 1; i >= 0; i--) { for (let c = i + 1; c < n; c++) b[i] -= A[i][c] * b[c]; b[i] /= A[i][i]; }
  return b;
}
/* โฮโมกราฟีแบบกำลังสองน้อยสุด: มม. -> พิกเซล (ปรับสเกลให้ตัวเลขนิ่ง) */
function homography(src, dst) {
  const S = 100, D = 1000, A = Array.from({ length: 8 }, () => new Array(8).fill(0)), b = new Array(8).fill(0);
  const row = (v, t) => { for (let i = 0; i < 8; i++) { if (!v[i]) continue; for (let j = 0; j < 8; j++) A[i][j] += v[i] * v[j]; b[i] += v[i] * t; } };
  src.forEach((s, i) => { const x = s[0] / S, y = s[1] / S, u = dst[i][0] / D, v = dst[i][1] / D; row([x, y, 1, 0, 0, 0, -u * x, -u * y], u); row([0, 0, 0, x, y, 1, -v * x, -v * y], v); });
  const h = solve(A, b); if (!h) return null;
  return [h[0] * D / S, h[1] * D / S, h[2] * D, h[3] * D / S, h[4] * D / S, h[5] * D, h[6] / S, h[7] / S];
}
const proj = (h, x, y) => { const w = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };

/* ---------- ปรับแสงให้กระดาษเป็นสีขาว ---------- */
function normalise(d, w, h) {
  const g = new Float32Array(w * h);
  for (let i = 0, p = 0; i < g.length; i++, p += 4) g[i] = d[p] * .299 + d[p + 1] * .587 + d[p + 2] * .114;
  const f = 8, W = Math.ceil(w / f), H = Math.ceil(h / f);
  let s = new Float32Array(W * H); const cnt = new Uint16Array(W * H);
  for (let y = 0; y < h; y++) for (let x = 0, o = (y / f | 0) * W; x < w; x++) { s[o + (x / f | 0)] += g[y * w + x]; cnt[o + (x / f | 0)]++; }
  for (let i = 0; i < s.length; i++) s[i] /= cnt[i];
  const pass = (a, R, op) => {
    const run = (n, m, at) => { const o = new Float32Array(W * H); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { let v = op === 'avg' ? 0 : a[at(i, j)], c = 0; for (let t = Math.max(0, i - R); t <= Math.min(n - 1, i + R); t++) { const q = a[at(t, j)]; if (op === 'max') { if (q > v) v = q; } else if (op === 'min') { if (q < v) v = q; } else { v += q; c++; } } o[at(i, j)] = op === 'avg' ? v / c : v; } a = o; };
    run(W, H, (i, j) => j * W + i); run(H, W, (i, j) => i * W + j); return a;
  };
  const R = Math.max(4, Math.round(Math.min(W, H) * .045));
  s = pass(pass(pass(s, R, 'max'), R, 'min'), 2, 'avg');
  for (let y = 0; y < h; y++) {
    const fy = Math.min(H - 1, Math.max(0, (y + .5) / f - .5)), y0 = fy | 0, y1 = Math.min(H - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(W - 1, Math.max(0, (x + .5) / f - .5)), x0 = fx | 0, x1 = Math.min(W - 1, x0 + 1), tx = fx - x0;
      const b = (s[y0 * W + x0] * (1 - tx) + s[y0 * W + x1] * tx) * (1 - ty) + (s[y1 * W + x0] * (1 - tx) + s[y1 * W + x1] * tx) * ty;
      g[y * w + x] = Math.min(1.2, g[y * w + x] / Math.max(b, 12));
    }
  }
  return g;
}

/* ---------- หาจุดดำสี่เหลี่ยม ---------- */
function squares(n, w, h) {
  const b = new Uint8Array(w * h), lo = Math.min(w, h) * .008, hi = Math.min(w, h) * .07, out = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if ((n[i - w - 1] + n[i - w + 1] + n[i + w - 1] + n[i + w + 1] + 2 * (n[i - w] + n[i + w] + n[i - 1] + n[i + 1]) + 4 * n[i]) / 16 < .55) b[i] = 1;
  }
  const st = new Int32Array(w * h);
  for (let i0 = 0; i0 < b.length; i0++) {
    if (!b[i0]) continue;
    let sp = 0, c = 0, sx = 0, sy = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; st[sp++] = i0; b[i0] = 0; const px = [];
    while (sp) {
      const i = st[--sp], x = i % w, y = (i - x) / w; c++; sx += x; sy += y;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (c < 9000) px.push(x, y);
      if (b[i - 1]) { b[i - 1] = 0; st[sp++] = i - 1; } if (b[i + 1]) { b[i + 1] = 0; st[sp++] = i + 1; }
      if (b[i - w]) { b[i - w] = 0; st[sp++] = i - w; } if (b[i + w]) { b[i + w] = 0; st[sp++] = i + w; }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (Math.min(bw, bh) < lo || Math.max(bw, bh) > hi || c >= 9000 || c < .45 * bw * bh) continue;
    /* กรอบหมุนที่เล็กที่สุด: จุดดำเต็มกรอบ ส่วนวงที่ฝนเต็มได้แค่ราว 78% */
    let best = null;
    for (let a = 0; a < 90; a += 3) {
      const cs = Math.cos(a * Math.PI / 180), sn = Math.sin(a * Math.PI / 180); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
      for (let k = 0; k < px.length; k += 2) { const u = px[k] * cs + px[k + 1] * sn, v = px[k + 1] * cs - px[k] * sn; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
      const e = Math.abs(cs) + Math.abs(sn), A = (u1 - u0 + e) * (v1 - v0 + e); if (!best || A < best[0]) best = [A, u1 - u0 + 1, v1 - v0 + 1];
    }
    if (c / best[0] > .83 && Math.max(best[1], best[2]) < 1.5 * Math.min(best[1], best[2])) out.push([sx / c, sy / c, Math.sqrt(best[0])]);
  }
  return out.sort((a, b) => b[2] - a[2]).slice(0, 160);
}

/* ---------- จับคู่จุดดำกับผัง ---------- */
function columnsOf(P, minDy, tol, want) {
  const G = []; let left = P.slice();
  while (G.length < want + 2) {
    let best = null;
    for (const a of left) for (const b of left) {
      const dy = b[1] - a[1]; if (dy < minDy) continue;
      const sl = (b[0] - a[0]) / dy; if (Math.abs(sl) > .3) continue;
      let c = 0; for (const p of left) if (Math.abs(p[0] - a[0] - sl * (p[1] - a[1])) < tol) c++;
      if (!best || c > best[0]) best = [c, a, sl];
    }
    if (!best || best[0] < 4) break;
    const on = p => Math.abs(p[0] - best[1][0] - best[2] * (p[1] - best[1][1])) < tol;
    G.push(left.filter(on).sort((a, b) => a[1] - b[1])); left = left.filter(p => !on(p));
  }
  return G.sort((a, b) => a.reduce((s, p) => s + p[0], 0) / a.length - b.reduce((s, p) => s + p[0], 0) / b.length);
}
function fit(P, L, minDim) {
  const M = L.marks, all = M.flat(), N = M.length, A0 = M[0], B0 = M[N - 1], G = columnsOf(P, minDim * .2, minDim * .008, N);
  let top = null;
  const near = q => { let bd = 1e9, bi = -1; for (let i = 0; i < P.length; i++) { const dx = P[i][0] - q[0], dy = P[i][1] - q[1], d = dx * dx + dy * dy; if (d < bd) { bd = d; bi = i; } } return [Math.sqrt(bd), bi]; };
  for (let ga = 0; ga < G.length; ga++) for (let gb = ga + 1; gb < G.length; gb++) {
    const A = G[ga], B = G[gb];
    for (let a0 = 0; a0 < 3; a0++) for (let b0 = 0; b0 < 3; b0++) for (let ea = 0; ea < 3; ea++) for (let eb = 0; eb < 3; eb++) for (let s = 0; s < 4; s++) {
      const sa = s & 1, sb = s >> 1, a1 = A0.length - 1 - ea, b1 = B0.length - 1 - eb;
      if (a1 - a0 < 3 || b1 - b0 < 3 || A.length - sa < 4 || B.length - sb < 4) continue;
      const pa = A[sa], pz = A[A.length - 1], qa = B[sb], qz = B[B.length - 1];
      const kv = (pz[1] - pa[1]) / (A0[a1].y - A0[a0].y), kw = (qz[1] - qa[1]) / (B0[b1].y - B0[b0].y), kh = (qa[0] - pa[0]) / (B0[0].x - A0[0].x);
      if (kv / kw > 1.4 || kw / kv > 1.4 || kh / kv > 1.5 || kv / kh > 1.5) continue;
      const H = homography([[A0[a0].x, A0[a0].y], [A0[a1].x, A0[a1].y], [B0[b0].x, B0[b0].y], [B0[b1].x, B0[b1].y]], [pa, pz, qa, qz]); if (!H) continue;
      const tol = kv * 1.7; let c = 0, e = 0;
      for (const m of all) { const d = near(proj(H, m.x, m.y))[0]; if (d < tol) { c++; e += d / tol; } }
      const sc = c - e * .4; if (!top || sc > top.sc) top = { sc: sc, H: H, tol: tol, k: kv };
    }
  }
  if (!top) return null;
  /* ปรับละเอียดด้วยจุดสองขอบ แล้วเก็บส่วนที่กระดาษโค้งของทุกคอลัมน์ */
  const src = [], dst = [];
  [A0, B0].forEach(col => col.forEach(m => { const r = near(proj(top.H, m.x, m.y)); if (r[0] < top.tol) { src.push([m.x, m.y]); dst.push(P[r[1]]); } }));
  if (src.length < 8) return null;
  const H = homography(src, dst); if (!H) return null;
  let hit = 0, worst = 0;
  const off = M.map(col => col.map(m => { const q = proj(H, m.x, m.y), r = near(q); if (r[0] >= top.tol) return null; hit++; worst = Math.max(worst, r[0]); return [m.y, P[r[1]][0] - q[0], P[r[1]][1] - q[1]]; }).filter(Boolean));
  const p = (x, y) => proj(H, x, y), D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), x0 = L.cols[0], x1 = L.cols[N - 1], yb = B0[B0.length - 1].y;
  const ratio = D(p(x0, 60), p(x1, 60)) / (x1 - x0) / (D(p((x0 + x1) / 2, TOP), p((x0 + x1) / 2, yb)) / (yb - TOP));
  const ok = off.every(o => o.length >= 4) && hit >= all.length * .8 && worst < top.k * (hit >= all.length * .94 ? 1.65 : 1.1) && ratio > .78 && ratio < 1.28;
  return { H: H, off: off, hit: hit / all.length, k: top.k, ok: ok };
}
/* ฟังก์ชันแปลง มม. -> พิกเซล รวมการโค้งของกระดาษ */
function mapper(F, L) {
  const at = (o, y, z) => { if (y <= o[0][0]) return o[0][z]; for (let i = 1; i < o.length; i++) if (y <= o[i][0]) { const a = o[i - 1], b = o[i]; return a[z] + (b[z] - a[z]) * (y - a[0]) / (b[0] - a[0]); } return o[o.length - 1][z]; };
  return (x, y) => {
    const q = proj(F.H, x, y);
    for (let c = 0; c < L.cols.length; c++) { let w = 1; for (let d = 0; d < L.cols.length; d++) if (d !== c) w *= (x - L.cols[d]) / (L.cols[c] - L.cols[d]); q[0] += w * at(F.off[c], y, 1); q[1] += w * at(F.off[c], y, 2); }
    return q;
  };
}

/* ---------- อ่านรูป ---------- */
/* ขนาดภาพกระดาษที่ดัดตรงแล้ว: k พิกเซลต่อ มม. */
function dims(cfg) { const L = layout(cfg), k = L.big ? 8 : 10; const H = Math.round(L.H * k), y0 = Math.round((TOP - 2.6) * k); return { L: L, k: k, W: Math.round(L.W * k), H: H, y0: y0, h: H - y0 }; /* y0,h = ส่วนที่มีวงฝน ไม่รวมหัวกระดาษที่มีชื่อ */ }
/* จุดดำ 4 มุมของกระดาษ (มม.) เรียง บนซ้าย บนขวา ล่างขวา ล่างซ้าย */
function cornerMarks(L) { const a = L.marks[0], b = L.marks[L.marks.length - 1]; return [a[0], b[0], b[b.length - 1], a[a.length - 1]].map(m => [m.x, m.y]); }
const ROT = [[q => q, q => q], [(q, w, h) => [h - 1 - q[1], q[0]], (q, w, h) => [q[1], h - 1 - q[0]]], [(q, w, h) => [w - 1 - q[0], h - 1 - q[1]], (q, w, h) => [w - 1 - q[0], h - 1 - q[1]]], [(q, w, h) => [q[1], w - 1 - q[0]], (q, w, h) => [w - 1 - q[1], q[0]]]];
/* หากระดาษในรูป: corners คือจุดดำ 4 มุม, corners.curve คือตัวแปลง มม. -> พิกเซล ที่รวมการโค้งของกระดาษ
   score 1 = เจอครบ, ต่ำกว่า .6 = ให้ครูลากมุมหรือถ่ายใหม่ (why: marks จุดดำไม่ครบ, cut กระดาษขาดขอบ) */
function detect(d, w, h, cfg) {
  const L = layout(cfg), P = squares(normalise(d, w, h), w, h), miss = why => ({ corners: [[w * .12, h * .1], [w * .88, h * .1], [w * .88, h * .9], [w * .12, h * .9]], score: 0, why: why });
  if (P.length < 9) return miss('marks');
  let best = null;
  for (let r = 0; r < 4; r++) {
    const F = fit(P.map(q => ROT[r][0](q, w, h)), L, Math.min(w, h));
    if (F && (!best || F.ok && !best.F.ok || F.ok === best.F.ok && F.hit > best.F.hit)) best = { F: F, r: r };
    if (best && best.F.ok && best.F.hit > .95) break;
  }
  if (!best || !best.F.ok) return miss('marks');
  const m = mapper(best.F, L), curve = (x, y) => ROT[best.r][1](m(x, y), w, h), corners = cornerMarks(L).map(p => curve(p[0], p[1]));
  corners.curve = curve;
  const inside = b => { const q = curve(b.x, b.y), e = L.r * best.F.k; return q[0] > e && q[1] > e && q[0] < w - e && q[1] < h - e; };
  if (!L.id.flat().concat(L.q.flat()).every(inside)) return { corners: corners, score: .3, why: 'cut' };
  return { corners: corners, score: 1 };
}
/* ดัดกระดาษให้ตรง  พิกเซลที่อยู่นอกรูปใส่ alpha 254 ไว้บอกตัวอ่านว่าไม่มีข้อมูล */
function warp(d, w, h, c, cfg) {
  const D = dims(cfg), W = D.W, H = D.H, k = D.k, hm = homography(cornerMarks(D.L), c), at = c.curve || ((x, y) => proj(hm, x, y));
  const out = new Uint8ClampedArray(W * H * 4), S = 16, gw = Math.ceil(W / S) + 1, gh = Math.ceil(H / S) + 1, G = [];
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) G.push(at(i * S / k, j * S / k));
  for (let y = 0; y < H; y++) { const j = y / S | 0, v = y / S - j; for (let x = 0; x < W; x++) {
    const i = x / S | 0, u = x / S - i, a = G[j * gw + i], b = G[j * gw + i + 1], e = G[(j + 1) * gw + i], f = G[(j + 1) * gw + i + 1], o = (y * W + x) * 4;
    const X = (a[0] * (1 - u) + b[0] * u) * (1 - v) + (e[0] * (1 - u) + f[0] * u) * v, Y = (a[1] * (1 - u) + b[1] * u) * (1 - v) + (e[1] * (1 - u) + f[1] * u) * v;
    if (!(X >= 0 && Y >= 0 && X < w - 1 && Y < h - 1)) { out[o] = out[o + 1] = out[o + 2] = 200; out[o + 3] = 254; continue; }
    const x0 = X | 0, y0 = Y | 0, fx = X - x0, fy = Y - y0, p = (y0 * w + x0) * 4, q = p + w * 4;
    for (let t = 0; t < 3; t++) out[o + t] = (d[p + t] * (1 - fx) + d[p + 4 + t] * fx) * (1 - fy) + (d[q + t] * (1 - fx) + d[q + 4 + t] * fx) * fy;
    out[o + 3] = 255;
  } }
  return out;
}
/* อ่านจากภาพที่ดัดตรงแล้ว  คืนอาร์เรย์รายข้อ {cells (พิกเซล นับจาก y0), ans, marked, flag, blank} พร้อม .no เลขที่ที่ฝน ('' = อ่านไม่ได้),
   .noBlank ไม่ได้ฝนเลขที่, .noFlag ควรดูเลขที่, .match สัดส่วนวงที่พิมพ์ตรงตามผัง (ต่ำ = กระดาษคนละแบบ) */
function read(rc, cfg) {
  const D = dims(cfg), L = D.L, W = D.W, H = D.H, k = D.k, n = normalise(rc, W, H);
  const px = (x, y) => { const X = x * k, Y = y * k, a = Math.floor(X), b = Math.floor(Y); if (a < 0 || b < 0 || a >= W - 1 || b >= H - 1) return NaN; const i = b * W + a; if (rc[i * 4 + 3] !== 255) return NaN; const u = X - a, v = Y - b; return 1 - ((n[i] * (1 - u) + n[i + 1] * u) * (1 - v) + (n[i + W] * (1 - u) + n[i + W + 1] * u) * v); };
  const ang = Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)]);
  const dark = b => { let s = 0; for (const r of [.16, .37, .57, .73]) for (const a of ang) s += px(b.x + r * L.r * a[0], b.y + r * L.r * a[1]); return s / 64; };
  const ring = b => { let s = 0; for (const a of ang) { let v = 0; for (const r of [.86, .93, 1, 1.07, 1.14]) v = Math.max(v, px(b.x + r * L.r * a[0], b.y + r * L.r * a[1])); s += v; } return s / 16; };
  const I = L.id.map(c => c.map(dark)), Q = L.q.map(c => c.map(dark)), flat = I.flat().concat(Q.flat()).filter(v => !isNaN(v)).sort((a, b) => a - b), base = flat[Math.floor(flat.length * .4)] || 0;
  let seen = 0, tot = 0;
  L.q.forEach((row, i) => row.forEach((b, j) => { if (isNaN(Q[i][j]) || Q[i][j] - base > .1) return; tot++; if (ring(b) - Q[i][j] > .1) seen++; }));
  const pick = row => {
    if (row.some(isNaN)) return { a: -1, m: [], f: 'ภาพขาด' };
    const v = row.map((d, i) => [d - base, i]).sort((a, b) => b[0] - a[0]), a = v[0], b = v[1] || [0, -1];
    if (a[0] < .11) return { a: -1, m: [], f: '', blank: true };
    if (a[0] < .2) return { a: b[0] < a[0] * .5 ? a[1] : -1, m: [a[1]], f: 'รอยจาง' };        /* เดาให้แต่ขอให้ครูดู */
    if (b[0] > .2 && b[0] > a[0] * .6) return { a: -1, m: v.filter(x => x[0] > .2).map(x => x[1]), f: 'ฝนหลายวง' };
    return { a: a[1], m: [a[1]], f: b[0] > .11 ? 'ลบไม่หมด' : '' };
  };
  const out = Q.map((row, i) => { const p = pick(row); return { cells: L.q[i].map(b => ({ x: (b.x - L.dx / 2) * k, y: (b.y - PITCH / 2) * k - D.y0, w: L.dx * k, h: PITCH * k })), ans: p.a, marked: p.m, flag: p.f, blank: !!p.blank }; });
  const N = I.map(pick), good = N.every(p => p.a >= 0), no = good ? String(Number(N.map(p => p.a).join(''))) : '';
  out.no = no === '0' ? '' : no; out.noBlank = N.every(p => p.blank); out.noFlag = !out.noBlank && (!out.no || N.some(p => p.f)); out.match = tot ? seen / tot : 1;
  return out;
}
/* ตรวจเร็วสำหรับกล้องสด: เห็นกระดาษครบทั้งแผ่นหรือยัง */
function quick(d, w, h, cfg) {
  const r = detect(d, w, h, cfg); if (r.score < .6) return null;
  let a = 0; r.corners.forEach((p, i) => { const q = r.corners[(i + 1) % 4]; a += p[0] * q[1] - q[0] * p[1]; });
  return { quad: r.corners.slice(), fill: Math.abs(a) / 2 / (w * h) };
}
if (typeof module !== 'undefined') module.exports = { layout, detect, warp, read, quick, dims, maxN };
