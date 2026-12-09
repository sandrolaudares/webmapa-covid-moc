/* Módulo 1 – Visão geral epidemiológica */
'use strict';
App.modulos.m1 = {
  iniciar(sec) {
    this.sec = sec; const D = App.dados.casos_mensais || [];
    sec.innerHTML = `
    <div class="mod-cab"><div><h2>1 · Visão geral epidemiológica</h2><p>Síntese dos casos confirmados de COVID-19 nas 19 regiões de planejamento de Montes Claros em 2020 e 2021. Selecione uma região no mapa ou no cabeçalho para ver seus indicadores.</p></div></div>
    <div class="kpis" id="m1-kpis"></div>
    <div class="controles">
      <label>Ano do mapa<select id="m1-ano"><option>2020</option><option selected>2021</option></select></label>
      <label>Mês<select id="m1-mes"><option value="0">Ano inteiro</option>${App.MESES_L.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('')}</select></label>
      <label>Métrica<select id="m1-met"><option value="casos">Casos confirmados (contagem)</option><option value="var">Variação 2021 / 2020 (%)</option></select></label>
      <label>Classificação<select id="m1-cls"><option value="jenks">Quebras naturais (Jenks)</option><option value="quantis">Quantis</option><option value="iguais">Intervalos iguais</option></select></label>
    </div>
    <div class="grade g-mapa">
      <div class="cartao"><h3><span id="m1-tit-mapa">Casos por região</span></h3><div id="m1-mapa" class="mapa"></div>
        <p class="nota">Fonte: SMSMC – base de casos (uma linha por caso), agregada por região de planejamento (contagem derivada). Mapa coroplético de contagens absolutas: regiões de população diferente não são diretamente comparáveis; consulte a taxa no módulo 5.</p></div>
      <div class="grade" style="align-content:start">
        <div class="cartao"><h3><span id="m1-tit-evol">Evolução mensal</span></h3><div class="grafico"><canvas id="m1-evol"></canvas></div></div>
        <div class="cartao"><h3>Diferença temporal entre as regiões (2021 vs 2020)</h3><div class="grafico"><canvas id="m1-dif"></canvas></div></div>
      </div>
    </div>
    <div class="grade g2" style="margin-top:12px">
      <div class="cartao"><h3>Distribuição dos casos entre as 19 regiões</h3><div class="grafico alto"><canvas id="m1-reg"></canvas></div></div>
      <div class="cartao"><h3>Conferência dos totais anuais entre fontes</h3><div class="rolagem"><table class="tab" id="m1-tab"></table></div>
        <p class="nota">Valores em vermelho divergem da base de casos (Base Geral). O webmapa usa a <b>Base Geral</b> como referência para os módulos 1 e 2. As taxas do módulo 3 (tx) foram calculadas pelo pesquisador com o <b>shapefile vetorial</b>.</p></div>
    </div>`;
    if (!D.length) { sec.insertAdjacentHTML('beforeend', '<p class="ausente">Tabela de casos mensais ausente.</p>'); return; }
    const C = this.C = {}; D.forEach(r => { (C[r.rp_id] = C[r.rp_id] || {})[r.ano * 100 + r.mes] = r; });
    this.mapa = App.criarMapa('m1-mapa'); this.leg = App.controleLegenda(this.mapa); this.opac = 0.85;
    App.controleOpacidade(this.mapa, v => { this.opac = v; this.lyr.restyle(); }, 0.85);
    this.lyr = App.camadaRegioes(this.mapa, p => ({ fillColor: this.cor(p.rp_id), fillOpacity: this.opac }), { popup: p => this.popup(p.rp_id) });
    const cab = (id, defs) => sec.querySelector('#' + id).closest('.cartao').querySelector('h3').append(App.botoes(defs));
    cab('m1-mapa', [['PNG', () => App.exportarElemento($('#m1-mapa'), 'mapa_casos.png')], App.botaoFicha('casos')]);
    cab('m1-evol', [['PNG', () => App.exportarGrafico($('#m1-evol'), 'evolucao_mensal.png')], ['CSV', () => App.exportarCSV('casos_mensais_selecao.csv', this.serie())]]);
    cab('m1-dif', [['PNG', () => App.exportarGrafico($('#m1-dif'), 'diferenca_regioes.png')]]);
    cab('m1-reg', [['PNG', () => App.exportarGrafico($('#m1-reg'), 'casos_regioes.png')], ['CSV', () => App.exportarCSV('casos_anuais_regioes.csv', this.anuais())]]);
    cab('m1-tab', [['CSV', () => App.exportarCSV('comparacao_fontes.csv', App.dados.fontes_anuais)]]);
    ['m1-ano', 'm1-mes', 'm1-met', 'm1-cls'].forEach(i => $('#' + i).addEventListener('change', () => this.atualizar()));
    App.aoSelecionar(() => this.atualizar());
    this.atualizar();
  },
  mostrar() { this.mapa && this.mapa.invalidateSize(); },
  soma(rp, ano, mes, campo = 'casos') { const ids = rp ? [rp] : App.regioes.map(r => r.rp_id); let s = 0; ids.forEach(i => { for (let m = 1; m <= 12; m++) if (!mes || m === mes) s += this.C[i]?.[ano * 100 + m]?.[campo] || 0; }); return s; },
  valor(rp) { const ano = +$('#m1-ano').value, mes = +$('#m1-mes').value; if ($('#m1-met').value === 'var') { const a = this.soma(rp, 2020, mes), b = this.soma(rp, 2021, mes); return a ? (b - a) / a * 100 : null; } return this.soma(rp, ano, mes); },
  cor(rp) { return App.corPor(this.valor(rp), this.br, this.cores); },
  serie() { const rp = App.estado.rp; return Array.from({ length: 12 }, (_, i) => ({ regiao: rp ? App.nome(rp) : 'Município', mes: App.MESES[i], casos_2020: this.soma(rp, 2020, i + 1), casos_2021: this.soma(rp, 2021, i + 1), obitos_2020: this.soma(rp, 2020, i + 1, 'obitos'), obitos_2021: this.soma(rp, 2021, i + 1, 'obitos') })); },
  anuais() { return App.regioes.map(r => ({ regiao: r.nome, casos_2020: this.soma(r.rp_id, 2020), casos_2021: this.soma(r.rp_id, 2021), obitos_2020: this.soma(r.rp_id, 2020, 0, 'obitos'), obitos_2021: this.soma(r.rp_id, 2021, 0, 'obitos') })); },
  popup(rp) { const a = this.soma(rp, 2020), b = this.soma(rp, 2021); return `<div class="popup"><h4>${esc(App.nome(rp))}</h4><table><tr><td>Casos 2020</td><td><b>${fmt(a)}</b></td></tr><tr><td>Casos 2021</td><td><b>${fmt(b)}</b></td></tr><tr><td>Variação</td><td>${a ? fmt((b - a) / a * 100, 1) + ' %' : '—'}</td></tr><tr><td>Óbitos 2020 / 2021</td><td>${fmt(this.soma(rp, 2020, 0, 'obitos'))} / ${fmt(this.soma(rp, 2021, 0, 'obitos'))}</td></tr><tr><td>Participação nos casos (2020–21)</td><td>${fmt((a + b) / (this.soma(null, 2020) + this.soma(null, 2021)) * 100, 1)} %</td></tr></table></div>`; },
  atualizar() {
    const rp = App.estado.rp, ano = +$('#m1-ano').value, mes = +$('#m1-mes').value, met = $('#m1-met').value;
    $('#m1-ano').disabled = met === 'var';
    // KPIs
    const t20 = this.soma(rp, 2020), t21 = this.soma(rp, 2021), mesesCom20 = [...Array(12).keys()].filter(i => this.soma(null, 2020, i + 1) > 0).length;
    const o20 = this.soma(rp, 2020, 0, 'obitos'), o21 = this.soma(rp, 2021, 0, 'obitos');
    const pico = this.serie().reduce((a, s) => [s.casos_2020 > a[0][0] ? [s.casos_2020, s.mes + '/2020'] : a[0], s.casos_2021 > a[1][0] ? [s.casos_2021, s.mes + '/2021'] : a[1]], [[-1], [-1]]);
    const picoG = pico[0][0] >= pico[1][0] ? pico[0] : pico[1];
    $('#m1-kpis').innerHTML = [
      ['Casos em 2020', fmt(t20), rp ? App.nome(rp) : 'Município'], ['Casos em 2021', fmt(t21), rp ? App.nome(rp) : 'Município'],
      ['Variação 2021/2020', t20 ? (t21 >= t20 ? '+' : '') + fmt((t21 - t20) / t20 * 100, 1) + ' %' : '—', 'casos confirmados'],
      ['Média mensal 2020', fmt(t20 / mesesCom20, 0), `${mesesCom20} meses com registro (mar–dez)`], ['Média mensal 2021', fmt(t21 / 12, 0), '12 meses'],
      ['Óbitos 2020 / 2021', `${fmt(o20)} / ${fmt(o21)}`, 'campo OBITO SOMA = 1'], ['Mês de pico', picoG[1] || '—', fmt(picoG[0]) + ' casos'],
    ].map(([r, v, s]) => `<div class="kpi"><div class="r">${r}</div><div class="v">${v}</div><div class="s">${esc(s)}</div></div>`).join('');
    // mapa
    const vals = App.regioes.map(r => this.valor(r.rp_id));
    this.br = App.classes(vals, 5, $('#m1-cls').value); this.cores = App.rampa('casos', this.br.length - 1);
    const per = mes ? `${App.MESES_L[mes - 1]}` : 'ano inteiro';
    const tit = met === 'var' ? `Variação dos casos 2021/2020 (${per})` : `Casos confirmados – ${per} de ${ano}`;
    $('#m1-tit-mapa').textContent = tit;
    this.leg.set(App.legendaClasses(tit, this.br, this.cores, met === 'var' ? 1 : 0, met === 'var' ? '%' : 'casos', { jenks: 'Jenks', quantis: 'quantis', iguais: 'intervalos iguais' }[$('#m1-cls').value]));
    this.lyr.restyle();
    // evolução
    const s = this.serie(); $('#m1-tit-evol').textContent = 'Evolução mensal dos casos – ' + (rp ? App.nome(rp) : 'município');
    App.grafico($('#m1-evol'), { type: 'line', data: { labels: App.MESES, datasets: [
      { label: '2020', data: s.map(x => x.casos_2020), borderColor: '#2c5d8a', backgroundColor: 'rgba(44,93,138,.12)', fill: true, tension: .3, pointRadius: 3 },
      { label: '2021', data: s.map(x => x.casos_2021), borderColor: '#c8553d', backgroundColor: 'rgba(200,85,61,.10)', fill: true, tension: .3, pointRadius: 3 }] },
      options: { interaction: { mode: 'index', intersect: false }, scales: { y: { beginAtZero: true, title: { display: true, text: 'casos' } } }, plugins: { tooltip: { callbacks: { label: c => `${c.dataset.label}: ${fmt(c.parsed.y)} casos` } } } } });
    // diferença por região
    const dif = App.regioes.map(r => { const a = this.soma(r.rp_id, 2020, mes), b = this.soma(r.rp_id, 2021, mes); return { r, v: a ? (b - a) / a * 100 : null }; }).sort((x, y) => (y.v ?? -1e9) - (x.v ?? -1e9));
    App.grafico($('#m1-dif'), { type: 'bar', data: { labels: dif.map(d => d.r.nome), datasets: [{ label: `Variação % (${per})`, data: dif.map(d => d.v), backgroundColor: dif.map(d => d.r.rp_id === rp ? '#c8553d' : '#6b8fb3') }] },
      options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => fmt(c.parsed.y, 1) + ' %' } } }, scales: { y: { title: { display: true, text: '% (2021 vs 2020)' } }, x: { ticks: { autoSkip: false, maxRotation: 70, minRotation: 50, font: { size: 9 } } } }, onClick: (e, a) => a.length && App.selecionar(dif[a[0].index].r.rp_id) } });
    // regiões
    const an = App.regioes.map(r => ({ r, a: this.soma(r.rp_id, 2020, mes), b: this.soma(r.rp_id, 2021, mes) })).sort((x, y) => (y.a + y.b) - (x.a + x.b));
    App.grafico($('#m1-reg'), { type: 'bar', data: { labels: an.map(d => d.r.nome), datasets: [
      { label: '2020', data: an.map(d => d.a), backgroundColor: an.map(d => d.r.rp_id === rp ? '#1f3a5f' : '#8fb0cf') },
      { label: '2021', data: an.map(d => d.b), backgroundColor: an.map(d => d.r.rp_id === rp ? '#8f2f1e' : '#e3a08f') }] },
      options: { indexAxis: 'y', plugins: { tooltip: { callbacks: { label: c => `${c.dataset.label}: ${fmt(c.parsed.x)} casos` } } }, scales: { x: { title: { display: true, text: `casos (${per})` } }, y: { ticks: { font: { size: 10 } } } }, onClick: (e, a) => a.length && App.selecionar(an[a[0].index].r.rp_id) } });
    // tabela de fontes
    const F = App.dados.fontes_anuais || [];
    const cols = [['casos_2020_base_geral', 'Base Geral 2020'], ['casos_2020_base_somada', 'Base Somada 2020'], ['casos_2020_shp_vetor', 'Shp vetor 2020'], ['casos_2021_base_geral', 'Base Geral 2021'], ['casos_2021_base_somada', 'Base Somada 2021'], ['casos_2021_shp_vetor', 'Shp vetor 2021']];
    $('#m1-tab').innerHTML = '<thead><tr><th>Região</th>' + cols.map(c => `<th>${c[1]}</th>`).join('') + '</tr></thead><tbody>' +
      F.slice().sort((a, b) => App.nome(a.rp_id).localeCompare(App.nome(b.rp_id), 'pt-BR')).map(r => `<tr class="${r.rp_id === rp ? 'sel' : ''}"><td>${esc(App.nome(r.rp_id))}</td>` + cols.map(([c]) => { const ref = c.includes('2020') ? r.casos_2020_base_geral : r.casos_2021_base_geral; return `<td class="${r[c] !== ref ? 'div' : ''}">${fmt(r[c])}</td>`; }).join('') + '</tr>').join('') + '</tbody>';
  },
};
