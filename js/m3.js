/* Módulo 3 – Moran Global Bivariado e Moran Local Bivariado (LISA) */
'use strict';
App.modulos.m3 = {
  iniciar(sec) {
    const L0 = App.dados.lisa || []; this.idx = {}; L0.forEach(r => (this.idx[r.variavel] = this.idx[r.variavel] || {})[r.rp_id] = r);
    sec.innerHTML = `
    <div class="mod-cab"><div><h2>3 · Autocorrelação espacial bivariada</h2><p>Relação espacial entre a <b>taxa de COVID-19 da região</b> (variável focal, X) e a <b>proporção do indicador socioeconômico nas regiões vizinhas</b> (defasagem espacial de Y), para 89 indicadores do Censo 2022, nas 19 regiões de planejamento, em 2020 e 2021.</p></div></div>
    ${App.alertas(['critico'])}
    <div class="controles">
      <label>Indicador socioeconômico (Y)<select id="m3-var" class="largo"></select></label>
      <label>Ano de referência (X)<select id="m3-ano"><option>2020</option><option>2021</option></select></label>
      <label>Camada<select id="m3-cam"><option value="lisa">Clusters LISA bivariado</option><option value="tx">Taxa de COVID-19 (X)</option><option value="prop">Proporção do indicador (Y)</option></select></label>
    </div>
    <div class="grade g-mapa">
      <div class="cartao"><h3><span id="m3-tit">LISA</span></h3><div id="m3-mapa" class="mapa"></div>
        <p class="nota" id="m3-nota-mapa"></p></div>
      <div class="grade" style="align-content:start">
        <div class="cartao"><h3>Moran Global Bivariado</h3><div id="m3-global"></div></div>
        <div class="cartao"><h3><span>Diagrama de dispersão (valores originais)</span></h3><div class="grafico"><canvas id="m3-disp"></canvas></div>
          <p class="nota">Eixos com os escores padronizados gravados nos resultados (Z da taxa × Z da defasagem do indicador), como no gráfico original do código R. A inclinação deste gráfico não é o I de Moran bivariado e não é apresentada.</p></div>
      </div>
    </div>
    <div class="grade g2" style="margin-top:12px">
      <div class="cartao"><h3>Comparação 2020 × 2021 – regiões por classe (indicador selecionado)</h3><div class="grafico"><canvas id="m3-comp"></canvas></div></div>
      <div class="cartao"><h3>Classes LISA nos 89 indicadores – ${'contagem de regiões-indicador'}</h3><div class="grafico"><canvas id="m3-geral"></canvas></div><p class="nota">Total de combinações região × indicador em cada classe (89 × 19 = 1.691 por ano).</p></div>
    </div>
    <div class="cartao" style="margin-top:12px"><h3>Como interpretar</h3><div class="texto" style="font-size:.86rem">
      <p><b>Moran Global Bivariado</b> mede a associação entre X em uma região e a média de Y nas regiões vizinhas. Valores positivos indicam que regiões com taxa alta tendem a ter vizinhas com proporção alta do indicador (e vice-versa); valores negativos indicam associação inversa. A significância é avaliada por permutações aleatórias; com 89 indicadores testados, a correção de Benjamini-Hochberg controla a taxa de falsas descobertas.</p>
      <p><b>LISA bivariado</b>: <span class="sw" style="background:#FF0000"></span><b>Alto-Alto</b> – taxa de COVID-19 alta na região e proporção alta do indicador nas vizinhas; <span class="sw" style="background:#0000FF"></span><b>Baixo-Baixo</b> – taxa baixa e proporção baixa nas vizinhas; <span class="sw" style="background:#FF69B4"></span><b>Alto-Baixo</b> – taxa alta e proporção baixa nas vizinhas; <span class="sw" style="background:#87CEFA"></span><b>Baixo-Alto</b> – taxa baixa e proporção alta nas vizinhas; <span class="sw" style="background:#eee"></span><b>Não significativo</b>.</p>
      <p>As classes <b>não</b> descrevem valores altos e baixos de uma mesma variável (não são agrupamentos univariados) e não implicam causalidade.</p></div></div>
    <div class="cartao" style="margin-top:12px"><h3>Diagnóstico da matriz de vizinhança (validação)</h3><div class="rolagem" style="max-height:260px"><table class="tab" id="m3-viz"></table></div>
      <p class="nota">“Vizinhos na geometria” = regiões que compartilham limite (contiguidade Queen, tolerância de 5 m). “Vizinhos implícitos” = subconjunto que reproduz exatamente as defasagens gravadas nos 89 resultados. Diagnóstico apenas; nenhum resultado foi recalculado.</p></div>`;
    App.opcoesIndicadores($('#m3-var'));
    const h = (id, d) => sec.querySelector('#' + id).closest('.cartao').querySelector('h3').append(App.botoes(d));
    h('m3-mapa', [['PNG', () => App.exportarElemento($('#m3-mapa'), 'lisa.png')], ['CSV', () => App.exportarCSV(`lisa_${$('#m3-var').value}.csv`, this.tabela())], ['Figura original', () => App.lightbox(`<img src="${App.manifest.arquivos.lisa_figuras.replace('{variavel}', $('#m3-var').value)}" alt=""><p class="nota">Figura original gerada pelo código R (redução para web).</p>`)], App.botaoFicha('lisa')]);
    h('m3-disp', [['PNG', () => App.exportarGrafico($('#m3-disp'), 'dispersao.png')]]);
    h('m3-comp', [['PNG', () => App.exportarGrafico($('#m3-comp'), 'comparacao_classes.png')]]);
    h('m3-geral', [['PNG', () => App.exportarGrafico($('#m3-geral'), 'classes_geral.png')]]);
    this.mapa = App.criarMapa('m3-mapa'); this.leg = App.controleLegenda(this.mapa); this.opac = 0.9;
    App.controleOpacidade(this.mapa, v => { this.opac = v; this.lyr.restyle(); }, 0.9);
    this.lyr = App.camadaRegioes(this.mapa, p => ({ fillColor: this.cor(p.rp_id), fillOpacity: this.opac }), { popup: p => this.popup(p.rp_id) });
    ['m3-var', 'm3-ano', 'm3-cam'].forEach(i => $('#' + i).addEventListener('change', () => this.atualizar()));
    App.aoSelecionar(() => { this.lyr.restyle(); this.disp(); });
    this.geral(); this.vizinhanca(); this.atualizar();
  },
  mostrar() { this.mapa && this.mapa.invalidateSize(); },
  r(rp) { return this.idx[$('#m3-var').value]?.[rp]; },
  cor(rp) {
    const r = this.r(rp), a = $('#m3-ano').value.slice(2), cam = $('#m3-cam').value; if (!r) return '#d0d0d0';
    if (cam === 'lisa') return App.LISA_CORES[r['cluster_20' + a]] || '#464646';
    return App.corPor(cam === 'tx' ? r['tx_20' + a] : r.proporcao, this.br, this.cores);
  },
  popup(rp) {
    const r = this.r(rp), a = $('#m3-ano').value, s = a.slice(2), v = $('#m3-var').value; if (!r) return 'Sem dados';
    const cl = r['cluster_20' + s];
    return `<div class="popup"><h4>${esc(App.nome(rp))}</h4><table>
      <tr><td>Indicador (Y)</td><td>${esc(App.descInd(v))}</td></tr><tr><td>Ano (X)</td><td>${a}</td></tr>
      <tr><td>Classificação</td><td><span class="sw" style="background:${App.LISA_CORES[cl]}"></span><b>${App.LISA_PT[cl] || esc(cl)}</b></td></tr>
      <tr><td>Taxa COVID-19 (X)</td><td>${fmt(r['tx_20' + s], 2)} por 1.000 moradores</td></tr>
      <tr><td>Proporção de Y na região</td><td>${fmt(r.proporcao, 3)} %</td></tr>
      <tr><td>Defasagem de Y (vizinhas)</td><td>${fmt(r['lag_20' + s], 3)} %</td></tr>
      <tr><td>Coeficiente local</td><td class="ausente">não disponível nos arquivos</td></tr>
      <tr><td>p-valor</td><td class="ausente">não disponível nos arquivos</td></tr>
      <tr><td>p-valor ajustado (BH)</td><td class="ausente">não disponível nos arquivos</td></tr>
      <tr><td>Significância</td><td>${cl === 'Not significant' ? 'Não significativa' : 'Significativa'} no limiar padrão do rgeoda (p ≤ 0,05, sem correção BH)</td></tr></table></div>`;
  },
  tabela() { const v = $('#m3-var').value; return App.regioes.map(g => { const r = this.r(g.rp_id) || {}; return { regiao: g.nome, variavel: v, proporcao_pct: r.proporcao, tx_2020: r.tx_2020, tx_2021: r.tx_2021, cluster_2020: r.cluster_2020, cluster_2021: r.cluster_2021, lag_2020: r.lag_2020, lag_2021: r.lag_2021 }; }); },
  atualizar() {
    const v = $('#m3-var').value, a = $('#m3-ano').value, s = a.slice(2), cam = $('#m3-cam').value;
    if (cam !== 'lisa') { const vals = App.regioes.map(g => { const r = this.r(g.rp_id); return r ? (cam === 'tx' ? r['tx_20' + s] : r.proporcao) : null; }); this.br = App.classes(vals, 5, 'jenks'); this.cores = App.rampa(cam === 'tx' ? 'casos' : 'indic', this.br.length - 1); }
    const tit = cam === 'lisa' ? `LISA bivariado – taxa COVID-19 ${a} × ${v}` : cam === 'tx' ? `Taxa de COVID-19 – ${a} (X)` : `Proporção de ${v} (Y)`;
    $('#m3-tit').textContent = tit;
    if (cam === 'lisa') { const cont = {}; App.regioes.forEach(g => { const c = this.r(g.rp_id)?.['cluster_20' + s]; cont[c] = (cont[c] || 0) + 1; });
      this.leg.set(`<h4>Clusters LISA bivariado (${a})</h4>` + App.LISA_ORDEM.map(c => `<div><i style="background:${App.LISA_CORES[c]}"></i>${App.LISA_PT[c]} (${cont[c] || 0})</div>`).join('') + `<div class="mini">X: taxa COVID-19 ${a} · Y: ${v} (vizinhas)</div>`); }
    else this.leg.set(App.legendaClasses(tit, this.br, this.cores, cam === 'tx' ? 1 : 2, cam === 'tx' ? 'casos por 1.000 moradores' : '%', 'Jenks'));
    $('#m3-nota-mapa').innerHTML = `Y = ${esc(App.descInd(v))}. Proporção calculada sobre ${esc(App.dicionario[v]?.denominador_proporcao_inferido === 'V00005' ? 'moradores (V00005)' : 'domicílios (V00001)')}. Fonte: resultados originais do processamento em R (rgeoda, pesos Queen).`;
    this.lyr.restyle();
    const MG = (App.dados.moran_global || []).filter(r => r.variavel === v && String(r.ano) === a)[0];
    const lin = (r, val) => `<tr><td>${r}</td><td>${val ?? '<span class="ausente">não disponível nos arquivos entregues</span>'}</td></tr>`;
    $('#m3-global').innerHTML = `<table class="tab" style="text-align:left">${lin('Variável X (focal)', `Taxa de COVID-19 ${a} (casos por 1.000 moradores)`)}${lin('Variável Y (defasada)', esc(App.descInd(v)))}
      ${lin('Coeficiente I de Moran bivariado', MG ? fmt(MG.moran_i_bivariado, 4) : null)}${lin('p-valor', MG ? fmt(MG.p_valor, 4) : null)}${lin('p-valor ajustado (Benjamini-Hochberg)', MG ? fmt(MG.p_valor_ajustado_bh, 4) : null)}
      ${lin('Direção da associação', MG ? (MG.moran_i_bivariado > 0 ? 'Positiva' : 'Negativa') : null)}${lin('Permutações', MG ? fmt(MG.permutacoes) : null)}${lin('Número de observações', MG?.n_observacoes ?? '19 regiões (nos arquivos de resultado)')}</table>
      ${MG ? '' : '<p class="nota">O código entregue não calcula o I de Moran Global. Os valores aparecerão aqui quando <code>data/moran_global.csv</code> for preenchido pelo pesquisador — nada é estimado pelo webmapa.</p>'}`;
    const cnt = ano => App.LISA_ORDEM.map(c => App.regioes.filter(g => this.r(g.rp_id)?.['cluster_' + ano] === c).length);
    App.grafico($('#m3-comp'), { type: 'bar', data: { labels: App.LISA_ORDEM.map(c => App.LISA_PT[c]), datasets: [{ label: '2020', data: cnt(2020), backgroundColor: '#2c5d8a' }, { label: '2021', data: cnt(2021), backgroundColor: '#c8553d' }] }, options: { scales: { y: { beginAtZero: true, ticks: { stepSize: 1 }, title: { display: true, text: 'nº de regiões' } } } } });
    this.disp();
  },
  disp() {
    const s = $('#m3-ano').value.slice(2), rp = App.estado.rp;
    const pts = App.regioes.map(g => { const r = this.r(g.rp_id); return r ? { x: r['z_lag_20' + s], y: r['z_tx_20' + s], g, c: r['cluster_20' + s] } : null; }).filter(Boolean);
    App.grafico($('#m3-disp'), { type: 'scatter', data: { datasets: [{ data: pts, pointBackgroundColor: pts.map(p => p.c === 'Not significant' ? '#9aa5ae' : App.LISA_CORES[p.c]), pointBorderColor: pts.map(p => p.g.rp_id === rp ? '#c8553d' : '#333'), pointBorderWidth: pts.map(p => p.g.rp_id === rp ? 3 : 1), pointRadius: pts.map(p => p.g.rp_id === rp ? 8 : 5) }] },
      options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${c.raw.g.nome}: Z lag = ${fmt(c.raw.x, 2)}; Z taxa = ${fmt(c.raw.y, 2)} (${App.LISA_PT[c.raw.c]})` } } },
        scales: { x: { title: { display: true, text: `Defasagem espacial de ${$('#m3-var').value} (Z)` }, grid: { color: c => c.tick.value === 0 ? '#2c5d8a' : '#eee' } }, y: { title: { display: true, text: `Taxa COVID-19 20${s} (Z)` }, grid: { color: c => c.tick.value === 0 ? '#2c5d8a' : '#eee' } } },
        onClick: (e, a) => a.length && App.selecionar(pts[a[0].index].g.rp_id) } });
  },
  geral() {
    const L0 = App.dados.lisa || []; const c = ano => App.LISA_ORDEM.map(k => L0.filter(r => r['cluster_' + ano] === k).length);
    App.grafico($('#m3-geral'), { type: 'bar', data: { labels: App.LISA_ORDEM.map(k => App.LISA_PT[k]), datasets: [{ label: '2020', data: c(2020), backgroundColor: '#2c5d8a' }, { label: '2021', data: c(2021), backgroundColor: '#c8553d' }] }, options: { scales: { y: { type: 'logarithmic', title: { display: true, text: 'nº (escala log)' } } } } });
  },
  vizinhanca() {
    const V = App.dados.vizinhanca || []; const nm = s => String(s ?? '').split(';').filter(Boolean).map(i => App.nome(+i)).join(', ');
    $('#m3-viz').innerHTML = '<thead><tr><th>Região</th><th>Vizinhos na geometria</th><th>Vizinhos implícitos nos resultados</th><th style="text-align:left">Implícitos</th></tr></thead><tbody>' +
      V.slice().sort((a, b) => App.nome(a.rp_id).localeCompare(App.nome(b.rp_id), 'pt-BR')).map(r => `<tr><td>${esc(App.nome(r.rp_id))}</td><td>${r.n_vizinhos_queen_geometria}</td><td class="${r.n_vizinhos_implicitos_resultado !== r.n_vizinhos_queen_geometria ? 'div' : ''}">${r.n_vizinhos_implicitos_resultado}</td><td style="text-align:left">${esc(nm(r.vizinhos_implicitos_resultado))}</td></tr>`).join('') + '</tbody>';
  },
};
