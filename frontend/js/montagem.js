(function (global) {
  "use strict";

  // A mesa do grupo: as 2 carteiras em cima e a lista dos 11 ativos embaixo.
  // Tocar num ativo põe ele na carteira; os botões − e + (ou o número escrito)
  // dizem quanto do dinheiro vai nele.
  //
  // No computador, as 2 carteiras ficam lado a lado, cada uma em cima da sua
  // coluna. No celular aparece uma por vez, e a própria carteira é a aba.
  //
  // O desenho é feito uma vez só; depois, o atualizar() ajusta o que mudou
  // (aqui ou no aparelho de um colega).

  var C = global.Carteira;
  var J = global.Jogo;
  var F = global.Format;
  var I = global.Icons;
  var E = global.Efeitos;
  var Pecas = global.Pecas;

  var mesa = null;
  var ativa = "c1";         // a carteira que está à vista no celular
  var carts = {};
  var celulas = {};         // "c1|bitcoin" → os controles daquele ativo naquela carteira
  var eraOk = {};           // pra comemorar só na hora em que a carteira fica pronta
  var depois = null;        // o que o app.js faz depois de uma mudança

  var estreita = global.matchMedia("(max-width:959px)");
  function noCelular() { return estreita.matches; }

  function outra(c) { return c === "c1" ? "c2" : "c1"; }
  function nome(c) { return C.carteira(c).nome; }
  function falar(txt) { document.getElementById("live").textContent = txt; }

  /* ============ o desenho ============ */
  function htmlCelula(a, c) {
    var onde = a.nome + " na " + nome(c);
    return '<div class="cel" data-c="' + c + '">' +
      '<button class="por" type="button" data-por aria-label="Escolher ' + onde + '">' + I.svg("mais") + "<span>Escolher</span></button>" +
      '<div class="passo" role="group" aria-label="' + onde + '" hidden>' +
        '<button class="passo__b" type="button" data-passo="-1"></button>' +
        '<label class="passo__n"><input type="text" inputmode="numeric" autocomplete="off" maxlength="3" aria-label="Percentual de ' + onde + '"><span aria-hidden="true">%</span></label>' +
        '<button class="passo__b" type="button" data-passo="1" aria-label="Mais ' + C.REGRAS.passo + '%">' + I.svg("mais") + "</button>" +
      "</div></div>";
  }

  function montar(lugar) {
    mesa = lugar;
    mesa.className = "mesa";
    mesa.innerHTML =
      '<div class="fita"><div class="fita__dica"><h2>Montem as 2 carteiras</h2>' +
        "<p>Escolham os ativos e dividam o dinheiro até somar 100%. Vale a carteira que mais render.</p></div>" +
        C.CARTEIRAS.map(function (c) {
          return '<div class="fita__cart" data-c="' + c.id + '"><button class="fita__aba" type="button" data-aba="' + c.id + '"></button></div>';
        }).join("") + "</div>" +
      '<div class="cats">' + C.CATEGORIAS.map(function (cat) {
        return '<section class="cat card" aria-labelledby="cat-' + cat.id + '"><h2 class="cat__nome fx" id="cat-' + cat.id + '">' +
          '<span class="itile itile--sm">' + I.svg(cat.icone) + "</span>" + cat.nome + '</h2><ul class="cat__ativos">' +
          C.ATIVOS.filter(function (a) { return a.cat === cat.id; }).map(function (a) {
            return '<li class="ativo" data-id="' + a.id + '"><div class="ativo__info"><p class="ativo__nome">' + a.nome +
              '</p><p class="ativo__sub"><span>' + a.sub + '</span><b class="ativo__quem" aria-hidden="true" hidden></b></p></div>' +
              C.CARTEIRAS.map(function (c) { return htmlCelula(a, c.id); }).join("") + "</li>";
          }).join("") + "</ul></section>";
      }).join("") + "</div>" +
      '<div class="barra card">' + Pecas.relogio() + '<div class="barra__txt" role="status"></div><div class="barra__acao"></div></div>';

    C.CARTEIRAS.forEach(function (c) {
      var x = carts[c.id] = Pecas.cart(c.id);
      mesa.querySelector('.fita__cart[data-c="' + c.id + '"]').insertBefore(x.el, mesa.querySelector('[data-aba="' + c.id + '"]'));
    });
    Array.prototype.forEach.call(mesa.querySelectorAll(".ativo"), function (li) {
      Array.prototype.forEach.call(li.querySelectorAll(".cel"), function (cel) {
        celulas[cel.getAttribute("data-c") + "|" + li.getAttribute("data-id")] = {
          el: cel,
          li: li,
          por: cel.querySelector("[data-por]"),
          passo: cel.querySelector(".passo"),
          menos: cel.querySelector('[data-passo="-1"]'),
          campo: cel.querySelector("input")
        };
      });
    });
    ligar();
    trocarAba("c1");
  }

  /* ============ os toques ============ */
  function de(node) {
    var cel = node.closest(".cel");
    return { c: cel.getAttribute("data-c"), id: node.closest(".ativo").getAttribute("data-id") };
  }

  function ligar() {
    mesa.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (b && b.hasAttribute("data-aba")) { trocarAba(b.getAttribute("data-aba")); E.tocar("passo"); return; }
      if (b && b.hasAttribute("data-por")) { var x = de(b); escolher(x.c, x.id); return; }
      if (b && b.hasAttribute("data-passo")) { clicarPasso(b); return; }
      if (b && b.hasAttribute("data-barra")) { barra(b.getAttribute("data-barra")); return; }
      // no celular, tocar no nome de um ativo que está fora também põe
      var info = !b && noCelular() && e.target.closest(".ativo__info");
      if (info) {
        var id = info.parentNode.getAttribute("data-id");
        if (!tem(ativa, id)) escolher(ativa, id);
      }
    });

    // segurar o − ou o + faz o número andar sozinho
    mesa.addEventListener("pointerdown", function (e) {
      var b = e.target.closest("[data-passo]");
      if (b && e.button === 0) segurar(b);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) { document.addEventListener(ev, soltar); });
    mesa.addEventListener("contextmenu", function (e) { if (e.target.closest("[data-passo]")) e.preventDefault(); });

    // o número escrito
    mesa.addEventListener("focusin", function (e) { if (e.target.tagName === "INPUT") e.target.select(); });
    mesa.addEventListener("keydown", function (e) {
      if (e.target.tagName !== "INPUT") return;
      if (e.key === "Enter") e.target.blur();
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        var x = de(e.target);
        somar(x.c, x.id, e.key === "ArrowUp" ? 1 : -1);
        e.target.value = pctDe(x.c, x.id);
        e.target.select();
      }
    });
    mesa.addEventListener("change", function (e) {
      if (e.target.tagName !== "INPUT") return;
      var x = de(e.target);
      var v = parseInt(e.target.value, 10);
      // apagou tudo, ou escreveu 0: tira o ativo
      if (v === 0) tirar(x.c, x.id);
      else if (!isNaN(v)) J.mudar(x.c, x.id, v);
      // o que ficou valendo (de 5 em 5): 33 vira 35
      if (tem(x.c, x.id)) e.target.value = pctDe(x.c, x.id);
      atualizar();
      depois();
    });

    estreita.addEventListener("change", function () { atualizar(); });

    // a faixa das carteiras ganha o fundo de vidro só depois de grudar no alto
    var fita = mesa.querySelector(".fita");
    global.addEventListener("scroll", function () {
      if (mesa.offsetParent) fita.classList.toggle("is-presa", fita.getBoundingClientRect().top <= (parseFloat(getComputedStyle(fita).top) || 0) + 1);
    }, { passive: true });
  }

  function pctDe(c, id) {
    var g = J.meuGrupo();
    var it = g && g.itens[c].filter(function (x) { return x.id === id; })[0];
    return it ? it.pct : 0;
  }
  function tem(c, id) { return pctDe(c, id) > 0; }

  function escolher(c, id) {
    var r = J.escolher(c, id);
    var x = celulas[c + "|" + id];
    if (r === "cheia") {
      global.Toast.show("A " + nome(c) + " já tem " + F.qtd(C.carteira(c).ativos, "ativo", "ativos") + ". Tire um para colocar outro.");
      E.tocar("erro");
      E.vibrar(60);
      balancar(carts[c].el);
      return;
    }
    if (!r) return;
    var comFoco = x.el.contains(document.activeElement);
    E.tocar(r === "entrou" ? "entra" : "sai");
    E.vibrar(12);
    atualizar();
    // o botão que tinha o foco sumiu: o foco vai para o que ficou no lugar
    if (comFoco) (r === "entrou" ? x.passo.querySelector('[data-passo="1"]') : x.por).focus({ preventScroll: true });
    falar(C.ativo(id).nome + (r === "entrou" ? " entrou na " : " saiu da ") + nome(c) + ".");
    depois();
  }
  function tirar(c, id) { if (tem(c, id)) escolher(c, id); }

  // um passo para cima ou para baixo (de 5 em 5)
  function somar(c, id, dir) {
    var antes = pctDe(c, id);
    if (!antes) return false;
    var v = J.mudar(c, id, antes + dir * C.REGRAS.passo);
    if (v === null || v === antes) return false;
    E.tocar("passo");
    atualizar();
    depois();
    return true;
  }

  // no mínimo, o − vira o × e tira o ativo
  function clicarPasso(b) {
    if (segurando && segurando.andou) return;    // foi segurado: já andou sozinho
    var x = de(b);
    var dir = Number(b.getAttribute("data-passo"));
    if (dir < 0 && pctDe(x.c, x.id) <= C.REGRAS.minimo) { tirar(x.c, x.id); return; }
    somar(x.c, x.id, dir);
  }

  var segurando = null;
  function segurar(b) {
    soltar();
    var x = de(b);
    var dir = Number(b.getAttribute("data-passo"));
    segurando = { andou: false };
    segurando.timer = setTimeout(function repete() {
      if (!somar(x.c, x.id, dir)) return;        // chegou no fim: para (e não tira o ativo)
      segurando.andou = true;
      segurando.timer = setTimeout(repete, 95);
    }, 420);
  }
  function soltar() {
    if (!segurando) return;
    clearTimeout(segurando.timer);
    // o clique vem logo depois do dedo levantar: ele ainda precisa saber
    var s = segurando;
    setTimeout(function () { if (segurando === s) segurando = null; }, 0);
  }

  function trocarAba(c) {
    ativa = c;
    mesa.setAttribute("data-ativa", c);
    C.CARTEIRAS.forEach(function (x) {
      var aba = mesa.querySelector('[data-aba="' + x.id + '"]');
      aba.setAttribute("aria-pressed", x.id === c ? "true" : "false");
      aba.setAttribute("aria-label", "Montar a " + x.nome);
    });
    if (J.eu()) atualizar();
  }

  function balancar(node) {
    node.classList.remove("is-balanca");
    void node.offsetWidth;
    node.classList.add("is-balanca");
  }

  /* ============ o que mudou ============ */
  function atualizar() {
    var g = J.meuGrupo();
    if (!g || !mesa) return;
    C.CARTEIRAS.forEach(function (c) {
      var itens = g.itens[c.id];
      var sit = g.sit[c.id];
      var cheia = sit.faltaAtivos <= 0;
      var cats = C.categoriasDe(itens).length;
      carts[c.id].mostrar({
        g: g.g,
        itens: itens,
        info: sit.ativos + " de " + c.ativos + '<span class="cart__un"> ativos</span>' +
          (cats ? '<span class="cart__cats"> · ' + F.qtd(cats, "categoria", "categorias") + "</span>" : "")
      });

      C.ATIVOS.forEach(function (a) {
        var x = celulas[c.id + "|" + a.id];
        var it = itens.filter(function (y) { return y.id === a.id; })[0];
        x.el.classList.toggle("is-on", !!it);
        x.li.classList.toggle("is-" + c.id, !!it);
        x.por.hidden = !!it;
        x.por.classList.toggle("is-cheia", cheia);
        x.passo.hidden = !it;
        if (!it) return;
        if (document.activeElement !== x.campo || !x.campo.value) x.campo.value = it.pct;
        var noMinimo = it.pct <= C.REGRAS.minimo;
        Pecas.pintar(x.menos, I.svg(noMinimo ? "fechar" : "menos"));
        x.menos.setAttribute("aria-label", noMinimo ? "Tirar da " + c.nome : "Menos " + C.REGRAS.passo + "%");
      });

      // a carteira acabou de ficar pronta
      if (sit.ok && eraOk[c.id] === false) {
        E.tocar("pronta");
        E.vibrar([20, 40, 30]);
        E.faiscas(carts[c.id].el);
        falar(c.nome + " pronta.");
      }
      eraOk[c.id] = sit.ok;
    });
    mesa.setAttribute("data-g", g.g);
    atualizarBarra(g);
  }

  /* ============ a barra de baixo: o próximo passo ============ */
  // diz o que falta e, quando dá, tem um botão só: o que vem agora
  function proximo(g) {
    var tudo = C.CARTEIRAS.every(function (c) { return g.sit[c.id].ok; });
    if (tudo) return { txt: "Tudo pronto!", sub: "Confiram com o grupo e enviem.", acao: "enviar", rotulo: "Enviar as carteiras", bom: true };

    // no celular, fala da carteira que está à vista; no computador, da
    // primeira que falta
    var c = noCelular() ? ativa : C.CARTEIRAS.filter(function (x) { return !g.sit[x.id].ok; })[0].id;
    var s = g.sit[c];
    if (s.ok) return { txt: nome(c) + " pronta!", sub: "Falta a " + nome(outra(c)) + ".", acao: "ir", rotulo: "Ir para a " + nome(outra(c)), bom: true };
    if (s.faltaAtivos > 0) {
      var falta = s.faltaAtivos === 1 ? "Falta" : "Faltam";
      return { txt: falta + " " + F.qtd(s.faltaAtivos, "ativo", "ativos") + " na " + nome(c), sub: s.ativos ? "" : "Toquem nos ativos para escolher." };
    }
    // dois colegas puseram o último ativo no mesmo instante
    if (s.faltaAtivos < 0) {
      return { txt: (s.faltaAtivos === -1 ? "Sobrou " : "Sobraram ") + F.qtd(-s.faltaAtivos, "ativo", "ativos") + " na " + nome(c), sub: "Ela leva só " + C.carteira(c).ativos + ". Combinem qual sai.", ruim: true };
    }
    // ninguém mexeu nos percentuais ainda: dá pra começar com partes iguais
    var parado = g.itens[c].every(function (it) { return it.pct === C.REGRAS.minimo; });
    if (s.faltaPct > 0) {
      return {
        txt: "Falta distribuir " + s.faltaPct + "% na " + nome(c),
        sub: parado ? "Usem o + em cada ativo ou comecem com partes iguais." : "Usem o + até somar 100%.",
        acao: parado ? "dividir" : "", rotulo: "Dividir igual", leve: true
      };
    }
    return { txt: "Passou " + -s.faltaPct + "% na " + nome(c), sub: "Diminuam até somar 100%.", ruim: true };
  }

  function atualizarBarra(g) {
    var p = proximo(g);
    var el = mesa.querySelector(".barra");
    el.classList.toggle("is-bom", !!p.bom);
    el.classList.toggle("is-ruim", !!p.ruim);
    Pecas.pintar(mesa.querySelector(".barra__txt"), "<b>" + p.txt + "</b>" + (p.sub ? "<span>" + p.sub + "</span>" : ""));
    Pecas.pintar(mesa.querySelector(".barra__acao"), p.acao
      ? '<button class="btn glass fx ' + (p.leve ? "btn--ghost" : "btn--primary") + '" type="button" data-barra="' + p.acao + '">' +
        I.svg(p.acao === "dividir" ? "dividir" : "vai") + p.rotulo + "</button>"
      : "");
  }

  function barra(acao) {
    if (acao === "dividir") {
      // a mesma que a barra está mostrando
      var g = J.meuGrupo();
      var c = noCelular() ? ativa : C.CARTEIRAS.filter(function (x) { return !g.sit[x.id].ok; })[0].id;
      J.dividir(c);
      E.tocar("passo");
      atualizar();
      depois();
    } else if (acao === "ir") {
      trocarAba(outra(ativa));
      E.tocar("passo");
      global.scrollTo({ top: 0, behavior: E.reduzido ? "auto" : "smooth" });
    } else {
      enviar();
    }
  }

  function enviar() {
    var g = J.meuGrupo();
    if (!g || !g.completo) return;
    global.Dialog.open({
      icon: "carteira",
      title: "Enviar as carteiras do Grupo " + g.g + "?",
      html: C.CARTEIRAS.map(function (c) {
        return '<div class="resumo"><p class="resumo__nome">' + c.nome + '</p><ul class="resumo__itens">' +
          Pecas.emTexto(g.itens[c.id]) + "</ul></div>";
      }).join("") + "<p>Todo mundo do grupo concorda? Dá para mudar até o resultado sair.</p>",
      cancel: "Ainda não",
      ok: "Enviar"
    }).then(function (ok) {
      if (!ok) return;
      // um colega pode ter mudado (ou enviado) enquanto a janela estava aberta
      if (J.enviar()) {
        E.tocar("envio");
        E.vibrar([30, 50, 30, 50, 60]);
      } else if (!J.meuGrupo() || !J.meuGrupo().enviou) {
        global.Toast.show("Alguém do grupo mudou a carteira agora. Confiram antes de enviar.");
      }
      depois();
    });
  }

  /* ============ o que os colegas mudaram ============ */
  // o nome de quem mexeu aparece um instante no ativo
  function piscar(mudancas) {
    mudancas.forEach(function (m) {
      var x = celulas[m.c + "|" + m.id];
      if (!x) return;
      var tag = x.li.querySelector(".ativo__quem");
      tag.textContent = F.primeiro(m.nome) + (tem(m.c, m.id) ? " mexeu aqui" : " tirou");
      tag.hidden = false;
      x.el.classList.remove("is-mexeu");
      void x.el.offsetWidth;
      x.el.classList.add("is-mexeu");
      clearTimeout(x.li._quem);
      x.li._quem = setTimeout(function () { tag.hidden = true; x.el.classList.remove("is-mexeu"); }, 2600);
    });
  }

  // a tela abriu: a comemoração só vale para o que ficar pronto daqui pra
  // frente, e a carteira à vista é a primeira que falta
  function abrir() {
    eraOk = {};
    var g = J.meuGrupo();
    trocarAba(g && g.sit.c1.ok && !g.sit.c2.ok ? "c2" : "c1");
  }

  global.Montagem = {
    // aoMudar = o que fazer depois de cada mudança feita aqui
    montar: function (lugar, aoMudar) { depois = aoMudar; montar(lugar); },
    abrir: abrir,
    atualizar: atualizar,
    piscar: piscar
  };
})(window);
