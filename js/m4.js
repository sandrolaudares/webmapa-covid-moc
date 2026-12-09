/* Módulo 4 – Caracterização socioeconômica e territorial (89 indicadores, Censo 2022) */
'use strict';
App.modulos.m4 = {
  iniciar(sec) {
    this.V = {}; (App.dados.indicadores || []).forEach(r => (this.V[r.variavel] = this.V[r.variavel] || {})[r.rp_id] = r);
    const temas = [...new Set((App.dados.dicionario || []).filter(d => d.analisado_moran === 1).map(d => d.tema))];
    sec.innerHTML = `
    <div class="mod-cab"><div><h2>4 · Caracterização socioeconômica e territorial</h2><p>89 indicadores do Censo Demográfico 2022 utilizados na análise, organizados pelos grupos temáticos originais e representados exclusivamente nas 19 regiões de planejamento.</p></div></div>
    <div class="alerta info"><b>Ano de referência</b>Os indicadores provêm do Censo 2022 e são os mesmos para as análises de 2020 e 2021; por isso não há comparação temporal dos indicadores (a variação entre anos está apenas na taxa de COVID-19 – ver módulos 3 e 5).</div>
    <div class="controles">
      <label>Grupo temático<select id="m4-tema"><option value="">Todos</option>${temas.map(t => `<option>${esc(t)}</option>`).join('')}</select></label>
      <label>Indicador<select id="m4-var" class="largo"></select></label>
      <label>Valor<select id="m4-val"><option value="proporcao">Proporção (%)</option><option value="valor_absoluto">Valor absoluto</option></select></label>
      <label>Classificação<select id="m4-cls"><option value="quantis">Quantis</option><option value="jenks">Quebras naturais (Jenks)</option><option value="iguais">Intervalos iguais</option></select></label>
      <label>Classes<select id="m4-n"><option>3</option><option>4</option><option selected>5</option><option>6</option></select></label>
    </div>
    <div class="grade g-mapa">
      <div class="cartao"><h3><span id="m4-tit">Indicador</span></h3><div id="m4-mapa" class="mapa"></div><p class="nota" id="m4-nota"></p></div>
      <div class="cartao"><h3><span>Valor por região</span></h3><div class="grafico" style="height:560px"><canvas id="m4-bar"></canvas></div></div>
    </div>
    <div class="cartao" style="margin-top:12px"><h3><span id="m4-ficha-tit">Ficha territorial</span></h3><div id="m4-ficha"></div></div>`;
    const h = (id, d) => sec.querySelector('#' + id).closest('.cartao').querySelector('h3').append(App.botoes(d));
    h('m4-mapa', [['PNG', () => App.exportarElemento($('#m4-mapa'), 'indicador.png')], ['CSV', () => App.exportarCSV(`indicador_${$('#m4-var').value}.csv`, this.tabela())], App.botaoFicha('indicadores')]);
    h('m4-bar', [['PNG', () => App.exportarGrafico($('#m4-bar'), 'indicador_regioes.png')]]);
    h('m4-ficha', [['CSV', () => App.exportarCSV('ficha_territorial.csv', this.fichaLinhas())]]);
    this.preencher();
    this.mapa = App.criarMapa('m4-mapa'); this.leg = App.controleLegenda(this.mapa); this.opac = 0.85;
    App.controleOpacidade(this.mapa, v => { this.opac = v; this.lyr.restyle(); }, 0.85);
    this.lyr = App.camadaRegioes(this.mapa, p => ({ fillColor: App.corPor(this.val(p.rp_id), this.br, this.cores), fillOpacity: this.opac }), { popup: p => this.popup(p.rp_id) });
    $('#m4-tema').addEventListener('change', () => { this.preencher(); this.atualizar(); });
    ['m4-var', 'm4-val', 'm4-cls', 'm4-n'].forEach(i => $('#' + i).addEventListener('change', () => this.atualizar()));
    App.aoSelecionar(() => this.atualizar());
    this.atualizar();
  },
  mostrar() { this.mapa && this.mapa.invalidateSize(); },
  preencher() { const t = $('#m4-tema').value, s = $('#m4-var'), cur = s.value; App.opcoesIndicadores(s); if (t) [...s.querySelectorAll('optgroup')].forEach(g => { if (g.label !== t) g.remove(); }); if ([...s.options].some(o => o.value === cur)) s.value = cur; },
  val(rp, v = $('#m4-var').value, campo = $('#m4-val').value) { const r = this.V[v]?.[rp]; return r ? r[campo] : null; },
  unidade(v = $('#m4-var').value) { const d = App.dicionario[v]; return $('#m4-val').value === 'proporcao' ? `% do total de ${d?.denominador_proporcao_inferido === 'V00005' ? 'moradores' : 'domicílios'}` : (d?.unidade_valor_absoluto || ''); },
  popup(rp) { const v = $('#m4-var').value; return `<div class="popup"><h4>${esc(App.nome(rp))}</h4><table><tr><td>Indicador</td><td>${esc(App.descInd(v))}</td></tr><tr><td>Valor absoluto</td><td><b>${fmt(this.val(rp, v, 'valor_absoluto'))}</b> ${esc(App.dicionario[v]?.unidade_valor_absoluto || '')}</td></tr><tr><td>Proporção</td><td><b>${fmt(this.val(rp, v, 'proporcao'), 2)} %</b></td></tr><tr><td>Posição entre as 19</td><td>${this.pos(rp, v)}º</td></tr></table></div>`; },
  pos(rp, v, campo = 'proporcao') { const vals = App.regioes.map(r => ({ id: r.rp_id, x: this.val(r.rp_id, v, campo) })).sort((a, b) => (b.x ?? -1e9) - (a.x ?? -1e9)); return vals.findIndex(o => o.id === rp) + 1; },
  tabela() { const v = $('#m4-var').value; return App.regioes.map(r => ({ regiao: r.nome, variavel: v, descricao: App.dicionario[v]?.descricao, valor_absoluto: this.val(r.rp_id, v, 'valor_absoluto'), proporcao_pct: this.val(r.rp_id, v, 'proporcao') })); },
  atualizar() {
    const v = $('#m4-var').value, campo = $('#m4-val').value, d = App.dicionario[v] || {}, rp = App.estado.rp;
    const vals = App.regioes.map(r => this.val(r.rp_id)); const n = +$('#m4-n').value, met = $('#m4-cls').value;
    this.br = App.classes(vals, n, met); this.cores = App.rampa('indic', this.br.length - 1);
    $('#m4-tit').textContent = `${v} – ${d.descricao || ''}`;
    const dec = campo === 'proporcao' ? 2 : 0;
    this.leg.set(App.legendaClasses(campo === 'proporcao' ? 'Proporção (%)' : 'Valor absoluto', this.br, this.cores, dec, this.unidade(), { quantis: 'quantis', jenks: 'Jenks', iguais: 'intervalos iguais' }[met]));
    $('#m4-nota').innerHTML = `<b>Grupo:</b> ${esc(d.tipo)} · ${esc(d.tema)} · <b>Unidade:</b> ${esc(this.unidade())} · <b>Fonte:</b> ${esc(d.fonte)}. <b>Classificação:</b> ${{ quantis: 'quantis – adequada a distribuições assimétricas, mesmo número de regiões por classe', jenks: 'quebras naturais de Jenks – minimiza a variância interna das classes', iguais: 'intervalos iguais – amplitude constante; sensível a valores extremos' }[met]}. Classes calculadas apenas para este indicador; não compare cores entre mapas de indicadores diferentes.`;
    this.lyr.restyle();
    const ord = App.regioes.map(r => ({ r, x: this.val(r.rp_id) })).sort((a, b) => (b.x ?? -1) - (a.x ?? -1));
    App.grafico($('#m4-bar'), { type: 'bar', data: { labels: ord.map(o => o.r.nome), datasets: [{ label: this.unidade(), data: ord.map(o => o.x), backgroundColor: ord.map(o => o.r.rp_id === rp ? '#c8553d' : App.corPor(o.x, this.br, this.cores)), borderColor: '#555', borderWidth: .5 }] },
      options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${fmt(c.parsed.x, dec)} ${this.unidade()}` } } }, scales: { x: { title: { display: true, text: this.unidade() } }, y: { ticks: { font: { size: 10 } } } }, onClick: (e, a) => a.length && App.selecionar(ord[a[0].index].r.rp_id) } });
    this.ficha();
  },
  fichaLinhas() { const rp = App.estado.rp; if (!rp) return []; return (App.dados.dicionario || []).filter(d => d.analisado_moran === 1).map(d => { const vals = App.regioes.map(r => this.val(r.rp_id, d.variavel, 'proporcao')).filter(Number.isFinite).sort((a, b) => a - b); return { regiao: App.nome(rp), tema: d.tema, variavel: d.variavel, descricao: d.descricao, valor_absoluto: this.val(rp, d.variavel, 'valor_absoluto'), proporcao_pct: this.val(rp, d.variavel, 'proporcao'), mediana_19_rps_pct: vals[9], posicao: this.pos(rp, d.variavel) }; }); },
  ficha() {
    const rp = App.estado.rp, F = $('#m4-ficha');
    if (!rp) { $('#m4-ficha-tit').textContent = 'Ficha territorial'; F.innerHTML = '<p class="nota">Selecione uma região no mapa ou no cabeçalho para abrir sua ficha territorial com os 89 indicadores.</p>'; return; }
    const g = App.porId[rp], t = $('#m4-tema').value, L0 = this.fichaLinhas().filter(l => !t || l.tema === t);
    $('#m4-ficha-tit').textContent = `Ficha territorial – ${g.nome}`;
    const mor = this.val(rp, 'V00005', 'valor_absoluto'), dom = this.val(rp, 'V00001', 'valor_absoluto');
    F.innerHTML = `<div class="kpis"><div class="kpi"><div class="r">Área</div><div class="v">${fmt(g.area_km2, 2)}</div><div class="s">km²</div></div><div class="kpi"><div class="r">Moradores (V00005)</div><div class="v">${fmt(mor)}</div><div class="s">Censo 2022</div></div><div class="kpi"><div class="r">Domicílios ocupados (V00001)</div><div class="v">${fmt(dom)}</div><div class="s">Censo 2022</div></div><div class="kpi"><div class="r">Densidade</div><div class="v">${fmt(mor / g.area_km2, 0)}</div><div class="s">moradores/km² (derivada)</div></div></div>
      <div class="grade g2"><div class="rolagem" style="max-height:420px"><table class="tab"><thead><tr><th>Indicador</th><th>Absoluto</th><th>%</th><th>Mediana 19 RPs (%)</th><th>Posição</th></tr></thead><tbody>${L0.map(l => `<tr class="${l.variavel === $('#m4-var').value ? 'sel' : ''}" data-v="${l.variavel}" style="cursor:pointer"><td title="${esc(l.descricao)}">${l.variavel} – ${esc(l.descricao.replace(/^Domicílios Particulares Permanentes Ocupados, /, '').slice(0, 70))}</td><td>${fmt(l.valor_absoluto)}</td><td>${fmt(l.proporcao_pct, 2)}</td><td>${fmt(l.mediana_19_rps_pct, 2)}</td><td>${l.posicao}º</td></tr>`).join('')}</tbody></table></div>
      <div><div class="grafico" style="height:420px"><canvas id="m4-ficha-graf"></canvas></div><p class="nota">Razão entre a proporção da região e a mediana das 19 regiões (1 = igual à mediana), para os indicadores ${t ? 'do grupo selecionado' : 'com mediana > 0'}.</p></div></div>`;
    F.querySelectorAll('tr[data-v]').forEach(tr => tr.addEventListener('click', () => { $('#m4-var').value = tr.dataset.v; if (!$('#m4-var').value) { $('#m4-tema').value = ''; this.preencher(); $('#m4-var').value = tr.dataset.v; } this.atualizar(); }));
    const G = L0.filter(l => l.mediana_19_rps_pct > 0).slice(0, 40);
    App.grafico($('#m4-ficha-graf'), { type: 'bar', data: { labels: G.map(l => l.variavel), datasets: [{ label: 'Região / mediana', data: G.map(l => l.proporcao_pct / l.mediana_19_rps_pct), backgroundColor: G.map(l => l.proporcao_pct >= l.mediana_19_rps_pct ? '#2171b5' : '#c6dbef') }] },
      options: { plugins: { legend: { display: false }, tooltip: { callbacks: { title: c => App.descInd(G[c[0].dataIndex].variavel), label: c => `${fmt(c.parsed.y, 2)} × a mediana` } } }, scales: { y: { type: 'logarithmic', title: { display: true, text: 'razão (escala log)' } }, x: { ticks: { autoSkip: false, maxRotation: 90, minRotation: 90, font: { size: 8 } } } } } });
  },
};
