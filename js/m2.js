/* Módulo 2 – Densidade de Kernel (KDE) mensal: pranchas originais, comparação lado a lado e deslizante */
'use strict';
App.modulos.m2 = {
  iniciar(sec) {
    const K = this.K = App.dados.kde || [];
    const opMes = (id, ano, mes) => `<select id="${id}">${K.map(k => `<option value="${k.ano}-${k.mes}" ${k.ano === ano && k.mes === mes ? 'selected' : ''}>${k.rotulo}</option>`).join('')}</select>`;
    sec.innerHTML = `
    <div class="mod-cab"><div><h2>2 · Distribuição espacial e densidade de casos (KDE)</h2><p>Superfícies mensais de densidade de Kernel produzidas na pesquisa (jun/2020 – dez/2021), exibidas a partir das pranchas cartográficas originais, sem alteração de valores. Os limites das 19 regiões de planejamento estão sobrepostos em cada painel.</p></div></div>
    <div class="alerta atencao"><b>Superfície exibida como imagem original</b>Os arquivos raster (GeoTIFF) das superfícies KDE e os parâmetros de processamento (tamanho de célula, raio, função de Kernel) não foram entregues. Por isso, a superfície é apresentada como prancha não georreferenciada (zoom e deslocamento livres), e não como camada sobre o mapa base. Assim que os rasters forem fornecidos, basta registrá-los em <code>data/kde_paineis.json</code>.</div>
    <div class="controles">
      <label>Modo<select id="m2-modo"><option value="unico">Período único</option><option value="lado" selected>Lado a lado (sincronizado)</option><option value="desl">Controle deslizante</option></select></label>
      <label>Ano<select id="m2-anoA"><option>2020</option><option>2021</option></select></label>
      <label>Período A${opMes('m2-A', 2020, 7)}</label>
      <label class="m2-b">Período B${opMes('m2-B', 2021, 7)}</label>
      <label>Atalho<select id="m2-atalho"><option value="">—</option>${[6,7,8,9,10,11,12].map(m => `<option value="${m}">${App.MESES_L[m - 1]}/2020 × ${App.MESES_L[m - 1]}/2021</option>`).join('')}</select></label>
    </div>
    <div class="grade g-mapa">
      <div class="cartao"><h3><span id="m2-tit">KDE</span></h3>
        <div id="m2-visor" class="grade"></div>
        <p class="nota">Painéis recortados das pranchas “03. Mapa Kernel COVID Montes Claros – 2020” e “04. … – 2021” (Autor: Hérick Lyncon Antunes Rodrigues). A densidade é uma superfície contínua; as regiões servem de referência de leitura e não foram usadas para recalcular a superfície.</p></div>
      <div class="grade" style="align-content:start">
        <div class="cartao"><h3>Legenda e créditos originais</h3><img src="data/img/kde/legenda_kde.jpg" alt="Legenda da densidade de Kernel" style="width:100%;border:1px solid #ddd;border-radius:4px"><img src="data/img/kde/creditos_kde.jpg" alt="Créditos da prancha" style="width:100%;margin-top:6px;border:1px solid #ddd;border-radius:4px"></div>
        <div class="cartao"><h3>Informações técnicas do processamento</h3><div id="m2-ficha"></div></div>
        <div class="cartao"><h3><span id="m2-tit-reg">Casos no período</span></h3><div id="m2-reg"></div><div class="grafico" style="height:200px"><canvas id="m2-graf"></canvas></div>
          <p class="nota">Contagem de casos da base de casos no mês exibido (informação complementar, não derivada da superfície KDE).</p></div>
      </div>
    </div>
    <div class="cartao" style="margin-top:12px"><h3>Outras pranchas originais da pesquisa</h3><div class="galeria" id="m2-gal"></div></div>`;
    $('#m2-ficha').innerHTML = App.fichaHTML('kde');
    sec.querySelector('#m2-tit').closest('h3').append(App.botoes([['PNG', () => App.exportarElemento($('#m2-visor'), 'kde_comparacao.png')], App.botaoFicha('kde')]));
    $('#m2-gal').innerHTML = (App.dados.mapas_originais || []).map(g => `<figure data-src="${g.arquivo}" data-t="${esc(g.titulo)}"><img src="${g.arquivo}" alt="${esc(g.titulo)}" loading="lazy"><figcaption>${esc(g.titulo)}</figcaption></figure>`).join('');
    $('#m2-gal').addEventListener('click', e => { const f = e.target.closest('figure'); if (f) App.lightbox(`<img src="${f.dataset.src}" alt=""><p class="nota">${f.dataset.t} – prancha original (reduzida para web).</p>`); });
    $('#m2-anoA').addEventListener('change', () => { const a = +$('#m2-anoA').value; const k = K.find(k => k.ano === a); $('#m2-A').value = `${k.ano}-${k.mes}`; this.render(); });
    $('#m2-atalho').addEventListener('change', e => { const m = +e.target.value; if (!m) return; $('#m2-A').value = `2020-${m}`; $('#m2-B').value = `2021-${m}`; if ($('#m2-modo').value === 'unico') $('#m2-modo').value = 'desl'; this.render(); });
    ['m2-modo', 'm2-A', 'm2-B'].forEach(i => $('#' + i).addEventListener('change', () => this.render()));
    App.aoSelecionar(() => this.info());
    this.render();
  },
  mostrar() { (this.mapas || []).forEach(m => m.invalidateSize()); },
  get(id) { const [a, m] = $('#' + id).value.split('-').map(Number); return this.K.find(k => k.ano === a && k.mes === m); },
  visor(div, k) {
    const m = L.map(div, { crs: L.CRS.Simple, minZoom: -3, maxZoom: 2, zoomSnap: 0.1, attributionControl: false });
    const b = [[0, 0], [k.altura, k.largura]]; m._ov = L.imageOverlay(k.arquivo, b).addTo(m); m.fitBounds(b); m.setMaxBounds([[-200, -200], [k.altura + 200, k.largura + 200]]); return m;
  },
  render() {
    const modo = $('#m2-modo').value, A = this.get('m2-A'), B = this.get('m2-B'); $('#m2-anoA').value = A.ano;
    document.querySelectorAll('.m2-b').forEach(e => e.style.display = modo === 'unico' ? 'none' : '');
    (this.mapas || []).forEach(m => m.remove()); this.mapas = [];
    const V = $('#m2-visor'); V.className = 'grade' + (modo === 'lado' ? ' g2' : ''); V.innerHTML = '';
    $('#m2-tit').textContent = modo === 'unico' ? `Densidade de Kernel – ${A.rotulo}` : `Comparação temporal – ${A.rotulo} × ${B.rotulo}`;
    if (modo === 'unico' || modo === 'lado') {
      [A, ...(modo === 'lado' ? [B] : [])].forEach((k, i) => { const w = el('div', { class: 'kde-wrap' }, `<div class="kde-rotulo" style="left:52px">${k.rotulo}</div><div class="mapa" style="height:${modo === 'lado' ? 600 : 640}px"></div>`); V.append(w); this.mapas.push(this.visor(w.lastChild, k)); });
      if (this.mapas.length === 2) { const [m1, m2] = this.mapas; let s = false; const sync = (a, b) => a.on('move', () => { if (s) return; s = true; b.setView(a.getCenter(), a.getZoom(), { animate: false }); s = false; }); sync(m1, m2); sync(m2, m1); }
    } else {
      const w = el('div', { class: 'kde-wrap' }, `<div class="kde-rotulo" style="left:52px">◀ ${A.rotulo}</div><div class="kde-rotulo" style="right:8px">${B.rotulo} ▶</div><div class="mapa" style="height:640px"></div><div class="kde-swipe" role="slider" aria-label="Controle deslizante de comparação" tabindex="0"></div>`);
      V.append(w); const m = this.visor(w.querySelector('.mapa'), A); this.mapas.push(m);
      m.createPane('b'); m.getPane('b').style.zIndex = 450;
      const wB = B.largura * A.altura / B.altura, xo = (A.largura - wB) / 2; // B normalizado à altura de A
      const ovB = L.imageOverlay(B.arquivo, [[0, xo], [A.altura, xo + wB]], { pane: 'b' }).addTo(m);
      w.insertAdjacentHTML('beforeend', A.ano !== B.ano ? '<p class="nota">As pranchas de 2020 e 2021 têm escalas e enquadramentos diferentes; no modo deslizante os painéis são apenas normalizados pela altura (alinhamento aproximado). Para leitura precisa, use o modo lado a lado.</p>' : '');
      const bar = w.querySelector('.kde-swipe'); let frac = 0.5;
      const clip = () => { const sz = m.getSize(), nw = m.containerPointToLayerPoint([0, 0]), se = m.containerPointToLayerPoint(sz), x = m.containerPointToLayerPoint([sz.x * frac, 0]).x; m.getPane('b').style.clip = `rect(${nw.y}px, ${se.x}px, ${se.y}px, ${x}px)`; bar.style.left = (frac * 100) + '%'; };
      m.on('move zoom resize', clip); clip();
      let arr = false; bar.addEventListener('pointerdown', e => { arr = true; bar.setPointerCapture(e.pointerId); m.dragging.disable(); });
      bar.addEventListener('pointermove', e => { if (!arr) return; const r = w.getBoundingClientRect(); frac = Math.min(.98, Math.max(.02, (e.clientX - r.left) / r.width)); clip(); });
      bar.addEventListener('pointerup', () => { arr = false; m.dragging.enable(); });
      bar.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') frac = Math.max(.02, frac - .05); if (e.key === 'ArrowRight') frac = Math.min(.98, frac + .05); clip(); });
    }
    this.info();
  },
  info() {
    const A = this.get('m2-A'), B = this.get('m2-B'), modo = $('#m2-modo').value, rp = App.estado.rp, m1 = App.modulos.m1;
    const C = App.dados.casos_mensais || []; const soma = (k, r) => C.filter(x => x.ano === k.ano && x.mes === k.mes && (!r || x.rp_id === r)).reduce((s, x) => s + x.casos, 0);
    const ks = modo === 'unico' ? [A] : [A, B];
    $('#m2-tit-reg').textContent = 'Casos no período – ' + (rp ? App.nome(rp) : 'município');
    $('#m2-reg').innerHTML = '<table class="tab"><tr><th>Período</th><th>Município</th>' + (rp ? `<th>${esc(App.nome(rp))}</th><th>% do município</th>` : '') + '</tr>' + ks.map(k => { const t = soma(k), r = rp ? soma(k, rp) : 0; return `<tr><td>${k.rotulo}</td><td>${fmt(t)}</td>${rp ? `<td>${fmt(r)}</td><td>${fmt(t ? r / t * 100 : null, 1)} %</td>` : ''}</tr>`; }).join('') + '</table>';
    const rank = App.regioes.map(r => ({ r, a: soma(A, r.rp_id), b: modo === 'unico' ? null : soma(B, r.rp_id) })).sort((x, y) => y.a - x.a);
    App.grafico($('#m2-graf'), { type: 'bar', data: { labels: rank.map(x => x.r.nome), datasets: [{ label: A.rotulo, data: rank.map(x => x.a), backgroundColor: rank.map(x => x.r.rp_id === rp ? '#c8553d' : '#6b8fb3') }, ...(modo === 'unico' ? [] : [{ label: B.rotulo, data: rank.map(x => x.b), backgroundColor: rank.map(x => x.r.rp_id === rp ? '#8f2f1e' : '#e3a08f') }])] },
      options: { plugins: { legend: { labels: { boxWidth: 10 } } }, scales: { x: { ticks: { autoSkip: false, maxRotation: 70, minRotation: 50, font: { size: 8 } } } }, onClick: (e, a) => a.length && App.selecionar(rank[a[0].index].r.rp_id) } });
  },
};
