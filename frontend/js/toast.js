(function (global) {
  "use strict";

  // O aviso do pé da tela, como na Teoria das caixas: o que ainda não dá para
  // fazer ("A Carteira 1 já tem 5 ativos…") e as novidades da partida ("O
  // Grupo 2 enviou as carteiras!"). Some sozinho depois de alguns segundos, ou
  // no "fechar".
  var TEMPO = 6000;
  var timer = null;

  function el(id) { return document.getElementById(id); }

  function hide() {
    clearTimeout(timer);
    el("toast").hidden = true;
  }

  // opts.g = o grupo da novidade: o aviso fica com o selo e a cor dele, no
  // lugar do sinal de atenção. opts.bom = uma boa notícia (com o check verde)
  function show(msg, opts) {
    var o = opts || {};
    var toast = el("toast");
    // esconde e mostra de novo pra a animação de entrada repetir quando um
    // aviso chega com outro ainda na tela
    toast.hidden = true;
    void toast.offsetWidth;
    toast.classList.toggle("toast--grupo", !!o.g);
    toast.classList.toggle("toast--bom", !!o.bom);
    if (o.g) toast.setAttribute("data-g", o.g); else toast.removeAttribute("data-g");
    el("toast-text").textContent = msg;
    toast.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(hide, o.g || o.bom ? 4200 : TEMPO);
  }

  function mount() {
    el("toast-close").addEventListener("click", hide);
  }

  global.Toast = {
    mount: mount,
    show: show,
    hide: hide
  };
})(window);
