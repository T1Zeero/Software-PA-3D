/* Simulador de radiografia: interface, situações de campo e treino */
(function () {
'use strict';
const RT = window.RT, f1 = RT.f1, $ = id => document.getElementById(id), D = RT.newDefect;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const defaults = () => ({
  id: 'J-104', mat: 'aco',
  weld: { type: 'V', T: 20, D: 273, bevel: 30, rootFace: 1.5, gap: 3, capOver: 1.5, capH: 2, rootOver: 1, rootH: 1.5, hilo: 0, len: 300, ripple: true },
  tec: { tipo: 'chapa', sfd: 700, sx: 0, sy: 0, dz: 0, ofd: 2, pos: 150, filmL: 240, filmW: 90 },
  src: { tipo: 'rx', kv: 200, ma: 5, foco: 2.5, ativ: 40, dias: 0, rend: 1, auto: true, alvo: 2.5, tempo: 3 },
  film: { classe: 'C4', back: true, grao: true },
  iqi: { tipo: 'iso', auto: true, set: 10, furo: 25, lado: 'fonte', dv: -92, comp: 25 },
  crit: { classe: 'A' }, defects: []
});
RT.defaults = defaults;
const pipe = (c, tipo, De, T, o) => { Object.assign(c.weld, { D: De, T }, o || {}); const t = c.tec; t.tipo = tipo; t.sx = 0; t.pos = Math.min(150, Math.round(Math.PI * De / 4));
  if (tipo === 'pdvs') { t.sfd = Math.round(De + 20); t.sx = Math.round(20 + De * .05); } if (tipo === 'pdvd') { t.sfd = 700; t.filmL = Math.max(100, Math.round(De * 1.5 / 10) * 10); t.filmW = 100; t.sx = ellipse(c); t.pos = 0; c.iqi.dv = 0; } };
const ellipse = c => { const w = c.weld, W = RT.weldGeo(c), De = w.D, a = c.tec.sfd - De - c.tec.ofd; return Math.round((2 * W.capHalf + 6) * a / De); };

const SCEN = RT.SCENARIOS = [
  { id: 'padrao', nome: 'Chapa 20 mm em V, raios X 200 kV: defeitos variados', nota: 'Os defeitos clássicos lado a lado: trinca, falta de penetração, falta de fusão, escória, porosidade, tungstênio e mordedura. Ligue o gabarito para conferir. A falta de fusão no bisel fica fraca porque o feixe não está alinhado com ela.',
    set: c => { c.defects = [D('trinca-long', 80, 24, { seed: 11 }), D('lof-bisel', 110, 22, { seed: 5 }), D('escoria', 138, 14, { seed: 8 }), D('poro-agrupado', 162, 8, { seed: 21 }), D('lop', 178, 26, { seed: 3 }), D('tungstenio', 214, 2, { seed: 4, x: -2 }), D('mordedura', 222, 26, { seed: 9 })]; } },
  { id: 'bisel', nome: 'Falta de fusão no bisel: alinhar o feixe', nota: 'Dois vazios de 0,06 mm, um em cada bisel de 30°. Com a fonte na vertical os dois quase somem. Use o botão Alinhar feixe, na lista abaixo da radiografia: um aparece como linha nítida e o outro some de vez.',
    set: c => { c.tec.filmW = 120; c.defects = [D('lof-bisel', 85, 45, { lado: 'esq', z1: 5, z2: 14, seed: 5 }), D('lof-bisel', 165, 45, { lado: 'dir', z1: 5, z2: 14, seed: 6 })]; } },
  { id: 'trinca', nome: 'Trinca: abertura e inclinação', nota: 'Quatro trincas de mesma altura. Muda só a abertura (0,10 e 0,02 mm) e a inclinação (0° e 30°). A trinca fechada e inclinada praticamente some, mesmo com a técnica aprovada.',
    set: c => { c.defects = [D('trinca-long', 78, 28, { ab: .1, incl: 0, seed: 11 }), D('trinca-long', 116, 28, { ab: .1, incl: 30, seed: 12 }), D('trinca-long', 154, 28, { ab: .02, incl: 0, seed: 13 }), D('trinca-long', 192, 28, { ab: .02, incl: 30, seed: 14 })]; } },
  { id: 'penumbra', nome: 'Penumbra: fonte grande e perto demais', nota: 'Irídio com foco de 4 mm a 180 mm do filme e filme afastado 15 mm da chapa. Os fios do IQI e os contornos borram. Aumente a distância fonte-filme ou encoste o filme e compare.',
    set: c => { Object.assign(c.src, { tipo: 'ir192', foco: 4 }); Object.assign(c.tec, { sfd: 180, ofd: 15 }); c.film.classe = 'C5'; c.iqi.dv = -62; c.defects = [D('trinca-long', 115, 25, { seed: 11 }), D('poro-agrupado', 150, 8, { seed: 21 }), D('escoria', 168, 20, { seed: 8 })]; } },
  { id: 'fina', nome: 'Chapa fina de 8 mm: irídio ou raios X?', nota: 'Irídio em 8 mm dá pouco contraste e o fio essencial não aparece. Na aba Fonte, troque para raios X em 140 kV e veja a mesma solda ganhar contraste.',
    set: c => { Object.assign(c.weld, { T: 8, capH: 1.5 }); c.src.tipo = 'ir192'; c.film.classe = 'C5'; c.src.kv = 140; c.defects = [D('poro-alinhado', 85, 30, { d: 6, dm: .6, seed: 4 }), D('lop', 130, 28, { seed: 3 }), D('trinca-long', 172, 24, { h: 2, d: 5, ab: .06, seed: 11 }), D('escoria', 205, 14, { d: 4, h: 1, larg: 1.5, seed: 8 })]; } },
  { id: 'pano', nome: 'Tubo de 24": exposição panorâmica com irídio', nota: 'Fonte no centro do tubo e filme em toda a volta: uma exposição só cobre a junta inteira. O IQI fica do lado da fonte, dentro do tubo. Mova a posição do filme para percorrer a circunferência.',
    set: c => { c.src.tipo = 'ir192'; pipe(c, 'pano', 610, 25.4); c.tec.pos = 300; c.tec.filmL = 300; c.iqi.dv = -120; c.defects = [D('concavidade', 210, 35, { seed: 2 }), D('trinca-transv', 262, 2, { seed: 7 }), D('escoria-linhas', 285, 45, { d: 19, sep: 7, seed: 9 }), D('penetracao', 350, 14, { seed: 3 }), D('lop', 385, 40, { seed: 3 }), D('poro-vermic', 520, 40, { seed: 4 })]; } },
  { id: 'pdvs', nome: 'Tubo de 10": parede dupla, vista simples (PDVS)', nota: 'Fonte encostada no lado oposto e deslocada para o cordão de cima não cair sobre o de baixo. O filme só avalia a parede encostada nele. Zere o deslocamento em X e veja o cordão de cima atrapalhar.',
    set: c => { c.src.tipo = 'ir192'; c.src.foco = 2; c.film.classe = 'C4'; pipe(c, 'pdvs', 273, 12.7); c.iqi.lado = 'filme'; c.defects = [D('lop', 92, 30, { seed: 3 }), D('poro-agrupado', 145, 8, { d: 6, seed: 21 }), D('concavidade', 175, 28, { seed: 2 }), D('mordedura', 215, 25, { face: 'ext', seed: 9 })]; } },
  { id: 'pdvd', nome: 'Tubo de 2": parede dupla, vista dupla (elipse)', nota: 'A fonte deslocada abre a elipse e separa os dois lados do cordão no mesmo filme. Com deslocamento zero os dois ficam sobrepostos. São necessárias pelo menos duas posições a 90°.',
    set: c => { c.src.tipo = 'se75'; c.film.classe = 'C4'; Object.assign(c.weld, { capH: 1.5, rootH: 1, gap: 2.5, rootFace: 1, capOver: 1 }); pipe(c, 'pdvd', 60.3, 5.5); c.defects = [D('lop', -8 + 189.4, 16, { seed: 3 }), D('poro', 90, 2, { dm: 1.6, d: 2.5, seed: 5 }), D('escoria', 102, 8, { d: 3, h: 1.2, larg: 1.6, x: 1, seed: 8 }), D('poro-alinhado', 10, 14, { d: 4.5, n: 5, dm: .9, seed: 6 })]; } },
  { id: 'retro', nome: 'Radiação retroespalhada: a letra B aparece', nota: 'Sem chumbo atrás do cassete, a radiação que volta do piso vela o filme e a letra B aparece clara. A técnica é rejeitada mesmo com densidade boa. Ligue a proteção traseira na aba Filme.',
    set: c => { c.film.back = false; c.defects = [D('escoria', 120, 25, { seed: 8 }), D('trinca-long', 175, 25, { seed: 11 })]; } },
  { id: 'inox', nome: 'Inox TIG: raiz e tungstênio', nota: 'Tubo de inox de 8" com raiz TIG: concavidade, perfuração, tungstênio e porosidade alinhada. Compare concavidade (difusa) com falta de penetração (reta e nítida).',
    set: c => { c.mat = 'inox'; c.src.tipo = 'se75'; c.film.classe = 'C4'; pipe(c, 'pdvs', 219.1, 8.2, { capH: 1.5, rootH: 1, gap: 2.5 }); c.tec.pos = 150; c.iqi.lado = 'filme'; c.defects = [D('concavidade', 85, 26, { seed: 2 }), D('tungstenio', 122, 2, { d: 6, seed: 4, x: 1 }), D('perfuracao', 140, 5, { dm: 4, prof: 3, seed: 4 }), D('poro-alinhado', 158, 24, { d: 7, seed: 4 }), D('lop', 194, 30, { seed: 3 })]; } },
  { id: 'grossa', nome: 'Chapa 60 mm em X com cobalto-60', nota: 'Espessura alta e energia alta: pouco contraste e penumbra inerente maior. Troque para irídio e compare o tempo de exposição e o fio visível.',
    set: c => { Object.assign(c.weld, { type: 'X', T: 60, bevel: 25, rootFace: 2, capH: 3 }); Object.assign(c.src, { tipo: 'co60', foco: 3, ativ: 50 }); Object.assign(c.tec, { sfd: 900, filmW: 120 }); c.film.classe = 'C4'; c.defects = [D('lop', 85, 35, { alt: 4, seed: 3 }), D('escoria', 135, 25, { d: 18, h: 3, larg: 3, seed: 8 }), D('trinca-long', 175, 26, { h: 10, d: 30, ab: .2, seed: 11 }), D('poro-agrupado', 215, 8, { dm: 2, d: 40, raio: 6, seed: 21 })]; } },
  { id: 'artefato', nome: 'Defeito ou artefato de filme?', nota: 'Risco, marca de pressão e mancha de água misturados com defeitos reais. Os artefatos têm borda nítida demais, sem penumbra, e não respeitam a geometria do cordão. Na prática, um segundo filme no cassete tira a dúvida.',
    set: c => { c.defects = [D('art-risco', 88, 2, { seed: 11 }), D('trinca-long', 105, 25, { seed: 11 }), D('art-unha', 148, 2, { x: 3, seed: 5 }), D('poro-agrupado', 175, 8, { seed: 21 }), D('art-gota', 208, 2, { x: -12, seed: 5 }), D('respingo', 225, 25, { seed: 5 })]; } }
];

let cfg = defaults(), C = null, film = null, img = null, scene = null, tab = 'junta', job = 0;
const st = { sc: 150, gab: false, lupa: true, hide: false, mode3d: 'raiox' }, disp = { brilho: 0, contraste: 1, pos: false };
let marks = [], train = null;
const view = RT.filmView($('filmcv'), () => ({ film, img, st, marks }));

/* ---------- formulários: [caminho, rótulo, unidade|sel|chk, min|opções, max, passo, condição] ---------- */
const isP = c => c.tec.tipo !== 'chapa', rx = c => c.src.tipo === 'rx', gm = c => !rx(c);
const F = {
  junta: [['id', 'Identificação', 'txt'], ['mat', 'Material', 'sel', Object.entries(RT.MATERIALS).map(([k, m]) => [k, m.nome])], ['weld.type', 'Chanfro', 'sel', [['V', 'V simples'], ['X', 'X (duplo V)']]], ['weld.T', 'Espessura', 'mm', 2, 150, .1], ['weld.D', 'Diâmetro externo do tubo', 'mm', 21, 1500, .1, isP],
    ['weld.len', 'Comprimento do cordão', 'mm', 100, 1000, 10, c => !isP(c)], ['weld.bevel', 'Ângulo do bisel (cada lado)', '°', 0, 45, .5], ['weld.rootFace', 'Nariz', 'mm', 0, 10, .1], ['weld.gap', 'Abertura de raiz', 'mm', 0, 8, .1], ['weld.capOver', 'Sobreposição do reforço por lado', 'mm', 0, 5, .1], ['weld.capH', 'Altura do reforço (0 = esmerilhado)', 'mm', 0, 6, .1],
    ['weld.rootOver', 'Largura extra da raiz por lado', 'mm', 0, 4, .1, c => c.weld.type === 'V'], ['weld.rootH', 'Altura da raiz', 'mm', 0, 5, .1, c => c.weld.type === 'V'], ['weld.hilo', 'Desalinhamento (hi-lo)', 'mm', -5, 5, .1], ['weld.ripple', 'Ondulação natural do cordão', 'chk']],
  tecnica: [['tec.tipo', 'Técnica', 'sel', [['chapa', 'Chapa (parede simples)'], ['pano', 'Tubo: panorâmica'], ['pdvs', 'Tubo: parede dupla, vista simples'], ['pdvd', 'Tubo: parede dupla, vista dupla']]], ['tec.sfd', 'Distância fonte-filme', 'mm', 50, 3000, 5, c => c.tec.tipo !== 'pano'], ['tec.sx', 'Deslocamento da fonte em X', 'mm', -1500, 1500, 1], ['tec.sy', 'Deslocamento da fonte ao longo do cordão', 'mm', -800, 800, 1, c => c.tec.tipo !== 'pano'],
    ['tec.dz', 'Fonte fora do centro do tubo', 'mm', -500, 500, 1, c => c.tec.tipo === 'pano'], ['tec.ofd', 'Afastamento entre peça e filme', 'mm', 0, 100, .5], ['tec.pos', 'Posição do filme no cordão', 'mm', 0, 5000, 1], ['tec.filmL', 'Comprimento do filme', 'mm', 80, 450, 10], ['tec.filmW', 'Largura do filme', 'mm', 50, 180, 5], ['crit.classe', 'Classe ISO 17636-1', 'sel', [['A', 'A (básica)'], ['B', 'B (melhorada)']]]],
  fonte: [['src.tipo', 'Fonte', 'sel', Object.entries(RT.SOURCES).map(([k, s]) => [k, s.nome])], ['src.kv', 'Tensão', 'kV', 60, 450, 5, rx], ['src.ma', 'Corrente', 'mA', .5, 30, .5, rx], ['src.ativ', 'Atividade na calibração', 'Ci', .5, 200, .5, gm], ['src.dias', 'Dias desde a calibração', 'dias', 0, 2000, 1, gm], ['src.foco', 'Tamanho do foco', 'mm', .1, 7, .1],
    ['src.auto', 'Calcular o tempo pela densidade', 'chk'], ['src.alvo', 'Densidade desejada no cordão', '', 1, 4, .1, c => c.src.auto], ['src.tempo', 'Tempo de exposição', 'min', .01, 600, .05, c => !c.src.auto], ['src.rend', 'Fator de correção do equipamento', '×', .2, 5, .05]],
  filme: [['film.classe', 'Classe do filme (ISO 11699-1)', 'sel', Object.entries(RT.FILMS).map(([k, f]) => [k, f.nome])], ['film.back', 'Chumbo de proteção atrás do cassete', 'chk'], ['film.grao', 'Granulação do filme', 'chk']],
  iqi: [['iqi.tipo', 'Tipo de IQI', 'sel', [['iso', 'Fios ISO 19232-1'], ['astm', 'Fios ASTM E747'], ['furo', 'Placa com furos ASTM E1025'], ['none', 'Sem IQI']]], ['iqi.lado', 'Lado', 'sel', [['fonte', 'Lado da fonte'], ['filme', 'Lado do filme (letra F)']]], ['iqi.auto', 'Escolher pela espessura', 'chk'], ['iqi.set', 'Primeiro fio do conjunto', 'nº', 1, 16, 1, c => !c.iqi.auto && c.iqi.tipo !== 'furo'], ['iqi.furo', 'Número da placa', '', 5, 200, 1, c => !c.iqi.auto && c.iqi.tipo === 'furo'],
    ['iqi.dv', 'Distância do IQI ao centro do filme', 'mm', -220, 220, 1], ['iqi.comp', 'Comprimento dos fios', 'mm', 10, 50, 1, c => c.iqi.tipo !== 'furo']]
};
const TABS = [['junta', 'Junta'], ['tecnica', 'Técnica'], ['fonte', 'Fonte'], ['filme', 'Filme'], ['iqi', 'IQI'], ['defeitos', 'Defeitos']];
const get = p => p.split('.').reduce((o, k) => o[k], cfg), set = (p, v) => { const k = p.split('.'), l = k.pop(); k.reduce((o, q) => o[q], cfg)[l] = v; };
function field(f, val, attr) {
  const [p, lab, u, a, b, step, cond] = f; if (cond && !cond(cfg)) return ''; const id = 'f_' + (attr || '') + p.replace(/\W/g, '_'), v = val === undefined ? get(p) : val, at = attr ? `data-d="${attr}" data-k="${p}"` : `data-p="${p}"`;
  if (u === 'sel') return `<label class="fld" for="${id}"><span>${esc(lab)}</span><select id="${id}" ${at}>${a.map(o => `<option value="${o[0]}"${String(v) === String(o[0]) ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select></label>`;
  if (u === 'chk') return `<label class="fld chk" for="${id}"><input type="checkbox" id="${id}" ${at}${v ? ' checked' : ''}><span>${esc(lab)}</span></label>`;
  if (u === 'txt') return `<label class="fld" for="${id}"><span>${esc(lab)}</span><input type="text" id="${id}" ${at} value="${esc(v)}" maxlength="24" style="width:130px;background:#111417;color:var(--ink);border:1px solid #3a4048;border-radius:6px;font:inherit;padding:6px 8px;min-height:36px"></label>`;
  return `<label class="fld" for="${id}"><span>${esc(lab)}</span><span class="num"><input type="number" id="${id}" ${at} value="${v}" min="${a}" max="${b}" step="${step}" inputmode="decimal">${u ? `<i>${esc(u)}</i>` : ''}</span></label>`;
}
function renderSetup() {
  $('tabs').innerHTML = TABS.map(([k, n]) => `<button role="tab" data-t="${k}" aria-selected="${k === tab}">${n}</button>`).join('');
  $('form').innerHTML = tab === 'defeitos' ? defectsUI() : `<div class="fields">${F[tab].map(f => field(f)).join('')}</div><div id="derived"></div>`; derived();
}
function derived() {
  const el = $('derived'); if (!el || !C) return; const r = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`, w = C.wBase, R = C.rad; let h = '';
  if (tab === 'junta') h = r('Espessura atravessada, metal de base', f1(w) + ' mm') + r('Com reforço e raiz', f1(C.wCen) + ' mm') + (C.pipe ? r('Circunferência', f1(C.len, 0) + ' mm') : '');
  if (tab === 'tecnica') h = r('Fonte ao objeto (f)', f1(C.aN, 0) + ' mm') + r('Objeto ao filme (b)', f1(C.bN) + ' mm') + r('Penumbra geométrica', f1(C.Ug, 2) + ' mm') + r('Ângulo do feixe no cordão', f1(Math.atan2(C.S[0], C.S[2] - C.zf) / RT.DEG) + '°') + r('Comprimento útil, classe A / B', f1(C.useA, 0) + ' / ' + f1(C.useB, 0) + ' mm') + r('Exposições para a junta toda', RT.nExp(C));
  if (tab === 'fonte') h = (cfg.src.tipo !== 'rx' ? r('Atividade hoje', f1(cfg.src.ativ * Math.pow(.5, cfg.src.dias / RT.SOURCES[cfg.src.tipo].meia)) + ' Ci') : '') + r('Tempo de exposição', tempo(C.tempo)) + r('Camada semirredutora em ' + f1(w, 0) + ' mm', f1(R.hvl(w)) + ' mm') + r('Radiação espalhada / direta', f1(R.scat(w) / R.prim(w), 2)) + r('Penumbra inerente', f1(R.Ui, 2) + ' mm');
  if (tab === 'filme') h = r('Dose para densidade 2', f1(C.filmT.K) + ' mGy') + r('Granularidade em D = 2', f1(C.filmT.g, 3)) + r('Densidade no cordão', f1(C.Dcen, 2)) + r('Densidade na região avaliada', f1(C.Dlo, 2) + ' a ' + f1(C.Dhi, 2));
  if (tab === 'iqi') { const q = RT.iqiReq(C); h = r('Fio exigido, ASME V T-276', 'nº ' + q.asme.fio + ' (' + f1(RT.ASTM_W[q.asme.fio], 2) + ' mm)') + r('Placa exigida, ASME V T-276', q.asme.furo + ', furo 2T') + r('Fio exigido, ISO classe ' + cfg.crit.classe, q.iso ? 'W' + q.iso + ' (' + f1(RT.ISO_W[q.iso], 2) + ' mm)' : 'ver norma'); }
  el.innerHTML = h ? `<dl class="der">${h}</dl>${tab === 'fonte' ? '<p class="note">O tempo é uma estimativa. Ajuste o fator de correção até bater com a carta de exposição do seu equipamento.</p>' : ''}` : '';
}
const tempo = t => t < 1 ? f1(t * 60, 0) + ' s' : t < 60 ? Math.floor(t) + ' min ' + String(Math.round(t % 1 * 60) % 60).padStart(2, '0') + ' s' : f1(t / 60) + ' h';
function defectsUI() {
  if (st.hide) return '<p class="note">Os defeitos estão escondidos durante o treino. Corrija o laudo ou saia do treino para ver a lista.</p>';
  return `<ul class="defs">${cfg.defects.map(d => { const t = RT.DEF_TYPES[d.type]; return `<li><div class="dh"><input type="checkbox" data-on="${d.id}" ${d.on ? 'checked' : ''} aria-label="Ativar ${esc(t.nome)}"><i style="background:${t.cor}"></i><b>${esc(t.nome)}</b><span>${f1(d.y, 0)} a ${f1(d.y + d.comp, 0)} mm</span><button data-go="${d.id}">Ir</button></div>
    <details data-det="${d.id}"${open.has(d.id) ? ' open' : ''}><summary>Editar</summary><p class="note">${esc(t.como)}</p><div class="fields">${field(['y', 'Início no cordão', 'mm', 0, 5000, 1], d.y, d.id)}${field(['comp', 'Comprimento', 'mm', 1, 1000, 1], d.comp, d.id)}${t.p.map(q => field([q[0], q[1], ...q.slice(3)], d[q[0]], d.id)).join('')}</div><button class="ghost" data-del="${d.id}">Remover defeito</button></details></li>`; }).join('') || '<li class="note">Nenhum defeito. Adicione abaixo.</li>'}</ul>
    <div class="add"><select id="newType" aria-label="Tipo de defeito">${Object.entries(RT.DEF_TYPES).map(([k, t]) => `<option value="${k}">${esc(t.nome)}</option>`).join('')}</select><button id="addDef">Adicionar em ${f1(st.sc, 0)} mm</button></div>`;
}
const open = new Set();
let tmr = 0; const later = (fn, ms) => { clearTimeout(tmr); tmr = setTimeout(fn, ms); };
$('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; renderSetup(); } });
$('form').addEventListener('toggle', e => { const id = e.target.dataset && e.target.dataset.det; if (id) e.target.open ? open.add(id) : open.delete(id); }, true);
const onForm = (e, typing) => {
  const t = e.target; if (t.id === 'newType') return;
  if (t.dataset.on) { cfg.defects.find(d => d.id === t.dataset.on).on = t.checked; return rebuild(); }
  let v = t.type === 'checkbox' ? t.checked : t.type === 'number' ? parseFloat(t.value) : t.value; if (t.type === 'number') { if (!isFinite(v)) return; const lo = +t.min, hi = +t.max; if (v < lo || v > hi) { if (typing) return; v = clamp(v, lo, hi); t.value = v; } }
  if (t.dataset.d) { cfg.defects.find(d => d.id === t.dataset.d)[t.dataset.k] = v; return later(() => rebuild(), typing ? 350 : 0); }
  const p = t.dataset.p; if (!p) return; set(p, v);
  if (p === 'tec.tipo') { const w = cfg.weld; Object.assign(cfg.tec, { sx: 0, sy: 0, dz: 0, filmL: 240, filmW: 90, sfd: 700, pos: Math.round(cfg.weld.len / 2) }); cfg.iqi.dv = -92; if (v !== 'chapa') pipe(cfg, v, w.D, Math.min(w.T, w.D * .2)); st.sc = cfg.tec.pos; view.cu = null; }
  if (p === 'src.tipo') { cfg.src.foco = v === 'rx' ? 2.5 : RT.SOURCES[v].foco; }
  if (p === 'src.auto' && !v) cfg.src.tempo = +C.tAuto.toFixed(2);
  if (/filmW|filmL/.test(p)) view.cu = null;
  later(() => { if (p === 'tec.pos') st.sc = cfg.tec.pos; rebuild(); if (t.tagName === 'SELECT' || t.type === 'checkbox') renderSetup(); }, typing ? 350 : 0);
};
$('form').addEventListener('change', e => onForm(e)); $('form').addEventListener('input', e => { if (e.target.type === 'number' || e.target.type === 'text') onForm(e, true); });
$('form').addEventListener('click', e => {
  const t = e.target; if (t.dataset.go) goTo(t.dataset.go); if (t.dataset.del) { cfg.defects = cfg.defects.filter(d => d.id !== t.dataset.del); renderSetup(); rebuild(); }
  if (t.id === 'addDef') { const k = $('newType').value, pt = /^(poro|tungstenio|perfuracao|trinca-transv|art-.*)$/.test(k), c = pt ? 2 : /cratera|agrupado/.test(k) ? 8 : 20, d = D(k, Math.round(st.sc - c / 2), c), T = cfg.weld.T; if (d.d != null) d.d = +Math.min(d.d, T * .6).toFixed(1); if (d.z2 != null) { d.z1 = +(T * .25).toFixed(1); d.z2 = +(T * .65).toFixed(1); } cfg.defects.push(d); open.add(d.id); renderSetup(); rebuild(); }
});
function goTo(id) { const d = cfg.defects.find(x => x.id === id); st.sc = d.y + d.comp / 2; const f = film && film.defs.find(x => x.id === id); if (f && f.fora || Math.abs(st.sc - C.s0) > cfg.tec.filmL / 2 - 10) { cfg.tec.pos = C.pipe ? ((st.sc % C.len) + C.len) % C.len : clamp(st.sc, 0, C.len); rebuild(); } else paint(); }

/* ---------- barra e radiografia ---------- */
const slider = (id, p) => $(id).addEventListener('input', e => { set(p, +e.target.value); if (p === 'tec.pos') st.sc = cfg.tec.pos; rebuild(true); if (tab === 'tecnica') later(renderSetup, 400); });
slider('pos', 'tec.pos'); slider('sx', 'tec.sx'); slider('sfd', 'tec.sfd');
$('bri').addEventListener('input', e => { disp.brilho = -e.target.value; develop(); }); $('con').addEventListener('input', e => { disp.contraste = +e.target.value; develop(); }); $('posi').addEventListener('change', e => { disp.pos = e.target.checked; develop(); });
$('lupa').addEventListener('change', e => { st.lupa = e.target.checked; view.draw(); }); $('gab').addEventListener('change', e => { st.gab = e.target.checked; view.draw(); });
$('zoom').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; setZoom(+b.dataset.z); });
function setZoom(z, at) { view.z = z; const p = at || C && C.project(C.place(0, st.sc, C.T / 2).p); if (p) { view.cv = p.v; view.cu = p.u; } document.querySelectorAll('#zoom button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.z === z)); view.draw(); }
const fc = $('filmcv'); let drag = null;
fc.addEventListener('pointermove', e => { if (!film) return; const r = fc.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (drag) { const g = view.geo(); if (Math.hypot(x - drag.x, y - drag.y) > 5) drag.mv = 1; if (drag.mv && view.z > 1) { view.cv = drag.cv - (x - drag.x) / g.k; view.cu = drag.cu - (y - drag.y) / g.k; } }
  view.hover = drag && drag.mv ? null : { x, y }; const g = view.geo(), v = g.V(x), u = g.U(y), D = view.D(u, v), p = D != null && RT.unproject(C, u, v); $('dens').textContent = D == null ? '' : 'D ' + f1(D, 2) + '  X ' + (p.x > 0 ? '+' : '') + f1(p.x) + '  Y ' + f1(C.pipe ? ((p.s % C.len) + C.len) % C.len : p.s); view.draw(); });
fc.addEventListener('pointerdown', e => { const r = fc.getBoundingClientRect(); drag = { x: e.clientX - r.left, y: e.clientY - r.top, cv: view.cv, cu: view.cu }; });
window.addEventListener('pointerup', () => setTimeout(() => { drag = null; }, 0));
fc.addEventListener('pointerleave', () => { view.hover = null; $('dens').textContent = ''; view.draw(); });
fc.addEventListener('click', e => { if (!film || drag && drag.mv) return; const r = fc.getBoundingClientRect(), g = view.geo(), v = g.V(e.clientX - r.left), u = g.U(e.clientY - r.top); if (view.D(u, v) == null) return; const p = RT.unproject(C, u, v); st.sc = p.s;
  if (train && !train.done) { const near = marks.findIndex(m => Math.hypot(m.s - p.s, m.x - p.x) < 4); if (near >= 0) marks.splice(near, 1); else marks.push({ s: p.s, x: p.x, type: '' }); drawMarks(); } paint(); });
document.querySelectorAll('#mode3d button').forEach(b => b.addEventListener('click', () => { st.mode3d = b.dataset.m; document.querySelectorAll('#mode3d button').forEach(x => x.setAttribute('aria-pressed', x === b)); if (scene) scene.update(st); }));
document.querySelectorAll('#cam3d button').forEach(b => b.addEventListener('click', () => { document.querySelectorAll('#cam3d button').forEach(x => x.setAttribute('aria-pressed', x === b)); if (scene) scene.frame(b.dataset.c); }));
$('recenter').addEventListener('click', () => scene && scene.frame());

/* ---------- ciclo ---------- */
let prevT = 0;
function rebuild(fast) {
  C = RT.build(cfg); $('warn').innerHTML = C.warn.map(w => `<li>${esc(w)}</li>`).join('');
  if (scene) { scene.setup(C); scene.update(st); } const id = ++job, mk = RT.leadMarks(cfg.id);
  const area = 2 * C.vLim * cfg.tec.filmW, fine = Math.max(.1, Math.sqrt(area / 3.2e6));
  let g = RT.shoot(C, Math.max(.35, fine), mk), r; do r = g.next(); while (!r.done); show(r.value, true); $('calc').textContent = 'revelando…';
  clearTimeout(prevT); prevT = setTimeout(() => { const h = RT.shoot(C, fine, mk); const step = () => { if (id !== job) return; const t = performance.now(); let q; do q = h.next(); while (!q.done && performance.now() - t < 24); if (q.done) { show(q.value); $('calc').textContent = ''; } else { $('calc').textContent = 'revelando ' + Math.round(q.value * 100) + '%'; setTimeout(step, 0); } }; step(); }, fast ? 260 : 30);
  derived(); bar();
}
function show(f, draft) { film = f; film.draft = draft; develop(); lists(); }
function develop() { if (!film) return; img = RT.filmCanvas(film, disp); if (scene) scene.setFilm(img); paint(); }
function paint() { view.draw(); RT.drawSection($('cutcv'), { film, st }); $('cutT').textContent = 'em ' + f1(st.sc, 0) + ' mm'; if (scene) scene.update(st); }
function bar() {
  const t = cfg.tec, p = $('pos'), x = $('sx'), d = $('sfd'); p.max = Math.floor(C.len); p.value = C.s0; const m = t.tipo === 'chapa' ? Math.max(400, Math.abs(t.sx)) : t.tipo === 'pano' ? 100 : Math.max(200, Math.abs(t.sx) * 1.5); x.min = -m; x.max = m; x.value = t.sx; d.disabled = t.tipo === 'pano'; d.min = t.tipo === 'chapa' ? Math.ceil(C.T + 40) : t.tipo === 'pano' ? 1 : Math.ceil(cfg.weld.D + 10); d.max = Math.max(1500, t.sfd); d.value = C.sfd;
  $('posO').textContent = f1(C.s0, 0) + ' mm'; $('sxO').textContent = f1(t.sx, 0) + ' mm'; $('sfdO').textContent = f1(C.sfd, 0) + ' mm';
  const lim = C.T < 50 ? .51 : C.T <= 75 ? .76 : C.T <= 100 ? 1.02 : 1.78, S = cfg.src.tipo;
  $('read').innerHTML = [['Tempo de exposição', tempo(C.tempo)], S === 'rx' ? ['Carga', f1(C.tempo * cfg.src.ma) + ' mA·min'] : ['Exposição', f1(C.tempo * cfg.src.ativ * Math.pow(.5, cfg.src.dias / RT.SOURCES[S].meia)) + ' Ci·min'], ['Densidade no cordão', f1(C.Dcen, 2), C.Dcen < (S === 'rx' ? 1.8 : 2) || C.Dcen > 4], ['Penumbra geométrica', f1(C.Ug, 2) + ' mm', C.Ug > lim], ['Espessura atravessada', f1(C.wBase) + ' mm'], ['Semirredutora', f1(C.rad.hvl(C.wBase)) + ' mm'], ['Comprimento útil', f1(cfg.crit.classe === 'B' ? C.useB : C.useA, 0) + ' mm'], ['Exposições na junta', String(RT.nExp(C))]].map(r => `<div class="${r[2] ? 'hot' : ''}"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('');
}
const NIV = [['n', '✕', 'Não aparece'], ['q', '~', 'Duvidoso'], ['y', '✓', 'Visível'], ['y', '✓', 'Bem visível']];
function why(d, f) {
  const t = d.type; if (f.fora) return 'Fora do filme nesta posição.'; const ang = f.ang != null && /^(trinca|lof-bisel)/.test(t) && f.ang > 8, a = 'Contraste ΔD ' + f1(f.dD, 3) + '.';
  if (f.D0 > 4.5 || f.D0 < .8) return a + ' A densidade local, ' + f1(f.D0, 1) + ', não permite avaliar.';
  if (f.nivel >= 2) return a + (ang ? ' Feixe a ' + f1(f.ang, 0) + '° do plano do defeito.' : ''); if (ang) return a + ' O feixe passa a ' + f1(f.ang, 0) + '° do plano do defeito e a sombra se espalha.';
  if (t === 'lof-entrepasses') return a + ' O vazio é fino no sentido do feixe. Ultrassom detecta melhor.'; if (f.Ug > .4) return a + ' A penumbra de ' + f1(f.Ug, 2) + ' mm apaga o contorno.'; return a + ' Menor que o grão do filme. Baixe a energia ou use filme mais fino.';
}
function lists() {
  if (st.hide) $('resL').innerHTML = '<li><i class="q">?</i><span>Treino em andamento</span><b></b><small>O resultado aparece depois de corrigir o laudo.</small></li>';
  else $('resL').innerHTML = cfg.defects.filter(d => d.on).map(d => { const t = RT.DEF_TYPES[d.type]; if (t.filme) return `<li><i class="q">!</i><span>${esc(t.nome)}</span><b>Não é defeito</b><small>${esc(t.como)}</small></li>`; const f = film.defs.find(x => x.id === d.id) || { fora: true }, n = f.fora ? ['q', '–', 'Fora do filme'] : NIV[f.nivel];
    return `<li><i class="${n[0]}">${n[1]}</i><span>${esc(t.nome)}</span><b class="${n[0]}">${n[2]}</b><small>${esc(why(d, f))}</small>${f.fora ? `<button class="mini" data-go="${d.id}">Levar o filme até ele</button>` : d.type === 'lof-bisel' && f.ang > 4 ? `<button class="mini" data-al="${d.id}">Alinhar feixe</button>` : ''}</li>`; }).join('') || '<li><i></i><span>Nenhum defeito nesta solda.</span><b></b></li>';
  const ck = RT.check(C, film), bad = ck.filter(c => c.ok === false).length; $('chkN').textContent = bad ? bad + (bad > 1 ? ' itens fora' : ' item fora') : 'tudo dentro';
  $('chkL').innerHTML = ck.map(c => `<li><i class="${c.ok == null ? 'q' : c.ok ? 'y' : 'n'}">${c.ok == null ? '–' : c.ok ? '✓' : '✕'}</i><span>${esc(c.nome)}</span><b>${esc(c.val)}</b><small>Exigido: ${esc(c.req)}</small></li>`).join('') + (cfg.film.back ? '' : '<li><i class="n">✕</i><span>Retroespalhamento (ASME V)</span><b>letra B clara</b><small>Imagem clara da letra B sobre fundo escuro reprova o filme.</small></li>');
}
$('resL').addEventListener('click', e => { const t = e.target; if (t.dataset.go) goTo(t.dataset.go); if (t.dataset.al) { const p = C.parts.find(q => q.def.id === t.dataset.al).solids, s = p[Math.floor(p.length / 2)]; cfg.tec.sx = Math.round(clamp(s.c[0] + s.ax[2][0] / s.ax[2][2] * (C.S[2] - s.c[2]), -1500, 1500)); st.sc = s.loc[1]; view.cu = null; rebuild(); if (tab === 'tecnica') renderSetup(); } });

/* ---------- treino ---------- */
function sortear() {
  const T = cfg.weld.T, R = Math.random, V = Math.min(cfg.tec.filmL / 2, (cfg.crit.classe === 'B' ? C.useB : C.useA) / 2, C.pipe ? C.len / 2 : 1e9) - 6, occ = cfg.iqi.tipo === 'none' ? 1e9 : cfg.iqi.dv, n = 3 + Math.floor(R() * 4), out = [], rg = (a, b) => a + R() * (b - a);
  const pool = ['trinca-long', 'trinca-long', 'trinca-transv', 'lof-bisel', 'lop', 'lop', 'poro', 'poro-agrupado', 'poro-agrupado', 'poro-alinhado', 'poro-vermic', 'escoria', 'escoria', 'escoria-linhas', 'tungstenio', 'mordedura', 'mordedura', 'art-risco', 'art-unha'].concat(cfg.weld.type === 'V' ? ['concavidade', 'penetracao', 'perfuracao'] : []);
  for (let k = 0; k < 200 && out.length < n; k++) { const ty = pool[Math.floor(R() * pool.length)], comp = /^(poro|tungstenio|perfuracao|trinca-transv|art-risco|art-unha)$/.test(ty) ? 3 : /agrupado/.test(ty) ? 8 : Math.round(rg(12, 30)), y = C.s0 + rg(-V, V - comp); if (y + comp > C.s0 + occ - 22 && y < C.s0 + occ + 22) continue; if (!C.pipe && (y < 2 || y + comp > C.len - 2)) continue; if (out.some(o => y < o.y + o.comp + 9 && y + comp > o.y - 9)) continue;
    const d = D(ty, Math.round(y), comp), W = C.W; if (d.d != null) d.d = +rg(T * .2, T * .8).toFixed(1); if (ty === 'poro-alinhado') d.d = +(T * .9).toFixed(1); if (d.x != null && !/^art/.test(ty)) d.x = +rg(-1, 1).toFixed(1) * (W.half(d.d || 0) * .5 | 0 || 1); if (d.h != null) d.h = +Math.min(d.h * rg(.7, 1.3), T * .45).toFixed(1); if (d.lado) d.lado = R() < .5 ? 'esq' : 'dir'; if (d.z2 != null) { d.z1 = +(T * rg(.1, .3)).toFixed(1); d.z2 = +(T * rg(.5, .75)).toFixed(1); d.ab = .2; } if (ty === 'trinca-long' || ty === 'trinca-transv') d.incl = Math.round(rg(-8, 8)); if (d.prof != null && ty !== 'perfuracao') d.prof = +Math.min(d.prof * rg(.7, 1.3), T * .2).toFixed(1); if (ty === 'escoria-linhas') d.sep = +Math.max(3, W.half(d.d) * 1.6).toFixed(1); if (d.dm != null) d.dm = +Math.min(d.dm * rg(.7, 1.3), T * .5).toFixed(1); out.push(d); }
  return out;
}
$('trNew').addEventListener('click', () => { if (!train) train = { keep: cfg.defects, gab: st.gab }; train.done = false; cfg.defects = sortear(); marks = []; st.hide = true; st.gab = false; $('gab').checked = false; $('gab').disabled = true; trainUI('Clique em cada indicação da radiografia e escolha o tipo. Clique de novo na marca para apagar.'); renderSetup(); rebuild(); });
$('trEnd').addEventListener('click', () => endTrain(true));
function endTrain(back) { if (!train) return; if (back) cfg.defects = train.keep; st.gab = train.gab; train = null; marks = []; st.hide = false; $('gab').disabled = false; $('gab').checked = st.gab; trainUI('Sorteia uma solda com defeitos escondidos para você marcar e classificar.'); if (back) { renderSetup(); rebuild(); } }
function trainUI(msg) { $('trNew').textContent = train ? 'Sortear outra solda' : 'Treinar laudo'; $('trFix').hidden = !train || train.done; $('trEnd').hidden = !train; $('trMsg').textContent = msg; drawMarks(); }
function drawMarks() {
  const ul = $('marks'); ul.hidden = !marks.length; const norm = s => C.pipe ? ((s % C.len) + C.len) % C.len : s;
  ul.innerHTML = marks.map((m, i) => `<li><b>${i + 1}</b><span>Y ${f1(norm(m.s), 0)}, X ${f1(m.x, 0)}</span>${train && train.done ? `<span class="${m.res === 'ok' ? 'ok' : 'warn'}">${esc((m.type ? RT.DEF_TYPES[m.type].nome : 'Sem tipo') + ': ' + m.txt)}</span>` : `<select data-m="${i}" aria-label="Tipo da indicação ${i + 1}"><option value="">Escolha o tipo</option>${Object.entries(RT.DEF_TYPES).map(([k, t]) => `<option value="${k}"${m.type === k ? ' selected' : ''}>${esc(t.nome)}</option>`).join('')}</select>`}</li>`).join('');
}
$('marks').addEventListener('change', e => { const i = e.target.dataset.m; if (i != null) marks[i].type = e.target.value; });
$('trFix').addEventListener('click', () => {
  const found = new Map(), wrap = a => C.pipe ? a - Math.round(a / C.len) * C.len : a;
  marks.forEach(m => { let b = null, bd = 7; cfg.defects.forEach(d => { const h = d.comp / 2 + (/unha|gota/.test(d.type) ? d.raio : /agrup/.test(d.type) ? 1 : 0), q = Math.max(0, Math.abs(wrap(m.s - d.y - d.comp / 2)) - h); if (q < bd) { bd = q; b = d; } });
    if (!b) { m.res = 'falso'; m.txt = 'não há defeito aqui'; return; } const ok = m.type === b.type; if (!found.has(b.id) || ok) found.set(b.id, ok); m.res = ok ? 'ok' : 'tipo'; m.txt = ok ? 'certo' : 'é ' + RT.DEF_TYPES[b.type].nome.toLowerCase(); });
  const N = cfg.defects.length, F2 = found.size, K = [...found.values()].filter(Boolean).length, fal = marks.filter(m => m.res === 'falso').length, mis = cfg.defects.filter(d => !found.has(d.id)), nv = mis.filter(d => { const f = film.defs.find(x => x.id === d.id); return f && !f.fora && f.nivel < 2; }).length;
  train.done = true; st.hide = false; st.gab = true; $('gab').disabled = false; $('gab').checked = true; trainUI(`Você encontrou ${F2} de ${N} indicações e classificou ${K} certo.` + (fal ? ` Chamadas falsas: ${fal}.` : '') + (mis.length ? ` Faltou: ${mis.map(d => RT.DEF_TYPES[d.type].nome.toLowerCase()).join(', ')}.` : '') + (nv ? ` ${nv === 1 ? 'Uma delas nem aparece' : nv + ' delas nem aparecem'} neste filme.` : '')); renderSetup(); lists(); paint();
});

/* ---------- início ---------- */
function scenario(id) { const s = SCEN.find(x => x.id === id) || SCEN[0]; endTrain(false); cfg = defaults(); s.set(cfg); $('scen').value = s.id; $('scenNote').textContent = s.nota; st.sc = cfg.defects.length ? cfg.defects[0].y + cfg.defects[0].comp / 2 : cfg.tec.pos; if (cfg.tec.tipo === 'pano') st.sc = cfg.tec.pos; view.cu = null; view.cv = 0; view.z = 1; document.querySelectorAll('#zoom button').forEach(b => b.setAttribute('aria-pressed', b.dataset.z === '1')); renderSetup(); rebuild(); renderSetup(); }
$('scen').innerHTML = SCEN.map(s => `<option value="${s.id}">${esc(s.nome)}</option>`).join(''); $('scen').addEventListener('change', e => scenario(e.target.value));
RT.app = { get cfg() { return cfg; }, get C() { return C; }, get film() { return film; }, get marks() { return marks; }, st, view, scenario, rebuild, scene: () => scene };
try { scene = RT.Scene($('v3dhost')); } catch (e) { console.error(e); $('v3dhost').innerHTML = '<p class="note" style="padding:70px 16px">Este navegador não abriu a vista 3D (WebGL). As outras vistas funcionam normalmente.</p>'; }
const ro = new ResizeObserver(() => requestAnimationFrame(() => film && paint())); ro.observe($('filmcv')); ro.observe($('cutcv'));
scenario('padrao'); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => film && paint());
})();
