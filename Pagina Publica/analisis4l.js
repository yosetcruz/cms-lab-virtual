(function () {
  const LUMI = 11.46 * 1000, MU = 0.105658, EL = 0.000511, MZ = 91.1876;
  
  const W_STD = { data: 1, higgs: 0.0065 * LUMI / 299973.0, zz: 0.077 * 1.386 * LUMI / 1499093.0 };
  const V9 = ['pt', 'eta', 'phi', 'charge', 'iso', 'dxy', 'dz', 'dxyErr', 'dzErr'];
  const KS = ['data', 'higgs', 'zz'], NOM = { data: 'Datos', higgs: 'Higgs MC', zz: 'Fondo ZZ MC' };
  const NT = { e: 'electrones', mu: 'muones', el: 'electrones' };
  const OPS = { '>': (a, b) => a > b, '<': (a, b) => a < b, '>=': (a, b) => a >= b, '<=': (a, b) => a <= b };

  const CANALES = {
    '4e': {
      etiqueta: 'H → ZZ* → 4e', nombres: ['electrón 1', 'electrón 2', 'electrón 3', 'electrón 4'],
      tipos: ['e', 'e', 'e', 'e'], masas: [EL, EL, EL, EL], col: (v, i) => v + (i + 1),
      soloMismoSabor: false, W: W_STD, pt: { e: 7 }, eta: { e: 2.5 },
      files: { data: 'csv/df_data_4elY.csv', higgs: 'csv/df_higgs_4elY.csv', zz: 'csv/df_zz_4elY.csv' }
    },
    '2e2mu': {
      etiqueta: 'H → ZZ* → 2e2μ', nombres: ['muón 1', 'muón 2', 'electrón 1', 'electrón 2'],
      tipos: ['mu', 'mu', 'el', 'el'], masas: [MU, MU, EL, EL],
      col: (v, i) => i < 2 ? `${v}_mu${i + 1}` : `${v}_el${i - 1}`,
      

      soloMismoSabor: false, W: W_STD, pt: { mu: 5, el: 7 }, eta: { mu: 2.4, el: 2.5 },
      files: { data: 'csv/data_2e2mu.csv', higgs: 'csv/higgs_2e2mu.csv', zz: 'csv/zz_2e2mu.csv' }
    }
  };

  function vars1(CH) {
    const V = {}, ts = [...new Set(CH.tipos)];
    ts.forEach(t => {
      const q = ts.length > 1 ? ' de los ' + NT[t] : ' de los 4 leptones';
      V['pt_' + t] = { t: `pT mínimo${q} [GeV]`, op: '>', v: CH.pt[t], h: `Típico: pT > ${CH.pt[t]}`, g: r => r['minPt_' + t] };
      V['eta_' + t] = { t: `|η| máximo${q}`, op: '<', v: CH.eta[t], h: `Aceptancia: |η| < ${CH.eta[t]}`, g: r => r['maxEta_' + t] };
    });
    return Object.assign(V, {
      iso: { t: 'Aislamiento máximo (iso)', op: '<', v: 0.4, h: 'Típico: iso < 0.40', g: r => r.maxIso },
      sip: { t: 'SIP3D máximo', op: '<', v: 4, h: 'Típico: SIP3D < 4', g: r => r.maxSip },
      dxy: { t: '|dxy| máximo [cm]', op: '<', v: 0.5, h: 'Típico: |dxy| < 0.5', g: r => r.maxDxy },
      dz: { t: '|dz| máximo [cm]', op: '<', v: 1.0, h: 'Típico: |dz| < 1.0', g: r => r.maxDz }
    });
  }
  const VARS2 = {
    mZ1: { t: 'mZ1 [GeV]', op: '>', v: 40, h: 'Ventana típica: 40 < mZ1 < 120 (aplica dos cortes)', g: r => r.mZ1 },
    mZ2: { t: 'mZ2 [GeV]', op: '>', v: 12, h: 'Ventana típica: 12 < mZ2 < 120 (aplica dos cortes)', g: r => r.mZ2 }
  };

  const nuevoEstado = () => ({ etapa: 1, vista: 1, raw: {}, base: { 1: {}, 2: {} }, cortes: { 1: [], 2: [] }, g1: null, g2: null, cargado: false });
  const ESTADOS = {};
  let CK = null, CH = null, ST = null, VARS = null;

  //  Física 
  const dR = (e1, f1, e2, f2) => Math.hypot(e1 - e2, Math.atan2(Math.sin(f1 - f2), Math.cos(f1 - f2)));
  function masa(l) {
    let px = 0, py = 0, pz = 0, E = 0;
    l.forEach(p => { px += p[0]; py += p[1]; pz += p[2]; E += p[3]; });
    return Math.sqrt(Math.max(0, E * E - px * px - py * py - pz * pz));
  }
  const mn = a => { let m = Infinity; for (const x of a) if (x < m) m = x; return m; };
  const mx = a => { let m = -Infinity; for (const x of a) if (x > m) m = x; return m; };

  function prep(row) {
    const pt = [], eta = [], phi = [], ch = [], p4 = [], mp = {}, me = {};
    let maxIso = -Infinity, maxSip = -Infinity, maxDxy = 0, maxDz = 0;
    for (let i = 0; i < 4; i++) {
      const v = V9.map(k => row[CH.col(k, i)]);
      if (v.some(x => typeof x !== 'number' || !isFinite(x)) || v[4] < 0) return null; 
      const [p, e, f, c, is, x, z, xe, ze] = v, t = CH.tipos[i];
      pt.push(p); eta.push(e); phi.push(f); ch.push(c);
      mp[t] = Math.min(mp[t] ?? Infinity, p); me[t] = Math.max(me[t] ?? -Infinity, Math.abs(e));
      maxIso = Math.max(maxIso, is); maxSip = Math.max(maxSip, Math.hypot(x, z) / Math.hypot(xe, ze));
      maxDxy = Math.max(maxDxy, Math.abs(x)); maxDz = Math.max(maxDz, Math.abs(z));
      const px = p * Math.cos(f), py = p * Math.sin(f), pz = p * Math.sinh(e);
      p4.push([px, py, pz, Math.sqrt(px * px + py * py + pz * pz + CH.masas[i] ** 2)]);
    }
    const r = { pt, eta, phi, maxIso, maxSip, maxDxy, maxDz, M: masa(p4), mZ1: NaN, mZ2: NaN, z1: null, z2: null };
    Object.keys(mp).forEach(t => { r['minPt_' + t] = mp[t]; r['maxEta_' + t] = me[t]; });
    let mejor = Infinity;
    [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]].forEach(([[a, b], [c, d]]) => {
      if (CH.soloMismoSabor && (CH.tipos[a] !== CH.tipos[b] || CH.tipos[c] !== CH.tipos[d])) return;
      if (!(ch[a] + ch[b] === 0 && ch[c] + ch[d] === 0 &&
            dR(eta[a], phi[a], eta[b], phi[b]) > 0.02 && dR(eta[c], phi[c], eta[d], phi[d]) > 0.02)) return;
      const mab = masa([p4[a], p4[b]]), mcd = masa([p4[c], p4[d]]), ab = Math.abs(mab - MZ) < Math.abs(mcd - MZ);
      const m1 = ab ? mab : mcd, diff = Math.abs(m1 - MZ);
      if (diff < mejor) { mejor = diff; r.mZ1 = m1; r.mZ2 = ab ? mcd : mab; r.z1 = ab ? [a, b] : [c, d]; r.z2 = ab ? [c, d] : [a, b]; }
    });
    return r;
  }

  // Cortes 
  function aplicar(s, k) {
    let cur = ST.base[s][k]; const n = [cur.length];
    ST.cortes[s].forEach(c => { const g = VARS[s][c.v].g, f = OPS[c.op]; cur = cur.filter(r => f(g(r), c.val)); n.push(cur.length); });
    return { cur, n };
  }
  function invalidar(s) { if (ST.etapa > s) { ST.etapa = s; if (s === 1) ST.g1 = null; ST.g2 = null; } }

  
  const css = document.createElement('style');
  css.textContent = `
    #modal4el .row4{display:flex;gap:16px;align-items:stretch;flex-wrap:wrap;margin-bottom:12px}
    #modal4el .box4{background:rgba(0,0,0,.6);border-radius:10px;padding:14px;border:1px solid rgba(0,198,255,.2)}
    #modal4el table{border-collapse:collapse;width:100%;font-size:12.5px}
    #modal4el th,#modal4el td{border-bottom:1px solid rgba(0,198,255,.2);padding:5px 8px;text-align:right}
    #modal4el th:first-child,#modal4el td:first-child{text-align:left}
    #modal4el select,#modal4el input[type=number]{padding:5px;font-size:13px}
    #modal4el .paso{opacity:.45;pointer-events:none} #modal4el .paso.ok{opacity:1;pointer-events:auto}
    #modal4el .paso.sel{outline:2px solid #fff}
    #modal4el .fila-csv{display:flex;gap:6px;flex-wrap:nowrap}
    #modal4el .fila-csv .boton{flex:1;margin:0;padding:8px 4px;font-size:12px;white-space:nowrap}`;
  document.head.appendChild(css);

  const modal4 = document.createElement('div');
  modal4.id = 'modal4el'; modal4.className = 'modal';
  modal4.innerHTML = `
  <div class="modal-content">
    <button class="cerrar" onclick="cerrar4el()">Cerrar</button>
    <p id="txt4el" style="font-size:18px;font-weight:bold;margin:10px 0">Cargando datos...</p>
    <div id="cuerpo4el" style="display:none">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px">
        <button id="p1" class="boton boton-pequeno paso" onclick="ir4el(1)">① Cortes de calidad</button>
        <button id="p2" class="boton boton-pequeno paso" onclick="ir4el(2)">② Z1 / Z2 y masas</button>
        <button id="p3" class="boton boton-pequeno paso" onclick="ir4el(3)">③ Histogramas del Higgs</button>
        <button class="boton boton-peligro boton-pequeno" style="margin-left:auto" onclick="reiniciarTodo4el()">Reiniciar todo</button>
      </div>
      <div class="row4">
        <div class="box4" id="panelCorte4el" style="flex:1;min-width:400px">
          <h3 id="tCorte4el" style="margin:0 0 8px">Aplicar nuevo corte</h3>
          <div class="controles">
  <label class="campo">Variable
    <select id="var4el"></select></label>
  <label class="campo">Operador
    <select id="op4el"><option>&gt;</option><option>&lt;</option><option>&gt;=</option><option>&lt;=</option></select></label>
  <label class="campo">Valor
    <input type="number" id="val4el" step="any"></label>
  <div class="acciones">
    <button class="boton boton-exito boton-pequeno" onclick="corte4el()">Aplicar corte</button>
  </div>
  <div id="hint4el"></div>
</div>
        </div>
          
        <div class="box4" style="flex:1;min-width:380px">
          <h3 style="margin:0 0 8px">Gráfica</h3>
          <div class="controles">
  <label class="campo" id="lblVista4el" style="display:none">Vista
    <select id="vista4el">
      <option value="m4l">Masa 4 leptones (Datos + Higgs + ZZ)</option>
      <option value="mz">Masas de Z1 y Z2</option>
      <option value="pt">pT de los 4 leptones</option>
      <option value="ptz">pT de leptones de Z1 vs Z2</option>
    </select></label>
  <label class="campo" id="lblMuestra4el">Muestra
    <select id="muestra4el"><option value="data">Datos</option><option value="higgs">Higgs MC</option><option value="zz">Fondo ZZ MC</option></select></label>
  <div class="campo">Rango
    <div class="par">
      <input type="number" id="xmin4el" step="any" placeholder="mín">
      <span>a</span>
      <input type="number" id="xmax4el" step="any" placeholder="máx">
    </div>
  </div>
  <label class="campo">Bins
    <input type="number" id="bins4el" min="1" max="2000" step="1" value="30"></label>
  <label class="campo" title="Si escribes un ancho, tiene prioridad sobre el número de bins">Ancho de bin
    <input type="number" id="ancho4el" step="any" min="0" placeholder="auto"></label>
  <div class="acciones">
    <button class="boton boton-exito boton-pequeno" onclick="aplicar4el()">Aplicar</button>
    <button class="boton boton-rango boton-pequeno" onclick="auto4el()">Rango automático</button>
  </div>
  <label><input type="checkbox" id="log4el"> Escala log</label>
  <button id="btnCMS4el" class="boton boton-exito boton-pequeno" style="display:none" onclick="guardarCMS4el()">Guardar en formato CMS</button>
  <div id="rinfo4el"></div>
</div>

        </div>
      </div>
      <div id="graf4el" style="width:100%;height:480px"></div>
      <div id="info4el" style="margin:10px 0;font-size:13px;line-height:1.7"></div>
      <div class="lista-cortes" id="boxCortes4el">
      <div style="display:flex;flex-direction:column;align-items:center">
      <h3 style="margin:0 0 4px">Cortes aplicados</h3>
      <div>
      <button class="boton boton-peligro boton-pequeno" onclick="reset4el()">Reiniciar cortes</button>
      <button class="boton boton-exito boton-pequeno" onclick="guardar4el()">Guardar df y Continuar</button>
      </div>
      </div>
        <div id="lista4el"></div>
      </div>
      <div class="lista-cortes"><h3 style="margin:0 0 12px;text-align:center"> Flujo de cortes </h3><div id="tabla4el"></div></div>
      <div class="lista-cortes" id="boxDesc4el" style="display:none">
        <h3 style="margin:0 0 12px;text-align:center">DataFrames guardados</h3>
        <div class="fila-csv">
        <button class="boton boton-exito boton-pequeno" onclick="descargar4el('data')">Datos .csv</button>
        <button class="boton boton-exito boton-pequeno" onclick="descargar4el('higgs')">Higgs MC .csv</button>
        <button class="boton boton-exito boton-pequeno" onclick="descargar4el('zz')">ZZ MC .csv</button>
        </div>
      </div>
    </div>
  </div>`;
  document.body.appendChild(modal4);
  const $ = id => document.getElementById(id);

  function llenarVars(s) {
    $('var4el').innerHTML = Object.keys(VARS[s]).map(k => `<option value="${k}">${VARS[s][k].t}</option>`).join('');
    defaultsVar();
  }
  function defaultsVar() {
    const s = ST.vista; if (s > 2) return;
    const d = VARS[s][$('var4el').value]; if (!d) return;
    $('op4el').value = d.op; $('val4el').value = d.v; $('hint4el').textContent = d.h;
  }
  function renderPasos() {
    [1, 2, 3].forEach(n => { $('p' + n).className = 'boton boton-pequeno paso' + (ST.etapa >= n ? ' ok' : '') + (ST.vista === n ? ' sel' : ''); });
  }

  function actualizar() {
    if (!ST || !ST.cargado) return;
    const s = ST.vista; renderPasos();
    $('panelCorte4el').style.display = s < 3 ? 'block' : 'none';
    $('boxCortes4el').style.display = s < 3 ? 'block' : 'none';
    $('lblVista4el').style.display = s === 3 ? 'flex' : 'none';
    $('lblMuestra4el').style.display = (s < 3 || $('vista4el').value !== 'm4l') ? 'flex' : 'none';
    $('boxDesc4el').style.display = ST.g2 ? 'block' : 'none';
    $('btnCMS4el').style.display = (s === 3) ? 'inline-block' : 'none';
    if (s < 3) { lista(s); tabla(s); dibujarCorte(s); } else { tabla(2); dibujarHiggs(); }
  }

  function lista(s) {
    const L = ST.cortes[s], n = aplicar(s, 'data').n;
    $('lista4el').innerHTML = L.length ? L.map((c, i) => `
      <div class="corte-item"><span><strong>Corte ${i + 1}:</strong> ${VARS[s][c.v].t} ${c.op} ${c.val}<br>
      <small>Datos: ${n[i]} → ${n[i + 1]} (${(100 * n[i + 1] / n[i]).toFixed(1)}% retenidos)</small></span>
      <button onclick="del4el(${i})">✖</button></div>`).join('') : "<p style='color:#aaa'>No hay cortes aplicados</p>";
  }

  function tabla(s) {
    const res = {}; KS.forEach(k => res[k] = aplicar(s, k).n);
    let labels = ['Sin filtros (iso ≥ 0)'], cnt = k => res[k];
    if (s === 2) {
      labels = ['Salida etapa 1 (guardada)', 'Z1/Z2 válidos (cargas opuestas, ΔR > 0.02)'];
      cnt = k => [ST.g1[k].length, ...res[k]];
    }
    labels = labels.concat(ST.cortes[s].map(c => `${VARS[s][c.v].t} ${c.op} ${c.val}`));
    const d = cnt('data');
    $('tabla4el').innerHTML = '<table><tr><th>Corte aplicado</th><th>Datos</th><th>Higgs MC</th><th>ZZ MC</th><th>Aceptancia datos</th></tr>' +
      labels.map((l, i) => `<tr><td>${l}</td><td>${d[i]}</td><td>${cnt('higgs')[i]}</td><td>${cnt('zz')[i]}</td>
        <td>${d[0] ? (100 * d[i] / d[0]).toFixed(2) : 0} %</td></tr>`).join('') + '</table>';
  }

  function hist(vals, lo, hi, nb) {
    const c = new Array(nb).fill(0), w = (hi - lo) / nb;
    vals.forEach(x => { if (isFinite(x)) { const b = Math.floor((x - lo) / w); if (b >= 0 && b < nb) c[b]++; } });
    return { c, w, x: c.map((_, i) => lo + (i + 0.5) * w) };
  }
  function plot(traces, titulo, xt, rango, shapes) {
    const ax = t => ({ title: t, gridcolor: 'rgba(255,255,255,0.1)', titlefont: { color: 'white' }, tickfont: { color: 'white' } });
    Plotly.react('graf4el', traces, {
      title: { text: titulo, font: { size: 16, color: 'white' } },
      xaxis: { ...ax(xt), ...(rango ? { range: rango } : {}) }, yaxis: { ...ax('Eventos'), type: $('log4el').checked ? 'log' : 'linear' },
      barmode: 'overlay', plot_bgcolor: 'rgba(0,0,0,0.3)', paper_bgcolor: 'rgba(0,0,0,0)', shapes: shapes || [],
      legend: { x: 0.02, y: 0.98, bgcolor: 'rgba(0,0,0,0.6)', font: { color: 'white' } }
    }, { displaylogo: false });
  }
  const bar = (h, name, color, f = 1) => ({ x: h.x, y: h.c.map(v => v * f), type: 'bar', width: h.w * 0.9, name, marker: { color } });
  const step = (h, name, color) => ({ x: h.x, y: h.c, type: 'scatter', mode: 'lines', line: { shape: 'hv', color, width: 2 }, name });

  // Rango y bins 
  function usuario() {
    const num = id => { const v = $(id).value; return v === '' ? null : parseFloat(v); };
    const nb = parseFloat($('bins4el').value);
    return { lo: num('xmin4el'), hi: num('xmax4el'), w: num('ancho4el'), nb: Math.min(2000, Math.max(1, Math.round(nb) || 30)) };
  }
  const hayRango = () => { const u = usuario(); return u.lo != null || u.hi != null; };
  
  function rangoBins(lo0, hi0) {
    const u = usuario();
    let lo = u.lo != null ? u.lo : lo0, hi = u.hi != null ? u.hi : hi0;
    if (!(hi > lo)) { lo = lo0; hi = hi0; }
    const nb = (u.w != null && u.w > 0) ? Math.min(2000, Math.max(1, Math.round((hi - lo) / u.w))) : u.nb;
    return { lo, hi, nb, bw: (hi - lo) / nb };
  }
  const infoRango = R => { $('rinfo4el').textContent = `Rango usado: ${+R.lo.toPrecision(5)} – ${+R.hi.toPrecision(5)} · ${R.nb} bins · ancho de bin ${+R.bw.toPrecision(4)}`; };
  function limpiarRango() { ['xmin4el', 'xmax4el', 'ancho4el'].forEach(id => { $(id).value = ''; }); }

  function dibujarCorte(s) {
    const v = $('var4el').value; if (!VARS[s][v]) return;
    const g = VARS[s][v].g, k = $('muestra4el').value;
    const a = ST.base[s][k].map(g).filter(isFinite), b = aplicar(s, k).cur.map(g).filter(isFinite);
    if (!a.length) return;
    let lo = mn(a), hi = mx(a); if (lo === hi) hi = lo + 1;
    const R = rangoBins(lo, hi); infoRango(R);
    plot([bar(hist(a, R.lo, R.hi, R.nb), `Antes (${a.length})`, 'rgba(54,162,235,0.6)'),
          bar(hist(b, R.lo, R.hi, R.nb), `Después de cortes (${b.length})`, 'rgba(255,99,132,0.8)')],
         `${CH.etiqueta} · ${NOM[k]} · ${VARS[s][v].t}`, VARS[s][v].t,
         hayRango() ? [R.lo, R.hi] : [lo - (hi - lo) * 0.05, hi + (hi - lo) * 0.05]);
  }

  function dibujarHiggs() {
    const vista = $('vista4el').value, k = $('muestra4el').value, F = ST.g2[k], G = ST.g2, W = CH.W;
    let info = '';
    if (vista === 'm4l') {
      const R = rangoBins(60, 160); infoRango(R);
      const d = hist(G.data.map(r => r.M), R.lo, R.hi, R.nb);
      const h = hist(G.higgs.map(r => r.M), R.lo, R.hi, R.nb), z = hist(G.zz.map(r => r.M), R.lo, R.hi, R.nb);
      plot([bar(z, 'Fondo ZZ MC', 'rgba(54,162,235,0.6)', W.zz), bar(h, CH.etiqueta + ' (mH = 125 GeV)', 'rgba(255,99,132,0.7)', W.higgs),
            { x: d.x, y: d.c, mode: 'markers', type: 'scatter', name: 'Datos', marker: { color: 'white', size: 7 },
              error_y: { type: 'data', array: d.c.map(Math.sqrt), color: 'white', thickness: 1 } }],
           CH.etiqueta, 'Masa 4 leptones [GeV]', [R.lo, R.hi]);
      const pico = G.higgs.filter(r => r.M >= 120 && r.M <= 130), ms = G.higgs.map(r => r.M).sort((x, y) => x - y);
      const ven = rs => rs.filter(r => r.M >= 120 && r.M <= 130).length;
      info = `<b>Higgs MC:</b> ${G.higgs.length} eventos totales, ${pico.length} en el pico (120–130 GeV) ·
        masa promedio ${(ms.reduce((x, y) => x + y, 0) / ms.length).toFixed(2)} GeV · mediana ${ms[Math.floor(ms.length / 2)].toFixed(2)} GeV<br>
        <b>Ventana 120–130 GeV:</b> Datos = ${ven(G.data)} · Higgs esperado = ${(ven(G.higgs) * W.higgs).toFixed(2)} · ZZ esperado = ${(ven(G.zz) * W.zz).toFixed(2)}<br>
        <small>MC normalizado a L = 11.46 fb⁻¹ (peso Higgs ${W.higgs.toFixed(5)}, ZZ ${W.zz.toExponential(2)}).</small>`;
    } else if (vista === 'mz') {
      const R1 = rangoBins(40, 120), R2 = rangoBins(12, 120); infoRango(R1);
      plot([bar(hist(F.map(r => r.mZ1), R1.lo, R1.hi, R1.nb), 'Z1 (on-shell)', 'rgba(54,162,235,0.7)'),
            bar(hist(F.map(r => r.mZ2), R2.lo, R2.hi, R2.nb), 'Z2 (off-shell)', 'rgba(255,159,64,0.7)')],
           `${NOM[k]} · masas de Z1 y Z2`, 'Masa invariante del par [GeV]', hayRango() ? [R1.lo, R1.hi] : [0, 125],
           [{ type: 'line', x0: MZ, x1: MZ, y0: 0, y1: 1, yref: 'paper', line: { color: 'gray', dash: 'dash' } }]);
    } else if (vista === 'pt') {
      const R = rangoBins(0, 100); infoRango(R);
      const cols = ['#36a2eb', '#4bc064', '#ff6384', '#9966ff'];
      plot([0, 1, 2, 3].map(i => step(hist(F.map(r => r.pt[i]), R.lo, R.hi, R.nb), 'pT ' + CH.nombres[i], cols[i])),
           `${NOM[k]} · pT de los 4 leptones`, 'pT [GeV]', [R.lo, R.hi]);
    } else {
      const R = rangoBins(0, 100); infoRango(R);
      const z1 = [], z2 = [];
      F.forEach(r => { r.z1.forEach(i => z1.push(r.pt[i])); r.z2.forEach(i => z2.push(r.pt[i])); });
      plot([step(hist(z1, R.lo, R.hi, R.nb), 'pT leptones de Z1', '#36a2eb'), step(hist(z2, R.lo, R.hi, R.nb), 'pT leptones de Z2', '#ff9f40')],
           `${NOM[k]} · pT de leptones de Z1 vs Z2`, 'pT [GeV]', [R.lo, R.hi]);
    }
    $('info4el').innerHTML = info;
  }

  window.aplicar4el = function () {
    const u = usuario();
    if (u.lo != null && u.hi != null && u.lo >= u.hi) return alert('Rango no válido: el mínimo debe ser menor que el máximo.');
    if (u.w != null && !(u.w > 0)) return alert('El ancho de bin debe ser mayor que 0.');
    actualizar();
  };
  window.auto4el = function () { limpiarRango(); $('bins4el').value = 30; actualizar(); };

 
  window.corte4el = function () {
    const s = ST.vista, val = parseFloat($('val4el').value);
    if (isNaN(val)) return alert('Ingresa un valor válido');
    ST.cortes[s].push({ v: $('var4el').value, op: $('op4el').value, val });
    if (!aplicar(s, 'data').cur.length) { ST.cortes[s].pop(); return alert('Este corte eliminaría todos los eventos. No se aplicará.'); }
    invalidar(s); actualizar();
  };
  window.del4el = i => { ST.cortes[ST.vista].splice(i, 1); invalidar(ST.vista); actualizar(); };
  window.reset4el = () => { ST.cortes[ST.vista] = []; invalidar(ST.vista); actualizar(); };

  window.guardar4el = function () {
    const s = ST.vista, out = {};
    limpiarRango();
    KS.forEach(k => out[k] = aplicar(s, k).cur);
    if (KS.some(k => !out[k].length)) return alert('Alguna muestra quedó sin eventos; relaja los cortes antes de guardar.');
    if (s === 1) {
      ST.g1 = out; ST.g2 = null; ST.cortes[2] = [];
      KS.forEach(k => ST.base[2][k] = out[k].filter(r => !isNaN(r.mZ1)));
      ST.etapa = 2; ST.vista = 2; llenarVars(2);
    } else { ST.g2 = out; ST.etapa = 3; ST.vista = 3; }
    $('txt4el').textContent = `· DataFrames guardados — Datos: ${out.data.length} · Higgs MC: ${out.higgs.length} · ZZ MC: ${out.zz.length}`;
    actualizar();
  };

  window.ir4el = n => { if (n > ST.etapa) return; limpiarRango(); ST.vista = n; if (n < 3) llenarVars(n); actualizar(); };

  function reiniciarEstado() {
    ST.etapa = 1; ST.vista = 1; ST.cortes = { 1: [], 2: [] }; ST.g1 = ST.g2 = null; ST.base[1] = ST.raw; ST.base[2] = {};
    llenarVars(1);
  }
  window.reiniciarTodo4el = () => { reiniciarEstado(); $('txt4el').textContent = CH.etiqueta + ' — análisis reiniciado'; actualizar(); };

  window.descargar4el = function (k) {
    const head = [...[1, 2, 3, 4].flatMap(i => ['pt', 'eta', 'phi'].map(c => c + i)), 'mZ1', 'mZ2', 'M'];
    const rows = ST.g2[k].map(r => [...[0, 1, 2, 3].flatMap(i => [r.pt[i], r.eta[i], r.phi[i]]), r.mZ1, r.mZ2, r.M].join(','));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([head.join(',') + '\n' + rows.join('\n')], { type: 'text/csv' }));
    a.download = `df_${k}_${CK}_final.csv`; a.click();
  };

  const cargar = u => new Promise((ok, ko) =>
    Papa.parse(u, { download: true, header: true, dynamicTyping: true, skipEmptyLines: true,
      complete: r => ok(r.data),
      error: e => ko(new Error(new URL(u, location.href).href + ' → ' + ((e && e.message) || e))) }));

  
  window.abrir4el = function (el, canal) {
    canal = canal || '4e';
    if (!habilitado || bloqueado) return;
    if (!CANALES[canal]) return alert('Canal desconocido: ' + canal);
    bloqueado = true;
    document.querySelectorAll('.muestra').forEach(e => e.classList.remove('activa'));
    document.querySelectorAll('.grupo-header').forEach(e => e.classList.add('bloqueado'));
    titulo.classList.add('arriba');
    if (canal !== CK) {
      limpiarRango(); CK = canal; CH = CANALES[canal]; ST = ESTADOS[canal] || (ESTADOS[canal] = nuevoEstado());
      VARS = { 1: vars1(CH), 2: VARS2 };
    }
    modal4.classList.add('activo');
    if (ST.cargado) {
      bloqueado = false; $('cuerpo4el').style.display = 'block';
      $('txt4el').textContent = `${CH.etiqueta} — etapa ${ST.vista}`;
      if (ST.vista < 3) llenarVars(ST.vista);
      return actualizar();
    }
    $('cuerpo4el').style.display = 'none';
    $('txt4el').textContent = `${CH.etiqueta}: Cargando Datos...`;
    const st = ST, ch = CH;
    Promise.all(KS.map(k => cargar(ch.files[k]))).then(arr => {
      KS.forEach((k, i) => st.raw[k] = arr[i].map(prep).filter(Boolean));
      st.cargado = true; bloqueado = false;
      if (ST !== st) return;
      reiniciarEstado();
      $('txt4el').textContent = `${ch.etiqueta} — ${st.raw.data.length} eventos reales · ${st.raw.higgs.length} Higgs MC · ${st.raw.zz.length} ZZ MC`;
      $('cuerpo4el').style.display = 'block'; actualizar();
    }).catch(err => {
      console.error(err); bloqueado = false;
      $('txt4el').textContent = `Error en ${ch.etiqueta}: ${(err && err.message) || err}`;
    });
  };

  window.cerrar4el = function () {
    modal4.classList.remove('activo'); bloqueado = false; titulo.classList.remove('arriba');
    document.querySelectorAll('.muestra').forEach(e => e.classList.add('activa'));
    document.querySelectorAll('.grupo-header').forEach(e => e.classList.remove('bloqueado'));
    $('btnAyuda').disabled = false; $('btnSimulacion').disabled = false;
  };

  // Guardar en formato CMS 
  const CMS_LUMI_TXT = '11.46 fb⁻¹ (8 TeV)';   
  window.guardarCMS4el = async function () {
    if (!ST || !ST.g2) return alert('Primero guarda los DataFrames de la etapa 2.');
    const G = ST.g2, W = CH.W, vista = $('vista4el').value, k = $('muestra4el').value, F = G[k];
    const log = $('log4el').checked, sub = CK === '4e' ? '4e' : '2e2μ';
    const NOMS = { data: 'Datos', higgs: 'Simulación Higgs MC', zz: 'Fondo ZZ MC' };
    const AZUL = '#1f3fff', ROJO = '#e0201b', NARANJA = '#ff8c00';

    // escalón 
    const paso = (vals, lo0, hi0, color, name, width = 3, f = 1) => {
      const R = rangoBins(lo0, hi0), lo = R.lo, hi = R.hi, hh = hist(vals, lo, hi, R.nb), bw = R.bw, x = [lo], y = [0];
      hh.c.forEach((v, i) => { x.push(lo + i * bw, lo + (i + 1) * bw); y.push(v * f, v * f); });
      x.push(hi); y.push(0);
      return { type: 'scatter', mode: 'lines', x, y, name, line: { color, width } };
    };
    const cortesPt = () => { 
      const ts = [...new Set(CH.tipos)];
      return ts.map(t => ({ x: CH.pt[t], color: 'black', dash: 'dot',
        name: `Corte p<sub>T</sub> > ${CH.pt[t]} GeV` + (ts.length > 1 ? ` (${NT[t]})` : '') }));
    };

    let traces, xt, rango, ytxt = 'Eventos', vlineas = [], fname;
    if (vista === 'm4l') {
      const Rm = rangoBins(60, 160), bw = Rm.bw, d = hist(G.data.map(r => r.M), Rm.lo, Rm.hi, Rm.nb);
      traces = [
        paso(G.zz.map(r => r.M), 60, 160, AZUL, 'Fondo ZZ MC', 3, W.zz),
        paso(G.higgs.map(r => r.M), 60, 160, ROJO, CH.etiqueta + ' (m<sub>H</sub> = 125 GeV)', 3.5, W.higgs),
        { type: 'scatter', mode: 'markers', x: d.x, y: d.c, name: 'Data', marker: { color: 'black', size: 9 },
          error_y: { type: 'data', array: d.c.map(Math.sqrt), color: 'black', thickness: 2, width: 4 } }
      ];
      xt = `m<sub>${sub}</sub> [GeV]`; rango = [Rm.lo, Rm.hi]; ytxt = `Eventos / ${+bw.toFixed(2)} GeV`;
      fname = `CMS_masa4l_${CK}`;
    } else if (vista === 'mz') {
      traces = [paso(F.map(r => r.mZ1), 40, 120, AZUL, 'Z<sub>1</sub> (on-shell / nominal)'),
                paso(F.map(r => r.mZ2), 12, 120, NARANJA, 'Z<sub>2</sub> (off-shell / virtual)')];
      xt = 'Masa invariante del par [GeV]'; rango = hayRango() ? [rangoBins(40, 120).lo, rangoBins(40, 120).hi] : [0, 125];
      vlineas = [{ x: MZ, color: 'gray', dash: 'dash', name: `M<sub>Z</sub> = ${MZ} GeV` }];
      fname = `CMS_masasZ1Z2_${CK}_${k}`;
    } else if (vista === 'pt') {
      const cols = new Set(CH.tipos).size > 1 ? ['blue', 'dodgerblue', 'red', 'indianred'] : ['blue', 'green', 'red', 'purple'];
      traces = CH.nombres.map((n, i) => paso(F.map(r => r.pt[i]), 0, 100, cols[i], `p<sub>T</sub> ${n}`));
      xt = 'p<sub>T</sub> [GeV]'; rango = [rangoBins(0, 100).lo, rangoBins(0, 100).hi]; vlineas = cortesPt();
      fname = `CMS_pT4leptones_${CK}_${k}`;
    } else {
      const z1 = [], z2 = [];
      F.forEach(r => { if (r.z1) { r.z1.forEach(i => z1.push(r.pt[i])); r.z2.forEach(i => z2.push(r.pt[i])); } });
      traces = [paso(z1, 0, 100, AZUL, 'p<sub>T</sub> Z<sub>1</sub> (on-shell / nominal)'),
                paso(z2, 0, 100, NARANJA, 'p<sub>T</sub> Z<sub>2</sub> (off-shell / virtual)')];
      xt = 'p<sub>T</sub> [GeV]'; rango = [rangoBins(0, 100).lo, rangoBins(0, 100).hi]; vlineas = cortesPt();
      fname = `CMS_pTZ1Z2_${CK}_${k}`;
    }

    const ymax = Math.max(...traces.flatMap(t => t.y.map(v => t.error_y ? v + Math.sqrt(v) : v)), 1) * (vista === 'm4l' ? 1.45 : 1.6);
    vlineas.forEach(v => traces.push({ type: 'scatter', mode: 'lines', x: [v.x, v.x], y: [log ? 0.5 : 0, ymax],
      name: v.name, line: { color: v.color, width: 2, dash: v.dash } }));

    const fnt = { family: 'Arial, Helvetica, sans-serif', color: 'black' };
    const eje = (t, extra) => Object.assign({
      title: { text: t, font: { ...fnt, size: 28 }, standoff: 14 }, tickfont: { ...fnt, size: 22 },
      ticks: 'inside', ticklen: 10, tickwidth: 2, showline: true, linewidth: 2, linecolor: 'black',
      mirror: 'ticks', zeroline: false, showgrid: false }, extra);
    const anot = [
      { xref: 'paper', yref: 'paper', x: 0, y: 1.01, xanchor: 'left', yanchor: 'bottom', showarrow: false,
        font: { ...fnt, size: 32 }, text: '<b>CMS</b> <i>Open Data</i>' },
      { xref: 'paper', yref: 'paper', x: 1, y: 1.01, xanchor: 'right', yanchor: 'bottom', showarrow: false,
        font: { ...fnt, size: 26 }, text: CMS_LUMI_TXT }
    ];
    if (vista !== 'm4l') anot.push({ xref: 'paper', yref: 'paper', x: 0.03, y: 0.96, xanchor: 'left', yanchor: 'top',
      showarrow: false, font: { ...fnt, size: 26 }, text: NOMS[k] });
    const layout = {
      width: 1200, height: 900, paper_bgcolor: 'white', plot_bgcolor: 'white', font: fnt,
      margin: { l: 120, r: 50, t: 80, b: 110 },
      xaxis: eje(xt, { range: rango }),
      yaxis: eje(ytxt, Object.assign({ type: log ? 'log' : 'linear', showgrid: true, gridcolor: 'rgba(0,0,0,0.15)', griddash: 'dash' },
        log ? {} : { range: [0, ymax] })),
      legend: { x: 0.97, y: 0.97, xanchor: 'right', yanchor: 'top', bgcolor: 'rgba(255,255,255,0)', font: { ...fnt, size: 22 } },
      annotations: anot
    };
    const div = document.createElement('div');
    div.style.cssText = 'position:fixed;left:-10000px;top:0;width:1200px;height:900px';
    document.body.appendChild(div);
    try {
      await Plotly.newPlot(div, traces, layout, { staticPlot: true, displaylogo: false });
      await Plotly.downloadImage(div, { format: 'png', width: 1200, height: 900, scale: 2, filename: fname });
    } catch (e) {
      console.error(e); alert('No se pudo generar la imagen: ' + ((e && e.message) || e));
    } finally { Plotly.purge(div); div.remove(); }
  };

  $('var4el').addEventListener('change', () => { defaultsVar(); limpiarRango(); actualizar(); });
  $('vista4el').addEventListener('change', () => { limpiarRango(); actualizar(); });
  ['muestra4el', 'log4el'].forEach(id => $(id).addEventListener('change', actualizar));
  $('bins4el').addEventListener('change', () => { $('ancho4el').value = ''; aplicar4el(); });
  ['xmin4el', 'xmax4el', 'ancho4el'].forEach(id => $(id).addEventListener('change', aplicar4el));
  ['xmin4el', 'xmax4el', 'bins4el', 'ancho4el'].forEach(id => $(id).addEventListener('keydown', e => { if (e.key === 'Enter') aplicar4el(); }));
})();



