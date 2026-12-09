/* Núcleo: carregamento de dados, estado global, utilidades cartográficas e de exportação. */
'use strict';
const App = {
  manifest: null, dados: {}, estado: { mod: 'm1', rp: null }, ouvintes: [], modulos: {}, regioes: [], porId: {},
  MESES: ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'],
  MESES_L: ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'],
  LISA_CORES: { 'High-High':'#FF0000','Low-Low':'#0000FF','Low-High':'#87CEFA','High-Low':'#FF69B4','Not significant':'#eeeeee','Undefined':'#464646','Isolated':'#999999' },
  LISA_PT: { 'High-High':'Alto-Alto','Low-Low':'Baixo-Baixo','High-Low':'Alto-Baixo','Low-High':'Baixo-Alto','Not significant':'Não significativo','Undefined':'Indefinido','Isolated':'Isolado' },
  LISA_ORDEM: ['High-High','Low-Low','High-Low','Low-High','Not significant'],
};
const fmt = (v, d = 0) => (v === null || v === undefined || Number.isNaN(v)) ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const el = (tag, attrs = {}, html = '') => { const e = document.createElement(tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); e.innerHTML = html; return e; };
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c]));

App.carregarCSV = url => new Promise((ok, erro) => Papa.parse(url + '?v=' + Date.now(), { download: true, header: true, dynamicTyping: true, skipEmptyLines: true, complete: r => ok(r.data), error: erro }));
App.carregarJSON = url => fetch(url + '?v=' + Date.now()).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });

App.iniciar = async function () {
  this.manifest = await this.carregarJSON('data/manifest.json');
  const a = this.manifest.arquivos, falhas = [];
  const tarefas = Object.entries(a).filter(([k]) => k !== 'lisa_figuras').map(async ([k, url]) => {
    try { this.dados[k] = url.endsWith('.csv') ? await this.carregarCSV(url) : await this.carregarJSON(url); }
    catch (e) { this.dados[k] = null; falhas.push(`${k} (${url})`); }
  });
  await Promise.all(tarefas);
  if (falhas.length) { const av = $('#aviso-global'); av.hidden = false; av.innerHTML = '<b>Arquivos não carregados:</b> ' + falhas.map(esc).join(', ') + '. Os módulos que dependem deles indicarão a ausência.'; }
  this.regioes = (this.dados.regioes?.features || []).map(f => f.properties).sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));
  this.regioes.forEach(r => this.porId[r.rp_id] = r);
  this.dicionario = {}; (this.dados.dicionario || []).forEach(d => this.dicionario[d.variavel] = d);
  this.validacao = this.validar();
  const p = this.manifest.projeto;
  $('#titulo').textContent = p.titulo; $('#subtitulo').textContent = p.subtitulo;
  $('#autoria').textContent = `${p.autor} · ${p.vinculo} · Orientador: ${p.orientador}`;
  $('#menu-rodape').innerHTML = `<b>${esc(p.instituicao)}</b><br>Versão dos dados: ${esc(this.manifest.versao_dados)}<br>Unidade espacial: 19 regiões de planejamento`;
  const sel = $('#sel-regiao'); this.regioes.forEach(r => sel.append(el('option', { value: r.rp_id }, esc(r.nome))));
  sel.addEventListener('change', () => this.selecionar(sel.value ? +sel.value : null));
  this.lerEstado();
  sel.value = this.estado.rp || '';
};

