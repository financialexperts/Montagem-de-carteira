(function (global) {
  "use strict";

  // A revelação, em tela cheia: a contagem, os ativos abrindo um por um com
  // quanto cada um rendeu, e os grupos andando na disputa a cada ativo que abre.
  // No fim, o grupo que venceu. O roteiro (backend/js/roteiro.js) diz o que passa
  // em cada momento, contado desde a hora da revelação: a sala inteira vê a mesma
  // coisa ao mesmo tempo, e quem recarrega a página no meio volta para o ponto
  // certo.
  //
  // Quem disputa é sempre o grupo, um contra o outro. Os ativos são só
  // apresentados: não têm posição.

  var C = global.Carteira;
  var P = global.Partida;
  var T = global.Roteiro;
  var F = global.Format;
  var I = global.Icons;
  var E = global.Efeitos;
  var Anel = global.Anel;
  var Pecas = global.Pecas;
  var esc = F.esc;

  var EXEMPLO = 1000;       // "R$ 1.000 viraram…", embaixo de cada rentabilidade

  var lugar = null;         // a seção da página
  var show = null;          // o que está passando agora
  var relogio = null;

  function q(s) { return lugar.querySelector(s); }
  function todos(s, fn) { Array.prototype.forEach.call(lugar.querySelectorAll(s), fn); }
  function ordinal(n) { return n + "º"; }
  function ehMeu(x) { return x.g === show.meu; }
  function voces(x) { return ehMeu(x) ? ' <span class="voces">vocês</span>' : ""; }

  // os lugares da lista, pela ordem dos números dos grupos: antes do fim, a
  // ordem não pode entregar o resultado
  function porNumero() {
    return show.lista.map(function (x, i) { return i; }).sort(function (a, b) { return show.lista[a].g - show.lista[b].g; });
  }

  function integrantes(x) {
    var g = show.grupos.filter(function (y) { return y.g === x.g; })[0];
    return g ? esc(Pecas.nomes(g.membros, 4)) : "";
  }

  // o número anda do valor antigo para o novo
  function contar(node, de, ate, dura) {
    cancelAnimationFrame(node._conta);
    if (E.reduzido || !dura || de === ate) { node.textContent = F.rent(ate); return; }
    var ini = performance.now();
    (function quadro(agora) {
      var p = Math.min(1, Math.max(0, (agora - ini) / dura));
      node.textContent = F.rent(p < 1 ? de + (ate - de) * (1 - Math.pow(1 - p, 3)) : ate);
      if (p < 1) node._conta = requestAnimationFrame(quadro);
    })(ini);
  }

  /* ============ a disputa dos grupos ============ */
  // Uma raia para cada grupo: o anel da carteira dele, que vai ganhando cor
  // conforme os ativos abrem, e a barra de quanto ele já rendeu. A escala
  // acompanha quem está na frente: quando um ativo dispara, as outras barras
  // encolhem na vista de todo mundo.
  function htmlDisputa() {
    return '<div class="disputa__topo"><h2 class="disputa__titulo">' + (show.grupos.length > 1 ? "A disputa dos grupos" : "Quanto o grupo rendeu") + '</h2><p class="disputa__aviso"></p></div>' +
      '<ol class="disputa__pista" style="--n:' + show.lista.length + '">' + porNumero().map(function (i, k) {
        var x = show.lista[i];
        return '<li class="raia' + (ehMeu(x) ? " is-meu" : "") + '" data-i="' + i + '" style="--i:' + k + '"><b class="raia__pos"></b>' +
          '<span class="raia__anel">' + I.svg("coroa") + Anel.medalha(x.itens, x.g) + "</span>" +
          '<div class="raia__meio"><p class="raia__nome"><span class="raia__grupo">' + x.nome + "</span>" + voces(x) + '</p><span class="raia__trilho"><i></i><em class="raia__mais"></em></span></div>' +
          '<b class="raia__v">' + F.rent(0) + "</b></li>";
      }).join("") + "</ol>";
  }

  // quem está na frente (mais de um, no empate). Ninguém, enquanto todos estão
  // no zero.
  function lideres(somas) {
    var maior = Math.max.apply(null, somas);
    return somas.every(function (s) { return s === 0; }) ? [] : somas.map(function (s, i) { return s === maior ? i : -1; }).filter(function (i) { return i >= 0; });
  }

  // dura = em quanto tempo os números andam (0 = já aparecem no lugar);
  // fim = acabaram os ativos: vale a classificação, com o desempate
  function correr(somas, dura, fim) {
    var valores = somas.map(C.emPct);
    var max = Math.max.apply(null, valores.concat(1));    // no começo, a pista inteira vale 1%
    var min = Math.min.apply(null, valores.concat(0));
    var faixa = max - min;
    var zero = -min / faixa * 100;
    var frente = fim ? null : lideres(somas);
    var ordem = porNumero().sort(function (a, b) { return fim ? a - b : somas[b] - somas[a]; });

    ordem.forEach(function (i, k) {
      var x = show.lista[i];
      var v = valores[i];
      var pos = fim ? x.pos : somas.filter(function (s) { return s > somas[i]; }).length + 1;
      var li = q('.raia[data-i="' + i + '"]');
      li.style.setProperty("--i", k);
      li.style.setProperty("--zero", zero);
      li.classList.toggle("is-lider", show.lista.length > 1 && (fim ? x.pos === 1 : frente.indexOf(i) >= 0));
      li.querySelector(".raia__pos").textContent = show.grupos.length > 1 && (fim || frente.length) ? ordinal(pos) : "";
      var tam = Math.abs(v) / faixa * 100;
      var barra = li.querySelector("i");
      barra.style.left = (v < 0 ? zero - tam : zero) + "%";
      barra.style.width = tam + "%";
      barra.classList.toggle("is-neg", v < 0);
      li.style.setProperty("--ponta", v < 0 ? zero : zero + tam);
      var antes = show.valores[i] || 0;
      show.valores[i] = v;
      contar(li.querySelector(".raia__v"), antes, v, dura);
      // o quanto este ativo somou (ou tirou)
      var mais = li.querySelector(".raia__mais");
      mais.className = "raia__mais";
      if (!dura || v === antes) return;
      mais.textContent = F.rent(v - antes);
      mais.classList.add(v > antes ? "is-alta" : "is-baixa");
      void mais.offsetWidth;
      mais.classList.add("is-on");
    });
  }

  // as fatias dos anéis (e os pontos do alto) dos ativos que já abriram
  function pintar(quantos) {
    var abertos = show.roteiro.ativos.slice(0, quantos);
    todos(".raia .fatia, .palco__pontos li", function (n) { n.classList.toggle("is-aberta", abertos.indexOf(n.getAttribute("data-ativo")) >= 0); });
  }

  // "O Grupo 3 passou na frente!"
  function avisar(antes, agora) {
    var a = lideres(antes), b = lideres(agora);
    var novo = show.lista.length > 1 && b.length === 1 && !(a.length === 1 && a[0] === b[0]) ? show.lista[b[0]] : null;
    var p = q(".disputa__aviso");
    p.classList.toggle("is-on", !!novo);
    if (novo) p.textContent = (ehMeu(novo) ? "Vocês " + (a.length ? "passaram" : "saíram") : "O " + novo.nome + (a.length ? " passou" : " saiu")) + " na frente!";
  }

  /* ============ o ativo ============ */
  function htmlFicha(c) {
    var a = C.ativo(c.ativo);
    var cat = C.categoria(a.cat);
    // "Criptomoeda" embaixo de "Criptomoedas" não diz nada de novo
    var sub = cat.nome.indexOf(a.sub) === 0 ? "" : '<p class="ficha__sub">' + a.sub + "</p>";
    return (c.ultimo ? '<p class="cena__ultimo">E, por último…</p>' : "") +
      '<div class="ficha" data-ativo="' + a.id + '"><div class="ficha__in">' +
        '<div class="ficha__lado ficha__frente"><span class="ficha__icone">' + I.svg(cat.icone) + '</span><p class="ficha__cat">' + cat.nome + '</p><p class="ficha__nome">' + a.nome + "</p>" + sub + "</div>" +
        '<div class="ficha__lado ficha__verso ' + (a.rent < 0 ? "is-baixa" : "is-alta") + '" aria-hidden="true"><p class="ficha__nome">' + a.nome + '</p><p class="ficha__rent">' + F.rent(0) + '</p><p class="ficha__frase">' +
          F.moneyInt(EXEMPLO) + " viraram <strong>" + F.moneyInt(EXEMPLO * (1 + a.rent / 100)) + "</strong></p></div>" +
      '</div></div><p class="donos">' + htmlDonos(c) + "</p>";
  }

  function htmlDonos(c) {
    if (c.donos.length) {
      return '<span class="donos__txt">Quem tem</span>' + c.donos.map(function (d) { return { g: show.lista[d.i].g, pct: d.pct }; })
        .sort(function (a, b) { return a.g - b.g; })
        .map(function (d) { return '<span class="dono">' + Pecas.selo(d.g) + "<b>" + d.pct + "%</b></span>"; }).join("");
    }
    // cada grupo disputa com a melhor das 2 carteiras: o ativo pode estar na outra
    var naOutra = show.grupos.some(function (g) {
      return C.CARTEIRAS.some(function (k) { return (g.vale[k.id] || []).some(function (it) { return it.id === c.ativo; }); });
    });
    return '<span class="donos__txt">' + (naOutra ? "Nenhum grupo tem na melhor carteira" : "Nenhum grupo escolheu") + "</span>";
  }

  /* ============ quem venceu ============ */
  function htmlCampeao(c) {
    var estes = c.quem.map(function (i) { return show.lista[i]; });
    var um = estes.length === 1 ? estes[0] : null;
    var nosso = estes.some(ehMeu);
    // com um grupo só não tem de quem ganhar: a cena diz quanto ele rendeu
    var so = show.grupos.length === 1;
    var frase = so ? (nosso ? "Vocês renderam" : "O " + um.nome + " rendeu")
      : !um ? "Empate no 1º lugar!" : nosso ? "Vocês venceram!" : "O " + um.nome + " venceu!";
    return (so ? "" : '<p class="cena__coroa">' + I.svg("coroa") + "</p>") + '<p class="cena__frase">' + frase + "</p>" +
      '<div class="premiados" data-n="' + estes.length + '">' + estes.map(function (x) {
        // sozinho no 1º lugar, a frase já disse qual é
        return '<div class="premiado">' + Anel.medalha(x.itens, x.g) + (um && !nosso ? "" : '<p class="premiado__nome">' + x.nome + voces(x) + "</p>") + "</div>";
      }).join("") + "</div>" + (um ? '<p class="cena__gente">' + integrantes(um) + "</p>" : "") +
      '<p class="cena__v">' + F.rent(C.emPct(estes[0].pontos)) + "</p>" +
      (um && um.desempate ? '<p class="cena__sub">Empatou com outro grupo, e a outra carteira decidiu</p>' : "");
  }

  /* ============ o andamento ============ */
  function som(nome) { if (show.comSom) E.tocar(nome); }

  function cena(i) {
    var c = show.roteiro.cenas[i];
    var antes = show.roteiro.cenas[i - 1];
    // quem voltou para a página no meio cai direto na cena de agora, sem os sons
    // e os movimentos do que perdeu
    var seguida = i === show.cena + 1;
    show.cena = i;
    var palco = q(".palco");
    palco.setAttribute("data-cena", c.tipo);
    palco.classList.toggle("is-ultimo", !!c.ultimo);

    if (c.tipo === "contagem") {
      q(".cena").innerHTML = '<p class="cena__frase">Os mercados vão abrir em</p><p class="contagem__n"></p><div class="contagem__grupos">' + porNumero().map(function (k) {
        return Anel.medalha([], show.lista[k].g);
      }).join('<span class="contagem__x">×</span>') + "</div>";
      q(".palco__fala").textContent = "Os mercados vão abrir";
      return;
    }

    if (c.tipo === "fechado") {
      q(".cena").innerHTML = htmlFicha(c);
      pintar(c.n - 1);
      correr(c.somas, 0, false);
      if (!seguida) return;
      if (!c.ultimo) { som("carta"); return; }
      som("tambor");
      E.vibrar([60, 240, 60, 200, 60, 160, 60, 120, 60, 80, 60, 60, 60, 40, 200]);
      return;
    }

    if (c.tipo === "aberto") {
      var ficha = q(".ficha");
      if (!ficha || ficha.getAttribute("data-ativo") !== c.ativo) {
        q(".cena").innerHTML = htmlFicha(c);
        correr(antes.somas, 0, false);
      }
      var a = C.ativo(c.ativo);
      q(".ficha").classList.add("is-aberta");
      q(".ficha__frente").setAttribute("aria-hidden", "true");
      q(".ficha__verso").removeAttribute("aria-hidden");
      contar(q(".ficha__rent"), 0, a.rent, c.ultimo ? 1900 : 620);
      q(".palco__fala").textContent = a.nome + ": " + F.rent(a.rent);
      pintar(c.n);
      correr(c.somas, c.ultimo ? 1900 : 800, c.ultimo);
      avisar(antes.somas, c.somas);
      if (!seguida) return;
      if (c.ultimo) {
        som(a.rent < 0 ? "desce" : "explode");
        E.vibrar([200, 60, 200, 60, 400]);
        E.faiscas(q(".ficha"));
        setTimeout(function () { if (show) E.faiscas(q(".ficha")); }, 260);
      } else {
        som(a.rent < 0 ? "desce" : "sobe");
        if (c.donos.some(function (d) { return ehMeu(show.lista[d.i]); })) E.vibrar(25);
      }
      return;
    }

    q(".cena").innerHTML = htmlCampeao(c);
    q(".palco__fala").textContent = q(".cena__frase").textContent + " " + q(".cena__v").textContent;
    pintar(show.roteiro.ativos.length);
    correr(c.somas, 0, true);
    q(".disputa__aviso").classList.remove("is-on");
    if (!seguida) return;
    som("vitoria");
    E.vibrar([80, 60, 80, 60, 300]);
    E.faiscas(q(".premiados"));
    E.confete();
  }

  function desenhar() {
    lugar.innerHTML = '<div class="palco" data-cena="contagem" tabindex="-1"><div class="palco__topo"><ol class="palco__pontos" aria-hidden="true">' +
        show.roteiro.ativos.map(function (id) { return '<li data-ativo="' + id + '"></li>'; }).join("") + "</ol>" +
        '<div class="palco__botoes">' + (show.comSom ? Pecas.som() : "") + (show.pular ? '<button class="btn btn--sm palco__pular" type="button" data-palco="pular">Pular</button>' : "") + "</div></div>" +
      '<div class="cena"></div><div class="disputa">' + htmlDisputa() + "</div>" +
      '<p class="sr-only palco__fala" aria-live="polite"></p></div>';
    show.valores = [];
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
    if (show.roteiro.cenas[i].tipo === "contagem") contagem(t);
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
  // chamado de novo a cada novidade: só recomeça se for outra revelação, e refaz
  // a disputa se a carteira de alguém chegou atrasada.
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
