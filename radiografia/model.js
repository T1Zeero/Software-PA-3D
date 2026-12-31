/* Simulador de radiografia de soldas: modelo físico
   Referencial de cálculo (mm): x = transversal ao cordão, y = ao longo do cordão, z = para cima. A fonte fica em cima, o filme embaixo.
   Posição de um ponto da solda: (x, s, d) = lado, posição ao longo do cordão e profundidade a partir da face externa (reforço). */
(function () {
'use strict';
const RT = window.RT = window.RT || {};
const DEG = Math.PI / 180; RT.DEG = DEG;
RT.f1 = (v, n) => { if (!isFinite(v)) return '—'; const p = n == null ? 1 : n; if (Math.abs(v) < .5 * 10 ** -p) v = 0; return v.toFixed(p).replace('.', ',').replace(/^-/, '−'); };
RT.rng = seed => { let h = (Math.abs(Math.floor(seed)) % 2147483646) + 1; return () => (h = h * 16807 % 2147483647) / 2147483647; };
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const noise1 = x => { const i = Math.floor(x), f = x - i, t = f * f * (3 - 2 * f); return (hash(i) * (1 - t) + hash(i + 1) * t) * 2 - 1; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- atenuação: µ/ρ em cm²/g (NIST, tabela de coeficientes de massa) ---------- */
const E = [.03, .04, .05, .06, .08, .1, .15, .2, .3, .4, .5, .6, .8, 1, 1.25, 1.5];
const FE = [8.176, 3.629, 1.958, 1.205, .5952, .3717, .1964, .146, .1099, .094, .08414, .07704, .06699, .05995, .0535, .04883];
const NI = [10.34, 4.6, 2.474, 1.512, .7306, .444, .2208, .1582, .1154, .09765, .08698, .07944, .06891, .0616, .05494, .05015];
const AL = [1.128, .5685, .3681, .2778, .2018, .1704, .1378, .1223, .1042, .09276, .08445, .07802, .06841, .06146, .05496, .05006];
const W_ = [22.73, 10.67, 5.949, 3.713, 7.81, 4.438, 1.581, .7844, .3238, .1925, .1378, .1093, .08066, .06618, .05577, .05];
const KERMA = [.1537, .0683, .041, .0304, .0241, .0233, .025, .0267, .0287, .0295, .0297, .0295, .0289, .0279, .0267, .0255]; // µen/ρ do ar
function interp(tab, e) { if (e <= E[0]) return tab[0] * Math.pow(E[0] / e, 3); let i = 0; while (i < E.length - 2 && E[i + 1] < e) i++;
  const t = Math.log(e / E[i]) / Math.log(E[i + 1] / E[i]); return Math.exp(Math.log(tab[i]) * (1 - t) + Math.log(tab[i + 1]) * t); }

RT.MATERIALS = {
  aco: { nome: 'Aço carbono', tab: FE, rho: 7.86 }, inox: { nome: 'Inox austenítico (304/316)', tab: FE, rho: 7.95 },
  niquel: { nome: 'Liga de níquel (625)', tab: NI, rho: 8.44 }, aluminio: { nome: 'Alumínio', tab: AL, rho: 2.7 }
};
/* linhas: [MeV, fótons por desintegração]; kerma em mGy·m²/(h·Ci); Ui = penumbra inerente em mm; w = faixa ISO 17636-1 [classe A, classe B] */
RT.SOURCES = {
  rx: { nome: 'Raios X (tubo)' },
  ir192: { nome: 'Irídio-192', meia: 73.8, kerma: 4.2, Ui: .17, foco: 2.5, w: [[20, 100], [20, 90]], lin: [[.206, .033], [.296, .29], [.308, .3], [.3165, .83], [.468, .48], [.589, .045], [.604, .08], [.612, .053]] },
  se75: { nome: 'Selênio-75', meia: 119.8, kerma: 1.78, Ui: .16, foco: 2.5, w: [[10, 40], [14, 40]], wAl: [[35, 120], null], lin: [[.097, .034], [.121, .17], [.136, .59], [.265, .59], [.28, .25], [.401, .115]] },
  co60: { nome: 'Cobalto-60', meia: 1925, kerma: 11.4, Ui: .35, foco: 3, w: [[40, 200], [60, 150]], lin: [[1.173, 1], [1.332, 1]] },
  yb169: { nome: 'Itérbio-169', meia: 32, kerma: 1.1, Ui: .08, foco: 1, w: [[1, 15], [2, 12]], wAl: [[10, 70], [25, 55]], lin: [[.05, .5], [.063, .44], [.11, .175], [.131, .11], [.177, .22], [.198, .36], [.308, .1]] }
};
/* K = dose para densidade 2 acima da base (mGy); g = granularidade σD em D = 2; G2, G4 = gradientes em D = 2 e 4 (ficha do fabricante, revelação automática) */
RT.FILMS = {
  C1: { nome: 'C1 (tipo D2)', K: 22.3, g: .018, G2: 5.5, G4: 9.9 }, C2: { nome: 'C2 (tipo D3)', K: 14, g: .02, G2: 5.4, G4: 9.7 }, C3: { nome: 'C3 (tipo D4)', K: 8.7, g: .023, G2: 4.7, G4: 9 },
  C4: { nome: 'C4 (tipo D5)', K: 4.6, g: .028, G2: 4.6, G4: 8 }, C5: { nome: 'C5 (tipo D7)', K: 3.2, g: .032, G2: 4.5, G4: 7.1 }, C6: { nome: 'C6 (tipo D8)', K: 2.2, g: .039, G2: 4.4, G4: 7 }
};
/* detectores digitais (valores típicos): SRb = resolução espacial básica (mm); sat = dose de saturação; d100 = dose para SNRn 100 */
RT.DIGITAL = {
  crhd: { nome: 'CR, placa de alta definição', dig: 1, SRb: .05, sat: 20, d100: 4, max: 220 },
  crst: { nome: 'CR, placa padrão', dig: 1, SRb: .13, sat: 10, d100: 1.6, max: 160 },
  dda: { nome: 'DR, painel plano (DDA)', dig: 1, SRb: .13, sat: 8, d100: .5, max: 900, rigido: 1 }
};
const FOG = .25;
/* curva característica D = S(1 − e^(−a·x^n)): S e n saem dos dois gradientes publicados */
Object.values(RT.FILMS).forEach(f => { const h = (D, S) => (S - D) * Math.log(S / (S - D)), alvo = f.G4 / f.G2; let lo = 4.2, hi = 60; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; h(4, m) / h(2, m) < alvo ? lo = m : hi = m; }
  f.S = lo; f.n = f.G2 / Math.LN10 / h(2, lo); f.a = Math.log(lo / (lo - 2)); });
RT.density = (dose, f) => f.dig ? Math.min(4, 4 * dose / f.sat) : FOG + f.S * (1 - Math.exp(-f.a * Math.pow(Math.max(0, dose) / f.K, f.n)));
RT.doseFor = (D, f) => f.dig ? D / 4 * f.sat : f.K * Math.pow(-Math.log(Math.max(1e-6, 1 - (D - FOG) / f.S)) / f.a, 1 / f.n);
RT.snrN = (D, f) => { const s = 100 * Math.sqrt(Math.max(1e-6, RT.doseFor(D, f)) / f.d100); return s / Math.sqrt(1 + (s / f.max) ** 2); };
RT.sigma = (D, f) => f.dig ? D / RT.snrN(Math.max(.01, D), f) : f.g * Math.sqrt(Math.max(.1, D) / 2);

// rendimentos ajustados a exemplos publicados de exposição (ver README)
const RX_OUT = 1.9, GAMA_OUT = .6;
RT.buildRadiation = function (cfg) {
  const s = cfg.src, S = RT.SOURCES[s.tipo], m = RT.MATERIALS[cfg.mat]; let lines = [], Ui, K0;
  if (s.tipo === 'rx') {
    const E0 = s.kv / 1000; for (let i = 0; i < 36; i++) { const e = E0 * (.1 + .9 * (i + .5) / 36); if (e < .015) continue;
      lines.push([e, (E0 - e) * Math.exp(-interp(FE, e) * 7.86 * .05 - interp(AL, e) * 2.7 * .2) * interp(KERMA, e)]); }   // Kramers + janela e tela frontal
    Ui = .05 * Math.pow(s.kv / 100, .85); K0 = RX_OUT * Math.pow(s.kv / 200, 2) * s.ma * s.rend;
  } else { lines = S.lin.map(([e, n]) => [e, n * e * interp(KERMA, e)]); Ui = S.Ui; K0 = S.kerma * GAMA_OUT / 60 * s.ativ * Math.pow(.5, s.dias / S.meia) * s.rend; }
  const tot = lines.reduce((a, l) => a + l[1], 0);
  const L = lines.map(([e, w]) => ({ e, w: w / tot, mu: interp(m.tab, e) * m.rho / 10, k: .0155 * Math.pow(1.25 / Math.max(.2, e), .55) * (m.rho / 7.86) }));
  const step = .1, n = 6000, P = new Float32Array(n), Sc = new Float32Array(n);
  for (let i = 0; i < n; i++) { const w = i * step; let p = 0, q = 0; for (const l of L) { const a = l.w * Math.exp(-l.mu * w); p += a; q += a * l.k * w; } P[i] = p; Sc[i] = q; }
  const at = (T, w) => { const x = clamp(w / step, 0, n - 1.001), i = x | 0; return T[i] + (T[i + 1] - T[i]) * (x - i); };
  const prim = w => at(P, w), scat = w => at(Sc, w);
  const muEff = w => { let a = 0, b = 0; for (const l of L) { const q = l.w * Math.exp(-l.mu * w); a += q * l.mu; b += q; } return b ? a / b : 0; };
  // energia efetiva depois de atravessar w, para comparar inclusões com o metal
  const ratio = (tab, rho, w) => { let a = 0, b = 0; for (const l of L) { const q = l.w * Math.exp(-l.mu * w); a += q * interp(tab, l.e) * rho / 10; b += q * l.mu; } return b ? a / b : 1; };
  return { P, Sc, step, n, prim, scat, muEff, ratio, Ui, K0, hvl: w => Math.LN2 / muEff(w) };
};
/* ---------- geometria da solda ---------- */
RT.weldGeo = function (cfg) {
  const w = cfg.weld, T = w.T, tb = Math.tan(w.bevel * DEG), g2 = w.gap / 2, rf = Math.min(w.rootFace, T * .8), W = { T, g2 };
  if (w.type === 'X') { const a = Math.max(.5, T / 2 - rf / 2), b = T - a; W.zs = [0, a, b, T]; W.landA = a; W.landB = b; W.half = d => d < a ? g2 + (a - d) * tb : d > b ? g2 + (d - b) * tb : g2; }
  else { const a = T - rf; W.zs = [0, a, T]; W.landA = a; W.landB = T; W.half = d => d < a ? g2 + (a - d) * tb : g2; }
  W.capHalf = W.half(0) + w.capOver; W.capH = w.capH;
  if (w.type === 'X') { W.inHalf = W.half(T) + w.capOver; W.inH = w.capH; } else { W.inHalf = g2 + w.rootOver; W.inH = w.rootH; }
  W.Xm = Math.max(W.capHalf, W.inHalf) + 3;
  return W;
};
const TUBO = t => t !== 'chapa'; RT.isPipe = TUBO;

/* monta tudo o que não depende da resolução */
let lutKey = '', lutVal = null;
RT.build = function (cfg) {
  const w = cfg.weld, tc = cfg.tec, W = RT.weldGeo(cfg), T = w.T, pipe = TUBO(tc.tipo), Ro = pipe ? w.D / 2 : 0, Ri = Ro - T;
  const len = pipe ? Math.PI * w.D : w.len, s0 = pipe ? ((tc.pos % len) + len) % len : clamp(tc.pos, 0, len), warn = [];
  const C = { cfg, W, T, pipe, Ro, Ri, len, s0, warn };
  const curved = tc.tipo === 'pano' || tc.tipo === 'pdvs', Rf = Ro + tc.ofd, zf = pipe ? -Rf : -(T + tc.ofd);
  let sfd = tc.sfd;
  if (tc.tipo === 'pano') sfd = Rf - tc.dz;
  if ((tc.tipo === 'pdvs' || tc.tipo === 'pdvd') && sfd < w.D + tc.ofd + W.capH + 6) { sfd = w.D + tc.ofd + W.capH + 6; warn.push('A fonte não cabe dentro da peça: distância fonte-filme ajustada para ' + RT.f1(sfd, 0) + ' mm.'); }
  if (tc.tipo === 'chapa' && sfd < T + tc.ofd + W.capH + 20) { sfd = T + tc.ofd + W.capH + 20; warn.push('Distância fonte-filme mínima para esta espessura: ' + RT.f1(sfd, 0) + ' mm.'); }
  const S = [tc.sx, tc.sy, zf + sfd]; Object.assign(C, { S, sfd, zf, Rf, curved });
  if (tc.tipo === 'pano' && Math.hypot(S[1], S[2]) > Ri - 3) { S[1] = 0; warn.push('A fonte saiu do interior do tubo: deslocamento lateral ignorado.'); }
  C.place = (x, s, d) => { if (!pipe) return { p: [x, s - s0, -d], t: [0, 1, 0], n: [0, 0, 1] };
    const a = (s - s0) / Ro, r = Ro - d; return { p: [x, r * Math.sin(a), -r * Math.cos(a)], t: [0, Math.cos(a), Math.sin(a)], n: [0, Math.sin(a), -Math.cos(a)] }; };
  C.film = (u, v, o) => { o = o || [0, 0, 0]; o[0] = u; if (curved) { const a = v / Rf; o[1] = Rf * Math.sin(a); o[2] = -Rf * Math.cos(a); } else { o[1] = v; o[2] = zf; } return o; };
  C.project = p => { const dx = p[0] - S[0], dy = p[1] - S[1], dz = p[2] - S[2]; let t;
    if (curved) { const A = dy * dy + dz * dz, B = S[1] * dy + S[2] * dz, q = B * B - A * (S[1] * S[1] + S[2] * S[2] - Rf * Rf); if (q < 0) return null; t = (-B + Math.sqrt(q)) / A; }
    else { if (dz > -1e-6) return null; t = (zf - S[2]) / dz; }
    if (t < .999) return null; const L = Math.hypot(dx, dy, dz), y = S[1] + t * dy, z = S[2] + t * dz;
    return { u: S[0] + t * dx, v: curved ? Math.atan2(y, -z) * Rf : y, a: L, b: L * (t - 1), mag: t }; };
  // limites do filme
  C.vLim = curved ? Math.min(tc.filmL / 2, Math.PI * Rf * .98) : tc.filmL / 2;
  const q0 = C.project(C.place(0, s0, T / 2).p); let uC = q0 ? q0.u : 0;
  if (tc.tipo === 'pdvd') { const q1 = C.project([0, 0, Ro - T / 2]); if (q1) { C.nearShift = q1.u - uC; uC = (uC + q1.u) / 2; } }
  C.uC = uC; C.foco = cfg.src.foco;
  C.lut = heights(C);
  C.rad = RT.buildRadiation(cfg); C.dig = cfg.film.det && cfg.film.det !== 'filme'; C.filmT = C.dig ? RT.DIGITAL[cfg.film.det] : RT.FILMS[cfg.film.classe]; C.Uf = C.dig ? Math.hypot(C.rad.Ui, 2 * C.filmT.SRb) : C.rad.Ui;
  if (C.dig && C.filmT.rigido && curved) warn.push('O painel plano é rígido e não acompanha a curva do tubo. Use CR ou filme nesta técnica, ou considere esta vista como aproximação.');
  // superfícies: distância fonte-superfície (a) e superfície-filme (b)
  const mk = (id, side, z) => { const a = Math.max(1, S[2] - z), b = z - zf; return { id, side, a, b, Ug: C.foco * b / a }; };
  C.surfs = !pipe ? [mk(0, 0, 0), mk(3, 1, -T)] : tc.tipo === 'pano' ? [mk(2, 1, -Ri), mk(3, 0, -Ro)] : [mk(0, 0, Ro), mk(1, 1, Ri), mk(2, 1, -Ri), mk(3, 0, -Ro)];
  // Ug de norma: do lado da fonte da região avaliada até o filme
  const zS = tc.tipo === 'chapa' ? W.capH : tc.tipo === 'pdvd' ? Ro + W.capH : -(Ri - W.inH);
  C.bN = zS - zf; C.aN = S[2] - zS; C.Ug = C.foco * C.bN / C.aN;
  const cen = q0 ? { u: q0.u, v: q0.v } : { u: 0, v: 0 }; C.cen = cen;
  C.wCen = pathAt(C, cen.u, cen.v, true); C.wBase = pathAt(C, cen.u, cen.v, false);
  // tempo de exposição
  const r2 = (C.S[2] - zf) / 1000, tr = C.rad.prim(C.wCen) + C.rad.scat(C.wBase); C.rate = C.rad.K0 / (r2 * r2) * tr; C.backF = cfg.film.back ? .02 : .35;
  C.alvo = C.dig ? cfg.src.alvoG / 25 : cfg.src.alvo; C.tAuto = Math.min(1e6, RT.doseFor(C.alvo, C.filmT) / (C.rate * (1 + C.backF))); C.tempo = cfg.src.auto ? C.tAuto : cfg.src.tempo;
  C.dens = (wLoc, wSm, dist) => { const k = C.rad.K0 * C.tempo / (dist * dist / 1e6); return RT.density(k * (C.rad.prim(wLoc) + C.rad.scat(wSm) + C.backF * (C.rad.prim(wSm) + C.rad.scat(wSm))), C.filmT); };
  C.Dcen = C.dens(C.wCen, C.wBase, C.sfd);
  C.iqi = iqiParts(C);
  C.parts = defectParts(C);
  extent(C);
  return C;
};

/* processos: ondas (amplitude, passo mm), variação de largura, irregularidade da raiz, distância entre paradas, largura de um cordão */
RT.PROC = {
  er: { nome: 'Eletrodo revestido', a: .15, p: 2.3, wd: .06, rz: .24, st: 95, lb: 13 }, tiger: { nome: 'TIG na raiz e eletrodo revestido', a: .15, p: 2.3, wd: .06, rz: .1, st: 95, lb: 13, raiz: 'tig' },
  tig: { nome: 'TIG', a: .06, p: 1.3, wd: .03, rz: .1, st: 70, lb: 9 }, mig: { nome: 'MIG/MAG, arame sólido', a: .1, p: 1.9, wd: .05, rz: .16, st: 260, lb: 15 },
  tub: { nome: 'Arame tubular com fluxo', a: .11, p: 2.1, wd: .05, rz: .18, st: 260, lb: 16 }, sub: { nome: 'Arco submerso', a: .035, p: 3.6, wd: .015, rz: .08, st: 1e9, lb: 32 }
};
/* região soldada com TIG quando a raiz é TIG e o enchimento é eletrodo: últimos milímetros da raiz (no X, em volta do nariz) */
RT.zonaTig = c => { const T = c.weld.T, h = Math.min(6, T * .4); return c.weld.type === 'X' ? [T / 2 - h / 2, T / 2 + h / 2] : [T - h, T]; };
/* defeito que não pode existir nesta junta, processo ou receptor: devolve o motivo, ou null */
RT.impede = function (c, d) {
  const w = c.weld, p = w.proc, t = d.type, esc = /^escoria/.test(t), dig = c.film && c.film.det && c.film.det !== 'filme';
  if (esc && p === 'tig') return 'o TIG não usa fluxo e não forma escória';
  if (t === 'tungstenio' && p !== 'tig' && p !== 'tiger') return 'só o TIG usa eletrodo de tungstênio';
  if (t === 'respingo' && p === 'sub') return 'no arco submerso o arco fica coberto pelo fluxo';
  if (w.type === 'X' && /^(concavidade|penetracao|perfuracao|lop-lado|cordao-oco)$/.test(t)) return 'a junta em X é soldada pelos dois lados e não tem raiz aparente';
  if (t === 'lop-lado' && Math.abs(w.hilo) < .3) return 'só ocorre com desalinhamento (hi-lo) na junta';
  if (/^(escoria-linhas|lof-entrepasses)$/.test(t) && w.T < 4) return 'precisa de mais de um passe, e esta espessura é soldada em passe único';
  if (dig && /^art-(unha|gota)$/.test(t)) return 'é marca de filme, não existe em imagem digital';
  if (dig && t === 'art-risco' && c.film.det === 'dda') return 'o painel digital não tem filme nem placa para riscar';
  if (c.tec && c.tec.tipo === 'chapa' && w.len && (d.y >= w.len - 1 || d.y + d.comp <= 1)) return 'fica fora da peça, que tem ' + RT.f1(w.len, 0) + ' mm de cordão';
  if (p === 'tiger' && d.d != null && (esc || t === 'tungstenio')) { const [a, b] = RT.zonaTig(c), tig = d.d > a && (w.type !== 'X' || d.d <= b), z = RT.f1(a) + ' a ' + RT.f1(b) + ' mm';
    if (esc && tig) return 'nesta profundidade o cordão é TIG (' + z + ') e não forma escória'; if (!esc && !tig) return 'o tungstênio só pode estar na parte soldada com TIG (' + z + ')'; }
  return null;
};
/* defeito possível, mas incomum nesta combinação */
RT.incomum = function (c, d) {
  const p = c.weld.proc, t = d.type; if (/^escoria/.test(t) && p === 'mig') return 'incomum com arame sólido, que não tem fluxo. Pode ser óxido ou silicato preso entre passes';
  if (t === 'cordao-oco' && (p !== 'er' || c.mat !== 'aco')) return 'típico da raiz com eletrodo celulósico em aço carbono, incomum nesta combinação';
  if (t === 'respingo' && p === 'tig') return 'o TIG quase não gera respingo';
  if (/^(rechupe|trinca-cratera)$/.test(t) && p === 'sub') return 'o arco submerso quase não para no meio da junta. A cratera costuma ficar no fim do cordão';
  return null;
};
/* processos que não se usam com o material: devolve o motivo, ou null */
RT.semProc = (mat, p) => mat !== 'aluminio' ? null : p === 'tub' ? 'não há arame tubular com fluxo para alumínio' : p === 'sub' ? 'arco submerso não é usado comercialmente em alumínio' : null;
/* mantém o defeito dentro do metal onde ele pode existir; devolve [defeito ajustado, notas] */
RT.ajusta = function (c, d0) {
  const d = Object.assign({}, d0), w = c.weld, T = w.T, W = RT.weldGeo(c), n = [], t = d.type, r1 = v => Math.round(v * 10) / 10; if (RT.DEF_TYPES[t].filme) return [d, n];
  const max = (k, m, nome) => { if (d[k] == null) return; m = Math.max(0, m); if (Math.abs(d[k]) > m + .051) { d[k] = Math.sign(d[k]) * Math.max(k === 'x' ? 0 : .1, Math.floor(m * 10) / 10); n.push(nome + ' limitada a ' + RT.f1(Math.abs(d[k])) + ' mm'); } };
  const len = c.tec.tipo === 'chapa' ? w.len : Math.PI * w.D; if (c.tec.tipo === 'chapa') { const a = Math.max(0, d.y), b = Math.min(len, d.y + d.comp); if (b - a < d.comp - .01) { d.y = a; d.comp = Math.max(1, b - a); n.push('comprimento cortado na borda da peça'); } } else max('comp', len, 'comprimento');
  max('h', T * .9, 'altura'); max('alt', t === 'penetracao' ? 99 : T * .9, 'altura'); if (/^(poro|tungst|cordao)/.test(t)) max('dm', T * .6, 'medida'); if (/^(mordedura|concavidade|enchimento|rechupe|perfuracao)$/.test(t)) max('prof', T * (t === 'perfuracao' ? 1 : .6), 'profundidade');
  if (d.z1 != null) { max('z1', T, 'profundidade'); max('z2', T, 'profundidade'); }
  if (d.d != null) { const m = /^(escoria|trinca-long)/.test(t) ? d.h / 2 : /^(poro|tungst)/.test(t) ? d.dm / 2 : /^trinca/.test(t) ? 0 : .1, v = clamp(d.d, Math.min(m, T / 2), Math.max(T / 2, T - m)); if (Math.abs(v - d.d) > .051) { if (d.d > T || v < d.d) n.push('profundidade ajustada para ' + RT.f1(v) + ' mm'); d.d = v; } }
  const hz = Math.max(1, W.half(clamp(d.d == null ? 0 : d.d, 0, T))), cp = Math.max(1, W.half(0));
  if (t === 'trinca-long') max('x', hz + 3, 'posição X'); if (t === 'trinca-transv') { max('larg', 2 * (W.capHalf + 10), 'extensão'); max('x', hz, 'posição X'); }
  if (/^(trinca-cratera|rechupe)$/.test(t)) { max('raio', cp * .9, 'medida'); max('dm', cp, 'medida'); max('x', cp * .5, 'posição X'); }
  if (/^(poro|poro-alinhado|poro-vermic|tungstenio)$/.test(t)) { max('dm', 2 * hz, 'medida'); max('x', hz - d.dm / 2, 'posição X'); } if (t === 'poro-vermic') max('c', Math.max(1, 2.4 * hz), 'comprimento de cada'); if (t === 'poro-agrupado') { max('dm', 1.2 * hz, 'medida'); max('x', hz - d.dm / 2, 'posição X'); }
  if (t === 'cordao-oco') max('dm', 2 * W.inHalf * .8, 'medida'); if (/^(escoria|lof-entrepasses)$/.test(t)) { max('larg', 2 * hz, 'largura'); max('x', hz - d.larg / 2, 'posição X'); } if (t === 'escoria-linhas') { max('larg', hz, 'largura'); max('sep', 2 * hz, 'distância entre linhas'); }
  return [d, n];
};
RT.ativo = (c, d) => d.on && !RT.impede(c, d);
/* relevo das faces externa (0) e interna (1) numa grade x-s: cordões paralelos, ondas em V, paradas de eletrodo e textura do metal de solda */
function heights(C) {
  const w = C.cfg.weld, W = C.W, key = JSON.stringify([w, C.pipe, C.len, C.cfg.mat]); if (key === lutKey) return lutVal;
  const dx = .1, ds = C.len > 1000 ? .45 : .3, nx = Math.ceil(2 * W.Xm / dx) + 1, ns = Math.ceil(C.len / ds) + 2, O = new Float32Array(nx * ns), I = new Float32Array(nx * ns), P0 = RT.PROC[w.proc] || RT.PROC.er, on = w.ripple ? 1 : 0;
  const aus = /inox|niquel/.test(C.cfg.mat), n2 = (a, b) => { const i = Math.floor(b), f = b - i, t = f * f * (3 - 2 * f); return noise1(a + i * 57.3) * (1 - t) + noise1(a + (i + 1) * 57.3) * t; };
  const beads = (h, H, k, raiz) => { const n = raiz ? 1 : Math.max(1, Math.round(2 * h / P0.lb)), hb = n === 1 ? h : h / n * 1.3, L = []; for (let i = 0; i < n; i++) L.push({ c: n === 1 ? 0 : -h + hb + (2 * h - 2 * hb) * i / (n - 1), h: hb, k: k + i * 17.3, H: H * (n > 1 && i % 2 ? .92 : 1) }); return L; };
  const bead = (B, x, s, raiz) => {
    const P = raiz && P0.raiz ? RT.PROC[P0.raiz] : P0;
    const wd = B.h * (1 + on * P.wd * (raiz ? 1.9 : 1) * (noise1(s / 11 + B.k) + .45 * noise1(s / 3.1 + B.k * 2))), xc = B.c + on * P.wd * B.h * .5 * noise1(s / 17 + B.k * 5), q = 1 - ((x - xc) / wd) ** 2; if (q <= 0) return 0;
    if (!on) return B.H * Math.pow(q, .65);
    const u = (x - xc) / wd, lag = u * u * Math.min(4.5, B.h * .55), ph = (s + lag) / P.p + .55 * noise1(s / 6 + B.k), tri = ph - Math.floor(ph), am = P.a * (raiz ? .7 : 1) * (.7 + .5 * noise1(s / 4.3 + B.k * 7));
    let H = B.H * (1 + (raiz ? P.rz : P.a * .7) * noise1(s / (raiz ? 5.5 : 14) + B.k * 3)) + am * (tri < .72 ? tri / .72 : (1 - tri) / .28) - am * .5;
    if (P.st < 1e6) { const m = Math.round((s - B.k * 3) / P.st), z = s + lag * .6 - B.k * 3 - m * P.st - 9 * noise1(m * 3.7 + B.k); if (Math.abs(z) < 14) H += (raiz ? .25 : .45) * Math.min(1, B.H / 2) * (Math.exp(-(((z - 3) / 2.6) ** 2)) - .85 * Math.exp(-(((z + 2.4) / 2) ** 2))); }
    return Math.max(0, H) * Math.pow(q, raiz ? .8 : .6);
  };
  const Bo = beads(W.capHalf, W.capH, 5), Bi = beads(W.inHalf, W.inH, 41, w.type !== 'X');
  for (let j = 0; j < ns; j++) { const s = j * ds; for (let i = 0; i < nx; i++) { const x = -W.Xm + i * dx, k = j * nx + i; let o = 0, q = 0;
    if (W.capH > 0) for (const B of Bo) { const v = bead(B, x, s); if (v > o) o = v; } if (W.inH > 0) for (const B of Bi) { const v = bead(B, x, s, w.type !== 'X'); if (v > q) q = v; }
    if (on && Math.abs(x) < W.capHalf) { const e = Math.min(1, (W.capHalf - Math.abs(x)) / 2); // passes internos e, no inox e no níquel, manchas de difração dos grãos colunares
      o += e * W.T * (.0028 * n2(s / 7, x / 2.6 + 9) + (aus ? .0075 * n2(s / 1.1 + 3, x / 2.4) + .005 * n2(s / .6, x / .9 + 40) : .0012 * n2(s / 1.5, x / 1.1))); }
    if (w.hilo) { const t = clamp((x + W.capHalf) / (2 * W.capHalf), 0, 1); o -= w.hilo * t * t * (3 - 2 * t); const dg = degrau(C, x); q = w.hilo > 0 ? Math.max(dg, q) : q + dg; }
    O[k] = o; I[k] = q; } }
  lutKey = key; return lutVal = { dx, ds, nx, ns, m: [O, I], Xm: W.Xm, hilo: w.hilo };
}
function hAt(C, side, x, s) {
  const L = C.lut; if (x <= -L.Xm) return 0; if (x >= L.Xm) return L.hilo ? (side ? L.hilo : -L.hilo) : 0; if (C.pipe) { s %= C.len; if (s < 0) s += C.len; } else if (s < 0 || s > C.len) return 0;
  const a = (x + L.Xm) / L.dx, b = s / L.ds, i = Math.min(L.nx - 2, a | 0), j = Math.min(L.ns - 2, b | 0), p = a - i, q = b - j, M = L.m[side], k = j * L.nx + i;
  return (M[k] * (1 - p) + M[k + 1] * p) * (1 - q) + (M[k + L.nx] * (1 - p) + M[k + L.nx + 1] * p) * q;
}
RT.hAt = hAt;

/* percurso no metal liso e acréscimos do relevo por superfície. R[0] = liso, R[1..4] = superfícies 0..3, R[5] = distância fonte-filme */
const R = new Float64Array(6), Q = [0, 0, 0];
function trace(C, u, v, relief) {
  const S = C.S; C.film(u, v, Q); let dx = Q[0] - S[0], dy = Q[1] - S[1], dz = Q[2] - S[2]; const L = Math.sqrt(dx * dx + dy * dy + dz * dz);
  R[0] = R[1] = R[2] = R[3] = R[4] = 0; R[5] = L; dx /= L; dy /= L; dz /= L;
  if (!C.pipe) {
    const c = -dz, t0 = S[2] / c, t1 = (S[2] + C.T) / c, sm = C.s0 + S[1] + dy * (t0 + t1) / 2; if (sm < 0 || sm > C.len) return;
    R[0] = C.T / c; if (relief) { R[1] = hAt(C, 0, S[0] + dx * t0, C.s0 + S[1] + dy * t0) / c; R[4] = hAt(C, 1, S[0] + dx * t1, C.s0 + S[1] + dy * t1) / c; } return;
  }
  const A = dy * dy + dz * dz, B = S[1] * dy + S[2] * dz, C0 = S[1] * S[1] + S[2] * S[2], base = B * B - A * C0, inside = C0 < C.Ri * C.Ri;
  const qo = base + A * C.Ro * C.Ro, qi = base + A * C.Ri * C.Ri;
  if (qo <= 0) return; const ro = Math.sqrt(qo), ri = qi > 0 ? Math.sqrt(qi) : 0;
  if (inside) R[0] = (ro - ri) / A; else R[0] = 2 * (ro - ri) / A;
  if (!relief) return;
  const m = C.lut.Xm, one = (sg, r0, Rr, side) => { const t = (-B + sg * r0) / A, x = S[0] + dx * t; if (x <= -m || x >= m && !C.lut.hilo) return 0;
    const h = hAt(C, side, x, C.s0 + Math.atan2(S[1] + dy * t, -(S[2] + dz * t)) * C.Ro), q = base + A * (Rr + (side ? -h : h)) ** 2, r1 = q > 0 ? Math.sqrt(q) : 0; return (side ? r0 - r1 : r1 - r0) / A; };
  if (!inside) { R[1] = one(-1, ro, C.Ro, 0); if (ri) R[2] = one(-1, ri, C.Ri, 1); }
  if (ri) R[3] = one(1, ri, C.Ri, 1); R[4] = one(1, ro, C.Ro, 0);
}
function pathAt(C, u, v, relief) { trace(C, u, v, relief); return Math.max(0, R[0] + (relief ? R[1] + R[2] + R[3] + R[4] : 0)); }
RT.pathAt = pathAt;

/* comprimento útil e faixa de densidade na região de interesse, sem defeitos */
function extent(C) {
  const w0 = C.wBase, half = C.W.capHalf + 3, lim = r => { let v = 0; while (v < C.vLim && pathAt(C, C.cen.u, C.cen.v + v, false) <= w0 * r && pathAt(C, C.cen.u, C.cen.v - v, false) <= w0 * r) v += .5; return Math.min(2 * v, 2 * C.vLim); };
  const toObj = L => C.pipe ? L * (C.curved ? C.Ro / C.Rf : 1) : L / (1 + C.bN / C.aN);
  C.useB = toObj(lim(1.1)); C.useA = toObj(lim(1.2));
  let lo = 1e9, hi = 0; const mag = C.cfg.tec.tipo === 'chapa' || C.cfg.tec.tipo === 'pano' ? 1 : 1;
  const v1 = lim(C.cfg.crit.classe === 'B' ? 1.1 : 1.2) / 2;
  for (let i = -14; i <= 14; i++) for (let j = -12; j <= 12; j++) { const u = C.cen.u + half * j / 12 * mag, v = C.cen.v + v1 * i / 14; if (Math.abs(v) > C.vLim) continue;
    const wl = pathAt(C, u, v, true), ws = pathAt(C, u, v, false); if (!ws) continue; const D = C.dens(wl, ws, R[5]); if (D < lo) lo = D; if (D > hi) hi = D; }
  C.Dlo = lo; C.Dhi = hi;
}

/* ---------- defeitos ---------- */
const LADO = [['esq', 'Esquerdo'], ['dir', 'Direito']];
const pX = v => ['x', 'Posição X', v, 'mm', -30, 30, .1], pD = v => ['d', 'Profundidade', v, 'mm', 0, 200, .5], pH = v => ['h', 'Altura', v, 'mm', .2, 60, .1], pA = v => ['ab', 'Abertura', v, 'mm', .01, 1.5, .01];
RT.DEF_TYPES = {
  'trinca-long': { nome: 'Trinca longitudinal', cor: '#ff4d6d', como: 'Linha escura fina e irregular, com direção que serpenteia.', p: [pH(4), pD(12), pX(0), pA(.12), ['incl', 'Inclinação', 0, '°', -60, 60, 1]] },
  'trinca-transv': { nome: 'Trinca transversal', cor: '#ff8fa3', como: 'Linha escura fina atravessada no cordão.', p: [pH(5), pD(4), pX(0), pA(.12), ['larg', 'Extensão em X', 12, 'mm', 1, 60, .5], ['incl', 'Inclinação', 0, '°', -60, 60, 1]] },
  'trinca-cratera': { nome: 'Trinca de cratera', cor: '#e5383b', como: 'Pequena estrela escura no centro do cordão.', p: [pH(2), pD(1), pX(0), pA(.15), ['raio', 'Raio', 3, 'mm', 1, 8, .5]] },
  'trinca-raiz': { nome: 'Trinca na raiz', cor: '#ff758f', como: 'Linha escura fina na borda do cordão de raiz, mais reta que a trinca do centro.', p: [['lado', 'Lado', 'dir', 'sel', LADO], pH(3), pA(.1), ['incl', 'Inclinação', 0, '°', -60, 60, 1]] },
  'lof-bisel': { nome: 'Falta de fusão no bisel', cor: '#ffd23f', como: 'Linha escura reta, paralela ao cordão, com uma borda nítida. Some quando o feixe não está alinhado com o bisel.', p: [['lado', 'Lado', 'esq', 'sel', LADO], ['z1', 'Profundidade inicial', 6, 'mm', 0, 200, .5], ['z2', 'Profundidade final', 13, 'mm', 0, 200, .5], pA(.06)] },
  'lof-entrepasses': { nome: 'Falta de fusão entre passes', cor: '#f9c74f', como: 'Mancha muito tênue: o vazio é horizontal e quase não muda a espessura.', p: [pD(9), pX(0), ['larg', 'Largura', 5, 'mm', 1, 30, .5], pA(.2)] },
  'lop': { nome: 'Falta de penetração', cor: '#c77dff', como: 'Faixa escura reta no centro, com a largura da abertura de raiz e bordas paralelas.', p: [['alt', 'Altura sem fusão (0 = nariz)', 0, 'mm', 0, 60, .1]] },
  'lop-lado': { nome: 'Falta de penetração por desalinhamento', cor: '#9d4edd', como: 'Linha escura reta só de um lado, na borda da raiz que ficou exposta pelo hi-lo.', p: [['alt', 'Altura sem fusão', 1.5, 'mm', .3, 20, .1], ['larg', 'Largura', .8, 'mm', .1, 4, .1]] },
  'cordao-oco': { nome: 'Cordão oco', cor: '#56cfe1', como: 'Faixa escura alongada e contínua no centro da raiz, com bordas lisas e arredondadas.', p: [['dm', 'Diâmetro', 1.4, 'mm', .3, 5, .1]] },
  'rechupe': { nome: 'Rechupe de cratera', cor: '#64dfdf', como: 'Ponto escuro no centro do cordão, no fim de um eletrodo, com borda difusa.', p: [['dm', 'Diâmetro', 2.2, 'mm', .5, 8, .1], ['prof', 'Profundidade', 2, 'mm', .3, 20, .1], pX(0)] },
  'poro': { nome: 'Poro isolado', cor: '#3fc1ff', como: 'Ponto escuro redondo, de contorno liso.', p: [['dm', 'Diâmetro', 1.8, 'mm', .2, 8, .1], pD(10), pX(0)] },
  'poro-agrupado': { nome: 'Porosidade agrupada', cor: '#4cc9f0', como: 'Grupo de pontos escuros arredondados.', p: [['n', 'Quantidade', 14, '', 2, 60, 1], ['dm', 'Diâmetro médio', 1, 'mm', .2, 4, .1], pD(9), pX(0), ['raio', 'Raio do grupo', 4, 'mm', .5, 15, .5]] },
  'poro-alinhado': { nome: 'Porosidade alinhada', cor: '#48bfe3', como: 'Poros em linha, em geral na raiz.', p: [['n', 'Quantidade', 8, '', 2, 40, 1], ['dm', 'Diâmetro médio', 1.1, 'mm', .2, 4, .1], pD(17), pX(0)] },
  'poro-vermic': { nome: 'Porosidade vermicular', cor: '#7bdff2', como: 'Riscos alongados em espinha de peixe.', p: [['n', 'Quantidade', 9, '', 2, 40, 1], ['dm', 'Diâmetro', .9, 'mm', .2, 4, .1], ['c', 'Comprimento de cada', 5, 'mm', 1, 15, .5], pD(8), pX(0)] },
  'escoria': { nome: 'Inclusão de escória', cor: '#7ae582', como: 'Mancha escura de contorno irregular.', p: [pD(9), pX(1.5), ['larg', 'Largura', 2, 'mm', .3, 10, .1], pH(1.8)] },
  'escoria-linhas': { nome: 'Linhas de escória', cor: '#38b000', como: 'Duas linhas escuras paralelas ("trilho de trem") nas margens do passe de raiz.', p: [pD(15), ['sep', 'Distância entre linhas', 6, 'mm', 1, 30, .5], ['larg', 'Largura de cada', 1, 'mm', .2, 4, .1], pH(1.2)] },
  'tungstenio': { nome: 'Inclusão de tungstênio', cor: '#e0e1dd', como: 'Ponto branco muito nítido: o tungstênio absorve mais que o aço.', p: [['dm', 'Tamanho', .9, 'mm', .2, 5, .1], pD(14), pX(0)] },
  'mordedura': { nome: 'Mordedura', cor: '#ff9f1c', como: 'Faixa escura irregular na margem do reforço.', p: [['face', 'Face', 'ext', 'sel', [['ext', 'Externa'], ['int', 'Interna (raiz)']]], ['lado', 'Lado', 'dir', 'sel', LADO], ['prof', 'Profundidade', .8, 'mm', .1, 4, .1], ['larg', 'Largura', 1.6, 'mm', .3, 5, .1]] },
  'enchimento': { nome: 'Deposição insuficiente', cor: '#e76f51', como: 'O cordão inteiro fica mais escuro que o metal de base, em toda a largura.', p: [['prof', 'Profundidade abaixo da chapa', .8, 'mm', .1, 6, .1]] },
  'concavidade': { nome: 'Concavidade na raiz', cor: '#f4a261', como: 'Faixa escura larga e difusa no centro da raiz.', p: [['prof', 'Profundidade', 1, 'mm', .1, 6, .1]] },
  'penetracao': { nome: 'Penetração excessiva', cor: '#90be6d', como: 'Faixa ou gota clara no centro da raiz.', p: [['alt', 'Altura', 3, 'mm', .5, 10, .1], ['larg', 'Largura', 5, 'mm', 1, 15, .5]] },
  'perfuracao': { nome: 'Perfuração', cor: '#d62828', como: 'Mancha escura arredondada na raiz, às vezes com halo claro.', p: [['dm', 'Diâmetro', 5, 'mm', 1, 15, .5], ['prof', 'Profundidade', 4, 'mm', .5, 30, .5]] },
  'respingo': { nome: 'Respingo', cor: '#adb5bd', como: 'Pontos claros sobre o metal de base.', p: [['n', 'Quantidade', 6, '', 1, 30, 1], ['dm', 'Diâmetro', 2, 'mm', .5, 6, .1]] },
  'art-risco': { nome: 'Artefato: risco no filme', cor: '#9d8df1', filme: 1, como: 'Linha clara ou escura muito nítida, sem penumbra, que cruza o cordão sem relação com a solda.', p: [['larg', 'Extensão em X', 30, 'mm', 2, 80, 1], pX(5)] },
  'art-unha': { nome: 'Artefato: marca de pressão', cor: '#b197fc', filme: 1, como: 'Meia-lua escura e nítida, causada por dobra no manuseio.', p: [['raio', 'Raio', 4, 'mm', 1, 12, .5], pX(12)] },
  'art-gota': { nome: 'Artefato: mancha de água', cor: '#8e9aaf', filme: 1, como: 'Mancha com anel de borda, fora do padrão da solda.', p: [['raio', 'Raio', 6, 'mm', 1, 20, .5], pX(-14)] }
};
RT.newDefect = (type, y, comp, over) => { const d = { id: 'd' + Math.random().toString(36).slice(2, 9), type, y, comp, on: true, seed: 1 + Math.floor(Math.random() * 1e6) };
  RT.DEF_TYPES[type].p.forEach(q => d[q[0]] = q[2]); return Object.assign(d, over || {}); };

const add3 = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mix = (a, ka, b, kb) => [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/* sólido local: kind 'ell' ou 'box'; r = semieixos em (x, ao longo, espessura); incl gira em torno do cordão, yaw gira em planta */
function solid(C, kind, x, s, d, r, o) {
  o = o || {}; const P = C.place(x, s, d); let ex = [1, 0, 0], et = P.t, en = P.n;
  if (o.yaw) { const c = Math.cos(o.yaw), q = Math.sin(o.yaw); const a = mix(ex, c, et, q), b = mix(ex, -q, et, c); ex = a; et = b; }
  if (o.incl) { const c = Math.cos(o.incl), q = Math.sin(o.incl), a = mix(ex, c, en, -q), b = mix(ex, q, en, c); ex = a; en = b; }
  if (o.pitch) { const c = Math.cos(o.pitch), q = Math.sin(o.pitch), a = mix(et, c, en, -q), b = mix(et, q, en, c); et = a; en = b; }
  if (C.pipe && kind === 'box') r = [r[0], r[1] * (1 - Math.max(0, d) / C.Ro), r[2]]; // o arco encurta para dentro do tubo
  return { kind, c: P.p, ax: [ex, et, en], r, fac: o.fac == null ? -1 : o.fac, clip: o.clip ? { n: P.n, k: dot(C.place(x, s, o.clip.d).p, P.n), sg: o.clip.sg } : null, loc: [x, s, d] };
}
RT.solid = solid;
// altura do cordão de raiz sem contar o degrau do desalinhamento
const degrau = (C, x) => { const h = C.cfg.weld.hilo, t = clamp((x - C.W.g2 + .3) / 1.1, 0, 1); return h * t * t * (3 - 2 * t); }, raizH = (C, x, s) => Math.max(0, hAt(C, 1, x, s) - degrau(C, x));
function defectParts(C) {
  const W = C.W, T = C.T, out = [], slag = RT_slag(C);
  C.defs = C.cfg.defects.filter(d => RT.ativo(C.cfg, d)).map(d => RT.ajusta(C.cfg, d)[0]);
  for (const d of C.defs) {
    const r = RT.rng(d.seed || 7), P = [], F = []; const y1 = d.y, y2 = d.y + d.comp, ym = (y1 + y2) / 2, sd = d.type === 'lop-lado' ? (C.cfg.weld.hilo > 0 ? 1 : -1) : d.lado === 'dir' ? 1 : -1, hz = z => Math.max(1, W.half(clamp(z, 0, T))), X2 = C.cfg.weld.type === 'X', dd = z => clamp(z, .1, T - .1);
    const g = { def: d, solids: P, surf: null, film: null };
    switch (d.type) {
      case 'trinca-raiz': case 'trinca-long': { const rz = d.type === 'trinca-raiz', xe = rz ? sd * (X2 ? W.g2 + .3 : Math.max(.5, W.inHalf - .3)) : d.x, h = Math.min(d.h, T - .2), z = rz ? (X2 ? T / 2 : T - h / 2) : clamp(d.d, h / 2, T - h / 2), n = Math.max(2, Math.round(d.comp / 1.4)), L = d.comp / n, am = rz ? .45 : .95; let x = xe, dr = 0;
        for (let i = 0; i < n; i++) { const e = Math.sin(Math.PI * (i + .5) / n) ** .4, a = dr; dr = clamp(dr * .5 + (r() - .5) * am, -.6, .6); const x2 = x + Math.tan(dr) * L * .8;
          P.push(solid(C, 'box', (x + x2) / 2, y1 + (i + .5) * L, z, [d.ab / 2 * (.5 + e * .6) * (.7 + r() * .6), Math.hypot(L, x2 - x) / 2, h / 2 * e], { incl: d.incl * DEG + (r() - .5) * .08, yaw: -Math.atan2(x2 - x, L) })); x = x2 + (xe - x2) * .08; } break; }
      case 'trinca-transv': { const h = Math.min(d.h, T - .2), z = clamp(d.d + h / 2, h / 2, T - h / 2), n = Math.max(2, Math.round(d.larg / 1.3)), L = d.larg / n; let s = ym;
        for (let i = 0; i < n; i++) { const e = Math.sin(Math.PI * (i + .5) / n) ** .4, s2 = s + (r() - .5) * 1.1, a = Math.atan2(s2 - s, L); P.push(solid(C, 'box', d.x - d.larg / 2 + (i + .5) * L, (s + s2) / 2, z, [Math.hypot(L, s2 - s) / 2, d.ab / 2 * (.5 + e * .6), h / 2 * e], { yaw: a, pitch: d.incl * DEG })); s = s2; } break; }
      case 'trinca-cratera': { const n = 5, h = Math.min(d.h, T - .2), z = clamp(d.d + h / 2, h / 2, T - h / 2); for (let i = 0; i < n; i++) { let a = i / n * 6.283 + r() * .6, x = d.x, s = ym; const L = d.raio * (.6 + r() * .5) / 3;
          for (let k = 0; k < 3; k++) { const x2 = x + Math.sin(a) * L, s2 = s + Math.cos(a) * L; P.push(solid(C, 'box', (x + x2) / 2, (s + s2) / 2, z, [d.ab / 2 * (1 - k * .25), L / 2, h / 2 * (1 - k * .25)], { yaw: -a })); x = x2; s = s2; a += (r() - .5) * .9; } } break; }
      case 'lof-bisel': { let z1 = dd(Math.min(d.z1, d.z2)), z2 = dd(Math.max(d.z1, d.z2)); if (z2 - z1 < .3) z1 = Math.max(0, z2 - .3); const zz = [z1, ...W.zs.filter(z => z > z1 + .01 && z < z2 - .01), z2], n = Math.max(1, Math.round(d.comp / 3)), L = d.comp / n;
        for (let j = 0; j < zz.length - 1; j++) { const a = zz[j], b = zz[j + 1], xa = W.half(a + 1e-6), xb = W.half(b - 1e-6), zc = (a + b) / 2, H = Math.hypot(xb - xa, b - a) / 2, inc = sd * Math.atan2(xa - xb, b - a);
          for (let i = 0; i < n; i++) P.push(solid(C, 'box', sd * (xa + xb) / 2, y1 + (i + .5) * L, zc, [d.ab / 2 * (.88 + .24 * r()), L / 2, H], { incl: inc, fac: -.95 })); } break; }
      case 'lof-entrepasses': { const n = Math.max(1, Math.round(d.comp / 3)), L = d.comp / n; for (let i = 0; i < n; i++) P.push(solid(C, 'box', d.x + (r() - .5) * .4, y1 + (i + .5) * L, dd(d.d), [d.larg / 2 * (.8 + .3 * r()), L / 2, d.ab / 2], { incl: (r() - .5) * .1 })); break; }
      case 'lop': { const h = d.alt > 0 ? Math.min(d.alt, T - .3) : Math.max(.3, W.landB - W.landA), wd = Math.max(.15, W.g2), n = Math.max(2, Math.round(d.comp / .6)), L = d.comp / n, q = d.seed % 89;
        for (let i = 0; i < n; i++) { const s = (i + .5) * L, e = Math.min(1, Math.min(s, d.comp - s) / 2.2 + .12), hh = h / 2 * Math.sqrt(e) * (.88 + .12 * noise1(s / 3.3 + q)), a = wd * (.95 + .05 * noise1(s / 2.1 + q)); P.push(solid(C, 'box', .06 * wd * noise1(s / 5 + q * 2), y1 + s, X2 ? T / 2 : T - hh, [a, L / 2, hh])); }
        if (C.cfg.weld.type !== 'X') g.surf = { side: 1, x: W.inHalf + 1, y1, y2, f: (x, s) => -raizH(C, x, s) * clamp(Math.min(s - y1, y2 - s) / 2.5, 0, 1) * (.9 + .1 * noise1(s / 3 + d.seed % 31)) }; break; }
      case 'lop-lado': { const h = Math.min(d.alt, T - .3), n = Math.max(2, Math.round(d.comp / .6)), L = d.comp / n, q = d.seed % 89; for (let i = 0; i < n; i++) { const t = (i + .5) * L, e = Math.min(1, Math.min(t, d.comp - t) / 2 + .15), wd = d.larg * (.85 + .3 * noise1(t / 2.7 + q)), hh = h / 2 * e * (.9 + .15 * noise1(t / 4 + q)); P.push(solid(C, 'box', sd * (W.g2 + d.larg / 2 - wd / 2), y1 + t, T - hh, [wd / 2, L / 2, hh])); } break; }
      case 'cordao-oco': { const n = Math.max(1, Math.round(d.comp / 5)), L = d.comp / n; for (let i = 0; i < n; i++) { const q = d.dm / 2 * (.75 + r() * .4); P.push(solid(C, 'ell', (r() - .5) * .3, y1 + (i + .5) * L, dd(T - .3 - q), [q, L * .54, q * .8])); } break; }
      case 'rechupe': for (let i = 0; i < 3; i++) P.push(solid(C, 'ell', d.x + (r() - .5) * .2, ym + (r() - .5) * .3, d.prof * (.2 + .22 * i), [d.dm / 2 * (1 - i * .27), d.dm / 2 * (1 - i * .25), d.prof * .28])); break;
      case 'enchimento': { const h = W.capHalf; g.surf = { side: 0, x: h, y1, y2, f: (x, s) => { const e = clamp(Math.min(s - y1, y2 - s) / 5, 0, 1), q = 1 - (Math.abs(x) / h) ** 4; return q > 0 ? -(Math.max(0, hAt(C, 0, x, s)) + d.prof * q * (.85 + .2 * noise1(s / 5 + d.seed % 71))) * e : 0; } }; break; }
      case 'poro': P.push(solid(C, 'ell', d.x, ym, dd(d.d), [d.dm / 2, d.dm / 2, d.dm / 2])); break;
      case 'poro-agrupado': for (let i = 0; i < d.n; i++) { let a, b, c; do { a = r() * 2 - 1; b = r() * 2 - 1; c = r() * 2 - 1; } while (a * a + b * b + c * c > 1); const q = d.dm / 2 * (.5 + r()); const z = clamp(d.d + c * d.raio * .6, Math.min(q, T / 2), Math.max(T / 2, T - q)), m = Math.max(0, hz(z) - q); P.push(solid(C, 'ell', clamp(d.x + a * d.raio, -m, m), ym + b * d.raio, z, [q, q, q])); } break;
      case 'poro-alinhado': for (let i = 0; i < d.n; i++) { const q = d.dm / 2 * (.6 + r() * .8); P.push(solid(C, 'ell', d.x + (r() - .5) * .6, y1 + d.comp * (i + .5 + (r() - .5) * .5) / d.n, dd(d.d), [q, q * (1 + r() * .4), q])); } break;
      case 'poro-vermic': for (let i = 0; i < d.n; i++) { const sg = i % 2 ? 1 : -1, a = sg * (.7 + r() * .3), c = d.c * (.6 + r() * .6), s = y1 + d.comp * (i + .5) / d.n; const m = Math.max(0, hz(d.d) - c * .3); P.push(solid(C, 'ell', clamp(d.x + sg * c * .4, -m, m), s, dd(d.d), [d.dm / 2, c / 2, d.dm / 2], { yaw: -a })); } break;
      case 'escoria': { const n = Math.max(4, Math.round(d.comp / 2.2)); for (let i = 0; i < n; i++) { const a = d.larg / 2 * (.35 + r() * .75); P.push(solid(C, 'ell', d.x + (r() - .5) * d.larg * .6, y1 + d.comp * (i + .5) / n, dd(d.d + (r() - .5) * .8), [a, d.comp / n * (.55 + r() * .4), d.h / 2 * (.4 + r() * .6)], { yaw: (r() - .5) * .7, fac: slag })); } break; }
      case 'escoria-linhas': for (const q of [-1, 1]) { let s = y1 + r() * 3; while (s < y2) { const c = 3 + r() * 7; P.push(solid(C, 'ell', q * d.sep / 2 + (r() - .5) * .5, s + c / 2, dd(d.d), [d.larg / 2 * (.6 + r() * .6), c / 2 * 1.15, d.h / 2 * (.6 + r() * .5)], { yaw: (r() - .5) * .06, fac: slag })); s += c * (.95 + r() * .25); } } break;
      case 'tungstenio': { const f = Math.min(14, C.rad.ratio(W_, 19.3, C.wBase) - 1); for (let i = 0; i < 3; i++) P.push(solid(C, 'box', d.x + (r() - .5) * d.dm * .4, ym + (r() - .5) * d.dm * .4, dd(d.d), [d.dm / 2 * (.4 + r() * .5), d.dm / 2 * (.4 + r() * .5), d.dm / 5], { yaw: r() * 3, incl: r(), fac: f })); break; }
      case 'mordedura': { const side = d.face === 'int' ? 1 : 0, xc = sd * (side ? W.inHalf : W.capHalf), h = d.larg / 2;
        g.surf = { side, x0: xc - h * 1.4, x1: xc + h * 1.4, y1, y2, f: (x, s) => { const e = Math.min(1, (s - y1) / 2, (y2 - s) / 2), c = xc + noise1(s / 3 + d.seed % 97) * .3, q = 1 - ((x - c) / h) ** 2; return q > 0 && e > 0 ? -d.prof * e * q * (.75 + .35 * noise1(s / 2.3 + d.seed % 53)) : 0; } }; break; }
      case 'concavidade': { const h = W.inHalf * 1.05; g.surf = { side: 1, x: h, y1, y2, f: (x, s) => { const e = clamp(Math.min(s - y1, y2 - s) / 4, 0, 1), q = 1 - (x / h) ** 2; return q > 0 ? -(raizH(C, x, s) * Math.min(1, q * 2.5) + d.prof * q * (.85 + .25 * noise1(s / 6 + d.seed % 71))) * e : 0; } }; break; }
      case 'penetracao': { const h = d.larg / 2; g.surf = { side: 1, x: h, y1, y2, f: (x, s) => { const e = clamp(Math.min(s - y1, y2 - s) / 3, 0, 1), q = 1 - (x / (h * (.85 + .2 * noise1(s / 4 + d.seed % 61)))) ** 2; return q > 0 ? Math.max(0, d.alt * Math.sqrt(q) * Math.sqrt(e) - raizH(C, x, s)) : 0; } }; break; }
      case 'perfuracao': { const a = d.dm / 2; g.surf = { side: 1, x: a * 1.8, y1: ym - a * 1.8, y2: ym + a * 1.8, f: (x, s) => { const q = Math.hypot(x * (1 + .12 * noise1(s)), s - ym) / a; return q < 1 ? -(raizH(C, x, s) + Math.min(d.prof, T - .5) * Math.sqrt(1 - q * q)) : q < 1.7 ? .9 * Math.sin((q - 1) / .7 * Math.PI) : 0; } }; break; }
      case 'respingo': for (let i = 0; i < d.n; i++) { const q = d.dm / 2 * (.5 + r() * .8); P.push(solid(C, 'ell', (r() < .5 ? -1 : 1) * (W.capHalf + 3 + r() * 12), y1 + r() * d.comp, 0, [q, q * (1 + r() * .5), q * .7], { fac: 1, clip: { d: 0, sg: 1 } })); } break;
      default: g.film = d; g.r = r;
    }
    out.push(g);
  }
  return out;
}
function RT_slag(C) { // escória ≈ silicato, densidade 2,9: usa a curva do alumínio
  return -(1 - Math.min(.9, C.rad.ratio(AL, 2.9, C.wBase))); }

/* ---------- IQI ---------- */
RT.ISO_W = [null, 3.2, 2.5, 2, 1.6, 1.25, 1, .8, .63, .5, .4, .32, .25, .2, .16, .125, .1, .08, .063, .05];
RT.ASTM_W = [null, .08, .1, .13, .16, .2, .25, .33, .41, .51, .64, .81, 1.02, 1.27, 1.6, 2.03, 2.54, 3.2, 4.06, 5.08, 6.35, 8.13];
const ISO_A = [[1.2, 18], [2, 17], [3.5, 16], [5, 15], [7, 14], [10, 13], [15, 12], [25, 11], [32, 10], [40, 9], [55, 8], [85, 7], [150, 6], [250, 5], [1e9, 4]];
const ISO_B = [[1.5, 19], [2.5, 18], [4, 17], [6, 16], [8, 15], [12, 14], [20, 13], [30, 12], [35, 11], [45, 10], [65, 9], [120, 8], [200, 7], [350, 6], [1e9, 5]];
// ASME V, T-276: [espessura máx., furo lado fonte, fio lado fonte, furo lado filme, fio lado filme]
const T276 = [[6.4, 12, 5, 10, 4], [9.5, 15, 6, 12, 5], [12.7, 17, 7, 15, 6], [19, 20, 8, 17, 7], [25.4, 25, 9, 20, 8], [38.1, 30, 10, 25, 9], [50.8, 35, 11, 30, 10], [63.5, 40, 12, 35, 11], [101.6, 50, 13, 40, 12], [152.4, 60, 14, 50, 13], [203.2, 80, 16, 60, 14], [1e9, 100, 17, 80, 16]];
// parede dupla (ISO 19232-3): imagem dupla com IQI do lado da fonte (B.5, B.7) e IQI do lado do filme (B.9, B.11)
const ISO_DF = { A: [[1.2, 18], [2, 17], [3.5, 16], [5, 15], [7, 14], [12, 13], [18, 12], [30, 11], [40, 10], [50, 9], [60, 8], [85, 7], [120, 6], [220, 5], [380, 4], [1e9, 3]], B: [[1.5, 19], [2.5, 18], [4, 17], [6, 16], [8, 15], [15, 14], [25, 13], [38, 12], [45, 11], [55, 10], [70, 9], [100, 8], [170, 7], [250, 6], [1e9, 5]] };
const ISO_DL = { A: [[1.2, 18], [2, 17], [3.5, 16], [5, 15], [10, 14], [15, 13], [22, 12], [38, 11], [48, 10], [60, 9], [85, 8], [125, 7], [225, 6], [375, 5], [1e9, 4]], B: [[1.5, 19], [2.5, 18], [4, 17], [6, 16], [12, 15], [18, 14], [30, 13], [45, 12], [55, 11], [70, 10], [100, 9], [180, 8], [300, 7], [1e9, 6]] };
/* fios a menos permitidos por acordo com gamagrafia (ISO 17636-1): [fonte, classe, dupla imagem, w acima de, w até, fios] */
const ACORDO = [['ir192', 'A', 0, 10, 24, 2], ['ir192', 'A', 0, 24, 30, 1], ['se75', 'A', 0, 5, 24, 1], ['ir192', 'B', 0, 10, 40, 1], ['se75', 'B', 0, 5, 20, 1], ['ir192', 'A', 1, 10, 25, 1], ['ir192', 'B', 1, 10, 25, 1], ['se75', 'A', 1, 5, 12, 1], ['se75', 'B', 1, 5, 12, 1]];
RT.iqiReq = function (C) {
  const c = C.cfg, film = c.iqi.lado === 'filme', cl = c.crit.classe, tp = c.tec.tipo, tw = C.T + C.W.capH + C.W.inH, row = T276.find(r => tw <= r[0]), dbl = tp === 'pdvs' || tp === 'pdvd', w = dbl ? 2 * C.T : C.T;
  const asme = { fio: row[film ? 4 : 2], furo: row[film ? 3 : 1], esp: tw }, tab = !dbl ? (film ? null : cl === 'B' ? ISO_B : ISO_A) : film ? ISO_DL[cl] : tp === 'pdvd' ? ISO_DF[cl] : null;
  let iso = tab ? tab.find(r => w <= r[0])[1] : null, menos = 0;
  if (iso && c.crit.acordo && c.mat !== 'aluminio') { const r = ACORDO.find(r => r[0] === c.src.tipo && r[1] === cl && r[2] === (tp === 'pdvd' ? 1 : 0) && w > r[3] && w <= r[4]); if (r) { menos = r[5]; iso -= menos; } }
  return { asme, iso, w, menos };
};
/* IQI de fio duplo (ISO 19232-5): diâmetro = distância entre os dois fios de cada par */
RT.DUPLEX = [null, .8, .63, .5, .4, .32, .25, .2, .16, .125, .1, .08, .063, .05, .04];
RT.duplexReq = (w, cl) => (cl === 'B' ? [[1.5, 14], [4, 13], [8, 12], [12, 11], [40, 10], [120, 9], [200, 8], [1e9, 7]] : [[1, 13], [1.5, 12], [2, 11], [5, 10], [10, 9], [25, 8], [55, 7], [150, 6], [250, 5], [1e9, 4]]).find(r => w <= r[0])[1];
/* borrão total no plano do objeto, em mm (o que o fio duplo mede) */
RT.blur = C => Math.hypot(C.Uf, C.Ug) / (1 + C.bN / C.aN);
RT.snrReq = (c, w) => { const B = c.crit.classe === 'B', t = c.src.tipo, k = c.src.kv; if (t === 'rx') return k <= 50 ? (B ? 150 : 100) : k <= 150 ? (B ? 120 : 70) : w <= 50 || k <= 250 ? (B ? 100 : 70) : 70; if (t === 'yb169') return B ? (w <= 5 ? 120 : 100) : 70; return B && w <= (t === 'co60' ? 100 : 50) ? 100 : 70; };
/* tensão máxima do tubo (ISO 17636-1, anexo C) */
RT.kvMax = (mat, w) => Math.round(mat === 'aluminio' ? (w <= 10 ? 40 + 2.5 * w : 24 * w ** .43) : mat === 'niquel' ? (w <= 10 ? 120 + 9 * w : 48 * w ** .65) : w <= 10 ? 100 + 7.5 * w : 40 * w ** .64);
function iqiParts(C) {
  const q = C.cfg.iqi, out = [];
  if (q.duplex) { const f = { grupo: 'duplex', itens: [] }, tp = C.cfg.tec.tipo, near = tp === 'pdvd', fc = tp === 'pano', x = C.W.capHalf + 13, fac = Math.min(16, C.rad.ratio(W_, 21, C.wBase)), sb = C.s0 + clamp(-q.dv * .55, -60, 60) + (near ? Math.PI * C.Ro : 0);
    RT.DUPLEX.forEach((dm, n) => { if (!dm) return; const y = sb + (n - 7) * 3.8; f.itens.push({ nome: 'D' + n, dup: n, d: dm, solids: [-1, 1].map(k => solid(C, 'cylx', x, y + k * dm, fc ? C.T + dm : -dm, [5, dm / 2, dm / 2], { fac })) }); }); out.push(f); }
  if (q.tipo === 'none') return out;
  const req = RT.iqiReq(C), film = q.lado === 'filme', tp = C.cfg.tec.tipo, s = C.s0 + q.dv, W = C.W;
  // face onde o IQI encosta: lado da fonte é a face externa na chapa, a interna na panorâmica e na PDVS, a externa oposta na PDVD
  const near = tp === 'pdvd' && !film; const face = tp === 'chapa' ? (film ? 1 : 0) : near ? 0 : film ? 0 : 1, sBase = near ? s + Math.PI * C.Ro : s;
  const h = face ? W.inH : W.capH, lim = r => film ? Math.min(h + r, C.cfg.tec.ofd - r - .05) : h + r, dep = r => face ? C.T + lim(r) : -lim(r), // do lado do filme o IQI não passa do cassete
    metal = q.tipo === 'furo' ? 1 : 1;
  const L = clamp(q.comp, 10, 50) / 2;
  if (q.tipo === 'furo') {
    const n = q.auto ? req.asme.furo : q.furo, th = n * .0254, side = W.capHalf + 9, base = face ? C.T : 0, d0 = dep(th / 2); // calço iguala o reforço
    const f = { grupo: 'furo', n, th, itens: [] };
    f.itens.push({ nome: 'placa', solids: [solid(C, 'box', side, sBase, d0, [6.35, 19, th / 2], { fac: metal }), solid(C, 'box', side, sBase, (base + (face ? C.T + h : -h)) / 2, [8, 21, Math.max(.05, h / 2)], { fac: metal })] });
    [[4, 13], [1, 3], [2, -7]].forEach(([m, y]) => { const dm = Math.max(m * th, m === 1 ? .254 : m === 2 ? .508 : 1.016); f.itens.push({ nome: m + 'T', furo: m, d: dm, solids: [solid(C, 'cyl', side, sBase + y, d0, [dm / 2, dm / 2, th / 2], { fac: -metal })] }); });
    out.push(f); return out;
  }
  const iso = q.tipo === 'iso', tab = iso ? RT.ISO_W : RT.ASTM_W, need = iso ? (req.iso || 11) : req.asme.fio; let list;
  if (iso) { const c = q.auto ? (need <= 7 ? 1 : need <= 12 ? 6 : need <= 16 ? 10 : 13) : q.set; list = Array.from({ length: 7 }, (_, i) => c + i); }
  else { const c = q.auto ? (need <= 6 ? 1 : need <= 11 ? 6 : need <= 16 ? 11 : 16) : q.set; list = Array.from({ length: 6 }, (_, i) => c + i); }
  const f = { grupo: 'fio', iso, need, itens: [] }, gap = 5;
  list.forEach((n, i) => { const dm = tab[n]; if (!dm) return; const y = sBase + (i - (list.length - 1) / 2) * gap; f.itens.push({ nome: (iso ? 'W' : 'nº ') + n, n, d: dm, y, solids: [solid(C, 'cylx', 0, y, dep(dm / 2), [L, dm / 2, dm / 2], { fac: metal })] }); });
  out.push(f); return out;
}

/* ---------- rasterização de sólidos na região do filme ---------- */
function boxBlur(A, nx, ny, wx, wy, tmp) { // caixa com largura fracionária em pixels
  const pass = (src, dst, n, m, st, sk, w) => { if (w < .05) { if (src !== dst) dst.set(src.subarray(0, nx * ny)); return; }
    const h = w / 2, P = new Float64Array(n + 1); for (let j = 0; j < m; j++) { const o = j * sk; P[0] = 0; for (let i = 0; i < n; i++) P[i + 1] = P[i] + src[o + i * st];
      const f0 = src[o], f1 = src[o + (n - 1) * st], at = x => { if (x <= 0) return x * f0; if (x >= n) return P[n] + (x - n) * f1; const i = x | 0; return P[i] + (P[Math.min(n, i + 1)] - P[i]) * (x - i); };
      for (let i = 0; i < n; i++) dst[o + i * st] = (at(i + .5 + h) - at(i + .5 - h)) / w; } };
  tmp = tmp || new Float32Array(nx * ny); pass(A, tmp, nx, ny, 1, nx, wx); pass(tmp, A, ny, nx, nx, 1, wy);
}
RT.boxBlur = boxBlur;
/* mancha no filme de um conjunto de sólidos ou de um relevo: devolve {i0,j0,nx,ny,A} já com a penumbra geométrica */
function patch(C, G, g) {
  const boxes = []; let Ug = 0, nU = 0, aAng = 0, nA = 0;
  const px = G.px, addB = (us, vs, extra) => boxes.push([Math.min(...us) - extra, Math.max(...us) + extra, Math.min(...vs) - extra, Math.max(...vs) + extra]);
  const S = C.S, sol = [];
  for (const p of g.solids || []) {
    const pc = C.project(p.c); if (!pc) continue; const r = p.r.slice(); let k = 1; const rm = .62 * px / pc.mag;
    for (let i = 0; i < 3; i++) if (r[i] < rm && !(p.kind === 'cylx' && i === 0) && (p.kind === 'box' || i < 2 || p.kind === 'cylx')) { k *= r[i] / rm; r[i] = rm; }
    if (p.kind === 'cylx' && r[2] !== p.r[2]) k = (p.r[1] / r[1]) ** 2;
    const us = [], vs = []; for (let c = 0; c < 8; c++) { let q = p.c; for (let i = 0; i < 3; i++) q = add3(q, p.ax[i], r[i] * (c >> i & 1 ? 1 : -1)); const h = C.project(q); if (h) { us.push(h.u); vs.push(h.v); } }
    if (us.length < 8) continue; if (Math.max(...vs) - Math.min(...vs) > 4 * C.vLim + 200) continue;
    addB(us, vs, px); sol.push([p, r, k, boxes[boxes.length - 1]]); Ug += C.foco * pc.b / pc.a; nU++;
    if (p.kind === 'box') { const thin = p.r[0] < p.r[1] ? (p.r[0] < p.r[2] ? 0 : 2) : (p.r[1] < p.r[2] ? 1 : 2), d = add3(p.c, S, -1), L = Math.hypot(...d); aAng += Math.asin(Math.min(1, Math.abs(dot(d, p.ax[thin])) / L)); nA++; }
  }
  const sf = [];
  if (g.surf) { const f = g.surf, xa = f.x0 == null ? -f.x : f.x0, xb = f.x1 == null ? f.x : f.x1, dep = f.side ? C.T : 0;
    for (const q of C.surfs) { if (q.side !== f.side) continue; const us = [], vs = [], n = Math.max(4, Math.ceil((f.y2 - f.y1) / 6)); let ok = 0;
      for (let i = 0; i <= n; i++) for (const x of [xa, xb]) { const s = f.y1 + (f.y2 - f.y1) * i / n; let a = 0; if (C.pipe) { a = (s - C.s0) / C.Ro; a = Math.atan2(Math.sin(a), Math.cos(a)); const nearW = C.S[2] > 0 && Math.abs(a) > Math.PI / 2; if (C.cfg.tec.tipo !== 'pano' && nearW !== (q.id < 2)) continue; }
        const h = C.project(C.place(x, s, dep).p); if (h) { us.push(h.u); vs.push(h.v); ok++; } }
      if (ok < 3) continue; const o = us.map((_, i) => i); addB(us, vs, 2 * px); sf.push([q, f, boxes[boxes.length - 1]]); Ug += q.Ug; nU++; } }
  if (!boxes.length) return null; Ug /= nU; const Ui = C.Uf, pad = Ug / 2 + Ui * 1.2 + px;
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; boxes.forEach(b => { u0 = Math.min(u0, b[0]); u1 = Math.max(u1, b[1]); v0 = Math.min(v0, b[2]); v1 = Math.max(v1, b[3]); });
  const out = { Ug, ang: nA ? aAng / nA / DEG : null, box: [u0, u1, v0, v1] };
  const i0 = Math.max(0, Math.floor((v0 - pad - G.v0) / px)), i1 = Math.min(G.nx, Math.ceil((v1 + pad - G.v0) / px)), j0 = Math.max(0, Math.floor((u0 - pad - G.u0) / px)), j1 = Math.min(G.ny, Math.ceil((u1 + pad - G.u0) / px)), nx = i1 - i0, ny = j1 - j0;
  if (nx < 1 || ny < 1) { out.fora = true; return out; }
  const A = new Float32Array(nx * ny), Qp = [0, 0, 0];
  const range = b => [Math.max(i0, Math.floor((b[2] - G.v0) / px)), Math.min(i1, Math.ceil((b[3] - G.v0) / px)), Math.max(j0, Math.floor((b[0] - G.u0) / px)), Math.min(j1, Math.ceil((b[1] - G.u0) / px))];
  for (const [p, r, k, b] of sol) {
    const [a0, a1, b0, b1] = range(b), o = add3(S, p.c, -1), ox = dot(o, p.ax[0]) / r[0], oy = dot(o, p.ax[1]) / r[1], oz = dot(o, p.ax[2]) / r[2], X = p.ax[0], Y = p.ax[1], Z = p.ax[2], f = p.fac * k, kd = p.kind;
    for (let j = b0; j < b1; j++) for (let i = a0; i < a1; i++) {
      C.film(G.u0 + (j + .5) * px, G.v0 + (i + .5) * px, Qp); let dx = Qp[0] - S[0], dy = Qp[1] - S[1], dz = Qp[2] - S[2]; const L = Math.sqrt(dx * dx + dy * dy + dz * dz); dx /= L; dy /= L; dz /= L;
      const lx = (dx * X[0] + dy * X[1] + dz * X[2]) / r[0], ly = (dx * Y[0] + dy * Y[1] + dz * Y[2]) / r[1], lz = (dx * Z[0] + dy * Z[1] + dz * Z[2]) / r[2]; let t0, t1;
      const slab = (o, d, q) => { if (Math.abs(d) < 1e-12) { if (Math.abs(o) > 1) q[1] = -1e9; return; } let a = (-1 - o) / d, b = (1 - o) / d; if (a > b) { const c = a; a = b; b = c; } if (a > q[0]) q[0] = a; if (b < q[1]) q[1] = b; };
      if (kd === 'ell') { const A2 = lx * lx + ly * ly + lz * lz, B2 = ox * lx + oy * ly + oz * lz, C2 = ox * ox + oy * oy + oz * oz - 1, q = B2 * B2 - A2 * C2; if (q <= 0) continue; const s = Math.sqrt(q); t0 = (-B2 - s) / A2; t1 = (-B2 + s) / A2; }
      else { SL[0] = -1e9; SL[1] = 1e9;
        if (kd === 'box') { slab(ox, lx, SL); slab(oy, ly, SL); slab(oz, lz, SL); }
        else { const cx = kd === 'cylx'; slab(cx ? ox : oz, cx ? lx : lz, SL); const a = cx ? ly : lx, b = cx ? lz : ly, c = cx ? oy : ox, d = cx ? oz : oy, A2 = a * a + b * b, B2 = a * c + b * d, q = B2 * B2 - A2 * (c * c + d * d - 1); if (q <= 0) continue; const s = Math.sqrt(q); SL[0] = Math.max(SL[0], (-B2 - s) / A2); SL[1] = Math.min(SL[1], (-B2 + s) / A2); }
        t0 = SL[0]; t1 = SL[1]; }
      if (p.clip) { const n = p.clip.n, dn = (dx * n[0] + dy * n[1] + dz * n[2]) * p.clip.sg, on = (S[0] * n[0] + S[1] * n[1] + S[2] * n[2] - p.clip.k) * p.clip.sg, tc = -on / dn; if (dn > 0) t0 = Math.max(t0, tc); else t1 = Math.min(t1, tc); }
      if (t1 > t0) A[(j - j0) * nx + i - i0] += (t1 - t0) * f;
    }
  }
  for (const [q, f, b] of sf) {
    const [a0, a1, b0, b1] = range(b), Rr = q.side ? C.Ri : C.Ro, sg = q.id < 2 ? -1 : 1;
    for (let j = b0; j < b1; j++) for (let i = a0; i < a1; i++) {
      C.film(G.u0 + (j + .5) * px, G.v0 + (i + .5) * px, Qp); let dx = Qp[0] - S[0], dy = Qp[1] - S[1], dz = Qp[2] - S[2]; const L = Math.sqrt(dx * dx + dy * dy + dz * dz); dx /= L; dy /= L; dz /= L; let x, s, c;
      if (!C.pipe) { const t = (S[2] + (q.side ? C.T : 0)) / -dz; x = S[0] + dx * t; s = C.s0 + S[1] + dy * t; c = -dz; }
      else { const A2 = dy * dy + dz * dz, B2 = S[1] * dy + S[2] * dz, w = B2 * B2 - A2 * (S[1] * S[1] + S[2] * S[2] - Rr * Rr); if (w <= 0) continue; const t = (-B2 + sg * Math.sqrt(w)) / A2, y = S[1] + dy * t, z = S[2] + dz * t; x = S[0] + dx * t; c = Math.max(.12, Math.abs(dy * y + dz * z) / Rr);
        s = C.s0 + Math.atan2(y, -z) * C.Ro; const m = (f.y1 + f.y2) / 2; s += Math.round((m - s) / C.len) * C.len; }
      if (s < f.y1 || s > f.y2) continue; const h = f.f(x, s); if (h) A[(j - j0) * nx + i - i0] += h / c;
    }
  }
  boxBlur(A, nx, ny, Ug / px, Ug / px);
  Object.assign(out, { i0, j0, nx, ny, A }); return out;
}
const SL = [0, 0];

/* visibilidade: compara o contraste depois das penumbras com o grão do filme */
RT.LIMIAR = 3.2; RT.DMIN = .012; // o olho perde sombras largas e difusas: o contraste é reduzido pela largura
function visib(C, G, pt, wloc, ws, dist, lenMax) {
  const { nx, ny } = pt, B = pt.A.slice(), u = C.Uf / G.px, tmp = new Float32Array(nx * ny); boxBlur(B, nx, ny, u, u, tmp); boxBlur(B, nx, ny, u, u, tmp);
  let pk = 0, sum = 0; for (let i = 0; i < B.length; i++) { const a = Math.abs(B[i]); if (a > Math.abs(pk)) pk = B[i]; } if (!pk) return { dw: 0, dD: 0, snr: 0, nivel: 0 };
  const th = Math.abs(pk) * .35; let i0 = nx, i1 = 0, j0 = ny, j1 = 0; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = Math.abs(B[j * nx + i]); if (a > th) { sum += a; if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; } }
  const D0 = C.dens(wloc, ws, dist), dD = C.dens(Math.max(0, wloc + pk), ws, dist) - D0, area = sum / Math.abs(pk) * G.px * G.px, major = Math.max(i1 - i0 + 1, j1 - j0 + 1) * G.px, wid = area / major;
  const Ae = Math.min(area, Math.min(major, lenMax || 8) * Math.min(3, wid)), sig = RT.sigma(D0, C.filmT), dm = C.dig ? .35 : 1, snr = Math.abs(dD) / sig * Math.sqrt(Ae) / .0886 * .3;
  const dE = Math.abs(dD) / Math.pow(Math.max(1, wid / 1.2), .7);
  let nivel = snr >= RT.LIMIAR * 2 && dE >= .025 * dm ? 3 : snr >= RT.LIMIAR && dE >= RT.DMIN * dm ? 2 : snr >= RT.LIMIAR * .6 && dE >= .004 * dm ? 1 : 0;
  if (C.dig ? D0 > 3.95 : D0 > 4.5 || D0 < .8) nivel = Math.min(nivel, 1);
  return { dw: pk, dD, snr, nivel, D0, w: (i1 - i0 + 1) * G.px, h: (j1 - j0 + 1) * G.px, cv: G.v0 + (pt.i0 + (i0 + i1 + 1) / 2) * G.px, cu: G.u0 + (pt.j0 + (j0 + j1 + 1) / 2) * G.px };
}

/* ---------- filme: gera a radiografia em etapas (gerador) ---------- */
let gN = null; // ruído gaussiano reaproveitado
function gauss() { if (gN) return gN; const n = 1 << 20, r = RT.rng(20261), a = new Float32Array(n); for (let i = 0; i < n; i += 2) { const m = Math.sqrt(-2 * Math.log(r() + 1e-12)), t = 6.2831853 * r(); a[i] = m * Math.cos(t); a[i + 1] = m * Math.sin(t); } return gN = a; }
RT.shoot = function* (C, px, marks) {
  const tc = C.cfg.tec, V = C.vLim, nx = Math.round(2 * V / px), ny = Math.round(tc.filmW / px), G = { px, nx, ny, v0: -V, u0: C.uC - tc.filmW / 2 }, N = nx * ny;
  const base = new Float32Array(N), dist = new Float32Array(N), tmp = new Float32Array(N), sfs = C.surfs.map(q => ({ q, A: new Float32Array(N) }));
  for (let j = 0; j < ny; j++) { const u = G.u0 + (j + .5) * px; for (let i = 0; i < nx; i++) { trace(C, u, G.v0 + (i + .5) * px, true); const k = j * nx + i; base[k] = R[0]; dist[k] = R[5]; for (const s of sfs) s.A[k] = R[s.q.id + 1]; } if (j % 40 === 39) yield .45 * j / ny; }
  const w = base.slice(); for (const s of sfs) { const b = s.q.Ug / px; boxBlur(s.A, nx, ny, b, b, tmp); for (let k = 0; k < N; k++) w[k] += s.A[k]; yield .5; }
  const put = pt => { if (!pt || pt.fora) return; for (let j = 0; j < pt.ny; j++) { const o = (pt.j0 + j) * nx + pt.i0, q = j * pt.nx; for (let i = 0; i < pt.nx; i++) w[o + i] += pt.A[q + i]; } };
  const res = [], loc = (u, v) => { const wl = pathAt(C, u, v, true), d = R[5]; return [wl, pathAt(C, u, v, false), d]; };
  for (const g of C.parts) { if (g.film) continue; const pt = patch(C, G, g), o = { id: g.def.id }; if (!pt || pt.fora) o.fora = true; else { const [a, b, d] = loc((Math.max(G.u0, pt.box[0]) + Math.min(G.u0 + ny * px, pt.box[1])) / 2, clamp((pt.box[2] + pt.box[3]) / 2, -V, V)); Object.assign(o, visib(C, G, pt, a, b, d), { Ug: pt.Ug, ang: pt.ang }); put(pt); } if (pt) o.box = pt.box; res.push(o); }
  yield .6;
  const iq = []; for (const f of C.iqi) for (const it of f.itens) { const pt = patch(C, G, it); if (!pt || pt.fora) { iq.push({ it, f, fora: true }); continue; }
    const [a, b, d] = loc(clamp((pt.box[0] + pt.box[1]) / 2, G.u0, G.u0 + ny * px), clamp((pt.box[2] + pt.box[3]) / 2, -V, V)); iq.push(Object.assign({ it, f, box: pt.box, Ug: pt.Ug }, visib(C, G, pt, a, b, d))); put(pt); }
  yield .65;
  // dose
  const rad = C.rad, K = rad.K0 * C.tempo * 1e6, E = new Float32Array(N), P = rad.P, Sc = rad.Sc, st = rad.step, nm = rad.n - 2, sm = base.slice(); boxBlur(sm, nx, ny, 12 / px, 12 / px, tmp);
  const mk = marks ? marks(G, C) : null, back = C.backF;
  for (let k = 0; k < N; k++) { let x = w[k] / st; if (mk && mk.chumbo[k]) x += mk.chumbo[k] * .8; if (x < 0) x = 0; else if (x > nm) x = nm; const i = x | 0, p = P[i] + (P[i + 1] - P[i]) * (x - i); let y = sm[k] / st; if (y > nm) y = nm; const m = y | 0, sc = Sc[m] + (Sc[m + 1] - Sc[m]) * (y - m), tr = P[m] + sc;
    E[k] = K / (dist[k] * dist[k]) * (p + sc + back * tr * (mk && mk.B[k] && !C.cfg.film.back ? .35 : 1)); }
  yield .8;
  const ui = C.Uf / px; boxBlur(E, nx, ny, ui, ui, tmp); boxBlur(E, nx, ny, ui, ui, tmp); yield .9;
  const F = C.filmT, n = gauss(), sg = C.cfg.film.grao ? .0886 / Math.max(px, .05) : 0, D = E;
  // tabela dose -> densidade e densidade -> grão; o grão é levemente aglomerado e há uma nuvem suave de revelação
  const nT = 4096, mx = RT.doseFor(F.dig ? 4 : Math.min(F.S * .985, 7), F), TD = new Float32Array(nT + 2), TS = new Float32Array(1024); for (let i = 0; i < nT + 2; i++) TD[i] = RT.density(mx * (i / nT) ** 2, F); for (let i = 0; i < 1024; i++) TS[i] = RT.sigma(i / 128, F) * sg;
  const gn = (x, y) => n[(y * 7919 + x * 31 + ((x * y) >> 5)) & 1048575], cl = F.dig || px > .2 ? 0 : .42, nr = 1 / Math.sqrt(1 + 2 * cl * cl), GX = Math.ceil(nx * px / 11) + 3, cloud = new Float32Array(GX * (Math.ceil(ny * px / 11) + 3)); for (let i = 0; i < cloud.length; i++) cloud[i] = F.dig || !sg ? 0 : .011 * n[(i * 977 + 13) & 1048575];
  for (let j = 0; j < ny; j++) { const cy = j * px / 11, jj = cy | 0, fy = cy - jj; for (let i = 0; i < nx; i++) { const k = j * nx + i, q = Math.sqrt(Math.min(1, E[k] / mx)) * nT, a = q | 0; let d = TD[a] + (TD[a + 1] - TD[a]) * (q - a);
    if (sg) { const cx = i * px / 11, ii = cx | 0, fx = cx - ii, c0 = jj * GX + ii; d += TS[Math.min(1023, d * 128 | 0)] * nr * (gn(i, j) + cl * (gn(i + 1, j) + gn(i, j + 1))) + d * .4 * ((cloud[c0] * (1 - fx) + cloud[c0 + 1] * fx) * (1 - fy) + (cloud[c0 + GX] * (1 - fx) + cloud[c0 + GX + 1] * fx) * fy); }
    D[k] = F.dig ? (d < 0 ? 0 : d > 4 ? 4 : d) : d < .15 ? .15 : d; } }
  for (const g of C.parts) if (g.film) artefact(C, G, g, D);
  yield 1;
  return { G, D, defs: res, iqi: iq, C };
};
/* artefatos de filme: entram direto na densidade, sem penumbra */
function artefact(C, G, g, D) {
  const d = g.def, r = RT.rng(d.seed), v = d.y + d.comp / 2 - C.s0, u = C.cen.u + d.x, px = G.px, put = (vv, uu, a, w) => { const n = Math.ceil(w / px); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const X = Math.round((vv - G.v0) / px) + i, Y = Math.round((uu - G.u0) / px) + j, q = Math.hypot(i, j) * px / w; if (q > 1 || X < 0 || Y < 0 || X >= G.nx || Y >= G.ny) continue; const k = Y * G.nx + X, t = D[k] + a * (1 - q); D[k] = a > 0 ? Math.max(D[k], Math.min(t, D[k] + a * .5)) : Math.max(.2, t); } };
  let vv = v; if (C.pipe) vv = ((v + C.len / 2) % C.len + C.len) % C.len - C.len / 2;
  if (d.type === 'art-risco') { const sl = (r() - .5) * .5; for (let t = -d.larg / 2; t <= d.larg / 2; t += px * .7) put(vv + t * sl + .4 * noise1(t / 9), u + t, -.12, .13); }
  if (d.type === 'art-unha') for (let a = -1.1; a <= 1.1; a += px / d.raio * .6) put(vv + Math.cos(a) * d.raio, u + Math.sin(a) * d.raio, .55 * (1 - Math.abs(a) / 1.3), .16 + .3 * (1 - Math.abs(a) / 1.1));
  if (d.type === 'art-gota') { const n = Math.ceil(d.raio * 1.2 / px), ci = Math.round((vv - G.v0) / px), cj = Math.round((u - G.u0) / px); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const X = ci + i, Y = cj + j; if (X < 0 || Y < 0 || X >= G.nx || Y >= G.ny) continue; const a = Math.atan2(j, i), q = Math.hypot(i, j) * px / (d.raio * (1 + .08 * Math.sin(3 * a + d.seed % 6))); if (q < 1) D[Y * G.nx + X] -= .05 + (q > .88 ? .12 * Math.sin((q - .88) / .12 * Math.PI) : 0); } }
}