/* ---- estado persistente: URL (#mod=..&rp=..) + localStorage ---- */
App.lerEstado = function () {
  const h = new URLSearchParams(location.hash.slice(1)); const ls = JSON.parse(localStorage.getItem('webmapa-moc') || '{}');
  this.estado.mod = h.get('mod') || ls.mod || 'm1';
  const rp = h.has('rp') ? h.get('rp') : ls.rp; this.estado.rp = rp && this.porId[+rp] ? +rp : null;
};
App.salvarEstado = function () {
  localStorage.setItem('webmapa-moc', JSON.stringify(this.estado));
  const h = new URLSearchParams({ mod: this.estado.mod }); if (this.estado.rp) h.set('rp', this.estado.rp);
  history.replaceState(null, '', '#' + h.toString());
};
App.selecionar = function (rp) {
  this.estado.rp = rp && this.porId[rp] ? rp : null; $('#sel-regiao').value = this.estado.rp || '';
  this.salvarEstado(); this.ouvintes.forEach(f => { try { f(this.estado.rp); } catch (e) { console.error(e); } });
};
App.aoSelecionar = function (f) { this.ouvintes.push(f); };
App.nome = id => App.porId[id]?.nome || '—';

/* ---- validação dos identificadores das 19 RPs ---- */
App.validar = function () {
  const ids = new Set(this.regioes.map(r => r.rp_id)); const res = [];
  res.push({ arquivo: this.manifest.arquivos.regioes, regra: 'Exatamente 19 regiões com rp_id único', ok: ids.size === 19 && this.regioes.length === 19, det: `${this.regioes.length} feições, ${ids.size} ids` });
  const chk = (k, campo = 'rp_id', extra = '') => {
    const t = this.dados[k]; if (!t) { res.push({ arquivo: this.manifest.arquivos[k], regra: 'Arquivo disponível', ok: false, det: 'não carregado' }); return; }
    const s = new Set(t.map(r => r[campo]).filter(v => v !== null && v !== undefined));
    const falt = [...ids].filter(i => !s.has(i)), sobra = [...s].filter(i => !ids.has(i));
    res.push({ arquivo: this.manifest.arquivos[k], regra: 'rp_id corresponde às 19 regiões da geometria' + extra, ok: !falt.length && !sobra.length, det: `${t.length} linhas; ausentes: ${falt.map(App.nome).join(', ') || 'nenhuma'}; ids desconhecidos: ${sobra.join(', ') || 'nenhum'}` });
  };
  ['correspondencia', 'casos_mensais', 'fontes_anuais', 'indicadores', 'lisa', 'vizinhanca'].forEach(k => chk(k));
  if (this.dados.lisa) {
    const porVar = {}; this.dados.lisa.forEach(r => (porVar[r.variavel] = porVar[r.variavel] || new Set()).add(r.rp_id));
    const inc = Object.entries(porVar).filter(([, s]) => s.size !== 19).map(([v]) => v);
    res.push({ arquivo: this.manifest.arquivos.lisa, regra: 'Cada indicador possui 19 regiões', ok: !inc.length, det: `${Object.keys(porVar).length} indicadores; incompletos: ${inc.join(', ') || 'nenhum'}` });
    const semDic = Object.keys(porVar).filter(v => !this.dicionario[v]);
    res.push({ arquivo: this.manifest.arquivos.dicionario, regra: 'Indicadores do LISA constam do dicionário', ok: !semDic.length, det: semDic.join(', ') || 'todos' });
  }
  if (this.dados.casos_mensais) {
    const neg = this.dados.casos_mensais.filter(r => r.casos < 0 || !Number.isInteger(r.casos)).length;
    res.push({ arquivo: this.manifest.arquivos.casos_mensais, regra: 'Contagens inteiras e não negativas', ok: neg === 0, det: `${neg} linhas inválidas` });
  }
  if (this.dados.fontes_anuais) {
    const d = this.dados.fontes_anuais.filter(r => r.divergente === 1).map(r => App.nome(r.rp_id));
    res.push({ arquivo: this.manifest.arquivos.fontes_anuais, regra: 'Totais anuais concordam entre as fontes', ok: d.length === 0, aviso: true, det: d.length ? `divergência em ${d.length} regiões: ${d.join(', ')}` : 'sem divergência' });
  }
  res.push({ arquivo: this.manifest.arquivos.moran_global, regra: 'Resultados de Moran Global disponíveis', ok: (this.dados.moran_global || []).length > 0, aviso: true, det: `${(this.dados.moran_global || []).length} linhas` });
  return res;
};

