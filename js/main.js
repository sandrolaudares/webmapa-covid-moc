'use strict';
(async () => {
  try { await App.iniciar(); } catch (e) { document.querySelector('#conteudo').innerHTML = `<div class="alerta critico"><b>Falha ao carregar os dados</b>${e.message}. Abra a aplicação por um servidor HTTP (ver README).</div>`; return; }
  const iniciados = {};
  const ir = mod => {
    if (!document.getElementById(mod)) mod = 'm1';
    document.querySelectorAll('.modulo').forEach(s => s.classList.toggle('ativo', s.id === mod));
    document.querySelectorAll('.menu button').forEach(b => b.classList.toggle('ativo', b.dataset.mod === mod));
    App.estado.mod = mod; App.salvarEstado();
    const M = App.modulos[mod];
    if (M && !iniciados[mod]) { iniciados[mod] = true; try { M.iniciar(document.getElementById(mod)); } catch (e) { console.error(e); document.getElementById(mod).innerHTML += `<div class="alerta critico"><b>Erro no módulo</b>${esc(e.message)}</div>`; } }
    if (M && M.mostrar) setTimeout(() => M.mostrar(), 30);
  };
  document.querySelectorAll('.menu button').forEach(b => b.addEventListener('click', () => ir(b.dataset.mod)));
  window.addEventListener('hashchange', () => { const h = new URLSearchParams(location.hash.slice(1)); if (h.get('mod') && h.get('mod') !== App.estado.mod) ir(h.get('mod')); if (h.has('rp') && +h.get('rp') !== App.estado.rp) App.selecionar(+h.get('rp')); });
  ir(App.estado.mod);
  window.__pronto = true;
})();
