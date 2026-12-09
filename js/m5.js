/* Módulo 5 – Integração e comparação temporal e espacial */
'use strict';
App.modulos.m5 = {
  CAMADAS: [['casos2020', 'Casos confirmados 2020 (contagem)'], ['casos2021', 'Casos confirmados 2021 (contagem)'], ['tx2020', 'Taxa COVID-19 2020 (tx original, por 1.000)'], ['tx2021', 'Taxa COVID-19 2021 (tx original, por 1.000)'], ['ind', 'Indicador socioeconômico (proporção %)'], ['lisa2020', 'LISA bivariado 2020'], ['lisa2021', 'LISA bivariado 2021']],
  iniciar(sec) {
    sec.innerHTML = `
    <div class="mod-cab"><div><h2>5 · Integração e comparação temporal e espacial</h2><p>Compare lado a lado, em mapas sincronizados, os resultados epidemiológicos, socioeconômicos e de autocorrelação espacial. A região selecionada é destacada em todos os mapas e preservada entre os módulos.</p></div></div>
    <div class="alerta atencao"><b>Aviso metodológico</b>A sobreposição ou coincidência cartográfica entre camadas <b>não</b> indica relação causal. O LISA bivariado identifica associação espacial estatística entre a taxa de uma região e o indicador nas vizinhas; explicações causais exigem modelos e evidências adicionais. Contagens absolutas não são comparáveis entre regiões de populações diferentes.</div>
    <div class="controles">
      <label>Mapa A<select id="m5-a">${this.CAMADAS.map(c => `<option value="${c[0]}">${c[1]}</option>`).join('')}</select></label>
      <label>Mapa B<select id="m5-b">${this.CAMADAS.map(c => `<option value="${c[0]}">${c[1]}</option>`).join('')}</select></label>
      <label>Indicador (camadas de indicador e LISA)<select id="m5-var" class="largo"></select></label>
    </div>
    <div class="grade g2">
      <div class="cartao"><h3><span id="m5-ta">A</span></h3><div id="m5-ma" class="mapa medio"></div></div>
      <div class="cartao"><h3><span id="m5-tb">B</span></h3><div id="m5-mb" class="mapa medio"></div></div>
    </div>
    <div class="grade g2" style="margin-top:12px">
      <div class="cartao"><h3><span>Permanências e mudanças do LISA (2020 → 2021) – indicador selecionado</span></h3><div class="rolagem"><table class="tab" id="m5-perm"></table></div></div>
      <div class="cartao"><h3><span id="m5-reg-tit">Região selecionada nos 89 indicadores</span></h3><div id="m5-reg"></div></div>
    </div>
    <div class="cartao" style="margin-top:12px"><h3>Comparação rápida de KDE (mesmo mês, 2020 × 2021)</h3>
      <div class="controles" style="border:0;padding:0"><label>Mês<select id="m5-kmes">${[6,7,8,9,10,11,12].map(m => `<option value="${m}" ${m === 7 ? 'selected' : ''}>${App.MESES_L[m - 1]}</option>`).join('')}</select></label><button class="btn" id="m5-ir-kde">Abrir no módulo 2 (controle deslizante)</button></div>
      <div class="grade g2" id="m5-kde"></div></div>`;
    App.opcoesIndicadores($('#m5-var'));
    $('#m5-a').value = 'tx2021'; $('#m5-b').value = 'lisa2021';
    const h = (id, d) => sec.querySelector('#' + id).closest('.cartao').querySelector('h3').append(App.botoes(d));
    h('m5-ma', [['PNG', () => App.exportarElemento($('#m5-ma'), 'mapa_A.png')]]); h('m5-mb', [['PNG', () => App.exportarElemento($('#m5-mb'), 'mapa_B.png')]]);
    h('m5-perm', [['CSV', () => App.exportarCSV('permanencias_mudancas.csv', this.perm())]]);
    this.m = {}; this.leg = {}; this.lyr = {};
    ['a', 'b'].forEach(k => { const M = this.m[k] = App.criarMapa('m5-m' + k); this.leg[k] = App.controleLegenda(M); this.lyr[k] = App.camadaRegioes(M, p => ({ fillColor: this.cor(k, p.rp_id), fillOpacity: 0.85 }), { popup: p => this.popup(k, p.rp_id) }); });
    let s = false; const sync = (a, b) => a.on('move', () => { if (s) return; s = true; b.setView(a.getCenter(), a.getZoom(), { animate: false }); s = false; }); sync(this.m.a, this.m.b); sync(this.m.b, this.m.a);
    ['m5-a', 'm5-b', 'm5-var'].forEach(i => $('#' + i).addEventListener('change', () => this.atualizar()));
    $('#m5-kmes').addEventListener('change', () => this.kde());
    $('#m5-ir-kde').addEventListener('click', () => { const m = $('#m5-kmes').value; document.querySelector('.menu button[data-mod="m2"]').click(); setTimeout(() => { $('#m2-modo').value = 'desl'; const s2 = $('#m2-atalho'); s2.value = m; s2.dispatchEvent(new Event('change')); }, 80); });
    App.aoSelecionar(() => this.atualizar());
    this.atualizar(); this.kde();
  },
  mostrar() { Object.values(this.m || {}).forEach(m => m.invalidateSize()); },
  casos(rp, ano) { return (App.dados.casos_mensais || []).filter(r => r.rp_id === rp && r.ano === ano).reduce((s, r) => s + r.casos, 0); },
  lisa(rp) { return App.modulos.m3?.idx?.[$('#m5-var').value]?.[rp] || (App.dados.lisa || []).find(r => r.variavel === $('#m5-var').value && r.rp_id === rp); },
  v(c, rp) { const r = this.lisa(rp); if (c.startsWith('casos')) return this.casos(rp, +c.slice(5)); if (c.startsWith('tx')) return r?.['tx_' + c.slice(2)]; if (c === 'ind') return r?.proporcao; return r?.['cluster_' + c.slice(4)]; },
  cor(k, rp) { const c = $('#m5-' + k).value; if (c.startsWith('lisa')) return App.LISA_CORES[this.v(c, rp)] || '#464646'; return App.corPor(this.v(c, rp), this['br' + k], this['co' + k]); },
  popup(k, rp) { const c = $('#m5-' + k).value, v = this.v(c, rp), nome = this.CAMADAS.find(x => x[0] === c)[1]; return `<div class="popup"><h4>${esc(App.nome(rp))}</h4><table><tr><td>${esc(nome)}</td><td><b>${c.startsWith('lisa') ? App.LISA_PT[v] : fmt(v, c === 'ind' ? 2 : c.startsWith('tx') ? 1 : 0)}</b></td></tr>${c === 'ind' || c.startsWith('lisa') ? `<tr><td>Indicador</td><td>${esc(App.descInd($('#m5-var').value))}</td></tr>` : ''}</table></div>`; },
  perm() { return App.regioes.map(g => { const r = this.lisa(g.rp_id) || {}; return { regiao: g.nome, variavel: $('#m5-var').value, classe_2020: App.LISA_PT[r.cluster_2020], classe_2021: App.LISA_PT[r.cluster_2021], situacao: r.cluster_2020 === r.cluster_2021 ? 'Permanência' : 'Mudança' }; }); },
  atualizar() {
    const vr = $('#m5-var').value;
    ['a', 'b'].forEach(k => {
      const c = $('#m5-' + k).value, nome = this.CAMADAS.find(x => x[0] === c)[1];
      $('#m5-t' + k).textContent = nome + (c === 'ind' || c.startsWith('lisa') ? ` – ${vr}` : '');
      if (c.startsWith('lisa')) { this.leg[k].set(`<h4>${esc(nome)}</h4>` + App.LISA_ORDEM.map(x => `<div><i style="background:${App.LISA_CORES[x]}"></i>${App.LISA_PT[x]}</div>`).join('') + `<div class="mini">X: taxa COVID-19 · Y: ${vr}</div>`); }
      else { const vals = App.regioes.map(g => this.v(c, g.rp_id)); this['br' + k] = App.classes(vals, 5, 'jenks'); this['co' + k] = App.rampa(c === 'ind' ? 'indic' : 'casos', this['br' + k].length - 1);
        this.leg[k].set(App.legendaClasses(nome, this['br' + k], this['co' + k], c === 'ind' ? 2 : c.startsWith('tx') ? 1 : 0, c === 'ind' ? '%' : c.startsWith('tx') ? 'casos por 1.000 moradores' : 'casos', 'Jenks')); }
      this.lyr[k].restyle();
    });
    const rp = App.estado.rp, P = this.perm();
    $('#m5-perm').innerHTML = '<thead><tr><th>Região</th><th>2020</th><th>2021</th><th>Situação</th></tr></thead><tbody>' + P.map((p, i) => { const g = App.regioes[i]; const r = this.lisa(g.rp_id) || {}; return `<tr class="${g.rp_id === rp ? 'sel' : ''}"><td>${esc(p.regiao)}</td><td><span class="sw" style="background:${App.LISA_CORES[r.cluster_2020]}"></span>${p.classe_2020}</td><td><span class="sw" style="background:${App.LISA_CORES[r.cluster_2021]}"></span>${p.classe_2021}</td><td>${p.situacao === 'Mudança' ? '<span class="pill av">Mudança</span>' : '<span class="pill ok">Permanência</span>'}</td></tr>`; }).join('') + '</tbody>';
    const R = $('#m5-reg');
    if (!rp) { $('#m5-reg-tit').textContent = 'Região selecionada nos 89 indicadores'; R.innerHTML = '<p class="nota">Selecione uma região para ver, nos 89 indicadores, as classes LISA de 2020 e 2021 e as mudanças entre os anos.</p>'; return; }
    $('#m5-reg-tit').textContent = `${App.nome(rp)} – classes LISA nos 89 indicadores`;
    const T = (App.dados.lisa || []).filter(r => r.rp_id === rp), mud = T.filter(r => r.cluster_2020 !== r.cluster_2021);
    const cnt = a => App.LISA_ORDEM.map(c => `<td>${T.filter(r => r['cluster_' + a] === c).length}</td>`).join('');
    R.innerHTML = `<table class="tab"><thead><tr><th>Ano</th>${App.LISA_ORDEM.map(c => `<th><span class="sw" style="background:${App.LISA_CORES[c]}"></span>${App.LISA_PT[c]}</th>`).join('')}</tr></thead><tbody><tr><td>2020</td>${cnt(2020)}</tr><tr><td>2021</td>${cnt(2021)}</tr></tbody></table>
      <p class="nota"><b>${mud.length}</b> de ${T.length} indicadores mudaram de classe entre 2020 e 2021 nesta região${mud.length ? ':' : '.'}</p>
      <div class="rolagem" style="max-height:200px"><table class="tab">${mud.map(r => `<tr><td title="${esc(App.dicionario[r.variavel]?.descricao)}">${r.variavel} – ${esc((App.dicionario[r.variavel]?.descricao || '').replace(/^Domicílios Particulares Permanentes Ocupados, /, '').slice(0, 60))}</td><td>${App.LISA_PT[r.cluster_2020]} → ${App.LISA_PT[r.cluster_2021]}</td></tr>`).join('')}</table></div>`;
  },
  kde() { const m = +$('#m5-kmes').value, K = App.dados.kde || []; $('#m5-kde').innerHTML = [2020, 2021].map(a => { const k = K.find(x => x.ano === a && x.mes === m); return k ? `<figure style="margin:0"><img src="${k.arquivo}" alt="KDE ${k.rotulo}" style="width:100%;max-height:520px;object-fit:contain;border:1px solid #ddd;border-radius:6px"><figcaption class="mini">${k.rotulo} – prancha original</figcaption></figure>` : `<p class="ausente">KDE de ${App.MESES_L[m - 1]}/${a} não disponível.</p>`; }).join(''); },
};
