(function (global) {
  "use strict";

  // A revelação, em tela cheia: a contagem, os ativos abrindo um por um e a
  // corrida das carteiras somando a cada um. O roteiro (backend/js/roteiro.js)
  // diz o que passa em cada momento, contado desde a hora da revelação: a sala
  // inteira vê a mesma coisa ao mesmo tempo, e quem recarrega a página no meio
  // volta para o ponto certo.

  var C = global.Carteira;
  var T = global.Roteiro;
  var F = global.Format;
  var I = global.Icons;
  var E = global.Efeitos;
  var Pecas = global.Pecas;

  var EXEMPLO = 1000;       // "R$ 1.000 viraram…", embaixo de cada rentabilidade

  var lugar = null;         // a seção da página
  var show = null;          // o que está passando agora
  var relogio = null;

  function q(s) { return lugar.querySelector(s); }

  /* ============ a corrida ============ */
  // Uma raia por grupo, com uma barra para cada carteira. A escala acompanha a
  // maior soma: por isso, quando um ativo dispara, as outras barras encolhem
  // na frente de todo mundo.
  function htmlCorrida(disputa) {
    var sozinho = disputa.some(function (x) { return !x.g; });
    var ref = C.ativo(C.REFERENCIA);
    return '<h2 class="corrida__titulo">' + (sozinho ? "A corrida contra o " + ref.nome : "A corrida dos grupos") + "</h2>" +
      '<ol class="corrida__pista" style="--n:' + disputa.length + '">' + disputa.map(function (x, i) {
        return '<li class="raia" data-g="' + x.g + '" style="--i:' + i + '"><span class="raia__selo">' + I.svg("coroa") + Pecas.selo(x.g) + "</span>" +
          C.CARTEIRAS.map(function (c) {
            if (!x.g && !x[c.id]) return "";
            var nome = x.g ? c.nome.replace(/^Carteira /, "<span>Carteira </span>") : "<span>" + ref.curto + "</span>";
            return '<div class="trilho" data-c="' + c.id + '"><span class="trilho__n">' + nome + '</span><span class="trilho__pista"><i></i><em class="trilho__mais"></em></span>' +
              '<b class="trilho__v">' + (x[c.id] ? F.rent(0) : "incompleta") + "</b></div>";
          }).join("") + "</li>";
      }).join("") + "</ol>";
  }

  function ordenar(somas) {
    function nota(v) { return v === null ? -Infinity : v; }
    return show.disputa.map(function (x) {
      var s = somas[x.g];
      var a = nota(s.c1), b = nota(s.c2);
      return { g: x.g, s: s, melhor: Math.max(a, b), outra: Math.min(a, b), vale: a >= b ? "c1" : "c2" };
    }).sort(function (x, y) { return y.melhor - x.melhor || (y.outra === x.outra ? 0 : y.outra - x.outra) || x.g - y.g; });
  }

  // o número anda do valor antigo para o novo
  function contar(node, de, ate, dura) {
    cancelAnimationFrame(node._conta);
    if (E.reduzido || de === ate || !dura) { node.textContent = F.rent(ate); return; }
    var ini = performance.now();
    (function quadro(agora) {
      var p = Math.min(1, Math.max(0, (agora - ini) / dura));
      var v = de + (ate - de) * (1 - Math.pow(1 - p, 3));
      node.textContent = F.rent(p < 1 ? v : ate);
      if (p < 1) node._conta = requestAnimationFrame(quadro);
    })(ini);
  }

  function correr(somas, comDelta, dura) {
    var ordem = ordenar(somas);
    var max = 1, min = 0;      // em %; no começo, a pista inteira vale 1%
    ordem.forEach(function (x) {
      C.CARTEIRAS.forEach(function (c) {
        if (x.s[c.id] === null) return;
        max = Math.max(max, C.emPct(x.s[c.id]));
        min = Math.min(min, C.emPct(x.s[c.id]));
      });
    });
    var faixa = max - min;
    var zero = -min / faixa * 100;
    var mexeu = ordem.some(function (x) { return x.melhor !== 0; });

    ordem.forEach(function (x, i) {
      var li = q('.raia[data-g="' + x.g + '"]');
      li.style.setProperty("--i", i);
      li.classList.toggle("is-lider", show.disputa.length > 1 && mexeu && x.melhor === ordem[0].melhor);
      C.CARTEIRAS.forEach(function (c) {
        var trilho = li.querySelector('[data-c="' + c.id + '"]');
        if (!trilho) return;
        var pts = x.s[c.id];
        trilho.classList.toggle("is-fora", pts === null);
        trilho.classList.toggle("is-vale", x.vale === c.id);
        if (pts === null) return;
        var v = C.emPct(pts);
        var tam = Math.abs(v) / faixa * 100;
        var barra = trilho.querySelector("i");
        trilho.style.setProperty("--zero", zero);
        trilho.style.setProperty("--ponta", v < 0 ? zero : zero + tam);
        barra.style.left = (v < 0 ? zero - tam : zero) + "%";
        barra.style.width = tam + "%";
        barra.classList.toggle("is-neg", v < 0);
        var antes = show.valores[x.g + c.id] || 0;
        show.valores[x.g + c.id] = v;
        contar(trilho.querySelector(".trilho__v"), antes, v, comDelta ? dura : 0);
        // o quanto este ativo somou (ou tirou)
        var mais = trilho.querySelector(".trilho__mais");
        if (comDelta && v !== antes) {
          mais.textContent = F.rent(v - antes);
          mais.className = "trilho__mais " + (v > antes ? "is-alta" : "is-baixa");
          void mais.offsetWidth;
          mais.classList.add("is-on");
        } else {
          mais.className = "trilho__mais";
        }
      });
    });
  }

  /* ============ a ficha do ativo ============ */
  function novaFicha(c) {
    var a = C.ativo(c.ativo);
    var cat = C.categoria(a.cat);
    var sobe = a.rent >= 0;
    // "Criptomoeda" embaixo de "Criptomoedas" não diz nada de novo
    var sub = cat.nome.indexOf(a.sub) === 0 ? "" : '<p class="ficha__sub">' + a.sub + "</p>";
    var box = q(".palco__ficha");
    box.innerHTML = '<div class="ficha" data-id="' + a.id + '"><div class="ficha__in">' +
      '<div class="ficha__lado ficha__frente"><span class="ficha__icone">' + I.svg(cat.icone) + '</span><p class="ficha__cat">' + cat.nome +
        '</p><p class="ficha__nome">' + a.nome + "</p>" + sub + "</div>" +
      '<div class="ficha__lado ficha__verso ' + (sobe ? "is-alta" : "is-baixa") + '" aria-hidden="true"><p class="ficha__nome">' + a.nome +
        '</p><p class="ficha__rent">' + F.rent(0) + '</p><p class="ficha__frase">' + F.moneyInt(EXEMPLO) + " viraram <strong>" + F.moneyInt(EXEMPLO * (1 + a.rent / 100)) + "</strong></p></div>" +
      "</div></div>";
    q(".palco__donos").innerHTML = c.donos.length
      ? '<span class="donos__txt">Quem tem</span>' + c.donos.map(function (d) {
          return '<span class="dono" data-g="' + d.g + '">' + Pecas.selo(d.g, "selo--sm") + "<b>" + d.pct + "%</b></span>";
        }).join("")
      : '<span class="donos__txt">Nenhum grupo escolheu</span>';
  }

  function abrirFicha(c, dura) {
    var a = C.ativo(c.ativo);
    var f = q(".ficha");
    f.classList.add("is-aberta");
    q(".ficha__frente").setAttribute("aria-hidden", "true");
    q(".ficha__verso").removeAttribute("aria-hidden");
    contar(q(".ficha__rent"), 0, a.rent, dura);
    q(".palco__fala").textContent = a.nome + ": " + F.rent(a.rent);
  }

  /* ============ o andamento ============ */
  function desenhar() {
    lugar.innerHTML = '<div class="palco" data-cena="contagem" tabindex="-1">' +
      '<div class="palco__topo"><p class="palco__passo"></p><ol class="palco__pontos" aria-hidden="true">' +
        new Array(show.roteiro.total + 1).join("<li></li>") + "</ol>" +
        '<div class="palco__botoes">' + (show.comSom ? Pecas.som() : "") + (show.pular ? '<button class="btn btn--sm palco__pular" type="button" data-palco="pular">Pular</button>' : "") + "</div></div>" +
      '<div class="contagem"><p class="contagem__txt">Os mercados vão abrir em</p><p class="contagem__n"></p>' +
        '<div class="contagem__grupos">' + show.disputa.map(function (x) { return Pecas.selo(x.g, "selo--lg"); }).join(show.disputa.length > 1 ? '<span class="contagem__x">×</span>' : "") + "</div></div>" +
      '<div class="palco__centro"><p class="palco__final">E, por último…</p><div class="palco__ficha"></div><div class="palco__donos"></div></div>' +
      '<div class="corrida">' + htmlCorrida(show.disputa) + "</div>" +
      '<p class="sr-only palco__fala" aria-live="polite"></p></div>';
    show.valores = {};
    show.cena = -1;
    show.segundo = 0;
  }

  function som(nome) { if (show.comSom) E.tocar(nome); }

  function cena(i) {
    var c = show.roteiro.cenas[i];
    var antes = show.roteiro.cenas[i - 1];
    // quem voltou para a página no meio cai direto na cena de agora, sem os
    // sons e os movimentos do que perdeu
    var seguida = i === show.cena + 1;
    show.cena = i;
    var palco = q(".palco");
    palco.setAttribute("data-cena", c.tipo);
    palco.classList.toggle("is-final", !!c.ultimo);
    if (c.tipo === "contagem") return;

    q(".palco__passo").innerHTML = "Ativo <b>" + c.n + "</b> de " + show.roteiro.total;
    Array.prototype.forEach.call(q(".palco__pontos").children, function (li, k) {
      li.className = k < c.n - 1 || (k === c.n - 1 && c.tipo === "aberto") ? "is-feito" : k === c.n - 1 ? "is-agora" : "";
    });

    if (c.tipo === "fechado") {
      novaFicha(c);
      correr(c.somas, false);
      if (!seguida) return;
      if (c.ultimo) { som("tambor"); E.vibrar([60, 240, 60, 200, 60, 160, 60, 120, 60, 80, 60, 60, 60, 40, 200]); }
      else som("carta");
      return;
    }

    var ficha = q(".ficha");
    if (!ficha || ficha.getAttribute("data-id") !== c.ativo) { novaFicha(c); correr(antes.somas, false); }
    abrirFicha(c, c.ultimo ? 1900 : 520);
    correr(c.somas, true, c.ultimo ? 1900 : 700);
    if (!seguida) return;
    if (c.ultimo) {
      som(C.ativo(c.ativo).rent >= 0 ? "explode" : "desce");
      E.vibrar([200, 60, 200, 60, 400]);
      E.faiscas(q(".palco__ficha"));
      setTimeout(function () { if (show) E.faiscas(q(".palco__ficha")); }, 260);
    } else {
      som(C.ativo(c.ativo).rent >= 0 ? "sobe" : "desce");
      if (c.donos.length) E.vibrar(25);
    }
  }

  function andar() {
    var t = global.Rede.agora() - show.inicio;
    var i = T.cenaEm(show.roteiro, t);
    if (i < 0) { fim(); return; }
    if (i !== show.cena) cena(i);
    if (show.roteiro.cenas[i].tipo !== "contagem") return;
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

  // op: { disputa: [{ g, c1, c2 }], inicio: a hora em que começou, comSom, pular
  // (tem o botão Pular), aoPular, aoFim }. Pode ser chamado de novo a cada
  // novidade: só recomeça se for outra revelação, e refaz a corrida se a
  // carteira de alguém chegou atrasada.
  function mostrar(op) {
    var chave = JSON.stringify(op.disputa);
    if (show && show.inicio === op.inicio && show.chave === chave) return;
    var mesma = show && show.inicio === op.inicio;
    show = {
      disputa: op.disputa, chave: chave, inicio: op.inicio, comSom: op.comSom, pular: op.pular, aoPular: op.aoPular, aoFim: op.aoFim,
      roteiro: T.montar(op.disputa)
    };
    document.documentElement.classList.add("com-palco");
    desenhar();
    if (!mesma) q(".palco").focus({ preventScroll: true });
    clearInterval(relogio);
    relogio = setInterval(andar, 80);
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
    dura: function (disputa) { return T.montar(disputa).dura; }
  };
})(window);
