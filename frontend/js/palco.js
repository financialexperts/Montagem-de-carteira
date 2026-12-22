(function (global) {
  "use strict";

  // A revelação, em tela cheia: a contagem e o ranking dos grupos saindo do
  // último lugar até a final entre os 2 melhores. O roteiro
  // (backend/js/roteiro.js) diz o que passa em cada momento, contado desde a
  // hora da revelação: a sala inteira vê a mesma coisa ao mesmo tempo, e quem
  // recarrega a página no meio volta para o ponto certo.

  var C = global.Carteira;
  var P = global.Partida;
  var T = global.Roteiro;
  var F = global.Format;
  var I = global.Icons;
  var E = global.Efeitos;
  var Anel = global.Anel;
  var Pecas = global.Pecas;
  var esc = F.esc;

  var lugar = null;         // a seção da página
  var show = null;          // o que está passando agora
  var relogio = null;

  function q(s) { return lugar.querySelector(s); }
  function ordinal(n) { return n + "º"; }
  function rent(x) { return F.rent(C.emPct(x.pontos)); }
  function quem(ids) { return ids.map(function (i) { return show.lista[i]; }); }
  function ehMeu(x) { return !x.sozinho && x.g === show.meu; }

  // antes de aparecer no ranking, sempre na ordem dos números: a ordem não pode
  // entregar o resultado
  function porNumero(ids) { return quem(ids).slice().sort(function (a, b) { return a.numero - b.numero; }); }

  function integrantes(x) {
    if (x.sozinho) return "";
    var g = show.grupos.filter(function (y) { return y.g === x.g; })[0];
    return g ? Pecas.nomes(g.membros, 4) : "";
  }

  // o número anda de zero até o valor
  function contar(node, ate, dura) {
    if (E.reduzido || !dura) { node.textContent = F.rent(ate); return; }
    var ini = performance.now();
    (function quadro(agora) {
      if (!node.isConnected) return;
      var p = Math.min(1, Math.max(0, (agora - ini) / dura));
      node.textContent = F.rent(p < 1 ? ate * (1 - Math.pow(1 - p, 3)) : ate);
      if (p < 1) requestAnimationFrame(quadro);
    })(ini);
  }

  /* ============ o placar ============ */
  // Os lugares já estão lá desde o começo, vazios, e vão sendo preenchidos.
  function htmlPlacar() {
    return '<h2 class="placar__titulo">' + (show.lista[0].sozinho ? "As carteiras do Grupo " + show.lista[0].g : "Ranking dos grupos") + "</h2>" +
      '<ol class="placar__lista">' + show.lista.map(function (x, i) {
        return '<li class="vaga" data-lugar="' + i + '"><b class="vaga__pos">' + ordinal(i + 1) + '</b><span class="vaga__quem"></span></li>';
      }).join("") + "</ol>";
  }

  function preencher(ids, animar) {
    ids.forEach(function (i) {
      var x = show.lista[i];
      var li = q('.vaga[data-lugar="' + i + '"]');
      if (li.classList.contains("is-feita")) return;
      li.className = "vaga is-feita" + (x.pos === 1 ? " vaga--1" : "") + (ehMeu(x) ? " is-meu" : "") + (animar ? " is-nova" : "");
      li.querySelector(".vaga__pos").textContent = ordinal(x.pos);
      li.querySelector(".vaga__quem").innerHTML = Pecas.selo(x.numero) + "<span>" + x.nome + "</span><b>" + rent(x) + "</b>";
    });
  }

  /* ============ as cenas ============ */
  // enquanto não aparece, o grupo é só o número: o anel fica sem cor
  function htmlMisterio(ids, entre) {
    return porNumero(ids).map(function (x) {
      return '<span class="misterio" data-numero="' + x.numero + '">' + Anel.medalha([], x.numero) + "<small>" + x.nome + "</small></span>";
    }).join(entre || "");
  }

  // o grupo daquele lugar, com a carteira e a rentabilidade dele. No empate são
  // dois ou mais, e a rentabilidade é a mesma. (semNome = a frase já disse qual é)
  function htmlPremiados(ids, semNome) {
    var estes = quem(ids);
    var um = estes.length === 1 ? estes[0] : null;
    return '<div class="premiados" data-n="' + estes.length + '">' + estes.map(function (x) {
      return '<div class="premiado">' + Anel.medalha(x.itens, x.numero) + (semNome ? ""
        : '<p class="premiado__nome">' + x.nome + (ehMeu(x) ? ' <span class="voces">vocês</span>' : "") + "</p>") + "</div>";
    }).join("") + "</div>" + (um && integrantes(um) ? '<p class="cena__gente">' + esc(integrantes(um)) + "</p>" : "") +
      '<p class="cena__v" data-ate="' + C.emPct(estes[0].pontos) + '">' + F.rent(0) + "</p>" +
      (um && !um.sozinho ? '<p class="cena__sub">com a ' + C.carteira(um.carteira).nome + (um.desempate && um.pos === 1 ? ", e a outra carteira desempatou" : "") + "</p>" : "");
  }

  function htmlCena(c) {
    var estes = c.quem ? quem(c.quem) : [];
    var nosso = estes.some(ehMeu);
    if (c.tipo === "contagem") {
      return '<p class="cena__frase">O resultado sai em</p><p class="contagem__n"></p><div class="roda">' + htmlMisterio(show.lista.map(function (x, i) { return i; })) + "</div>";
    }
    if (c.tipo === "suspense") {
      return '<p class="cena__frase">Em ' + ordinal(c.pos) + ' lugar…</p><div class="roda">' + htmlMisterio(c.restam) + "</div>";
    }
    if (c.tipo === "lugar") {
      return '<p class="cena__frase">' + (nosso ? (estes.length > 1 ? "Vocês empataram em " : "Vocês ficaram em ") : estes.length > 1 ? "Empate em " : "") + ordinal(c.pos) + " lugar</p>" + htmlPremiados(c.quem);
    }
    var so = estes[0].sozinho;
    if (c.tipo === "final") {
      var um = c.restam.length === 1;
      return '<p class="cena__frase">' + (um ? "A carteira do Grupo " + estes[0].g + " rendeu…" : so ? "Qual das 2 carteiras rendeu mais?" : "A final!") + "</p>" +
        '<div class="roda roda--final" data-n="' + c.restam.length + '">' + htmlMisterio(c.restam, c.restam.length > 3 ? "" : '<span class="roda__x">×</span>') + "</div>" +
        (so ? "" : '<p class="cena__sub">Qual grupo montou a carteira que mais rendeu?</p>');
    }
    var frase = so ? (estes.length > 1 ? "As 2 carteiras empataram!" : show.lista.length > 1 ? "A " + estes[0].nome + " rendeu mais!" : "A " + estes[0].nome + " rendeu")
      : estes.length > 1 ? "Empate no 1º lugar!" : nosso ? "Vocês venceram!" : "O " + estes[0].nome + " venceu!";
    return '<p class="cena__coroa">' + I.svg("coroa") + '</p><p class="cena__frase">' + frase + "</p>" + htmlPremiados(c.quem, estes.length === 1 && !nosso);
  }

  function falaDe(c) {
    if (c.tipo === "contagem" || c.tipo === "suspense" || c.tipo === "final") return q(".cena__frase").textContent;
    return ordinal(c.pos) + " lugar: " + quem(c.quem).map(function (x) { return x.nome + ", " + rent(x); }).join("; ");
  }

  function som(nome) { if (show.comSom) E.tocar(nome); }

  function cena(i) {
    var c = show.roteiro.cenas[i];
    // quem voltou para a página no meio cai direto na cena de agora, sem os
    // sons e os movimentos do que perdeu
    var seguida = i === show.cena + 1;
    show.cena = i;
    show.batida = -1;
    var palco = q(".palco");
    palco.setAttribute("data-cena", c.tipo);
    q(".cena").innerHTML = htmlCena(c);

    // o placar, até aqui
    show.roteiro.cenas.slice(0, i + 1).forEach(function (x) {
      if (x.tipo === "lugar") preencher(x.quem, seguida && x === c);
      if (x.tipo === "campeao") preencher(x.vice.concat(x.quem), seguida);
    });
    q(".palco__fala").textContent = falaDe(c);

    var ultimo = c.tipo === "campeao";
    Array.prototype.forEach.call(lugar.querySelectorAll("[data-ate]"), function (n) {
      contar(n, Number(n.getAttribute("data-ate")), seguida ? (ultimo ? 1900 : 1000) : 0);
    });
    if (!seguida) return;
    if (c.tipo === "lugar") {
      som("sobe");
      E.vibrar(quem(c.quem).some(ehMeu) ? [60, 60, 120] : 25);
    } else if (c.tipo === "final") {
      som("tambor");
      E.vibrar([40, 560, 40, 500, 40, 440, 40, 380, 40, 320, 40, 260, 40, 220, 40, 180, 40, 150, 40, 120, 40, 100, 40, 80, 40, 60, 250]);
    } else if (ultimo) {
      som("explode");
      E.vibrar([200, 60, 200, 60, 400]);
      E.faiscas(q(".premiados"));
      E.confete();
      setTimeout(function () { if (show) E.faiscas(q(".premiados")); }, 280);
    }
  }

  /* ============ a luz que passa pelos grupos ============ */
  // No suspense ela vai ficando mais lenta e para em quem vai aparecer. Na final
  // é o contrário: vai cada vez mais rápido, e não para em ninguém.
  function luz(c, t) {
    if (E.reduzido) return;
    var nos = lugar.querySelectorAll(".misterio");
    if (nos.length < 2) return;
    var p = Math.min(0.9999, Math.max(0, (t - c.ini) / (c.fim - c.ini)));
    var voltas = c.tipo === "final" ? 9 * nos.length : 4 * nos.length + 2;
    var batida = Math.floor(voltas * (c.tipo === "final" ? p * p : 1 - (1 - p) * (1 - p)));
    if (batida === show.batida) return;
    show.batida = batida;
    var alvos = c.tipo === "final" ? [] : quem(c.quem).map(function (x) { return x.numero; });
    var alvo = 0;
    Array.prototype.forEach.call(nos, function (n, i) { if (alvos.indexOf(Number(n.getAttribute("data-numero"))) >= 0) alvo = i; });
    var aceso = ((alvo - (voltas - 1 - batida)) % nos.length + nos.length) % nos.length;
    var parou = c.tipo !== "final" && batida === voltas - 1;
    Array.prototype.forEach.call(nos, function (n, i) {
      n.classList.toggle("is-on", parou ? alvos.indexOf(Number(n.getAttribute("data-numero"))) >= 0 : i === aceso);
    });
    if (c.tipo === "suspense") som("luz");
  }

  /* ============ o andamento ============ */
  function desenhar() {
    lugar.innerHTML = '<div class="palco" data-cena="contagem" data-n="' + show.lista.length + '" tabindex="-1">' +
      '<div class="palco__botoes">' + (show.comSom ? Pecas.som() : "") + (show.pular ? '<button class="btn btn--sm palco__pular" type="button" data-palco="pular">Pular</button>' : "") + "</div>" +
      '<div class="cena"></div><div class="placar">' + htmlPlacar() + "</div>" +
      '<p class="sr-only palco__fala" aria-live="polite"></p></div>';
    show.cena = -1;
    show.segundo = 0;
  }

  function contagem(t) {
    var falta = Math.min(Math.ceil(T.TEMPO.contagem / 1000), Math.ceil((T.TEMPO.contagem - t) / 1000));
    if (falta === show.segundo) return;
    show.segundo = falta;
    var n = q(".contagem__n");
    n.textContent = falta;
    n.classList.remove("is-bate");
    void n.offsetWidth;
    n.classList.add("is-bate");
    som("tique");
    E.vibrar(20);
  }

  function andar() {
    var t = global.Rede.agora() - show.inicio;
    var i = T.cenaEm(show.roteiro, t);
    if (i < 0) { fim(); return; }
    if (i !== show.cena) cena(i);
    var c = show.roteiro.cenas[i];
    if (c.tipo === "contagem") contagem(t);
    else if (c.tipo === "suspense" || c.tipo === "final") luz(c, t);
  }

  function parar() {
    clearInterval(relogio);
    relogio = null;
    show = null;
    document.documentElement.classList.remove("com-palco");
    if (lugar) lugar.innerHTML = "";
  }

  function fim() {
    var fn = show && show.aoFim;
    parar();
    if (fn) fn();
  }

  // op: { grupos: os da partida, meu: o número do meu (ou 0), inicio: a hora em
  // que começou, comSom, pular (tem o botão Pular), aoPular, aoFim }. Pode ser
  // chamado de novo a cada novidade: só recomeça se for outra revelação, e
  // refaz o placar se a carteira de alguém chegou atrasada.
  function mostrar(op) {
    var lista = P.classificacao(op.grupos);
    var chave = JSON.stringify(lista);
    if (show && show.inicio === op.inicio && show.chave === chave) return;
    var mesma = show && show.inicio === op.inicio;
    show = {
      lista: lista, grupos: op.grupos, meu: op.meu, chave: chave, inicio: op.inicio, comSom: op.comSom, pular: op.pular, aoPular: op.aoPular, aoFim: op.aoFim,
      roteiro: T.montar(lista)
    };
    document.documentElement.classList.add("com-palco");
    desenhar();
    if (!mesma) q(".palco").focus({ preventScroll: true });
    clearInterval(relogio);
    relogio = setInterval(andar, 60);
    andar();
  }

  function montar(section) {
    lugar = section;
    lugar.addEventListener("click", function (e) {
      if (!e.target.closest('[data-palco="pular"]')) return;
      show.aoPular();
      fim();
    });
  }

  global.Palco = {
    montar: montar,
    mostrar: mostrar,
    parar: function () { if (show) parar(); },
    // quanto dura, pra o app.js saber se a revelação ainda está passando
    dura: function (grupos) { return T.montar(P.classificacao(grupos)).dura; }
  };
})(window);
