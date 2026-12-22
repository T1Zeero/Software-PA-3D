/* Simulador de radiografia: radiografia no negatoscópio e corte com perfil de densidade */
(function () {
'use strict';
const RT = window.RT, f1 = RT.f1, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fit = cv => { const r = cv.getBoundingClientRect(), k = Math.min(2, window.devicePixelRatio || 1), w = Math.round(r.width * k), h = Math.round(r.height * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); return [g, r.width, r.height]; };

/* letras e números de chumbo, em coordenadas do filme */
RT.leadMarks = id => (G, C) => {
  const mk = draw => { const c = document.createElement('canvas'); c.width = G.nx; c.height = G.ny; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.textBaseline = 'middle'; draw(g); const d = g.getImageData(0, 0, G.nx, G.ny).data, o = new Uint8Array(G.nx * G.ny); for (let i = 0; i < o.length; i++) o[i] = d[i * 4 + 3]; return o; };
  const X = v => (v - G.v0) / G.px, Y = u => (u - G.u0) / G.px, mm = m => m / G.px, H = C.cfg.tec.filmW, font = (g, m) => { g.font = '700 ' + mm(m) + 'px Arial,sans-serif'; };
  const chumbo = mk(g => {
    if (id) { font(g, Math.min(6, H * .08)); g.textAlign = 'right'; g.fillText(id, X(C.vLim - 6), Y(G.u0 + Math.min(6, H * .08))); }
    font(g, Math.min(5, H * .07)); g.textAlign = 'center'; const st = C.cfg.tec.filmL <= 130 ? 20 : 50, u = G.u0 + H - Math.min(6, H * .08);
    for (let i = Math.ceil((C.s0 - 400) / st); i * st <= C.s0 + 400; i++) { const s = i * st; if (!C.pipe && (s < 0 || s > C.len)) continue; if (C.pipe && Math.abs(s - C.s0) > C.len / (C.curved ? 2 : 4)) continue; const q = C.project(C.place(0, s, C.T / 2).p); if (!q || Math.abs(q.v) > C.vLim - 5) continue;
      const lab = C.pipe ? Math.round(((s % C.len) + C.len) % C.len) : s; g.fillText(String(lab), X(q.v), Y(u)); g.fillRect(X(q.v) - mm(.5), Y(u - Math.min(8, H * .1)), mm(1), mm(Math.min(4, H * .05))); }
    if (C.cfg.iqi.lado === 'filme' && C.cfg.iqi.tipo !== 'none') { const q = C.project(C.place(0, C.s0 + C.cfg.iqi.dv, C.T).p); if (q) { font(g, 7); g.fillText('F', X(q.v + 21), Y(C.cen.u + C.W.capHalf + 10)); } } });
  const B = mk(g => { font(g, 13); g.textAlign = 'center'; g.fillText('B', X(C.vLim * .72), Y(C.cen.u - Math.min(H * .28, C.W.capHalf + 14))); });
  return { chumbo, B };
};

/* converte densidade em cinza com a janela do negatoscópio */
RT.filmCanvas = function (film, disp) {
  const { nx, ny } = film.G, c = document.createElement('canvas'); c.width = nx; c.height = ny; const g = c.getContext('2d'), im = g.createImageData(nx, ny), d = im.data, D = film.D, [lo, hi] = RT.window(film, disp), k = 255 / (hi - lo), neg = disp.pos;
  for (let i = 0, j = 0; i < D.length; i++, j += 4) { let v = (hi - D[i]) * k; v = v < 0 ? 0 : v > 255 ? 255 : v; if (neg) v = 255 - v; d[j] = v * .97; d[j + 1] = v * .985; d[j + 2] = v; d[j + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
};
RT.window = function (film, disp) { const C = film.C, a = Math.min(C.Dlo, C.Dcen), b = Math.max(C.Dhi, C.Dcen), m = (a + b) / 2 + disp.brilho, h = Math.max(.35, (b - a) * .95 + .12) / disp.contraste; return [m - h, m + h]; };

/* ponto do filme (u,v) -> posição na solda (x,s), a meia espessura da parede do lado do filme */
RT.unproject = function (C, u, v) { let x = u, s = C.s0 + v; for (let i = 0; i < 14; i++) { const q = C.project(C.place(x, s, C.T / 2).p); if (!q) break; x += (u - q.u) / q.mag; s += clamp((v - q.v) / q.mag, -20, 20); } return { x, s }; };

RT.filmView = function (cv, get) { // get() -> {film, img, st, marks}
  const vw = { z: 1, cv: 0, cu: null, hover: null };
  const geo = () => { const o = get(), G = o.film.G, r = cv.getBoundingClientRect(), k = Math.min(r.width / (G.nx * G.px), r.height / (G.ny * G.px)) * vw.z, hw = r.width / 2 / k, hh = r.height / 2 / k, C = o.film.C, mu = G.u0 + G.ny * G.px / 2; if (vw.cu == null) vw.cu = mu;
    const lv = Math.max(0, C.vLim - hw), lu = Math.max(0, G.ny * G.px / 2 - hh); vw.cv = clamp(vw.cv, -lv, lv); vw.cu = clamp(vw.cu, mu - lu, mu + lu); return { o, G, r, k, X: v => r.width / 2 + (v - vw.cv) * k, Y: u => r.height / 2 + (u - vw.cu) * k, V: x => vw.cv + (x - r.width / 2) / k, U: y => vw.cu + (y - r.height / 2) / k }; };
  vw.geo = geo; vw.D = (u, v) => { const { film } = get(), G = film.G, i = Math.floor((v - G.v0) / G.px), j = Math.floor((u - G.u0) / G.px); if (i < 0 || j < 0 || i >= G.nx || j >= G.ny) return null; let s = 0, n = 0; const w = Math.max(1, Math.round(.5 / G.px)); for (let b = -w; b <= w; b++) for (let a = -w; a <= w; a++) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= G.nx || y >= G.ny) continue; s += film.D[y * G.nx + x]; n++; } return s / n; };
  vw.draw = () => {
    const o = get(); if (!o.film) return; const [g, W, H] = fit(cv), q = geo(), { G, k, X, Y } = q, C = o.film.C, st = o.st; g.fillStyle = '#050607'; g.fillRect(0, 0, W, H);
    const x0 = X(G.v0), y0 = Y(G.u0), fw = G.nx * G.px * k, fh = G.ny * G.px * k; g.shadowColor = 'rgba(210,228,255,.35)'; g.shadowBlur = 22; g.fillStyle = '#c9d4e0'; g.fillRect(x0 - 2, y0 - 2, fw + 4, fh + 4); g.shadowBlur = 0;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(o.img, x0, y0, fw, fh);
    g.font = '600 12px "IBM Plex Sans",sans-serif'; g.textBaseline = 'bottom';
    const box = (b, col, t, dash) => { const a = X(Math.max(b[2], G.v0)), c = X(Math.min(b[3], -G.v0)), d = Y(Math.max(b[0], G.u0)), e = Y(Math.min(b[1], G.u0 + G.ny * G.px)); if (c < a || e < d) return; g.strokeStyle = col; g.lineWidth = 1.5; g.setLineDash(dash || []); g.strokeRect(a - 4, d - 4, c - a + 8, e - d + 8); g.setLineDash([]); const w = g.measureText(t).width + 8; const tx = clamp(a - 4, 2, W - w - 2), ty = d - 7 < 18 ? e + 23 : d - 7; g.fillStyle = 'rgba(8,10,12,.82)'; g.fillRect(tx, ty - 15, w, 17); g.fillStyle = col; g.fillText(t, tx + 4, ty); };
    if (st.gab && !st.hide) o.film.defs.forEach(d => { const c = C.cfg.defects.find(e => e.id === d.id); if (c && d.box && !d.fora) box(d.box, RT.DEF_TYPES[c.type].cor, RT.DEF_TYPES[c.type].nome, d.nivel < 2 ? [4, 4] : null); });
    if (st.gab) { const e = o.film.iqi.filter(i => i.box && !i.fora && i.nivel >= 2 && i.it.d && !(i.it.nome === 'placa')); if (e.length) { const m = e.reduce((a, b) => a.it.d <= b.it.d ? a : b), t = m.it.nome, c = X((m.box[2] + m.box[3]) / 2), y = Y(m.box[0]) - 4; g.fillStyle = '#7ad3ff'; g.beginPath(); g.moveTo(c, y); g.lineTo(c - 4, y - 7); g.lineTo(c + 4, y - 7); g.fill(); const w = g.measureText(t).width; g.fillStyle = 'rgba(8,10,12,.82)'; g.fillRect(c - w / 2 - 4, y - 25, w + 8, 17); g.fillStyle = '#7ad3ff'; g.fillText(t, c - w / 2, y - 9); } }
    (o.marks || []).forEach((m, i) => { const p = C.project(C.place(m.x, m.s, C.T / 2).p); if (!p) return; const x = X(p.v), y = Y(p.u), c = m.res == null ? '#ff6a3d' : m.res === 'ok' ? '#5fd38d' : m.res === 'tipo' ? '#ffd23f' : '#ff4d6d'; g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 13, 0, 7); g.stroke(); g.fillStyle = c; g.beginPath(); g.arc(x + 13, y - 13, 9, 0, 7); g.fill(); g.fillStyle = '#14100e'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i + 1, x + 13, y - 12.5); g.textAlign = 'left'; g.textBaseline = 'bottom'; });
    const p = C.project(C.place(0, st.sc, C.T / 2).p); if (p) { const x = X(p.v); g.strokeStyle = 'rgba(255,106,61,.85)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, Math.max(0, y0)); g.lineTo(x, Math.min(H, y0 + fh)); g.stroke(); }
    const h = vw.hover; if (h && st.lupa) { const R = Math.min(92, H * .42), z = 3 * Math.max(1, 1.4 / vw.z), v = q.V(h.x), u = q.U(h.y); g.save(); g.beginPath(); g.arc(h.x, h.y, R, 0, 7); g.clip(); g.fillStyle = '#050607'; g.fillRect(h.x - R, h.y - R, 2 * R, 2 * R); g.imageSmoothingEnabled = G.px * k * z < 6; g.drawImage(o.img, h.x + (G.v0 - v) * k * z, h.y + (G.u0 - u) * k * z, fw * z, fh * z); g.restore(); g.strokeStyle = '#cfd8e2'; g.lineWidth = 2.5; g.beginPath(); g.arc(h.x, h.y, R, 0, 7); g.stroke(); }
  };
  return vw;
};

/* corte transversal na posição do cursor e perfil de densidade na mesma escala horizontal */
RT.drawSection = function (cv, o) {
  if (!o.film) return; const [g, W, H] = fit(cv), film = o.film, C = film.C, st = o.st, T = C.T, w = C.W, pf = Math.max(110, H * .36), sh = H - pf - 18, pad = 34, da = C.pipe ? Math.abs(Math.atan2(Math.sin((st.sc - C.s0) / C.Ro), Math.cos((st.sc - C.s0) / C.Ro))) : 0, far = C.pipe && (C.cfg.tec.tipo === 'pano' || da <= Math.PI / 2), near = C.pipe && !far, zT = far ? -C.Ri : 0, top = (far ? w.inH : w.capH) + 3, span = T + top + (far ? w.capH : w.inH) + (near ? 0 : C.cfg.tec.ofd) + 4;
  const k = Math.min((W - pad - 8) / (2 * (w.capHalf + 8)), sh / span), xc = near ? 0 : C.cen.u * .5, X = x => pad + (W - pad) / 2 + (x - xc) * k, y0 = 6 + top * k + Math.max(0, sh - span * k) / 2, Z = z => y0 + (zT - z) * k, P = (x, d) => [X(x), Z(far ? -(C.Ro - d) : -d)], s = st.sc, xr = (W - pad) / 2 / k + 1;
  g.clearRect(0, 0, W, H); g.save(); g.beginPath(); g.rect(pad, 0, W - pad, sh + 10); g.clip();
  const ext = (x, sd) => { let h = RT.hAt(C, sd, x, s); C.parts.forEach(p => { const f = p.surf; if (!f || f.side !== sd || st.hide || s < f.y1 || s > f.y2) return; h += f.f(x, s); }); return h; };
  const line = (sd, rev) => { const r = [], n = 160; for (let i = 0; i <= n; i++) { const x = xc - xr + 2 * xr * (rev ? n - i : i) / n; r.push(P(x, sd ? T + ext(x, 1) : -ext(x, 0))); } return r; };
  g.fillStyle = '#6d757e'; g.beginPath(); line(0).concat(line(1, 1)).forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.fill();
  g.save(); g.clip(); g.fillStyle = '#c2a67b'; g.beginPath(); const zz = [-w.capH - 6, ...w.zs, T + w.inH + 6], hf = d => d < 0 ? w.capHalf : d > T ? w.inHalf : w.half(d); [-1, 1].forEach(q => (q < 0 ? zz : zz.slice().reverse()).forEach((d, i) => { const p = P(q * hf(d), d); i || q > 0 ? g.lineTo(...p) : g.moveTo(...p); })); g.fill(); g.restore();
  // filme
  const zf = C.zf; if (!near) { g.fillStyle = '#7ad3ff'; g.fillRect(pad, Z(zf) - 1, W, 3); }
  // feixe
  g.strokeStyle = 'rgba(255,179,71,.28)'; g.lineWidth = 1; for (let i = -6; i <= 6 && !near; i++) { const u = C.cen.u + i * xr / 5, z2 = zT + top + 4, t = (z2 - zf) / (C.S[2] - zf); g.beginPath(); g.moveTo(X(u + (C.S[0] - u) * t), Z(z2)); g.lineTo(X(u), Z(zf)); g.stroke(); }
  if (!st.hide) C.parts.forEach(pt => { const cor = RT.DEF_TYPES[pt.def.type].cor; let done = 0; pt.solids.forEach(p => { let ds = Math.abs(p.loc[1] - s); if (C.pipe) ds = Math.min(ds, C.len - ds); const n = C.place(0, p.loc[1], 0), tt = n.t, ey = p.r.reduce((a, r, i) => a + Math.abs(p.ax[i][0] * tt[0] + p.ax[i][1] * tt[1] + p.ax[i][2] * tt[2]) * r, 0); if (ds > ey) return;
    const sc = p.kind === 'ell' ? Math.sqrt(Math.max(.05, 1 - (ds / ey) ** 2)) : 1, dn = a => a[0] * n.n[0] + a[1] * n.n[1] + a[2] * n.n[2], c = P(p.loc[0], p.loc[2]), sg = far ? 1 : -1; let A = p.ax[0], r0 = p.r[0]; if (Math.abs(A[0]) < .3) { A = p.ax[1]; r0 = p.r[1]; } const B = p.ax[2], a = [A[0] * r0 * sc * k, dn(A) * r0 * sc * k * sg], b = [B[0] * p.r[2] * sc * k, dn(B) * p.r[2] * sc * k * sg];
    if (!done && !near) { done = 1; const q = m => { const S = [C.S[0] + m * C.foco / 2, C.S[2]], z = far ? -(C.Ro - p.loc[2]) : -p.loc[2]; return p.loc[0] + (p.loc[0] - S[0]) * (z - zf) / (S[1] - z); }; g.fillStyle = cor + '55'; g.beginPath(); g.moveTo(...c); g.lineTo(X(q(-1)), Z(zf)); g.lineTo(X(q(1)) + 1, Z(zf)); g.fill(); }
    g.fillStyle = '#101214'; g.strokeStyle = cor; g.lineWidth = 1.6; g.beginPath(); if (p.kind === 'ell') { for (let i = 0; i <= 24; i++) { const t = i / 24 * 6.283, co = Math.cos(t), si = Math.sin(t); g.lineTo(c[0] + a[0] * co + b[0] * si, c[1] + a[1] * co + b[1] * si); } } else [[1, 1], [1, -1], [-1, -1], [-1, 1]].forEach(([i, j]) => g.lineTo(c[0] + a[0] * i + b[0] * j, c[1] + a[1] * i + b[1] * j)); g.closePath(); g.fill(); g.stroke(); }); });
  g.restore(); g.font = '12px "IBM Plex Mono",monospace'; g.fillStyle = '#9aa3ad'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.save(); g.translate(12, y0 + T * k / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.fillText('T ' + f1(T) + ' mm', 0, 0); g.restore(); g.fillStyle = '#7ad3ff'; g.fillText(near ? 'parede do lado da fonte' : 'filme', pad + 4, near ? 12 : Z(zf) - 9);
  // perfil
  const top2 = H - pf + 4, bot = H - 20, Dm = Math.max(4.5, Math.min(7, C.Dhi + .6)), Y = d => bot - clamp(d, 0, Dm) / Dm * (bot - top2), dmin = C.cfg.src.tipo === 'rx' ? 1.8 : 2; g.fillStyle = '#111417'; g.fillRect(pad, top2, W - pad, bot - top2); g.fillStyle = 'rgba(95,211,141,.1)'; g.fillRect(pad, Y(4), W - pad, Y(dmin) - Y(4));
  g.textAlign = 'right'; for (let d = 0; d <= Dm; d++) { g.strokeStyle = '#2a3037'; g.lineWidth = 1; g.beginPath(); g.moveTo(pad, Y(d)); g.lineTo(W, Y(d)); g.stroke(); g.fillStyle = '#9aa3ad'; g.fillText(d, pad - 6, Y(d)); }
  g.textAlign = 'center'; for (let x = -200; x <= 200; x += k > 14 ? 5 : k > 5 ? 10 : 20) { const p = X(x); if (p < pad + 12 || p > W - 12) continue; g.fillStyle = '#9aa3ad'; g.fillText((x > 0 ? '+' : '') + String(x).replace('-', '−'), p, H - 9); }
  const pr = C.project(C.place(0, s, T / 2).p); if (!pr) return; const G = film.G, i0 = Math.floor((pr.v - G.v0) / G.px), av = Math.max(1, Math.round(.4 / G.px)); if (i0 < 0 || i0 >= G.nx) { g.fillStyle = '#9aa3ad'; g.fillText('Posição fora do filme', pad + (W - pad) / 2, (top2 + bot) / 2); return; }
  g.save(); g.beginPath(); g.rect(pad, top2, W - pad, bot - top2); g.clip(); g.strokeStyle = '#ff6a3d'; g.lineWidth = 1.7; g.beginPath(); let on = 0; for (let j = 0; j < G.ny; j++) { const u = G.u0 + (j + .5) * G.px, x = X(near ? u - pr.u : u); if (x < pad - 4 || x > W + 4) continue; let q = 0, n = 0; for (let a = -av; a <= av; a++) { const i = i0 + a; if (i < 0 || i >= G.nx) continue; q += film.D[j * G.nx + i]; n++; } on++ ? g.lineTo(x, Y(q / n)) : g.moveTo(x, Y(q / n)); } g.stroke(); g.restore();
};
})();