/* ---- classificação ---- */
App.classes = function (vals, n, metodo) {
  const v = vals.filter(x => x !== null && Number.isFinite(x)).sort((a, b) => a - b); if (!v.length) return [];
  const min = v[0], max = v[v.length - 1]; if (min === max) return [min, max];
  let q = [];
  if (metodo === 'iguais') { for (let i = 0; i <= n; i++) q.push(min + (max - min) * i / n); }
  else if (metodo === 'jenks') { q = App.jenks(v, Math.min(n, new Set(v).size)); }
  else { for (let i = 0; i <= n; i++) { const p = (v.length - 1) * i / n, lo = Math.floor(p), hi = Math.ceil(p); q.push(v[lo] + (v[hi] - v[lo]) * (p - lo)); } }
  return [...new Set(q.map(x => +x.toPrecision(12)))];
};
App.jenks = function (data, n) {
  const m = data.length, mat1 = [], mat2 = [];
  for (let i = 0; i <= m; i++) { mat1.push(Array(n + 1).fill(0)); mat2.push(Array(n + 1).fill(0)); }
  for (let j = 1; j <= n; j++) { mat1[1][j] = 1; for (let i = 2; i <= m; i++) mat2[i][j] = Infinity; }
  for (let l = 2; l <= m; l++) {
    let s1 = 0, s2 = 0, w = 0, v = 0;
    for (let k = 1; k <= l; k++) {
      const i3 = l - k + 1, val = data[i3 - 1]; s2 += val * val; s1 += val; w++; v = s2 - (s1 * s1) / w; const i4 = i3 - 1;
      if (i4 !== 0) for (let j = 2; j <= n; j++) if (mat2[l][j] >= v + mat2[i4][j - 1]) { mat1[l][j] = i3; mat2[l][j] = v + mat2[i4][j - 1]; }
    }
    mat1[l][1] = 1; mat2[l][1] = v;
  }
  const kc = Array(n + 1); kc[n] = data[m - 1]; kc[0] = data[0]; let k = m;
  for (let j = n; j >= 2; j--) { const id = mat1[k][j] - 2; kc[j - 1] = data[id]; k = mat1[k][j] - 1; }
  return kc;
};
App.RAMPAS = {
  casos: ['#fff5eb','#fdd0a2','#fd8d3c','#d94801','#7f2704','#4a1502'],
  indic: ['#f7fbff','#c6dbef','#6baed6','#2171b5','#08306b','#041a3a'],
  div: ['#2166ac','#92c5de','#f7f7f7','#f4a582','#b2182b'],
};
App.rampa = function (nome, k) { const r = App.RAMPAS[nome]; if (k <= 1) return [r[2]]; return Array.from({ length: k }, (_, i) => r[Math.round(i * (r.length - 2) / (k - 1))]); };
App.corPor = function (v, br, cores) { if (!br || !cores || br.length < 2) return '#d0d0d0'; if (v === null || v === undefined || !Number.isFinite(v)) return '#d0d0d0'; for (let i = 1; i < br.length; i++) if (v <= br[i] + 1e-12) return cores[i - 1]; return cores[cores.length - 1]; };

