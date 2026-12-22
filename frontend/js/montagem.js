(function (global) {
  "use strict";

  // A mesa do grupo. Em cima, as 2 carteiras: cada uma é uma aba, com o anel
  // dela. Embaixo, de um lado os 11 ativos, separados por categoria, para
  // escolher; do outro, a carteira que está à vista: o anel grande e quanto do
  // dinheiro vai em cada ativo. No celular, a escolha vem primeiro e a divisão
  // logo depois.
  //
  // O desenho é feito uma vez só; depois, o atualizar() ajusta o que mudou
  // (aqui ou no aparelho de um colega).

  var C = global.Carteira;
  var J = global.Jogo;
  var F = global.Format;
  var I = global.Icons;
  var E = global.Efeitos;
  var Anel = global.Anel;
  var Pecas = global.Pecas;

  var mesa = null;
  var ativa = "c1";         // a carteira que está à vista
  var abas = {};            // c1, c2 → { el, anel, info, lado, quem }
  var cartoes = {};         // o id do ativo → { el, quem } (na escolha)
  var totais = {};          // o id da categoria → onde vai o % dela
  var painel = null;        // a carteira à vista: { el, anel, titulo, sub, dividir, linhas }
  var linhas = {};          // o id do ativo → { el, menos, campo, quem } (na divisão)
  var painelAVista = true;
  var eraOk = {};           // pra comemorar só na hora em que a carteira fica pronta
  var depois = null;        // o que o app.js faz depois de uma mudança

  function q(s) { return mesa.querySelector(s); }
  function outra(c) { return c === "c1" ? "c2" : "c1"; }
  function nome(c) { return C.carteira(c).nome; }
  function falar(txt) { document.getElementById("live").textContent = txt; }

  /* ============ o desenho ============ */
  function htmlAba(c) {
    return '<button class="aba" type="button" data-aba="' + c.id + '"><span class="aba__anel"></span><span class="aba__txt"><b>' + c.nome +
      '</b><small></small></span><span class="aba__lado"></span><span class="quem" aria-hidden="true" hidden></span></button>';
  }

  function htmlCategoria(cat) {
    return '<section class="cat" data-cat="' + cat.id + '" aria-labelledby="cat-' + cat.id + '"><h3 class="cat__nome" id="cat-' + cat.id + '"><span class="cat__icone">' +
      I.svg(cat.icone) + "</span>" + cat.nome + '<b class="cat__pct"></b></h3><div class="cat__ativos">' +
      C.ATIVOS.filter(function (a) { return a.cat === cat.id; }).map(function (a) {
        return '<button class="ativo" type="button" data-ativo="' + a.id + '" aria-pressed="false"><span class="ponto" aria-hidden="true"></span><span class="ativo__txt"><b>' + a.nome +
          "</b><small>" + a.sub + '</small></span><span class="marca" aria-hidden="true"></span><span class="quem" aria-hidden="true" hidden></span></button>';
      }).join("") + "</div></section>";
  }

  function montar(lugar) {
    mesa = lugar;
    mesa.className = "mesa";
    mesa.innerHTML =
      '<div class="abas" role="group" aria-label="As 2 carteiras do grupo">' + C.CARTEIRAS.map(htmlAba).join("") + "</div>" +
      '<div class="mesa__corpo">' +
        '<section class="escolha card" aria-labelledby="escolha-title"><div class="escolha__topo"><h2 class="invcard__title" id="escolha-title"></h2><p class="escolha__conta"></p></div>' +
          '<div class="cats">' + C.CATEGORIAS.map(htmlCategoria).join("") + "</div></section>" +
        '<section class="divisao card" ' + Anel.atributos("0%", "distribuído") + ' aria-labelledby="divisao-title"><div class="divisao__topo"><div class="divisao__anel"></div>' +
          '<div class="divisao__txt"><h2 class="invcard__title" id="divisao-title"></h2><p class="divisao__sub"></p>' +
          '<button class="btn btn--ghost btn--sm glass fx" type="button" data-dividir>' + I.svg("dividir") + 'Dividir igual</button></div></div><ul class="linhas"></ul></section>' +
      "</div>" +
      '<div class="barra card">' + Pecas.relogio() + '<div class="barra__txt" role="status"></div><div class="barra__acao"></div></div>';

    Array.prototype.forEach.call(mesa.querySelectorAll(".aba"), function (el) {
      var x = abas[el.getAttribute("data-aba")] = { el: el, anel: Anel.vivo(false), info: el.querySelector("small"), lado: el.querySelector(".aba__lado"), quem: el.querySelector(".quem") };
      el.querySelector(".aba__anel").appendChild(x.anel.el);
    });
    Array.prototype.forEach.call(mesa.querySelectorAll(".ativo"), function (el) {
      cartoes[el.getAttribute("data-ativo")] = { el: el, quem: el.querySelector(".quem") };
    });
    C.CATEGORIAS.forEach(function (c) { totais[c.id] = q('.cat[data-cat="' + c.id + '"] .cat__pct'); });
    painel = { el: q(".divisao"), anel: Anel.vivo(true), titulo: q("#divisao-title"), sub: q(".divisao__sub"), dividir: q("[data-dividir]"), linhas: q(".linhas") };
    q(".divisao__anel").appendChild(painel.anel.el);

    ligar();
    trocarAba("c1");
  }

  // a linha de um ativo na carteira: a cor, o nome e o quanto vai nele
  function criarLinha(id) {
    var a = C.ativo(id);
    var el = document.createElement("li");
    el.className = "linha";
    el.setAttribute("data-ativo", id);
    el.innerHTML = '<span class="ponto" aria-hidden="true"></span><p class="linha__nome"><b>' + a.nome + "</b><small>" + C.categoria(a.cat).nome + "</small></p>" +
      '<div class="passo" role="group" aria-label="' + a.nome + '"><button class="passo__b" type="button" data-passo="-1"></button>' +
      '<label class="passo__n"><input type="text" inputmode="numeric" autocomplete="off" maxlength="3" aria-label="Percentual de ' + a.nome + '"><span aria-hidden="true">%</span></label>' +
      '<button class="passo__b" type="button" data-passo="1" aria-label="Mais ' + C.REGRAS.passo + '%">' + I.svg("mais") + "</button></div>" +
      '<span class="quem" aria-hidden="true" hidden></span>';
    return { el: el, menos: el.querySelector('[data-passo="-1"]'), campo: el.querySelector("input"), quem: el.querySelector(".quem") };
  }

  /* ============ os toques ============ */
  function idDe(node) { return node.closest("[data-ativo]").getAttribute("data-ativo"); }

  function ligar() {
    mesa.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      if (b.hasAttribute("data-aba")) { trocarAba(b.getAttribute("data-aba")); E.tocar("passo"); }
      else if (b.classList.contains("ativo")) escolher(ativa, idDe(b));
      else if (b.hasAttribute("data-passo")) clicarPasso(b);
      else if (b.hasAttribute("data-dividir")) dividir();
      else if (b.hasAttribute("data-escolher")) irPara(q(".escolha"));
      else if (b.hasAttribute("data-barra")) barra(b.getAttribute("data-barra"));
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
        var id = idDe(e.target);
        somar(ativa, id, e.key === "ArrowUp" ? 1 : -1);
        e.target.value = pctDe(ativa, id);
        e.target.select();
      }
    });
    mesa.addEventListener("change", function (e) {
      if (e.target.tagName !== "INPUT") return;
      var id = idDe(e.target);
      var v = parseInt(e.target.value, 10);
      // apagou tudo, ou escreveu 0: tira o ativo
      if (v === 0) escolher(ativa, id);
      else if (!isNaN(v)) J.mudar(ativa, id, v);
      // o que ficou valendo (de 5 em 5): 33 vira 35
      if (tem(ativa, id)) e.target.value = pctDe(ativa, id);
      atualizar();
      depois();
    });

    // no celular, a divisão fica embaixo da escolha: a barra do pé leva até ela
    if (global.IntersectionObserver) {
      new IntersectionObserver(function (es) {
        painelAVista = es[es.length - 1].isIntersecting;
        if (J.eu() && mesa.offsetParent) atualizarBarra(J.meuGrupo());
      }, { rootMargin: "0px 0px -30% 0px" }).observe(painel.el);
    }
  }

  function pctDe(c, id) {
    var g = J.meuGrupo();
    var it = g && g.itens[c].filter(function (x) { return x.id === id; })[0];
    return it ? it.pct : 0;
  }
  function tem(c, id) { return pctDe(c, id) > 0; }

  // põe ou tira o ativo da carteira
  function escolher(c, id) {
    var r = J.escolher(c, id);
    if (r === "cheia") {
      global.Toast.show("A " + nome(c) + " já tem " + F.qtd(C.carteira(c).ativos, "ativo", "ativos") + ". Tire um para colocar outro.");
      E.tocar("erro");
      E.vibrar(60);
      balancar(cartoes[id].el);
      return;
    }
    if (!r) return;
    // a linha que tinha o foco sumiu: ele vai para o ativo, lá na escolha
    var comFoco = r === "saiu" && linhas[id] && linhas[id].el.contains(document.activeElement);
    E.tocar(r === "entrou" ? "entra" : "sai");
    E.vibrar(12);
    atualizar();
    if (comFoco) cartoes[id].el.focus({ preventScroll: true });
    falar(C.ativo(id).nome + (r === "entrou" ? " entrou na " : " saiu da ") + nome(c) + ".");
    depois();
  }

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
    var id = idDe(b);
    var dir = Number(b.getAttribute("data-passo"));
    if (dir < 0 && pctDe(ativa, id) <= C.REGRAS.minimo) { escolher(ativa, id); return; }
    somar(ativa, id, dir);
  }

  var segurando = null;
  function segurar(b) {
    soltar();
    var id = idDe(b);
    var dir = Number(b.getAttribute("data-passo"));
    segurando = { andou: false };
    segurando.timer = setTimeout(function repete() {
      if (!somar(ativa, id, dir)) return;        // chegou no fim: para (e não tira o ativo)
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

  function dividir() {
    J.dividir(ativa);
    E.tocar("passo");
    atualizar();
    depois();
  }

  function trocarAba(c) {
    ativa = c;
    // as linhas são da carteira à vista: a outra começa com as dela
    linhas = {};
    painel.linhas.innerHTML = "";
    painel.anel.mostrar([]);
    C.CARTEIRAS.forEach(function (x) { abas[x.id].el.setAttribute("aria-pressed", x.id === c ? "true" : "false"); });
    if (J.eu()) atualizar();
  }

  function balancar(node) {
    node.classList.remove("is-balanca");
    void node.offsetWidth;
    node.classList.add("is-balanca");
  }

  function irPara(node) { node.scrollIntoView({ block: "start", behavior: E.reduzido ? "auto" : "smooth" }); }

  /* ============ o que mudou ============ */
  function atualizar() {
    var g = J.meuGrupo();
    if (!g || !mesa) return;
    C.CARTEIRAS.forEach(function (c) { atualizarAba(g, c); });
    atualizarEscolha(g);
    atualizarPainel(g);
    atualizarBarra(g);
  }

  function atualizarAba(g, c) {
    var sit = g.sit[c.id];
    var aba = abas[c.id];
    aba.anel.mostrar(g.itens[c.id]);
    Pecas.pintar(aba.info, sit.ativos + " de " + F.qtd(c.ativos, "ativo", "ativos"));
    Pecas.pintar(aba.lado, sit.ok ? '<span class="feito" title="Pronta"></span><span class="sr-only">, pronta</span>' : sit.pct + "%");
    aba.el.classList.toggle("is-ok", sit.ok);
    aba.el.classList.toggle("is-passou", sit.pct > 100);
    // a carteira acabou de ficar pronta
    if (sit.ok && eraOk[c.id] === false) {
      E.tocar("pronta");
      E.vibrar([20, 40, 30]);
      E.faiscas(c.id === ativa && painelAVista ? painel.anel.el : aba.anel.el);
      falar(c.nome + " pronta.");
    }
    eraOk[c.id] = sit.ok;
  }

  function atualizarEscolha(g) {
    var regra = C.carteira(ativa);
    var itens = g.itens[ativa];
    var sit = g.sit[ativa];
    Pecas.pintar(q("#escolha-title"), "Escolham " + F.qtd(regra.ativos, "ativo", "ativos"));
    Pecas.pintar(q(".escolha__conta"), "<b>" + sit.ativos + "</b> de " + regra.ativos);
    q(".escolha__conta").classList.toggle("is-ok", sit.faltaAtivos === 0);
    q(".escolha").classList.toggle("is-cheia", sit.faltaAtivos <= 0);
    C.ATIVOS.forEach(function (a) {
      cartoes[a.id].el.setAttribute("aria-pressed", itens.some(function (it) { return it.id === a.id; }) ? "true" : "false");
    });
    var porCat = {};
    C.porCategorias(itens).forEach(function (x) { porCat[x.cat.id] = x.pct; });
    C.CATEGORIAS.forEach(function (c) { Pecas.pintar(totais[c.id], porCat[c.id] ? porCat[c.id] + "%" : ""); });
  }

  function atualizarPainel(g) {
    var itens = g.itens[ativa];
    var sit = g.sit[ativa];
    var cats = C.porCategorias(itens).length;
    painel.anel.mostrar(itens);
    painel.el.setAttribute("data-valor", sit.pct + "%");
    painel.el.setAttribute("data-rotulo", sit.pct === 100 ? "da carteira" : "distribuído");
    painel.el.classList.toggle("is-ok", sit.ok);
    painel.el.classList.toggle("is-passou", sit.pct > 100);
    Anel.repintar(painel.el);
    Pecas.pintar(painel.titulo, nome(ativa));
    Pecas.pintar(painel.sub, !itens.length ? "Dividam o dinheiro entre os ativos até somar 100%."
      : sit.pct > 100 ? "<strong>Passou " + (sit.pct - 100) + "%.</strong> Diminuam até somar 100%."
      : sit.pct < 100 ? "<strong>Falta distribuir " + sit.faltaPct + "%.</strong> Usem o + e o −."
      : "<strong>100% distribuído</strong> em " + F.qtd(cats, "categoria.", "categorias diferentes."));
    painel.dividir.hidden = !(sit.faltaAtivos === 0 && sit.pct !== 100);

    var usadas = {};
    itens.forEach(function (it, i) {
      usadas[it.id] = true;
      var l = linhas[it.id] || (linhas[it.id] = criarLinha(it.id));
      if (painel.linhas.children[i] !== l.el) painel.linhas.insertBefore(l.el, painel.linhas.children[i] || null);
      if (document.activeElement !== l.campo || !l.campo.value) l.campo.value = it.pct;
      var noMinimo = it.pct <= C.REGRAS.minimo;
      Pecas.pintar(l.menos, I.svg(noMinimo ? "fechar" : "menos"));
      l.menos.setAttribute("aria-label", noMinimo ? "Tirar da " + nome(ativa) : "Menos " + C.REGRAS.passo + "%");
    });
    Object.keys(linhas).forEach(function (id) {
      if (usadas[id]) return;
      linhas[id].el.remove();
      delete linhas[id];
    });
    // o lugar dos que faltam escolher
    var vaga = painel.linhas.querySelector(".linha--vaga");
    if (vaga) vaga.remove();
    if (sit.faltaAtivos > 0) {
      vaga = document.createElement("li");
      vaga.className = "linha linha--vaga";
      vaga.innerHTML = '<button type="button" data-escolher>' + I.svg("mais") + (itens.length ? (sit.faltaAtivos === 1 ? "Falta " : "Faltam ") : "Escolham ") + F.qtd(sit.faltaAtivos, "ativo", "ativos") + "</button>";
      painel.linhas.appendChild(vaga);
    }
  }

  /* ============ a barra de baixo: o próximo passo ============ */
  // diz o que falta e, quando dá, tem um botão só: o que vem agora
  function proximo(g) {
    if (g.completo) return { txt: "Tudo pronto!", sub: "Confiram com o grupo e enviem.", acao: "enviar", rotulo: "Enviar as carteiras", bom: true };
    var s = g.sit[ativa];
    if (s.ok) return { txt: nome(ativa) + " pronta!", sub: "Agora, a " + nome(outra(ativa)) + ".", acao: "ir", rotulo: "Montar a " + nome(outra(ativa)), bom: true };
    if (s.faltaAtivos > 0) {
      return s.ativos ? { txt: (s.faltaAtivos === 1 ? "Falta " : "Faltam ") + F.qtd(s.faltaAtivos, "ativo", "ativos") + " na " + nome(ativa), sub: "" }
        : { txt: "Escolham " + F.qtd(s.faltaAtivos, "ativo", "ativos") + " para a " + nome(ativa), sub: "Vale a carteira que mais render." };
    }
    // dois colegas puseram o último ativo no mesmo instante
    if (s.faltaAtivos < 0) {
      return { txt: (s.faltaAtivos === -1 ? "Sobrou " : "Sobraram ") + F.qtd(-s.faltaAtivos, "ativo", "ativos") + " na " + nome(ativa), sub: "Ela leva só " + C.carteira(ativa).ativos + ". Combinem qual sai.", ruim: true };
    }
    var falta = s.faltaPct > 0;
    return {
      txt: (falta ? "Falta distribuir " + s.faltaPct : "Passou " + -s.faltaPct) + "% na " + nome(ativa),
      sub: painelAVista ? (falta ? "Usem o + até somar 100%." : "Diminuam até somar 100%.") : "",
      acao: painelAVista ? "" : "dividir", rotulo: "Dividir o dinheiro",
      ruim: !falta
    };
  }

  function atualizarBarra(g) {
    if (!g) return;
    var p = proximo(g);
    var el = q(".barra");
    el.classList.toggle("is-bom", !!p.bom);
    el.classList.toggle("is-ruim", !!p.ruim);
    Pecas.pintar(q(".barra__txt"), "<b>" + p.txt + "</b>" + (p.sub ? "<span>" + p.sub + "</span>" : ""));
    Pecas.pintar(q(".barra__acao"), p.acao
      ? '<button class="btn btn--primary glass fx" type="button" data-barra="' + p.acao + '">' + I.svg("vai") + p.rotulo + "</button>"
      : "");
  }

  function barra(acao) {
    if (acao === "dividir") irPara(painel.el);
    else if (acao === "ir") {
      trocarAba(outra(ativa));
      E.tocar("passo");
      global.scrollTo({ top: 0, behavior: E.reduzido ? "auto" : "smooth" });
    } else enviar();
  }

  function htmlResumo(c, itens) {
    return '<div class="resumo"><div class="resumo__anel">' + Anel.html(itens, "100%", "") + '</div><div><p class="resumo__nome">' + c.nome + '</p><ul class="resumo__itens">' +
      itens.map(function (it) { return '<li data-ativo="' + it.id + '"><span class="ponto" aria-hidden="true"></span><span>' + C.ativo(it.id).nome + "</span><b>" + it.pct + "%</b></li>"; }).join("") + "</ul></div></div>";
  }

  function enviar() {
    var g = J.meuGrupo();
    if (!g || !g.completo) return;
    global.Dialog.open({
      title: "Enviar as carteiras do Grupo " + g.g + "?",
      html: C.CARTEIRAS.map(function (c) { return htmlResumo(c, g.itens[c.id]); }).join("") +
        "<p>Todo mundo do grupo concorda? Dá para mudar até o resultado sair.</p>",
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
  // O nome de quem mexeu aparece um instante: no ativo e na linha dele ou, se
  // foi na outra carteira, na aba dela.
  function mostrarQuem(tag, dono, txt) {
    tag.textContent = txt;
    tag.hidden = false;
    dono.classList.remove("is-mexeu");
    void dono.offsetWidth;
    dono.classList.add("is-mexeu");
    clearTimeout(tag._some);
    tag._some = setTimeout(function () { tag.hidden = true; dono.classList.remove("is-mexeu"); }, 2600);
  }

  function piscar(mudancas) {
    mudancas.forEach(function (m) {
      var quem = F.primeiro(m.nome);
      if (m.c !== ativa) { mostrarQuem(abas[m.c].quem, abas[m.c].el, quem + " mexeu aqui"); return; }
      var ficou = tem(m.c, m.id);
      mostrarQuem(cartoes[m.id].quem, cartoes[m.id].el, quem + (ficou ? " mexeu aqui" : " tirou"));
      if (ficou && linhas[m.id]) mostrarQuem(linhas[m.id].quem, linhas[m.id].el, quem);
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
