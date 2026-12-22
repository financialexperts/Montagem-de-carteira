(function (global) {
  "use strict";

  // O resultado: a posição do grupo, o ranking (pódio), o "e se…" do ativo que
  // decidiu a partida, as carteiras de cada grupo por dentro (a conta da
  // planilha da aula) e o que lembrar da aula. É a mesma tela no aparelho do
  // aluno e no projetor do professor.

  var C = global.Carteira;
  var P = global.Partida;
  var F = global.Format;
  var I = global.Icons;
  var E = global.Efeitos;
  var Pecas = global.Pecas;
  var esc = F.esc;

  var lugar = null;
  var fns = null;           // { rever, novo, nova, sair }
  var op = null;            // o que está na tela
  var chave = "";
  var semDecisivo = false;  // o "e se…?" ligado

  function nome(c) { return C.carteira(c).nome; }
  function ordinal(n) { return n + "º"; }
  function pct(pts) { return F.rent(C.emPct(pts)); }

  /* ============ o ranking ============ */
  function disputam() { return op.e.grupos.filter(function (g) { return g.compete; }); }

  // Os concorrentes, já em ordem. Com um grupo só, a disputa é entre as 2
  // carteiras dele e o Tesouro Selic (o dinheiro todo no ativo mais seguro).
  function concorrentes() {
    var zerar = semDecisivo ? C.decisivo().id : null;
    var grupos = disputam();
    if (grupos.length !== 1) {
      return P.ranking(grupos, zerar).map(function (r) {
        return { pos: r.pos, g: r.g, selo: r.g, nome: "Grupo " + r.g, pontos: r.pontos, qual: nome(r.melhor),
          outra: r.outra === null ? "" : nome(r.melhor === "c1" ? "c2" : "c1") + ": " + pct(r.outra) };
      });
    }
    var g = grupos[0];
    var lista = C.CARTEIRAS.filter(function (c) { return g.vale[c.id]; }).map(function (c, i) {
      return { g: g.g, selo: c.nome.replace(/\D/g, "") || i + 1, nome: c.nome, pontos: C.pontos(g.vale[c.id], zerar), qual: "", outra: "" };
    });
    var ref = C.ativo(C.REFERENCIA);
    lista.push({ g: 0, selo: "R$", nome: ref.nome, pontos: C.pontosDe({ id: ref.id, pct: 100 }), qual: "o dinheiro todo nele", outra: "" });
    lista.sort(function (a, b) { return b.pontos - a.pontos; });
    lista.forEach(function (x, i) { x.pos = i && lista[i - 1].pontos === x.pontos ? lista[i - 1].pos : i + 1; });
    return lista;
  }

  function htmlRanking(lista) {
    var meu = op.meu;
    var topo = lista.slice(0, 3);
    var resto = lista.slice(3);
    // empate no alto: um do lado do outro, na ordem dos grupos (sem empate, o 1º
    // fica no meio)
    var lado = topo.length > 1 && topo[0].pos === topo[1].pos;
    return '<ol class="podio' + (lado ? " podio--lado" : "") + '" data-n="' + topo.length + '">' + topo.map(function (x) {
      return '<li class="podio__lugar podio__lugar--' + x.pos + (x.g && x.g === meu && disputam().length > 1 ? " is-meu" : "") + '" data-g="' + x.g + '">' +
        '<span class="podio__selo">' + (x.pos === 1 ? I.svg("coroa") : "") + '<span class="selo selo--xl" data-g="' + x.g + '" aria-hidden="true">' + x.selo + "</span></span>" +
        '<p class="podio__nome">' + x.nome + '</p><p class="podio__v">' + pct(x.pontos) + "</p>" +
        (x.qual ? '<p class="podio__qual">' + x.qual + "</p>" : "") +
        '<div class="podio__degrau"><b>' + ordinal(x.pos) + "</b>" + (x.outra ? "<span>" + x.outra + "</span>" : "") + "</div></li>";
    }).join("") + "</ol>" + (resto.length
      ? '<ol class="podio__resto" start="4">' + resto.map(function (x) {
          return '<li class="colocado' + (x.g === meu ? " is-meu" : "") + '" data-g="' + x.g + '"><b class="colocado__pos">' + ordinal(x.pos) + "</b>" +
            Pecas.selo(x.g) + '<p class="colocado__nome">' + x.nome + "<span>" + x.qual + '</span></p><p class="colocado__v">' + pct(x.pontos) + "</p></li>";
        }).join("") + "</ol>"
      : "");
  }

  /* ============ o "e se…?" ============ */
  // O ativo que mais mexeu decide a partida sozinho. Aqui dá pra ver o ranking
  // como se ele tivesse ficado em 0%: é a parte da aula sobre risco.
  function artigo(x) { return (/^Carteira/.test(x.nome) ? "a " : "o ") + x.nome; }

  function notaDoESe(lista) {
    var d = C.decisivo();
    if (!semDecisivo) return "Foi o ativo que mais mexeu: " + F.rent(d.rent) + ". Veja o ranking como se ele tivesse ficado em 0%.";
    semDecisivo = false;
    var antes = concorrentes();
    semDecisivo = true;
    function primeiros(l) { return l.filter(function (x) { return x.pos === 1; }); }
    var agora = primeiros(lista);
    var quem = F.lista(agora.map(artigo));
    var valor = ", com " + pct(agora[0].pontos) + ". ";
    var igual = F.lista(primeiros(antes).map(artigo)) === quem;
    if (igual) return "Mesmo com ele em 0%, " + quem + (agora.length > 1 ? " continuariam" : " continuaria") + " em 1º lugar" + valor + "Os outros ativos seguraram a carteira.";
    return "Com ele em 0%, " + quem + (agora.length > 1 ? " dividiriam o 1º lugar" : " venceria") + valor + "Depender de um ativo só aumenta o risco.";
  }

  // só aparece se algum grupo tem o ativo (sem ninguém com ele, nada muda)
  function htmlESe(lista) {
    var id = C.decisivo().id;
    var alguem = disputam().some(function (g) {
      return C.CARTEIRAS.some(function (c) { return (g.vale[c.id] || []).some(function (it) { return it.id === id; }); });
    });
    if (!alguem) return "";
    return '<label class="ese"><input type="checkbox" role="switch" data-ese' + (semDecisivo ? " checked" : "") + '><span class="ese__chave" aria-hidden="true"></span>' +
      '<span class="ese__txt"><b>E se o ' + C.decisivo().nome + ' tivesse ficado parado?</b><span class="ese__nota" role="status">' + notaDoESe(lista) + "</span></span></label>";
  }

  /* ============ a abertura ============ */
  // de onde veio o resultado: o ativo que mais ajudou e o que mais atrapalhou
  function origem(itens) {
    var lista = itens.map(function (it) { return { nome: C.ativo(it.id).nome, pts: C.pontosDe(it) }; })
      .sort(function (a, b) { return b.pts - a.pts; });
    var bom = lista[0], ruim = lista[lista.length - 1];
    var out = bom.pts > 0 ? "Quem mais ajudou foi o <strong>" + bom.nome + "</strong> (" + pct(bom.pts) + ")" : "Nenhum ativo dela subiu";
    if (ruim.pts < 0) out += (bom.pts > 0 ? ", e quem mais atrapalhou foi o " : ". Quem mais atrapalhou foi o ") + "<strong>" + ruim.nome + "</strong> (" + pct(ruim.pts) + ")";
    return out + ".";
  }

  function htmlDinheiro(pontos) {
    var ref = C.ativo(C.REFERENCIA);
    return '<p class="abre__conta"><span>' + F.moneyInt(C.REGRAS.dinheiro) + "</span>" + I.svg("vai") + "<b>" + F.moneyInt(C.emDinheiro(pontos)) + "</b></p>" +
      '<p class="abre__ref">No ' + ref.nome + ", virariam " + F.moneyInt(C.emDinheiro(C.pontosDe({ id: ref.id, pct: 100 }))) + ".</p>";
  }

  function doGrupo(n) { return op.e.grupos.filter(function (g) { return g.g === n; })[0]; }

  // no projetor, com mais de um grupo em 1º: quem são eles, no lugar da
  // carteira de um só
  function htmlEmpate(empate) {
    var n = empate.length;
    return '<section class="abre card is-venceu" data-g="0"><p class="card__kicker intro__tag">' + I.svg("trofeu") + 'Resultado</p><h1 tabindex="-1">Empate: Grupos\u00a0' +
      F.lista(empate.map(function (y) { return y.g; })) + '</h1><p class="abre__txt">' + (n === 2 ? "Os dois" : "Os " + n) + " renderam <strong>" + pct(empate[0].pontos) + "</strong>.</p>" +
      htmlDinheiro(empate[0].pontos) + '<ul class="abre__empate">' + empate.map(function (y) {
        return "<li>" + Pecas.selo(y.g) + "<p><b>Grupo " + y.g + "</b><span>" + esc(Pecas.nomes(doGrupo(y.g).membros, 6)) + "</span></p></li>";
      }).join("") + "</ul></section>";
  }

  var cartao = null;        // a carteira desenhada embaixo da abertura (no computador)

  function htmlAbre() {
    cartao = null;
    var rank = P.ranking(disputam());
    var meu = op.meu ? rank.filter(function (x) { return x.g === op.meu; })[0] : null;
    var g = op.meu || 0;
    var kicker = op.meu ? "Grupo " + op.meu : "Resultado";
    var titulo, corpo = "", venceu = false;

    if (!rank.length) {
      titulo = "Nenhum grupo completou uma carteira";
    } else if (op.meu && !meu) {
      titulo = "Desta vez, vocês ficaram fora do ranking";
      corpo = '<p class="abre__txt">Nenhuma das carteiras do grupo ficou completa. Vejam como os outros montaram as deles.</p>';
    } else {
      // no projetor (e para quem está só vendo), quem abre é o vencedor
      var x = meu || rank[0];
      var empate = rank.filter(function (y) { return y.pos === x.pos; });
      g = x.g;
      venceu = x.pos === 1;
      if (rank.length === 1) {
        kicker = "Grupo " + x.g;
        titulo = "A " + nome(x.melhor) + " rendeu " + pct(x.pontos);
      } else if (meu) {
        titulo = !venceu ? "Vocês ficaram em " + ordinal(x.pos) + " lugar" : empate.length > 1 ? "Empate no 1º lugar!" : "Vocês venceram!";
      } else {
        titulo = "O Grupo " + x.g + " venceu!";
      }
      if (!meu && empate.length > 1) return htmlEmpate(empate);
      var membros = doGrupo(x.g).membros;
      corpo = (rank.length > 1 ? '<p class="abre__txt">A ' + nome(x.melhor) + (meu ? " de vocês" : "") + " rendeu <strong>" + pct(x.pontos) + "</strong>.</p>" : "") +
        htmlDinheiro(x.pontos) + '<p class="abre__origem">' + origem(doGrupo(x.g).vale[x.melhor]) + "</p>" +
        (meu ? "" : '<p class="abre__quem">' + Pecas.pessoas(membros, 6) + "<span>" + esc(F.lista(membros.map(function (m) { return F.primeiro(m.nome); }))) + "</span></p>") +
        '<div class="abre__cart" aria-hidden="true"></div>';
      cartao = { g: x.g, id: x.melhor, itens: doGrupo(x.g).vale[x.melhor], info: "Rendeu " + pct(x.pontos),
        fecho: rank.length > 1 ? "<b>" + ordinal(x.pos) + "</b>" : I.svg("trofeu") };
    }
    return '<section class="abre card' + (venceu ? " is-venceu" : "") + '" data-g="' + g + '"><p class="card__kicker intro__tag">' + I.svg("trofeu") + kicker +
      '</p><h1 tabindex="-1">' + titulo + "</h1>" + corpo + "</section>";
  }

  /* ============ as carteiras por dentro ============ */
  // a mesma conta da planilha: distribuição × rentabilidade, e a soma
  function tabela(c, itens, vale) {
    if (!itens) return '<div class="conta"><p class="conta__nome">' + c.nome + '</p><p class="conta__vazia">Não ficou completa.</p></div>';
    return '<div class="conta' + (vale ? " is-vale" : "") + '"><p class="conta__nome">' + c.nome + (vale ? "<span>a que valeu</span>" : "") + "</p>" +
      '<table class="conta__tab"><thead><tr><th scope="col">Ativo</th><th scope="col"><abbr title="Distribuição">Dist.</abbr></th><th scope="col"><abbr title="Rentabilidade">Rent.</abbr></th><th scope="col">Resultado</th></tr></thead><tbody>' +
      itens.slice().sort(function (a, b) { return b.pct - a.pct; }).map(function (it) {
        var a = C.ativo(it.id);
        var pts = C.pontosDe(it);
        return '<tr><th scope="row">' + a.nome + "</th><td>" + it.pct + "%</td><td>" + F.rent(a.rent) + '</td><td class="' + (pts < 0 ? "is-neg" : "") + '">' + pct(pts) + "</td></tr>";
      }).join("") + '</tbody><tfoot><tr><th scope="row">Total</th><td>100%</td><td></td><td class="' + (C.pontos(itens) < 0 ? "is-neg" : "") + '">' + pct(C.pontos(itens)) + "</td></tr></tfoot></table></div>";
  }

  function htmlDentro() {
    var rank = P.ranking(disputam());
    var fora = op.e.grupos.filter(function (g) { return !g.compete; });
    // o próprio grupo (ou o vencedor, no projetor) já vem aberto
    var aberto = op.meu || (rank[0] && rank[0].g);
    return '<section class="dentro"><h2 class="invcard__title">As carteiras por dentro</h2>' +
      '<p class="invcard__sub">Em cada ativo: a distribuição × a rentabilidade dele. O resultado da carteira é a soma.</p>' +
      rank.map(function (r) {
        var g = op.e.grupos.filter(function (x) { return x.g === r.g; })[0];
        return '<details class="grupo-dentro card" data-g="' + g.g + '"' + (g.g === aberto ? " open" : "") + "><summary>" + Pecas.selo(g.g) +
          '<span class="grupo-dentro__nome">Grupo ' + g.g + "<small>" + esc(Pecas.nomes(g.membros, 6)) + '</small></span><b>' + pct(r.pontos) + "</b></summary>" +
          '<div class="contas">' + C.CARTEIRAS.map(function (c) { return tabela(c, g.vale[c.id], r.melhor === c.id); }).join("") + "</div></details>";
      }).join("") +
      (fora.length ? '<p class="dentro__fora">Fora do ranking, sem nenhuma carteira completa: ' + F.lista(fora.map(function (g) { return "Grupo " + g.g; })) + ".</p>" : "") + "</section>";
  }

  /* ============ a tela ============ */
  function htmlBotoes() {
    function botao(id, icone, txt, forte) {
      return '<button class="btn glass fx ' + (forte ? "btn--primary" : "btn--ghost") + '" type="button" data-fim="' + id + '">' + (icone ? I.svg(icone) : "") + txt + "</button>";
    }
    var rever = disputam().length ? botao("rever", "repetir", "Rever a revelação") : "";
    if (op.telao) return '<div class="fim-botoes">' + botao("sair", "", "Sair do modo professor") + rever + botao("nova", "vai", "Nova partida", true) + "</div>";
    return '<div class="fim-botoes">' + rever + (P.ehLivre(op.e.p) || !op.e.comProfessor
      ? botao("novo", "vai", "Jogar de novo", true)
      : '<p class="fim-espera">Quando o professor abrir outra partida, ela aparece aqui sozinha.</p>') + "</div>";
  }

  function tituloDoRanking() {
    if (semDecisivo) return "Se o " + C.decisivo().nome + " tivesse ficado em 0%";
    return disputam().length === 1 ? "O grupo contra o Tesouro Selic" : "Ranking dos grupos";
  }

  function desenhar() {
    var lista = concorrentes();
    lugar.classList.add("resultado");
    lugar.classList.remove("is-anima");
    lugar.classList.toggle("is-telao", !!op.telao);
    lugar.innerHTML = htmlAbre() + (lista.length
      ? '<section class="ranking card"><h2 class="invcard__title">' + tituloDoRanking() + "</h2>" +
          '<div class="ranking__corpo">' + htmlRanking(lista) + "</div>" + htmlESe(lista) + "</section>" + htmlBotoes() + htmlDentro()
      : htmlBotoes()) +
      '<section class="lembrar card"><h2 class="invcard__title">' + I.svg("lampada") + "O que lembrar dessa aula</h2><ol>" +
        C.LEMBRAR.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ol></section>";
    if (!cartao) return;
    var x = Pecas.cart(cartao.id);
    lugar.querySelector(".abre__cart").appendChild(x.el);
    x.mostrar(cartao);
  }

  // novo: { e: o estado da partida, meu: o número do grupo (ou 0), telao }
  // animar = o resultado acabou de sair (o pódio sobe, com festa)
  function mostrar(novo, animar) {
    // só redesenha quando muda alguma coisa que aparece aqui
    var k = JSON.stringify([novo.e.p, novo.e.revelada, novo.meu, !!novo.telao, novo.e.comProfessor, novo.e.grupos.map(function (g) {
      return [g.g, g.vale, g.membros.map(function (m) { return m.nome; })];
    })]);
    if (k === chave && !animar) return;
    if (!op || op.e.p !== novo.e.p) semDecisivo = false;
    chave = k;
    op = novo;
    if (animar) semDecisivo = false;
    desenhar();
    if (animar) festa();
  }

  function festa() {
    lugar.classList.add("is-anima");
    global.scrollTo(0, 0);
    var h = lugar.querySelector("h1");
    if (h) h.focus({ preventScroll: true });
    var rank = P.ranking(disputam());
    if (!rank.length) return;
    var primeiros = rank.filter(function (r) { return r.pos === 1; }).map(function (r) { return r.g; });
    var venceu = op.telao || !op.meu || primeiros.indexOf(op.meu) >= 0;
    if (op.comSom) E.tocar("fim");
    if (!venceu) return;
    var tons = primeiros.map(function (g) { return getComputedStyle(document.documentElement).getPropertyValue("--g" + g).trim(); });
    setTimeout(function () { E.confete(0, tons); }, 500);
    setTimeout(function () { E.confete(0, tons); }, 1500);
    E.vibrar([80, 60, 80, 60, 200]);
  }

  function montar(section, f) {
    lugar = section;
    fns = f;
    lugar.addEventListener("click", function (e) {
      var b = e.target.closest("[data-fim]");
      if (b) fns[b.getAttribute("data-fim")]();
    });
    lugar.addEventListener("change", function (e) {
      if (!e.target.hasAttribute("data-ese")) return;
      semDecisivo = e.target.checked;
      var lista = concorrentes();
      lugar.classList.add("is-anima");
      lugar.querySelector(".ranking h2").textContent = tituloDoRanking();
      lugar.querySelector(".ranking__corpo").innerHTML = htmlRanking(lista);
      lugar.querySelector(".ese__nota").textContent = notaDoESe(lista);
      E.tocar("carta");
    });
  }

  global.Resultado = {
    montar: montar,
    mostrar: mostrar,
    // esquece o que estava desenhado (a tela vai mostrar outra coisa)
    limpar: function () { chave = ""; op = null; if (lugar) lugar.innerHTML = ""; }
  };
})(window);
