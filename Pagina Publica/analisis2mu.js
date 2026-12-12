(function () {
  const $ = id => document.getElementById(id);
  const OPS = { '>': (a, b) => a > b, '<': (a, b) => a < b, '>=': (a, b) => a >= b, '<=': (a, b) => a <= b, 'abs_lt': (a, b) => Math.abs(a) < b };
  const OPN = { 'abs_lt': '|x| <' };
  let orig = [], act = [], cortes = [], cols = [];

  // Copia los estilos de #modal4el para la ventana nueva
  (function clonarEstilos() {
    let txt = '';
    for (const sh of document.styleSheets) {
      let rules; try { rules = sh.cssRules; } catch (e) { continue; }
      for (const r of rules)
        if (r.type === 1 && r.selectorText && r.selectorText.includes('#modal4el'))
          txt += r.cssText.replace(/#modal4el/g, '#modal2mu') + '\n';
    }
    const s = document.createElement('style');
    s.textContent = txt + `
      #modal2mu .lay{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start;margin-bottom:16px}
      #modal2mu .izq{flex:2 1 700px;min-width:0;background:rgba(0,0,0,.35);border-radius:10px;padding:8px;display:flex;flex-direction:column}
      #modal2mu .der{flex:.8 1 280px;min-width:0;display:flex;flex-direction:column;gap:8px}
      #modal2mu .der > .box4{flex:none;min-width:0;text-align:center}
      #modal2mu .der > .lista-cortes{margin:0;padding:8px}
      #modal2mu .der .controles{justify-content:center}
      #modal2mu .der .acciones{flex-wrap:wrap;justify-content:center}
      #modal2mu .izq > .box4{width:100%;box-sizing:border-box;padding:8px 12px;margin:0 0 8px;background:rgba(0,0,0,.35);text-align:center}
      #modal2mu .izq .controles{justify-content:center;gap:8px 14px}
      #modal2mu .izq .controles select,#modal2mu .izq .controles input[type=number],#modal2mu .izq .acciones .boton{height:30px}
      #modal2mu #lista2mu{max-height:150px;overflow-y:auto}
      #modal2mu .corte-item{margin:5px 0;font-size:12.5px;border-left:4px solid #ff6384}
      #modal2mu #rinfo2mu,#modal2mu #hint2mu{flex-basis:100%;border-top:1px solid rgba(0,198,255,.2);padding-top:6px;font-size:12px;opacity:.75}
      #modal2mu #log2mu{appearance:none;width:20px;height:20px;margin:0 6px 0 0;vertical-align:middle;border-radius:6px;
        border:1px solid rgba(0,198,255,.6);background:rgba(0,198,255,.08);cursor:pointer}
      #modal2mu #log2mu:checked{background:#0a7fd9;border-color:#00c6ff}`;
    document.head.appendChild(s);
  })();

  const modal2 = document.createElement('div');
  modal2.id = 'modal2mu'; modal2.className = 'modal';
  modal2.innerHTML = `
  <div class="modal-content">
    <button class="cerrar" onclick="cerrar2mu()">Cerrar</button>
    <p id="txt2mu" style="font-size:18px;font-weight:bold;margin:10px 0">Cargando datos...</p>
    <div id="cuerpo2mu" style="display:none">
      <div class="lay">
        <div class="izq">
          <div class="box4"><div class="controles">
            <label class="campo">Variable <select id="vg2mu"></select></label>
            <div class="campo">Rango
              <div class="par"><input type="number" id="xmin2mu" step="any" placeholder="mín"><span>a</span><input type="number" id="xmax2mu" step="any" placeholder="máx"></div>
            </div>
            <label class="campo">Bins <input type="number" id="bins2mu" min="1" max="2000" step="1" value="50"></label>
            <label class="campo">Ancho de bin <input type="number" id="ancho2mu" step="any" min="0" placeholder="auto"></label>
            <div class="acciones">
              <button class="boton boton-exito boton-pequeno" onclick="aplicar2mu()">Aplicar</button>
              <button class="boton boton-rango boton-pequeno" onclick="auto2mu()">Rango automático</button>
            </div>
            <label><input type="checkbox" id="log2mu"> Escala log</label>
            <div id="rinfo2mu"></div>
          </div></div>
          <div id="graf2mu" style="width:100%;height:480px"></div>
        </div>
        <div class="der">
          <div class="box4"><h3 style="margin:0 0 8px">Aplicar nuevo corte</h3><div class="controles">
            <label class="campo">Variable <select id="vc2mu"></select></label>
            <label class="campo">Operador
              <select id="op2mu" style="width:110px"><option value=">">&gt;</option><option value="<">&lt;</option><option value=">=">&gt;=</option><option value="<=">&lt;=</option><option value="abs_lt">|x| &lt;</option></select></label>
            <label class="campo">Valor <input type="number" id="val2mu" step="any" value="20"></label>
            <div class="acciones"><button class="boton boton-exito boton-pequeno" onclick="corte2mu()">Aplicar corte</button></div>
            <div id="hint2mu"></div>
          </div></div>
          <div class="lista-cortes">
            <div style="display:flex;flex-direction:column;align-items:center">
              <h3 style="margin:0 0 4px">Cortes aplicados</h3>
              <div><button class="boton boton-peligro boton-pequeno" onclick="reset2mu()">Reiniciar cortes</button></div>
            </div>
            <div id="lista2mu"></div>
          </div>
          <div class="lista-cortes"><h3 style="margin:0 0 12px;text-align:center">Flujo de cortes</h3><div id="tabla2mu"></div></div>
        </div>
      </div>
    </div>
  </div>`;
  document.body.appendChild(modal2);

  const mn = a => { let m = Infinity; for (const x of a) if (x < m) m = x; return m; };
  const mx = a => { let m = -Infinity; for (const x of a) if (x > m) m = x; return m; };
  const vals = (rows, v) => rows.map(r => r[v]).filter(x => typeof x === 'number' && isFinite(x));

  function usuario() {
    const num = id => { const v = $(id).value; return v === '' ? null : parseFloat(v); };
    const nb = parseFloat($('bins2mu').value);
    return { lo: num('xmin2mu'), hi: num('xmax2mu'), w: num('ancho2mu'), nb: Math.min(2000, Math.max(1, Math.round(nb) || 50)) };
  }
  function rangoBins(lo0, hi0) {
    const u = usuario();
    let lo = u.lo != null ? u.lo : lo0, hi = u.hi != null ? u.hi : hi0;
    if (!(hi > lo)) { lo = lo0; hi = hi0; }
    const nb = (u.w != null && u.w > 0) ? Math.min(2000, Math.max(1, Math.round((hi - lo) / u.w))) : u.nb;
    return { lo, hi, nb, bw: (hi - lo) / nb };
  }
  function limpiarRango() { ['xmin2mu', 'xmax2mu', 'ancho2mu'].forEach(id => { $(id).value = ''; }); }
  function hist(v, lo, hi, nb) {
    const c = new Array(nb).fill(0), w = (hi - lo) / nb;
    v.forEach(x => { const b = Math.floor((x - lo) / w); if (b >= 0 && b < nb) c[b]++; });
    return { c, w, x: c.map((_, i) => lo + (i + 0.5) * w) };
  }

  function dibujar() {
    if (!orig.length) return;
    const v = $('vg2mu').value, a = vals(orig, v), b = vals(act, v);
    if (!a.length) return;
    let lo = mn(a), hi = mx(a); if (lo === hi) hi = lo + 1;
    const R = rangoBins(lo, hi), u = usuario();
    $('rinfo2mu').textContent = `Rango usado: ${+R.lo.toPrecision(5)} – ${+R.hi.toPrecision(5)} · ${R.nb} bins · ancho de bin ${+R.bw.toPrecision(4)}`;
    const ha = hist(a, R.lo, R.hi, R.nb), hb = hist(b, R.lo, R.hi, R.nb);
    const ax = t => ({ title: t, gridcolor: 'rgba(255,255,255,0.1)', titlefont: { color: 'white' }, tickfont: { color: 'white' } });
    const pad = (hi - lo) * 0.05, hayR = u.lo != null || u.hi != null;
    const shapes = v.includes('eta') ? [-2.4, 2.4].map(x => ({ type: 'line', x0: x, x1: x, y0: 0, y1: 1, yref: 'paper', line: { color: 'rgba(255,255,255,.3)', width: 1, dash: 'dash' } })) : [];
    Plotly.react('graf2mu', [
      { x: ha.x, y: ha.c, type: 'bar', width: ha.w * 0.9, name: `Antes (${a.length})`, marker: { color: 'rgba(54,162,235,0.6)' } },
      { x: hb.x, y: hb.c, type: 'bar', width: hb.w * 0.9, name: `Después de cortes (${b.length})`, marker: { color: 'rgba(255,99,132,0.8)' } }
    ], {
      xaxis: { ...ax(v), range: hayR ? [R.lo, R.hi] : [lo - pad, hi + pad] },
      yaxis: { ...ax('Eventos'), type: $('log2mu').checked ? 'log' : 'linear' },
      barmode: 'overlay', plot_bgcolor: 'rgba(0,0,0,0.3)', paper_bgcolor: 'rgba(0,0,0,0)', shapes,
      margin: { t: 30 }, legend: { x: 0.02, y: 0.98, bgcolor: 'rgba(0,0,0,0.6)', font: { color: 'white' } }
    }, { displaylogo: false });
  }

  function recalcular() {
    act = orig;
    cortes.forEach(c => { c.antes = act.length; act = act.filter(r => OPS[c.op](r[c.v], c.val)); c.despues = act.length; });
  }
  function pintar() {
    $('lista2mu').innerHTML = cortes.length ? cortes.map((c, i) => `
      <div class="corte-item"><span><strong>Corte ${i + 1}:</strong> ${c.v} ${OPN[c.op] || c.op} ${c.val}<br>
      <small>Eventos: ${c.antes} → ${c.despues} (${(100 * c.despues / c.antes).toFixed(1)}% retenidos)</small></span>
      <button onclick="del2mu(${i})">✖</button></div>`).join('') : "<p style='color:#aaa'>No hay cortes aplicados</p>";
    const filas = [['Sin cortes', orig.length], ...cortes.map(c => [`${c.v} ${OPN[c.op] || c.op} ${c.val}`, c.despues])];
    $('tabla2mu').innerHTML = '<table><tr><th>Corte aplicado</th><th>Eventos</th><th>Aceptancia</th></tr>' +
      filas.map(([l, n]) => { const p = orig.length ? 100 * n / orig.length : 0;
        return `<tr><td>${l}</td><td>${n}</td><td style="background:linear-gradient(to right,rgba(0,198,255,.35) ${p}%,transparent ${p}%)">${p.toFixed(2)} %</td></tr>`; }).join('') + '</table>';
    dibujar();
  }

  window.aplicar2mu = function () {
    const u = usuario();
    if (u.lo != null && u.hi != null && u.lo >= u.hi) return alert('Rango no válido: el mínimo debe ser menor que el máximo.');
    if (u.w != null && !(u.w > 0)) return alert('El ancho de bin debe ser mayor que 0.');
    dibujar();
  };
  window.auto2mu = function () { limpiarRango(); $('bins2mu').value = 50; dibujar(); };
  window.corte2mu = function () {
    const val = parseFloat($('val2mu').value);
    if (isNaN(val)) return alert('Por favor, ingresa un valor válido');
    cortes.push({ v: $('vc2mu').value, op: $('op2mu').value, val });
    recalcular();
    if (!act.length) { cortes.pop(); recalcular(); alert('Este corte eliminaría todos los eventos. No se aplicará.'); }
    pintar();
  };
  window.del2mu = i => { cortes.splice(i, 1); recalcular(); pintar(); };
  window.reset2mu = () => { cortes = []; recalcular(); pintar(); };

  function llenar(data) {
    cols = Object.keys(data[0]).filter(c => typeof data[0][c] === 'number' && (c.includes('pt') || c.includes('eta') || c.includes('phi') || c === 'M'));
    const op = l => l.map(c => `<option value="${c}">${c}</option>`).join('');
    $('vg2mu').innerHTML = op(cols);
    $('vc2mu').innerHTML = op(cols.filter(c => c !== 'M'));
    if (cols.includes('M')) $('vg2mu').value = 'M';
    sincronizarCorte();
  }

  function sincronizarCorte() {
  const v = $('vg2mu').value, sel = $('vc2mu');
  if (v === 'M') {
    sel.disabled = false;
    if (sel.value === 'M' || !sel.value) sel.value = cols.find(c => c !== 'M') || '';
    $('hint2mu').textContent = 'Graficas M: puedes cortar en cualquier variable excepto M.';
  } else {
    sel.value = v;
    sel.disabled = true;
    $('hint2mu').textContent = `Solo se puede cortar en ${v}, la variable que estás graficando.`;
  }
} 

  function procesar(data) {
    const A = data[0].hasOwnProperty('mu1_pt') && data[0].hasOwnProperty('mu2_pt');
    const B = data[0].hasOwnProperty('pt1') && data[0].hasOwnProperty('pt2');
    data.forEach(r => {
      let p1, p2, e1, e2, f1, f2;
      if (A) { p1 = r.mu1_pt; p2 = r.mu2_pt; e1 = r.mu1_eta; e2 = r.mu2_eta; f1 = r.mu1_phi; f2 = r.mu2_phi; }
      else if (B) { p1 = r.pt1; p2 = r.pt2; e1 = r.eta1; e2 = r.eta2; f1 = r.phi1; f2 = r.phi2; }
      else return;
      const M2 = 2 * p1 * p2 * (Math.cosh((e1 || 0) - (e2 || 0)) - Math.cos((f1 || 0) - (f2 || 0)));
      r.M = Math.sqrt(Math.max(M2, 0));
    });
    orig = data; cortes = []; act = data;
    limpiarRango(); $('bins2mu').value = 50; $('log2mu').checked = false;
    llenar(data);
  }

  window.seleccionar = function (el) {
    if (!habilitado || bloqueado) return;
    const nombre = el.textContent.trim();
    bloqueado = true;
    document.querySelectorAll('.muestra').forEach(e => e.classList.remove('activa'));
    document.querySelectorAll('.grupo-header').forEach(e => e.classList.add('bloqueado'));
    titulo.classList.add('arriba');
    $('cuerpo2mu').style.display = 'none';
    $('txt2mu').textContent = 'Cargando datos...';
    modal2.classList.add('activo');
    Papa.parse(el.dataset.file, {
      download: true, header: true, dynamicTyping: true, skipEmptyLines: true,
      complete: res => {
        bloqueado = false;
        if (!res.data.length) { $('txt2mu').textContent = 'El archivo no tiene datos'; return; }
        procesar(res.data);
        $('txt2mu').textContent = `${nombre} — ${res.data.length} eventos`;
        $('cuerpo2mu').style.display = 'block';
        pintar();
      },
      error: err => { console.error(err); bloqueado = false; $('txt2mu').textContent = 'Error cargando el archivo'; }
    });
  };

  window.cerrar2mu = function () {
    modal2.classList.remove('activo'); bloqueado = false; titulo.classList.remove('arriba');
    document.querySelectorAll('.muestra').forEach(e => e.classList.add('activa'));
    document.querySelectorAll('.grupo-header').forEach(e => e.classList.remove('bloqueado'));
    $('btnAyuda').disabled = false; $('btnSimulacion').disabled = false;
  };

  // El clic derecho no debe cerrar el sidebar mientras esta ventana está abierta
  document.addEventListener('contextmenu', e => {
    if (modal2.classList.contains('activo')) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  $('vg2mu').addEventListener('change', () => { limpiarRango(); cortes = []; recalcular(); sincronizarCorte(); pintar(); });
  $('log2mu').addEventListener('change', dibujar);
  $('bins2mu').addEventListener('change', () => { $('ancho2mu').value = ''; aplicar2mu(); });
  ['xmin2mu', 'xmax2mu', 'ancho2mu'].forEach(id => $(id).addEventListener('change', aplicar2mu));
  ['xmin2mu', 'xmax2mu', 'bins2mu', 'ancho2mu'].forEach(id => $(id).addEventListener('keydown', e => { if (e.key === 'Enter') aplicar2mu(); }));
  new ResizeObserver(() => { const g = $('graf2mu'); if (g._fullLayout && g.offsetParent) Plotly.Plots.resize(g); }).observe($('graf2mu').parentElement);
})(); 