/* ---------- verificação da técnica ---------- */
RT.check = function (C, film) {
  const c = C.cfg, f1 = RT.f1, w = C.T, tp = c.tec.tipo, cl = c.crit.classe, B = cl === 'B', rx = c.src.tipo === 'rx', S = RT.SOURCES[c.src.tipo], out = [], add = (g, ok, nome, val, req) => out.push({ g, ok, nome, val, req });
  const lim = w < 50 ? .51 : w <= 75 ? .76 : w <= 100 ? 1.02 : 1.78, dmin = rx ? 1.8 : 2, isoD = B ? 2.3 : 2, w0 = C.wBase, fe = c.mat !== 'aluminio';
  const isoN = C.dig ? 'ISO 17636-2' : 'ISO 17636-1';
  // geometria
  add('Geometria', C.Ug <= lim, 'Penumbra geométrica (ASME V)', f1(C.Ug, 2) + ' mm', 'máx. ' + f1(lim, 2) + ' mm');
  const bE = tp !== 'pdvd' && C.bN < 1.2 * w ? w : C.bN, fB = B || c.crit.planar, red = tp === 'pano' ? .5 : 1, fd = (fB ? 15 : 7.5) * Math.pow(bE, 2 / 3), fdv = C.aN / C.foco, cheio = fdv >= fd - .5;
  add('Geometria', cheio || fdv >= fd * red - .5, 'Distância f/d (' + isoN + ', classe ' + cl + (fB && !B ? ', defeitos planos' : '') + ')', f1(fdv, 0), 'mín. ' + f1(fd, 0) + (red < 1 ? ', ou ' + f1(fd * red, 0) + ' com a fonte no centro, se o IQI for atendido' : ''));
  if (tp === 'pdvd') { const De = c.weld.D, lg = 2 * C.W.capHalf, sep = Math.abs(C.nearShift || 0) / lg - 1, el = sep > -.6;
    add('Geometria', De <= 100 && w <= 8 && lg <= De / 4, 'Limites da elipse (ISO 17636-1)', 'De ' + f1(De) + ', t ' + f1(w) + ', cordão ' + f1(lg) + ' mm', 'De até 100, t até 8, cordão até ' + f1(De / 4) + ' mm');
    add('Geometria', el ? sep >= .4 && sep <= 1.8 : null, el ? 'Separação das duas imagens' : 'Imagens sobrepostas (técnica perpendicular)', el ? f1(sep, 1) + ' largura de cordão' : 'sobrepostas', el ? 'cerca de 1 largura' : 'usar só quando a elipse não for possível, com 3 exposições a 60° ou 120°'); }
  // energia e receptor
  if (rx) { const k = RT.kvMax(c.mat, w0), ex = c.mat === 'niquel' ? 60 : fe ? 50 : 30; add('Energia', c.src.kv <= k, 'Tensão máxima do tubo (' + isoN + ')', c.src.kv + ' kV', 'até ' + k + ' kV para ' + f1(w0) + ' mm' + (c.src.kv > k && c.src.kv <= k + ex ? '. Até ' + ex + ' kV a mais só com variação de espessura' : '')); }
  else if (fe) { const r = S.w[B ? 1 : 0].slice(), ac = c.crit.acordo && c.src.tipo === 'ir192'; if (ac) r[0] = 10; add('Energia', w0 >= r[0] && w0 <= r[1], 'Espessura para ' + S.nome + ' (' + isoN + ', classe ' + cl + ')', f1(w0) + ' mm', r[0] + ' a ' + r[1] + ' mm' + (ac ? ', por acordo' : '')); }
  else { const r = S.wAl && S.wAl[B ? 1 : 0]; add('Energia', !!r && w0 >= r[0] && w0 <= r[1], 'Espessura de alumínio para ' + S.nome + ' (' + isoN + ', classe ' + cl + ')', f1(w0) + ' mm', r ? r[0] + ' a ' + r[1] + ' mm' : 'a norma não prevê esta fonte para alumínio nesta classe'); }
  if (!rx) { const p = c.src.transito / (C.tempo * 60) * 100; add('Energia', p <= 10, 'Tempo de ida e volta da fonte', f1(p, 0) + '% da exposição', 'máx. 10%'); }
  if (!C.dig) { const n = +c.film.classe.slice(1), mx = B ? (rx && c.src.kv <= (fe ? 250 : 150) ? 3 : 4) : 5; add('Filme', n <= mx, 'Classe do filme (ISO 17636-1, classe ' + cl + ')', c.film.classe, 'C' + mx + ' ou mais fino');
    add('Filme', C.Dcen >= dmin && C.Dcen <= 4, 'Densidade no centro do cordão (ASME V)', f1(C.Dcen, 2), f1(dmin) + ' a 4,0');
    add('Filme', C.Dlo >= isoD && C.Dhi <= 4, 'Densidade em toda a região (ISO, classe ' + cl + ')', f1(C.Dlo, 2) + ' a ' + f1(C.Dhi, 2), 'mín. ' + f1(isoD) + ', máx. pelo negatoscópio (usado 4,0)');
    const lo = (C.Dlo / C.Dcen - 1) * 100, hi = (C.Dhi / C.Dcen - 1) * 100; add('Filme', lo >= -15 && hi <= 30, 'Variação em relação ao IQI (ASME V)', f1(lo, 0) + '% a +' + f1(hi, 0) + '%', '−15% a +30%'); }
  else { const sn = RT.snrN(C.Dcen, C.filmT), rq = RT.snrReq(c, w0), u = RT.blur(C), nd = RT.DUPLEX.reduce((a, d, i) => d && 2 * d >= u ? i : a, 0), dq = RT.duplexReq(tp === 'pdvs' ? w : w0, cl);
    add('Detector', sn >= rq, 'SNR normalizada (ISO 17636-2, classe ' + cl + ')', f1(sn, 0), 'mín. ' + rq); add('Detector', C.Dhi < 3.8, 'Saturação do detector', f1(C.Dhi * 25, 0) + '% do máximo', 'abaixo de 95%');
    add('Detector', nd >= dq, 'Fio duplo (ISO 19232-5, classe ' + cl + ')', nd ? 'D' + nd + ', SRb ' + f1(u / 2, 2) + ' mm' : 'nenhum par separado', 'D' + dq + ', SRb ' + f1(RT.DUPLEX[dq], 2) + ' mm'); }
  const req = RT.iqiReq(C);
  if (film && c.iqi.tipo !== 'none') {
    const L = film.iqi.filter(q => q.f.grupo === 'fio'), vis = q => !q.fora && q.nivel >= 2;
    if (L.length) { const iso = L[0].f.iso, v = L.filter(vis), best = v.length ? v.reduce((a, b) => a.it.d < b.it.d ? a : b) : null, need = iso ? req.iso : req.asme.fio, tab = iso ? RT.ISO_W : RT.ASTM_W;
      if (need == null) add('IQI', null, 'Fio essencial (ISO 19232-3)', best ? best.it.nome + ' visível' : 'nenhum fio visível', tp === 'pdvs' ? 'nesta técnica o IQI vai do lado do filme' : 'do lado do filme a norma pede exposição comparativa');
      else add('IQI', !!best && best.it.d <= tab[need] + 1e-6, iso ? 'Fio essencial (ISO 19232-3, classe ' + cl + ')' : 'Fio essencial (ASME V, T-276)', best ? best.it.nome + ' (' + f1(best.it.d, 2) + ' mm) visível' : 'nenhum fio visível', (iso ? 'W' : 'nº ') + need + ' (' + f1(tab[need], 2) + ' mm)' + (req.menos ? ', já com a redução por acordo' : '')); }
    else { const h = film.iqi.filter(q => q.it.furo && vis(q)).map(q => q.it.nome).sort(), p = film.iqi.find(q => q.f.grupo === 'furo'), n = p && p.f.n; add('IQI', h.includes('2T') && n <= req.asme.furo, 'Furo essencial 2T (ASME V, T-276)', 'IQI ' + n + ', ' + (h.length ? h.join(', ') + ' visível' : 'nenhum furo visível'), 'IQI ' + req.asme.furo + ', furo 2T'); }
    if (tp === 'pano' && c.weld.D >= 200) add('IQI', null, 'Quantidade de IQIs na panorâmica', 'conferir na junta', 'pelo menos 3, igualmente espaçados');
  } else if (c.iqi.tipo === 'none') add('IQI', false, 'IQI', 'sem IQI', 'obrigatório na radiografia');
  if (!c.film.back) add(C.dig ? 'Detector' : 'Filme', false, 'Retroespalhamento (ASME V)', 'letra B clara', 'nenhuma imagem clara da letra B sobre fundo escuro');
  return out;
};
RT.nExp = function (C) { const c = C.cfg, u = c.crit.classe === 'B' ? C.useB : C.useA, tp = c.tec.tipo; if (tp === 'pano') return 1; const n = Math.max(1, Math.ceil(C.len / Math.max(1, Math.min(u, c.tec.filmL)) - 1e-6)); if (tp === 'pdvd') return Math.abs(C.nearShift || 0) > C.W.capHalf * 1.5 && C.T / c.weld.D < .12 ? 2 : 3; return tp === 'pdvs' ? Math.max(3, n) : n; };