/* ---- mapa base reutilizável ---- */
App.criarMapa = function (div, opc = {}) {
  const m = L.map(div, { zoomSnap: 0.25, preferCanvas: false, attributionControl: true, ...opc });
  const base = {
    'OpenStreetMap (tons de cinza)': L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© colaboradores do OpenStreetMap', maxZoom: 19, crossOrigin: true, className: 'base-cinza' }),
    'OpenStreetMap (cores)': L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© colaboradores do OpenStreetMap', maxZoom: 19, crossOrigin: true }),
    'Sem mapa base': L.layerGroup(),
  };
  base['Sem mapa base'].addTo(m); // padrão sem mapa base: evita rótulos de bairros/outras unidades territoriais do OSM
  m._base = base; m._ctrlCamadas = L.control.layers(base, {}, { collapsed: true, position: 'topright' }).addTo(m);
  L.control.scale({ metric: true, imperial: false, position: 'bottomleft' }).addTo(m);
  const N = L.control({ position: 'topleft' }); N.onAdd = () => el('div', { class: 'norte', title: 'Norte' }, '<svg width="18" height="26" viewBox="0 0 18 26"><polygon points="9,0 17,22 9,17 1,22" fill="#1d2328"/></svg>N'); N.addTo(m);
  return m;
};
App.camadaRegioes = function (mapa, estilo, opc = {}) {
  const lyr = L.geoJSON(App.dados.regioes, {
    style: f => ({ ...estilo(f.properties), weight: f.properties.rp_id === App.estado.rp ? 3.2 : 1, color: f.properties.rp_id === App.estado.rp ? '#c8553d' : '#2b2b2b' }),
    onEachFeature: (f, l) => {
      if (opc.rotulos !== false) l.bindTooltip(f.properties.nome, { permanent: true, direction: 'center', className: 'rotulo-rp' });
      l.on('click', e => { App.selecionar(f.properties.rp_id); if (opc.popup) L.popup({ maxWidth: 340 }).setLatLng(e.latlng).setContent(opc.popup(f.properties)).openOn(mapa); });
      l.on('mouseover', () => l.setStyle({ weight: 2.6 })); l.on('mouseout', () => lyr.resetStyle(l));
    },
  }).addTo(mapa);
  lyr.restyle = () => { lyr.setStyle(f => ({ ...estilo(f.properties), weight: f.properties.rp_id === App.estado.rp ? 3.2 : 1, color: f.properties.rp_id === App.estado.rp ? '#c8553d' : '#2b2b2b' })); lyr.eachLayer(l => { if (l.feature.properties.rp_id === App.estado.rp) l.bringToFront(); }); };
  if (!mapa._ajustado) { mapa.fitBounds(lyr.getBounds(), { padding: [10, 10] }); mapa._ajustado = true; }
  return lyr;
};
App.controleLegenda = function (mapa, pos = 'bottomright') { const c = L.control({ position: pos }); c.onAdd = () => { c._div = el('div', { class: 'legenda' }); L.DomEvent.disableClickPropagation(c._div); return c._div; }; c.addTo(mapa); c.set = h => { c._div.innerHTML = h; }; return c; };
App.legendaClasses = function (titulo, br, cores, dec, unidade, metodo) {
  let h = `<h4>${esc(titulo)}</h4>`;
  for (let i = 1; i < br.length; i++) h += `<div><i style="background:${cores[i - 1]}"></i>${fmt(br[i - 1], dec)} – ${fmt(br[i], dec)}</div>`;
  h += `<div class="mini">${esc(unidade || '')}${metodo ? ' · ' + esc(metodo) : ''}</div>`; return h;
};
App.controleOpacidade = function (mapa, aoMudar, ini = 0.8) {
  const c = L.control({ position: 'topright' }); c.onAdd = () => { const d = el('div', { class: 'opac' }, `Transparência <input type="range" min="0" max="1" step="0.05" value="${ini}" aria-label="Opacidade da camada">`); L.DomEvent.disableClickPropagation(d); d.querySelector('input').addEventListener('input', e => aoMudar(+e.target.value)); return d; }; c.addTo(mapa); return c;
};

