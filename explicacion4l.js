(function () {
  const modal = document.getElementById('modal4el');
  if (!modal) return;

  const css = document.createElement('style');
  css.textContent = `
    #exp4l{display:none;position:absolute;top:0;right:0;width:380px;height:100%;box-sizing:border-box;
      overflow-y:auto;padding:16px;background:#0a1a2a;border-left:1px solid rgba(0,198,255,.3);
      color:#dcebf5;font-size:13px;line-height:1.6}
    #modal4el.con-exp #exp4l{display:block}
    #modal4el.con-exp .modal-content{width:calc(100% - 380px);padding-left:20px;padding-right:20px}
    #modal4el.con-exp .cerrar{display:none}
    #modal4el.con-exp .box4{min-width:280px !important}
    #exp4l h3,#exp4l summary{color:#00c6ff}
    #exp4l summary{cursor:pointer;font-weight:bold;padding:8px 0}
    #exp4l details{border-top:1px solid rgba(0,198,255,.2)}
    #exp4l ul{padding-left:18px;margin:6px 0 10px}
    #exp4l .ahora{background:rgba(0,198,255,.12);border-radius:8px;padding:2px 10px 8px;margin-bottom:12px}
    @media (max-width:800px){
      #exp4l{top:auto;width:100%;height:45%}
      #modal4el.con-exp .modal-content{width:100%;height:55%}
    }`;
  document.head.appendChild(css);

  const INFO = {
    '4e': {
      titulo: 'Muestra 1: H → ZZ* → 4e',
      intro: 'Eventos con cuatro electrones: dos pares e⁺e⁻, uno por cada bosón Z.',
      cortes: 'pT &gt; 7 GeV y |η| &lt; 2.5 para los electrones.',
      espera: 'Los electrones pierden energía por radiación (bremsstrahlung) al cruzar el tracker. Por eso el pico del Higgs se ve más ancho, con una cola hacia masas bajas. Además es el canal con menos señal esperada que 2e2μ, así que habrá muy pocos datos cerca de 125 GeV.'
    },
    '2e2mu': {
      titulo: 'Muestra 2: H → ZZ* → 2e2μ',
      intro: 'Eventos con dos electrones y dos muones: un Z decae en e⁺e⁻ y el otro en μ⁺μ⁻.',
      cortes: 'Muones: pT &gt; 5 GeV y |η| &lt; 2.4. Electrones: pT &gt; 7 GeV y |η| &lt; 2.5.',
      espera: 'Se espera cerca del doble de desintegraciones que en 4e, porque hay dos formas de repartir los sabores entre los dos Z. Los muones se miden con buena precisión, así que el pico suele ser más angosto que en 4e.'
    }
  };

  const VISTAS = {
    m4l: ['Masa de 4 leptones', `<ul><li><b>Se ve:</b> datos (puntos blancos con error √N), Higgs simulado (rojo) y fondo ZZ (azul), ambos escalados a 11.46 fb⁻¹.</li>
      <li><b>Se espera:</b> señal concentrada cerca de 125 GeV sobre un fondo bajo. Puede aparecer un pico cerca de 91 GeV, de un solo Z que termina en cuatro leptones.</li>
      <li><b>Cómo leerlo:</b> en 120–130 GeV compara los datos con ZZ solo y con ZZ + Higgs. Con tan pocos eventos, esto no basta por sí solo para afirmar un descubrimiento.</li></ul>`],
    mz: ['Masas de Z1 y Z2', `<ul><li><b>Se ve:</b> la masa de cada par de leptones en la muestra elegida.</li>
      <li><b>Se espera:</b> Z1 con un pico cerca de 91 GeV. En Higgs MC, Z2 es más ligero (virtual), porque 125 GeV no alcanzan para dos Z reales.</li></ul>`],
    pt: ['pT de los 4 leptones', `<ul><li><b>Se ve:</b> el momento transverso de cada leptón, según su posición en el archivo.</li>
      <li><b>Se espera:</b> casi todos entre unos pocos y varias decenas de GeV, empezando en el corte de pT que aplicaste. El orden 1, 2, 3, 4 no implica necesariamente de mayor a menor.</li></ul>`],
    ptz: ['pT de leptones de Z1 y Z2', `<ul><li><b>Se ve:</b> el pT separado según el Z del que viene cada leptón.</li>
      <li><b>Se espera:</b> los de Z1 más energéticos que los de Z2, sobre todo en Higgs MC.</li></ul>`]
  };

  const etapas = c => [
    ['① Cortes de calidad', `<p>Se descartan leptones mal medidos o ajenos a la colisión principal.</p>
      <ul><li>${c.cortes}</li><li>iso &lt; 0.4: el leptón está aislado, no dentro de un jet.</li>
      <li>SIP3D &lt; 4, |dxy| &lt; 0.5 cm, |dz| &lt; 1 cm: nace en el vértice de la colisión.</li></ul>
      <p><b>Se ve:</b> antes (azul) y después (rojo) de cada corte. En los cortes de máximo o mínimo, la variable es el peor valor del evento.</p>
      <p><b>Se espera:</b> que Higgs MC conserve buena parte de sus eventos y que los datos se reduzcan, normalmente más. Revisa la tabla de cutflow y luego guarda.</p>`],
    ['② Z1 / Z2 y masas', `<p>Se forman dos pares de carga opuesta (ΔR &gt; 0.02). Z1 es el par con masa más cercana a 91.19 GeV y Z2 es el otro.</p>
      <ul><li>40 &lt; mZ1 &lt; 120 GeV</li><li>12 &lt; mZ2 &lt; 120 GeV</li></ul>
      <p>Cada ventana son dos cortes (&gt; y &lt;). Al terminar, guarda para pasar a ③.</p>`],
    ['③ Histogramas del Higgs', `<p>${c.espera}</p><p>Cambia el selector <b>Vista</b> y este panel explicará la gráfica elegida.</p>`]
  ];

  const panel = document.createElement('aside');
  panel.id = 'exp4l';
  modal.appendChild(panel);

  const btn = document.createElement('button');
  btn.className = 'boton boton-pequeno';
  btn.textContent = 'Explicación';
  
  modal.querySelector('[onclick="reiniciarTodo4el()"]').after(btn);

  let canal = '4e', clave = '';

  function render() {
    const sel = modal.querySelector('.paso.sel');
    const etapa = sel ? Number(sel.id.slice(1)) : 1;
    const vista = document.getElementById('vista4el').value;
    const nueva = canal + etapa + (etapa === 3 ? vista : '');
    if (nueva === clave) return;   
    clave = nueva;
    const c = INFO[canal], E = etapas(c);
    const ahora = etapa === 3 ? VISTAS[vista] : null;
    panel.innerHTML = `<div style="position:sticky;top:-16px;background:#0a1a2a;padding:8px 0;text-align:right"><button class="cerrar-exp" style="background:red;color:white;border:none;border-radius:6px;padding:6px 10px;cursor:pointer"> ✕ </button></div><h3 style="margin:0 0 6px">${c.titulo}</h3><p>${c.intro}</p>
      ${ahora ? `<div class="ahora"><h3>Gráfica actual: ${ahora[0]}</h3>${ahora[1]}</div>` : ''}
      ${E.map(([t, h], i) => `<details ${i + 1 === etapa ? 'open' : ''}><summary>${t}${i + 1 === etapa ? ' (estás aquí)' : ''}</summary>${h}</details>`).join('')}`;
    panel.scrollTop = 0;
  }

  function mostrar(abrir) {
    modal.classList.toggle('con-exp', abrir);
    btn.style.display = abrir ? 'none' : '';
    if (abrir) render();
    
    setTimeout(() => {
      const g = document.getElementById('graf4el');
      if (g._fullLayout && g.offsetParent) Plotly.Plots.resize(g);
    }, 60);
  }
  btn.onclick = () => mostrar(true);
  panel.addEventListener('click', e => { if (e.target.closest('.cerrar-exp')) mostrar(false); });

  
  const obs = new MutationObserver(render);
  ['p1', 'p2', 'p3'].forEach(id => obs.observe(document.getElementById(id), { attributes: true }));

  const abrirOriginal = window.abrir4el;
  window.abrir4el = function (el, c) {
    if (habilitado && !bloqueado) canal = c || '4e';
    abrirOriginal(el, c);
    render();
  };
  const cerrarOriginal = window.cerrar4el;
  window.cerrar4el = function () { mostrar(false); cerrarOriginal(); };
})();


