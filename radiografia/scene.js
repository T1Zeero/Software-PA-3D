/* Simulador de radiografia: cena 3D (Three.js r128). Eixos da cena: x = x, y = z do modelo, z = −y do modelo */
(function () {
'use strict';
const RT = window.RT;
const v3 = p => new THREE.Vector3(p[0], p[2], -p[1]);
function label(text, o) {
  o = o || {}; const fs = 44, c = document.createElement('canvas'); let g = c.getContext('2d'); const font = '600 ' + fs + 'px "IBM Plex Sans",sans-serif';
  g.font = font; c.width = Math.ceil(g.measureText(text).width) + 28; c.height = 66; g = c.getContext('2d'); g.fillStyle = 'rgba(17,19,21,.84)'; g.fillRect(0, 0, c.width, c.height);
  g.font = font; g.fillStyle = o.color || '#e9ecef'; g.textBaseline = 'middle'; g.fillText(text, 14, 35);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true, sizeAttenuation: false })); const h = o.size || .021; s.scale.set(h * c.width / c.height, h, 1); s.renderOrder = 20; return s;
}
RT.Scene = function (host) {
  if (!window.THREE || !THREE.OrbitControls) { host.innerHTML = '<p class="note" style="padding:70px 16px">A vista 3D não carregou. Verifique a conexão com a internet e recarregue a página. As outras vistas funcionam normalmente.</p>'; return null; }
  const ren = new THREE.WebGLRenderer({ antialias: true }); ren.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); ren.localClippingEnabled = true; ren.outputEncoding = THREE.sRGBEncoding; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = .85;
  host.appendChild(ren.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#171b20');
  if (THREE.RoomEnvironment) scene.environment = new THREE.PMREMGenerator(ren).fromScene(new THREE.RoomEnvironment(), .04).texture;
  const cam = new THREE.PerspectiveCamera(28, 1, 1, 20000), ctl = new THREE.OrbitControls(cam, ren.domElement); ctl.enableDamping = true; ctl.dampingFactor = .12;
  scene.add(new THREE.HemisphereLight('#dfe8f2', '#2a2e33', .5)); const key = new THREE.DirectionalLight('#fff', 1.3); key.position.set(-300, 500, 300); scene.add(key);
  const clip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0), all = new THREE.Group(), defG = new THREE.Group(), cutG = new THREE.Group(); scene.add(all, defG, cutG);
  const mk = (c, o, rough) => new THREE.MeshStandardMaterial({ color: c, metalness: .55, roughness: rough || .45, transparent: o < 1, opacity: o, depthWrite: o === 1, side: THREE.DoubleSide });
  const M = { baseX: mk('#9aa7b4', .2), weldX: mk('#d9ac6c', .34), base: mk('#59626b', 1, .6), weld: mk('#9c7f55', 1, .65), lead: mk('#3b4048', 1), cass: mk('#20242a', 1, .8) };
  [M.base, M.weld].forEach(m => { m.clippingPlanes = [clip]; m.envMapIntensity = .45; });
  let cam3d = 'peca', mode = 'raiox', plates = [], tex = null, filmMesh = null, view = null, tubeKey = '';
  const wipe = g => { g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map && o.material.map !== tex) o.material.map.dispose(); }); while (g.children.length) g.remove(g.children[0]); };
  const mesh = (geo, mat, g) => { const m = new THREE.Mesh(geo, mat); (g || all).add(m); return m; };
  function grid(nu, nv, f) { const pos = [], uv = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv); pos.push(p[0], p[2], -p[1]); uv.push(j / nv, 1 - i / nu); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1; idx.push(a, c, b, b, c, c + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }

  function setup(C) {
    wipe(all); wipe(defG); wipe(cutG); plates = []; const { W, T, cfg } = C, tc = cfg.tec, hl = cfg.weld.hilo || 0;
    const HW = Math.max(W.capHalf + 30, Math.min(140, tc.filmW * .75)), s1 = C.pipe ? 0 : -C.s0, s2 = C.pipe ? C.len : C.len - C.s0, nV = C.pipe ? 128 : 60;
    // seções em (x, d)
    const cap = (x, H, h) => Math.abs(x) >= h ? 0 : H * Math.pow(1 - (x / h) ** 2, .65), n = 18, weld = [];
    for (let i = 0; i <= n; i++) { const x = -W.capHalf + 2 * W.capHalf * i / n; weld.push([x, -cap(x, W.capH, W.capHalf) + hl * i / n]); }
    W.zs.forEach(z => weld.push([W.half(z), Math.max(z, hl)])); for (let i = 0; i <= n; i++) { const x = W.inHalf - 2 * W.inHalf * i / n; weld.push([x, T + cap(x, W.inH, W.inHalf)]); }
    W.zs.slice().reverse().forEach(z => weld.push([-W.half(z), z])); weld.push(weld[0]);
    const L = [[-HW, 0], ...W.zs.map(z => [-W.half(z), z]), [-HW, T], [-HW, 0]], Rr = [[HW, hl], ...W.zs.map(z => [W.half(z), z + hl]), [HW, T + hl], [HW, hl]];
    const at = (x, s, d) => C.pipe ? C.place(x, C.s0 + s, d).p : [x, s, -d];
    [[L, 0], [Rr, 0], [weld, 1]].forEach(([P, w]) => { const m = P.length - 1, g = grid(m, nV, (a, b) => { const q = P[Math.min(m, Math.round(a * m))]; return at(q[0], s1 + (s2 - s1) * b, q[1]); }); const me = mesh(g.toNonIndexed(), w ? M.weldX : M.baseX); me.geometry.computeVertexNormals(); me.userData.w = w; plates.push(me);
      // face do corte
      const shp = new THREE.Shape(P.slice(0, m).map(q => new THREE.Vector2(q[0], C.pipe ? -(C.Ro - q[1]) : -q[1]))), fm = new THREE.MeshBasicMaterial({ color: w ? '#d2b487' : '#737c86', side: THREE.DoubleSide, toneMapped: false });
      const f = mesh(new THREE.ShapeGeometry(shp), fm, cutG); if (C.pipe) { const f2 = mesh(new THREE.ShapeGeometry(shp), fm, cutG); f2.scale.y = -1; } });
    // marcações ao longo do cordão
    const pts = [], seg = (a, b) => pts.push(v3(a), v3(b)); for (let i = 0; i < 120; i += 2) { const a = s1 + (s2 - s1) * i / 120, b = s1 + (s2 - s1) * (i + 1) / 120; seg(at(0, a, -W.capH - .2), at(0, b, -W.capH - .2)); }
    all.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#ffd166', transparent: true, opacity: .7 })));
    // filme e chumbo traseiro
    const V = C.vLim, U = tc.filmW / 2, off = (p, k) => { if (!C.curved) return [p[0], p[1], p[2] - k]; const r = Math.hypot(p[1], p[2]); return [p[0], p[1] * (1 + k / r), p[2] * (1 + k / r)]; }, nv = C.curved ? 64 : 1, fp = k => (a, b) => off(C.film(C.uC - U + 2 * U * a, -V + 2 * V * b), k);
    filmMesh = mesh(grid(1, nv, fp(0)), new THREE.MeshBasicMaterial({ color: '#ffffff', map: tex, side: THREE.DoubleSide, toneMapped: false }));
    mesh(grid(1, nv, fp(.8)), M.cass); if (cfg.film.back) mesh(grid(1, nv, (a, b) => off(C.film(C.uC - U * 1.06 + 2.12 * U * a, (-V + 2 * V * b) * 1.02), 3)), M.lead);
    // feixe
    const S = C.S, cor = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => C.film(C.uC - U + 2 * U * a, -V + 2 * V * b).slice()), bl = [];
    if (tc.tipo !== 'pano') { cor.forEach(c => bl.push(v3(S), v3(c))); const bp = [], q = [0, 1, 1, 2, 2, 3, 3, 0]; for (let i = 0; i < 8; i += 2) [S, cor[q[i]], cor[q[i + 1]]].forEach(p => bp.push(p[0], p[2], -p[1]));
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); const bm = mesh(bg, new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: .07, side: THREE.DoubleSide, depthWrite: false })); bm.renderOrder = 4; }
    else for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; bl.push(v3(S), v3([0, C.Rf * Math.sin(a), -C.Rf * Math.cos(a)])); }
    all.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(bl), new THREE.LineBasicMaterial({ color: '#ffb347', transparent: true, opacity: .4 })));
    const aim = C.film(C.cen.u, C.cen.v).slice(), ax = new THREE.Line(new THREE.BufferGeometry().setFromPoints([v3(S), v3(aim)]), new THREE.LineBasicMaterial({ color: '#ff6a3d', depthTest: false })); ax.renderOrder = 9; all.add(ax);
    // fonte
    const src = new THREE.Group(), sc = tc.tipo === 'chapa' || tc.tipo === 'pdvd' ? 1 : .45; src.position.copy(v3(S)); all.add(src);
    const fo = new THREE.Mesh(new THREE.SphereGeometry(Math.max(1.6, C.foco * .8) * (sc < 1 ? 1 : 2.2), 20, 14), new THREE.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false, depthTest: false })); fo.renderOrder = 15; src.add(fo);
    if (cfg.src.tipo === 'rx') { const body = new THREE.Mesh(new THREE.CylinderGeometry(38 * sc, 38 * sc, 230 * sc, 40), mk('#d7dbe0', 1, .4)); body.rotation.z = Math.PI / 2; body.position.y = 14 * sc; const ring = m => { const r = new THREE.Mesh(new THREE.CylinderGeometry(41 * sc, 41 * sc, 16 * sc, 40), mk('#e06a35', 1, .5)); r.rotation.z = Math.PI / 2; r.position.set(m * 105 * sc, 14 * sc, 0); src.add(r); }; if (tc.tipo !== 'pano') { src.add(body); ring(1); ring(-1); const win = new THREE.Mesh(new THREE.CylinderGeometry(14 * sc, 20 * sc, 12 * sc, 24), mk('#333a42', 1)); win.position.y = -26 * sc; src.add(win); } }
    else { const col = new THREE.Mesh(new THREE.CylinderGeometry(9 * sc, 13 * sc, 30 * sc, 28, 1, true), mk('#c9a227', .75, .4)); if (tc.tipo !== 'pano') { col.position.y = 6 * sc; src.add(col); }
      const cv = new THREE.CatmullRomCurve3([[0, 0, 0], [30, 14, 0], [110, 40, 30], [230, 10, 90]].map(p => new THREE.Vector3(p[0] * (tc.tipo === 'pano' ? 1 : sc), tc.tipo === 'pano' ? 0 : p[1] * sc, tc.tipo === 'pano' ? 0 : p[2] * sc))); src.add(new THREE.Mesh(new THREE.TubeGeometry(cv, 40, 3.2 * sc, 10), mk('#2c3138', 1, .7))); }
    const fl = label('Fonte'); fl.position.copy(src.position); fl.center.set(-.25, .5); all.add(fl);
    const l2 = label('Filme', { color: '#7ad3ff' }); l2.position.copy(v3(cor[3])); all.add(l2);
    // IQI
    C.iqi.forEach(f => f.itens.forEach(it => it.solids.forEach(p => { if (it.furo) return; solidMesh(p, new THREE.MeshStandardMaterial({ color: '#7ad3ff', metalness: .3, roughness: .4, emissive: '#1b4a63' }), all, .25); })));
    // defeitos
    C.parts.forEach(g => { const c = RT.DEF_TYPES[g.def.type].cor, m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .45, roughness: .5, side: THREE.DoubleSide }); g.solids.forEach(p => solidMesh(p, m, defG, .2));
      if (g.surf) { const f = g.surf, a = f.x0 == null ? -f.x : f.x0, b = f.x1 == null ? f.x : f.x1, d = f.side ? T : 0; mesh(grid(8, Math.max(4, Math.ceil((f.y2 - f.y1) / 3)), (i, j) => { const x = a + (b - a) * i, s = f.y1 + (f.y2 - f.y1) * j, h = f.f(x, s); return C.place(x, s, f.side ? d + RT.hAt(C, 1, x, s) + h + .1 : d - RT.hAt(C, 0, x, s) - h - .1).p; }), m, defG); } });
    apply(); const k = [tc.tipo, C.pipe ? cfg.weld.D : 0, Math.round(C.sfd / 60), T > 40].join(); if (k !== tubeKey) { tubeKey = k; frame(C); } view = C;
  }
  function solidMesh(p, mat, g, min) {
    let geo; const r = p.r.map(q => Math.max(min, q)); if (p.kind === 'ell') geo = new THREE.SphereGeometry(1, 14, 10); else if (p.kind === 'cylx') { geo = new THREE.CylinderGeometry(1, 1, 2, 10); geo.rotateZ(Math.PI / 2); } else geo = new THREE.BoxGeometry(2, 2, 2);
    const a = p.ax.map(v3), m = new THREE.Matrix4().makeBasis(a[0].multiplyScalar(r[0]), a[1].multiplyScalar(r[1]), a[2].multiplyScalar(r[2])); m.setPosition(v3(p.c)); const me = new THREE.Mesh(geo, mat); me.applyMatrix4(m); me.matrixAutoUpdate = false; me.matrix.copy(m); g.add(me);
  }
  function frame(C) {
    const top = C.S[2], bot = C.zf, tp = C.cfg.tec.tipo, h = tp === 'pano' ? 2 * C.Rf : top - bot, w = Math.max(C.cfg.tec.filmL, C.pipe ? 2 * C.Rf : 0), kf = 1 / Math.tan(14 * Math.PI / 180) / 2;
    if (cam3d === 'peca' && tp !== 'pano') { const pw = tp === 'chapa' ? 190 : Math.max(2.3 * C.Rf, 130), y = tp === 'chapa' ? -C.T / 2 : 0, R = pw * kf * 1.05; ctl.target.set(0, y, 0); cam.position.set(R * .55, y + R * .5, R * .72); ctl.update(); return; }
    const R = Math.max(h * 1.2, w * .95) * kf;
    const cy = tp === 'pano' ? 0 : (top + bot) / 2 + h * .02; ctl.target.set(0, cy, 0); cam.position.set(R * .78, cy + R * .34, R * .62); ctl.update();
  }
  function apply() { const x = mode === 'raiox'; plates.forEach(p => { p.material = p.userData.w ? (x ? M.weldX : M.weld) : (x ? M.baseX : M.base); }); cutG.visible = !x; }
  function update(st) {
    if (st.mode3d !== mode) { mode = st.mode3d; apply(); } if (!view) return;
    const y = view.pipe ? 0 : st.sc - view.s0; clip.constant = -y; cutG.position.z = -y; defG.visible = !st.hide;
  }
  function setFilm(cv) { if (tex) tex.dispose(); tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; if (filmMesh) { filmMesh.material.map = tex; filmMesh.material.needsUpdate = true; } }
  new ResizeObserver(() => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; ren.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }).observe(host);
  const loop = () => { if (!window.__rtPause) { ctl.update(); ren.render(scene, cam); } requestAnimationFrame(loop); }; loop();
  return { setup, update, setFilm, frame: c => { if (c) cam3d = c; if (view) frame(view); }, render: () => { ctl.update(); ren.render(scene, cam); }, renderer: ren };
};
})();