/* ---- gráficos e exportação ---- */
Chart.defaults.font.family = getComputedStyle(document.documentElement).getPropertyValue('--fonte');
Chart.defaults.font.size = 11; Chart.defaults.color = '#3b4650'; Chart.defaults.animation.duration = 450;
App.grafico = function (canvas, cfg) { if (canvas._chart) canvas._chart.destroy(); cfg.options = { responsive: true, maintainAspectRatio: false, ...(cfg.options || {}) }; canvas._chart = new Chart(canvas, cfg); return canvas._chart; };
App.baixar = function (nome, conteudo, tipo = 'text/csv;charset=utf-8') { const a = el('a'); a.href = typeof conteudo === 'string' && conteudo.startsWith('data:') ? conteudo : URL.createObjectURL(new Blob(['\ufeff' + conteudo], { type: tipo })); a.download = nome; document.body.append(a); a.click(); a.remove(); };
App.exportarCSV = function (nome, linhas) { if (!linhas.length) return; const cols = Object.keys(linhas[0]); const q = v => { const s = v === null || v === undefined ? '' : String(v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }; App.baixar(nome, [cols.join(';'), ...linhas.map(l => cols.map(c => q(l[c])).join(';'))].join('\n')); };
App.exportarGrafico = function (canvas, nome) { App.baixar(nome, canvas._chart.toBase64Image('image/png', 1)); };
App.exportarElemento = async function (no, nome) { const c = await html2canvas(no, { useCORS: true, backgroundColor: '#ffffff', scale: 2 }); App.baixar(nome, c.toDataURL('image/png')); };
App.botoes = function (defs) { const d = el('span', { class: 'acoes' }); defs.forEach(([rot, f, tit]) => { const b = el('button', { class: 'btn', type: 'button', title: tit || rot }, rot); b.addEventListener('click', f); d.append(b); }); return d; };
App.lightbox = function (html) { $('#lb-conteudo').innerHTML = html; $('#lightbox').hidden = false; };
document.addEventListener('click', e => { if (e.target.matches('.lb-fechar') || e.target.id === 'lightbox') $('#lightbox').hidden = true; });
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('#lightbox').hidden = true; });
App.alertas = (niveis = ['critico', 'atencao', 'info'], filtro) => (App.manifest.alertas || []).filter(a => niveis.includes(a.nivel) && (!filtro || filtro(a))).map(a => `<div class="alerta ${a.nivel}"><b>${esc(a.titulo)}</b>${esc(a.texto)}</div>`).join('');
App.fichaHTML = function (k) { const f = App.manifest.fichas[k]; if (!f) return '<p class="ausente">Ficha técnica não disponível.</p>'; const rot = { nome:'Nome da camada', descricao:'Descrição', ano:'Ano de referência', periodo:'Período analisado', unidade:'Unidade espacial', metodo:'Método', fonte:'Fonte dos dados', software:'Software de processamento', crs:'Sistema de referência', parametros:'Parâmetros técnicos', legenda:'Legenda', observacoes:'Observações metodológicas' }; return '<div class="ficha"><dl>' + Object.entries(rot).map(([c, r]) => `<dt>${r}</dt><dd>${esc(f[c] || '—')}</dd>`).join('') + '</dl></div>'; };
App.botaoFicha = k => ['Ficha técnica', () => App.lightbox(`<div style="max-width:820px;padding:8px 14px"><h3 style="color:#1f3a5f">Ficha técnica</h3>${App.fichaHTML(k)}</div>`), 'Ficha técnica da camada'];
App.opcoesIndicadores = function (sel, apenasMoran = true) {
  const grupos = {}; (App.dados.dicionario || []).filter(d => !apenasMoran || d.analisado_moran === 1).forEach(d => (grupos[d.tema] = grupos[d.tema] || []).push(d));
  sel.innerHTML = Object.entries(grupos).map(([t, l]) => `<optgroup label="${esc(t)}">` + l.map(d => `<option value="${d.variavel}">${d.variavel} – ${esc(d.descricao.replace(/^Domicílios Particulares Permanentes Ocupados, /, ''))}</option>`).join('') + '</optgroup>').join('');
};
App.descInd = v => { const d = App.dicionario[v]; return d ? `${v} – ${d.descricao}` : v; };
