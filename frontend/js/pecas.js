(function (global) {
  "use strict";

  // As peças que aparecem em mais de uma tela: o selo do grupo, os círculos
  // dos alunos, a carteira (na cor do grupo, com as cartas dos ativos saindo
  // dela), o relógio da partida e a faixa do alto.

  var C = global.Carteira;
  var F = global.Format;
  var I = global.Icons;
  var esc = F.esc;

  // Escreve o html só quando ele mudou. As novidades chegam toda hora: assim,
  // quem está com o foco num botão, ou vendo uma animação, não perde o lugar
  // por causa de uma mudança que não era dali.
  function pintar(el, html) {
    if (el._html === html) return false;
    el._html = html;
    el.innerHTML = html;
    return true;
  }

  /* ============ os grupos e os alunos ============ */
  // a cor de cada grupo vem do data-g (jogo.css); o 0 é o Tesouro Selic, que
  // corre contra o grupo quando só tem um
  function selo(g, classe) {
    return '<span class="selo' + (classe ? " " + classe : "") + '" data-g="' + g + '" aria-hidden="true">' + (g || "R$") + "</span>";
  }

  // os círculos com as iniciais; passou do máximo, o último vira "+3"
  function pessoas(membros, max) {
    var mostra = membros.length > max ? membros.slice(0, max - 1) : membros;
    return '<span class="avs" aria-hidden="true">' + mostra.map(function (m) {
      return '<span class="av" title="' + esc(m.nome) + '">' + esc(F.iniciais(m.nome)) + "</span>";
    }).join("") + (mostra.length < membros.length ? '<span class="av av--mais">+' + (membros.length - mostra.length) + "</span>" : "") + "</span>";
  }

  // "Ana, Beto e mais 2" (com o próprio aluno na frente, como "você")
  function nomes(membros, max, eu) {
    var lista = membros.filter(function (m) { return m.user !== eu; }).map(function (m) { return F.primeiro(m.nome); });
    if (lista.length < membros.length) lista.unshift("você");
    if (lista.length > max) lista = lista.slice(0, max - 1).concat("mais " + (lista.length - max + 1));
    return F.lista(lista);
  }

  // quanto o grupo já andou, de 0 a 1: metade pelos ativos escolhidos, metade
  // pelo percentual distribuído
  function progresso(g) {
    var soma = 0;
    C.CARTEIRAS.forEach(function (c) {
      var s = g.sit[c.id];
      soma += Math.min(1, s.ativos / c.ativos) / 2 + Math.max(0, 1 - Math.abs(s.faltaPct) / 100) / 2;
    });
    return soma / C.CARTEIRAS.length;
  }

  // onde o grupo está, em palavras
  function situacaoDoGrupo(g) {
    if (g.enviou) return "Enviou";
    if (g.completo) return "Tudo pronto, falta enviar";
    if (!g.comecou) return "Combinando a estratégia";
    var n = C.CARTEIRAS.reduce(function (s, c) { return s + g.sit[c.id].ativos; }, 0);
    var total = C.CARTEIRAS.reduce(function (s, c) { return s + c.ativos; }, 0);
    return "Escolheu " + n + " de " + F.qtd(total, "ativo", "ativos");
  }

  // Os outros grupos, em círculos: o anel em volta anda junto com a carteira
  // deles, e quem enviou ganha o check.
  function rivais(grupos, meu) {
    return grupos.filter(function (g) { return g.g !== meu; }).map(function (g) {
      var txt = "Grupo " + g.g + ": " + situacaoDoGrupo(g).toLowerCase();
      return '<li class="rival' + (g.enviou ? " is-enviou" : "") + '" data-g="' + g.g + '" title="' + txt + '" style="--p:' +
        Math.round(progresso(g) * 100) + '"><span class="sr-only">' + txt + '</span><span aria-hidden="true">' + g.g + "</span></li>";
    }).join("");
  }

  /* ============ a carteira ============ */
  // Uma carteira desenhada: { el, mostrar }. O desenho é feito uma vez e
  // depois só ajustado, pra as cartas subirem e descerem andando em vez de
  // aparecerem prontas. Cada carta sobe conforme o percentual dela, e a costura
  // da frente tem 20 pontos: um para cada 5% distribuídos.
  function cart(idCarteira) {
    var regra = C.carteira(idCarteira);
    var el = document.createElement("div");
    el.className = "cart";
    el.style.setProperty("--n", regra.ativos);
    el.innerHTML = '<span class="cart__fundo"></span><div class="cart__cartas"></div>' +
      '<div class="cart__frente"><span class="cart__costura"></span>' +
      '<p class="cart__nome">' + regra.nome + '</p><p class="cart__info"></p>' +
      '<p class="cart__fecho"></p></div>';
    var cartas = el.querySelector(".cart__cartas");
    var info = el.querySelector(".cart__info");
    var fecho = el.querySelector(".cart__fecho");
    var feitas = {};       // o id do ativo → a carta dele

    function carta(it, verso) {
      var node = document.createElement("div");
      node.className = "carta" + (verso ? " carta--verso" : "");
      if (!verso) {
        // no "como funciona" da entrada, a carta não tem ativo: só o percentual
        var a = C.ativo(it.id);
        node.innerHTML = (a ? I.svg(C.categoria(a.cat).icone) : "") + '<b class="carta__pct"></b>' +
          (a ? '<span class="carta__nome">' + (regra.ativos > 2 && a.curto || a.nome) + "</span>" : "");
      }
      return node;
    }

    // d: { g, itens, verso, fechada, info, fecho }. verso = as cartas viradas (a
    // carteira dos outros grupos: dá pra ver quantas são, e não quais); info e
    // fecho = outro texto no lugar de "3 de 5 ativos" e do total
    function mostrar(d) {
      var sit = C.situacao(d.itens, idCarteira);
      el.setAttribute("data-g", d.g);
      el.style.setProperty("--pct", Math.min(100, sit.pct));
      el.classList.toggle("is-ok", sit.ok && !d.fecho);
      el.classList.toggle("is-passou", sit.pct > 100);
      el.classList.toggle("is-fechada", !!d.fechada);

      var usados = {};
      d.itens.forEach(function (it, i) {
        var k = d.verso ? "v" + i : it.id;
        usados[k] = true;
        var node = feitas[k];
        if (!node) {
          node = feitas[k] = carta(it, d.verso);
          node.style.setProperty("--p", 0);
        }
        if (cartas.children[i] !== node) cartas.insertBefore(node, cartas.children[i] || null);
        if (!d.verso) node.querySelector(".carta__pct").textContent = it.pct + "%";
        // Na próxima volta do navegador, pra a carta nova subir de dentro. A
        // altura cresce mais no começo: assim dá pra ver a diferença entre 10%
        // e 20%, que é onde quase todas ficam.
        var alto = d.verso ? 35 : 100 * Math.pow(it.pct / 100, 0.6);
        requestAnimationFrame(function () { node.style.setProperty("--p", alto.toFixed(1)); });
      });
      Object.keys(feitas).forEach(function (k) {
        if (usados[k]) return;
        feitas[k].remove();
        delete feitas[k];
      });
      // os lugares que ainda estão vazios
      while (cartas.children.length > regra.ativos) cartas.lastChild.remove();
      while (cartas.children.length < regra.ativos) {
        var vaga = document.createElement("div");
        vaga.className = "carta carta--vaga";
        cartas.appendChild(vaga);
      }

      pintar(info, d.info || sit.ativos + " de " + regra.ativos + '<span class="cart__un"> ativos</span>');
      pintar(fecho, d.fecho || (d.fechada ? I.svg("cadeado") : "<b>" + sit.pct + "%</b>"));
    }

    return { el: el, id: idCarteira, mostrar: mostrar };
  }

  // a carteira escrita, do maior percentual para o menor (vai dentro de um ul)
  function emTexto(itens) {
    return itens.slice().sort(function (a, b) { return b.pct - a.pct; })
      .map(function (it) { return "<li><span>" + C.ativo(it.id).nome + "</span> <b>" + it.pct + "%</b></li>"; }).join("");
  }

  /* ============ revelar ============ */
  // A confirmação de quem vai revelar o resultado (o professor, ou um grupo
  // quando a partida não tem professor): diz o que acontece com cada grupo que
  // ainda não enviou.
  function confirmarRevelar(e) {
    var faltam = e.grupos.filter(function (g) { return !g.enviou; });
    var html = "<p>Os ativos vão abrir um por um, ao mesmo tempo em todos os aparelhos. Depois disso, ninguém muda mais nada.</p>";
    if (faltam.length) {
      html = "<p>Ainda " + (faltam.length === 1 ? "tem um grupo que não enviou" : "tem grupos que não enviaram") + ':</p><ul class="faltam">' +
        faltam.map(function (g) {
          var boas = C.CARTEIRAS.filter(function (c) { return g.sit[c.id].ok; });
          var txt = boas.length === C.CARTEIRAS.length ? "as 2 carteiras estão completas e valem como estão"
            : boas.length ? "só a " + boas[0].nome + " está completa, e é ela que vale"
            : "nenhuma carteira completa, fica fora do ranking";
          return "<li>" + selo(g.g, "selo--sm") + "<span><strong>Grupo " + g.g + "</strong>: " + txt + ".</span></li>";
        }).join("") + "</ul>" + html;
    }
    return global.Dialog.open({
      icon: "revelar",
      title: "Revelar o resultado?",
      html: html,
      cancel: faltam.length ? "Esperar" : "Ainda não",
      ok: faltam.length ? "Revelar assim mesmo" : "Revelar"
    });
  }

  /* ============ o relógio da partida ============ */
  // O professor pode pôr um tempo. O html fica pronto e quem anda é o
  // andarRelogios, chamado algumas vezes por segundo (app.js).
  function relogio(classe) {
    return '<span class="crono' + (classe ? " " + classe : "") + '" data-crono role="timer" hidden>' + I.svg("relogio") + "<b></b></span>";
  }

  function andarRelogios(fim, agora) {
    var falta = fim ? (fim - agora) / 1000 : 0;
    Array.prototype.forEach.call(document.querySelectorAll("[data-crono]"), function (el) {
      el.hidden = !fim;
      if (!fim) return;
      var txt = falta > 0 ? F.tempo(falta) : "Acabou!";
      var b = el.querySelector("b");
      if (b.textContent !== txt) b.textContent = txt;
      el.classList.toggle("is-pouco", falta <= 60);
      el.classList.toggle("is-zero", falta <= 0);
    });
  }

  /* ============ a faixa do alto (montar e esperar) ============ */
  // o grupo do aluno, os outros grupos e o som; e o aviso de quando a conexão
  // cai (o que foi feito continua no aparelho e vai sozinho quando ela volta)
  function faixa(el, e, g) {
    var sit = global.Rede.situacao();
    // com muitos grupos, sobra menos lugar para os nomes no celular
    var quantos = e.grupos.length > 3 ? 2 : 3;
    pintar(el,
      '<button class="faixa__grupo glass" type="button" data-acao="grupo" data-g="' + g.g + '">' + selo(g.g) +
        '<span class="faixa__txt"><b>Grupo ' + g.g + "</b><small>" + esc(nomes(g.membros, quantos, global.Jogo.userId())) + "</small></span></button>" +
      (e.grupos.length > 1
        ? '<div class="faixa__rivais"><span class="faixa__rotulo">Os outros grupos</span><ul class="rivais">' + rivais(e.grupos, g.g) + "</ul></div>"
        : "") +
      som() +
      (sit.estado === "fora"
        ? '<p class="faixa__fora" role="status">' + I.svg("alerta") + "<span>" + esc(sit.motivo) + " O que vocês fizerem fica guardado aqui e vai sozinho quando voltar.</span></p>"
        : ""));
  }

  function som() {
    var mudo = global.Efeitos.mudo();
    var txt = mudo ? "Ligar o som" : "Desligar o som";
    return '<button class="iconbtn glass som" type="button" data-acao="som" aria-label="' + txt + '" title="' + txt + '">' + I.svg(mudo ? "mudo" : "som") + "</button>";
  }

  global.Pecas = {
    pintar: pintar,
    selo: selo,
    pessoas: pessoas,
    nomes: nomes,
    progresso: progresso,
    situacaoDoGrupo: situacaoDoGrupo,
    rivais: rivais,
    cart: cart,
    emTexto: emTexto,
    confirmarRevelar: confirmarRevelar,
    relogio: relogio,
    andarRelogios: andarRelogios,
    faixa: faixa,
    som: som
  };
})(window);