/* ---------- laudo por critério de aceitação (resumo para estudo) ---------- */
RT.CODES = { asme8: 'ASME VIII Div. 1, UW-51 (radiografia total)', b313: 'ASME B31.3, serviço cíclico severo', api: 'API 1104 (solda circunferencial)', isoB: 'ISO 10675-1 nível 1 (ISO 5817 B)', isoC: 'ISO 10675-1 nível 2 (ISO 5817 C)', isoD: 'ISO 10675-1 nível 3 (ISO 5817 D)' };
const GRUPO = t => /^trinca/.test(t) ? 'trinca' : /^lof/.test(t) ? 'fusao' : t === 'lop' ? 'lop' : t === 'lop-lado' ? 'lopd' : /^escoria/.test(t) ? 'esc' : t === 'cordao-oco' ? 'oco' : t;
/* critério usado fora do que ele cobre: devolve o aviso, ou null */
RT.foraCodigo = function (c, code) {
  const ch = c.tec.tipo === 'chapa'; if (code === 'api') return ch ? 'A API 1104 vale para solda de tubo, não para chapa.' : c.mat !== 'aco' ? 'A API 1104 vale para aço carbono e baixa liga.' : null;
  if (/^iso/.test(code) && c.mat === 'aluminio') return 'A ISO 10675-1 cobre aço, níquel e titânio. Para alumínio, a norma é a ISO 10675-2.'; if (code === 'b313' && ch) return 'O ASME B31.3 é de tubulação, não de chapa.'; return null;
};
/* d = defeito, f = leitura dele no filme, L = todos os visíveis; devolve [aceito (true, false ou null), motivo] */
RT.judge = function (C, d, f, L, code) {
  const T = C.T, f1 = RT.f1, g = GRUPO(d.type), c = d.comp, mm = v => f1(v) + ' mm', lim = (v, m, n) => [v <= m + 1e-6, n + ' ' + mm(v) + ', limite ' + mm(m)], m2 = (a, b) => a[0] ? (b[0] && /soma/.test(b[1]) && / 0,0 mm/.test(b[1]) ? a : b) : a;
  // maior soma de comprimentos do mesmo grupo numa janela
  const soma = (gs, win) => { const I = L.filter(e => gs.includes(GRUPO(e.type))).map(e => [e.y, e.y + (GRUPO(e.type) === 'perfuracao' ? e.dm : e.comp), code === 'api' && e.type === 'escoria-linhas' && e.larg > .8 ? 2 : 1]); let mx = 0; for (const [a] of I) { let s = 0; for (const [p, q, k] of I) s += k * Math.max(0, Math.min(q, a + win) - Math.max(p, a)); mx = Math.max(mx, s); } return mx; };
  // ASME: indicações alinhadas só somam quando há mais de uma e a distância entre elas é de até 6 vezes a maior
  const alinhadas = () => { const I = L.filter(e => /^(esc|oco)$/.test(GRUPO(e.type))).sort((a, b) => a.y - b.y); let g = [], mx = 0; const fim = () => { if (g.length > 1 && g.some(e => e.id === d.id)) for (const a of g) mx = Math.max(mx, g.reduce((s, e) => s + Math.max(0, Math.min(e.y + e.comp, a.y + 12 * T) - Math.max(e.y, a.y)), 0)); g = []; };
    for (const e of I) { const u = g[g.length - 1]; if (u && e.y - u.y - u.comp > 6 * Math.max(...g.map(q => q.comp), e.comp)) fim(); g.push(e); } fim(); return mx; };
  const dens = f.D0 + f.dD <= C.dens(C.wBase, C.wBase, C.sfd) + .02, rd = d.type === 'poro-agrupado' ? d.dm * 1.5 : d.type === 'poro-alinhado' ? d.dm * 1.4 : d.type === 'tungstenio' ? d.dm : d.dm;
  if (g === 'respingo') return [true, 'não é defeito interno. Remover e repetir se atrapalhar a leitura'];
  if (g === 'penetracao') { const n = ['isoB', 'isoC', 'isoD'].indexOf(code); return n < 0 ? [null, 'avaliar pela inspeção visual e dimensional'] : lim(d.alt, T <= 3 ? 1 + [.1, .3, .6][n] * d.larg : Math.min(1 + [.2, .6, 1][n] * d.larg, [3, 4, 5][n]), 'altura'); }
  if (code === 'asme8' || code === 'b313') {
    if (g === 'trinca') return [false, 'trinca: nenhuma é aceita']; if (g === 'fusao') return [false, 'falta de fusão: nenhuma é aceita']; if (/^lop/.test(g)) return [false, 'falta de penetração: nenhuma é aceita']; if (g === 'perfuracao') return [false, 'perfuração: reduz a espessura da junta'];
    if (g === 'concavidade') return dens ? [true, 'densidade não passa a do metal de base'] : [false, 'mais escura que o metal de base: espessura abaixo da nominal'];
    if (code === 'b313') {
      if (g === 'mordedura') return [false, 'mordedura: não é aceita']; if (g === 'enchimento') return [false, 'face abaixo do metal de base'];
      if (g === 'esc' || g === 'oco' || d.type === 'poro-vermic') { const l = d.type === 'poro-vermic' ? d.c : d.type === 'escoria-linhas' ? Math.min(c, 10) : c, w = d.larg || d.dm; return m2(m2(lim(l, T / 3, 'comprimento'), lim(w, Math.min(2.5, T / 3), 'largura')), lim(alinhadas(), T, 'soma das alinhadas em 12T')); }
    } else {
      if (g === 'mordedura' || g === 'enchimento') return lim(d.prof, Math.min(.8, T * .1), 'redução de espessura');
      if (g === 'esc' || g === 'oco') { const m = T <= 19 ? 6.4 : T <= 57 ? T / 3 : 19; return m2(lim(c, m, 'comprimento'), lim(alinhadas(), T, 'soma das alinhadas em 12T')); }
      if (d.type === 'poro-vermic') return lim(d.c, T <= 19 ? 6.4 : T <= 57 ? T / 3 : 19, 'comprimento');
    }
    if (d.type === 'poro-agrupado') return m2(lim(rd, Math.min(T / 4, 4), 'maior poro'), lim(2 * d.raio, Math.min(25, 2 * T), 'comprimento do grupo')); if (d.type === 'poro-alinhado') return m2(lim(rd, Math.min(T / 4, 4), 'maior poro'), lim(d.n * d.dm, T, 'soma dos diâmetros em 12T'));
    return lim(rd, Math.min(T / 4, 4), 'diâmetro');
  }
  if (code === 'api') {
    const W12 = 304.8, ag = (gs, l, a) => m2(lim(c, l, 'comprimento'), lim(soma(gs, W12), a, 'soma em 300 mm'));
    if (d.type === 'trinca-cratera') return lim(2 * d.raio, 4, 'comprimento'); if (g === 'trinca') return [false, 'trinca: só a de cratera até 4 mm é aceita'];
    if (g === 'lop') return ag(['lop'], 25.4, 25.4); if (g === 'lopd') return ag(['lopd'], 50.8, 76.2); if (d.type === 'lof-bisel') { const sup = Math.min(d.z1, d.z2) < .5 || Math.max(d.z1, d.z2) > T - .5; return sup ? ag(['fusao'], 25.4, 25.4) : ag(['fusao'], 50.8, 50.8); } if (g === 'fusao') return ag(['fusao'], 50.8, 50.8);
    if (g === 'concavidade') return dens ? [true, 'densidade não passa a do metal de base'] : lim(d.prof, 0, 'mais escura que o metal de base. Tratar como perfuração, profundidade'); if (g === 'perfuracao') return d.dm > T + 1e-6 ? lim(d.dm, T, 'diâmetro') : dens ? [true, 'densidade não passa a do metal de base'] : m2(lim(d.dm, 6.4, 'diâmetro'), lim(soma(['perfuracao'], W12), 12.7, 'soma em 300 mm'));
    if (g === 'esc') { const lin = d.type === 'escoria-linhas' || c > 3 * d.larg; if (C.pipe && C.cfg.weld.D < 60.3) return lin ? m2(lim(d.larg, 1.6, 'largura'), lim(c, 3 * T, 'comprimento')) : d.larg > T / 2 ? lim(soma(['esc'], W12), 2 * T, 'soma em 300 mm') : [true, 'largura até metade da espessura']; return lin ? m2(lim(d.larg, 1.6, 'largura'), ag(['esc'], 50.8, 50.8)) : m2(lim(d.larg, 3.2, 'largura'), lim(soma(['esc'], W12), 12.7, 'soma em 300 mm')); }
    if (g === 'tungstenio') return lim(d.dm, 3.2, 'largura'); if (g === 'oco') { const v = c > 6.4 && L.find(e => e.id !== d.id && e.type === d.type && e.comp > 6.4 && Math.max(e.y - d.y - c, d.y - e.y - e.comp) < 50.8); return v ? [false, 'outro cordão oco com mais de 6,4 mm a menos de 50 mm'] : ag(['oco'], 12.7, 50.8); } if (g === 'mordedura') return lim(soma(['mordedura'], W12), Math.min(50.8, C.len / 6), 'soma em 300 mm'); if (g === 'enchimento') return [false, 'acabamento abaixo do metal de base'];
    if (d.type === 'poro-agrupado' && d.d - d.raio * .6 < 3) return m2(lim(2 * d.raio, 12.7, 'grupo no passe de acabamento: diâmetro'), lim(rd, 1.6, 'maior poro')); return lim(d.type === 'poro-vermic' ? d.dm : rd, Math.min(3.2, T / 4), 'diâmetro');
  }
  const n = code === 'isoB' ? 0 : code === 'isoC' ? 1 : 2, k = [.2, .3, .4][n], s1 = (mx) => Math.min(k * T, mx), S = Math.min(T, [25, 50, 75][n]), nx = ['não aceita', 'não aceita', 'aceita até o limite'][n];
  if (g === 'trinca') return [false, 'trinca: nenhuma é aceita']; if (g === 'perfuracao') return [false, 'perfuração: não é aceita'];
  if (g === 'fusao') { const sup = d.type === 'lof-bisel' && (Math.min(d.z1, d.z2) < .5 || Math.max(d.z1, d.z2) > T - .5); return n < 2 ? [false, 'falta de fusão: não aceita neste nível'] : sup ? [false, 'falta de fusão que chega à superfície'] : m2(lim(c, Math.min(.4 * T, 4), 'comprimento'), lim(soma(['fusao'], 100), 25, 'soma em 100 mm')); }
  if (/^lop/.test(g)) return n < 2 ? [false, 'falta de penetração: ' + nx + ' neste nível'] : lim(soma(['lop', 'lopd'], 100), 25, 'soma em 100 mm');
  if (/^(mordedura|concavidade|enchimento)$/.test(g)) { // superfície: limites mudam em 3 mm de espessura (ISO 5817)
    const fino = T <= 3, raiz = g === 'concavidade' || d.face === 'int', k = g === 'enchimento' ? [.05, .1, .25] : [.05, .1, .2]; if (fino && n === 0) return [false, 'não aceita em espessura até 3 mm neste nível'];
    const h = fino ? (n === 2 ? (raiz ? .2 + .1 * T : k[2] * T) : .1 * T) : Math.min(k[n] * T, (g === 'mordedura' && !raiz ? [.5, .5, 1] : [.5, 1, 2])[n]), p = lim(d.prof, h, 'profundidade'); return (g === 'mordedura' && !raiz && !fino) || (fino && n === 2 && raiz) ? p : m2(p, lim(c, 25, 'comprimento')); }
  if (g === 'esc' || g === 'oco') return m2(lim(d.larg || d.dm, s1([2, 3, 4][n]), 'largura'), lim(soma(['esc', 'oco'], 100), S, 'soma em 100 mm')); if (d.type === 'poro-vermic') return m2(lim(d.dm, s1([2, 3, 4][n]), 'largura'), lim(d.c, S, 'comprimento'));
  if (g === 'tungstenio') return lim(d.dm, s1([2, 3, 4][n]), 'tamanho'); if (g === 'rechupe') return n < 2 ? [false, 'rechupe de cratera: não é aceito neste nível'] : lim(Math.max(d.prof, d.dm), Math.min(.2 * T, 2), 'profundidade e comprimento');
  if (d.type === 'poro-agrupado') return m2(lim(rd, s1([3, 4, 5][n]), 'maior poro'), lim(2 * d.raio, Math.min(2 * C.W.capHalf * [.5, 1, 1][n], [15, 20, 25][n]), 'diâmetro do grupo')); if (d.type === 'poro-alinhado') return m2(lim(rd, s1([2, 3, 4][n]), 'maior poro'), lim(c, S, 'comprimento'));
  return lim(rd, s1([3, 4, 5][n]), 'diâmetro');
};
/* laudo da junta: só entra o que o filme mostra */
RT.laudo = function (C, film, code) {
  const V = C.defs.filter(d => { const f = film.defs.find(x => x.id === d.id); return f && !f.fora && f.nivel >= 2 && !RT.DEF_TYPES[d.type].filme; }), it = V.map(d => { const [ok, mot] = RT.judge(C, d, film.defs.find(x => x.id === d.id), V, code); return { d, ok, mot }; });
  return { it, ok: !it.some(i => i.ok === false) };
};
RT._t = { patch, trace, R };
})();