(function () {
  const $ = id => document.getElementById(id);
  const graf = $('graf4el');
  if (!graf) return;

  const css = document.createElement('style');
  css.textContent = `
    #vista-dos{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start;margin-bottom:16px}
    #col-graf{flex:2 1 700px;min-width:0;background:rgba(0,0,0,.35);border-radius:10px;padding:8px;display:flex;flex-direction:column}
    #col-graf #btnCMS4el{align-self:flex-end;margin:0 0 6px}
    #col-datos{flex:0.8 1 280px;min-width:0;display:flex;flex-direction:column;gap:8px}
    #modal4el.con-exp #col-graf,#modal4el.con-exp #col-datos{flex-basis:100%}
    #modal4el.con-exp #col-datos{flex-direction:row;flex-wrap:wrap;align-items:stretch}
    #modal4el.con-exp #col-datos > .lista-cortes{flex:1 1 0;min-width:260px;width:auto;margin:0}
    #modal4el.con-exp #col-datos > #boxDesc4el{flex-basis:100%}
    #modal4el.con-exp #col-datos:has(#boxCortes4el[style*="none"]) > #boxDesc4el{flex:1 1 0}
    #col-datos .lista-cortes{padding:8px}
    #col-datos #lista4el{max-height:150px;overflow-y:auto}
    #col-datos .corte-item{margin:5px 0;font-size:12.5px;border-left:4px solid #ff6384}
    #col-datos #tabla4el th,#col-datos #tabla4el td{padding:3px 4px;font-size:11px}
    #modal4el #col-datos th,#modal4el #col-datos td{padding:6px 4px;font-size:12px}`;
  document.head.appendChild(css);
  const fila = document.createElement('div'), izq = document.createElement('div'), der = document.createElement('div');
  fila.id = 'vista-dos'; izq.id = 'col-graf'; der.id = 'col-datos';
  graf.before(fila);
  const barra = document.createElement('div');
  barra.style.cssText = 'display:flex;justify-content:space-between;align-items:center;min-height:42px;padding:0 8px;font-size:13px';
  barra.append($('log4el').parentElement, $('btnCMS4el'));
  izq.append(barra, graf, $('info4el'));
  der.append($('boxCortes4el'), $('tabla4el').parentElement, $('boxDesc4el'));
  fila.append(izq, der);

  
  function barras() {
    $('tabla4el').querySelectorAll('tr td:last-child').forEach(td => {
      const p = parseFloat(td.textContent) || 0;
      td.style.background = `linear-gradient(to right, rgba(0,198,255,.35) ${p}%, transparent ${p}%)`;
    });
  }
  new MutationObserver(barras).observe($('tabla4el'), { childList: true });

  
  new ResizeObserver(() => {
    if (graf._fullLayout && graf.offsetParent) Plotly.Plots.resize(graf);
  }).observe(izq);

  
  const boxGraf = $('vista4el').closest('.box4');
  const boxCorte = $('panelCorte4el');
  const filaArriba = boxCorte.parentElement;

  der.prepend(boxCorte);              
  filaArriba.style.display = 'none';  

  function ubicarGrafica() {
  izq.prepend(boxGraf);                     
  }
  const obsGraf = new MutationObserver(ubicarGrafica);
  obsGraf.observe($('p3'), { attributes: true });
  obsGraf.observe($('modal4el'), { attributes: true, attributeFilter: ['class'] });
  ubicarGrafica();

  const cssGraf = document.createElement('style');
  cssGraf.textContent = `
    #modal4el #col-datos > .box4{flex:none !important;min-width:0 !important;text-align:center}
    #modal4el.con-exp #col-datos > .box4{flex-basis:100% !important}
    #modal4el #col-datos .controles{justify-content:center}
    #modal4el #col-datos .campo,#modal4el #col-datos select{max-width:100%}
    #modal4el #col-datos .acciones{flex-wrap:wrap;justify-content:center}

    
    #modal4el #col-graf > .box4{flex:none !important;width:100%;min-width:0 !important;box-sizing:border-box;
      padding:8px 12px;margin:0 0 8px;background:rgba(0,0,0,.35)}
    #modal4el #col-graf > .box4 h3{display:none}
    #modal4el #col-graf .controles{gap:8px 14px}
    #modal4el #col-graf .controles select,
    #modal4el #col-graf .controles input[type=number],
    #modal4el #col-graf .acciones .boton{height:30px}
    #modal4el #col-graf #rinfo4el{padding-top:4px}`;
  document.head.appendChild(cssGraf);
})();


