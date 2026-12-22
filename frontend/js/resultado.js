(function (global) {
  "use strict";

  // O resultado: quem venceu, o ranking dos grupos (o pódio), a carteira que
  // valeu, a conta das carteiras de cada grupo (a da planilha da aula) e o que
  // lembrar da aula. É a mesma tela no aparelho do aluno e no projetor do
  // professor. O ranking é sempre dos grupos: os ativos aparecem só dentro da
  // carteira de cada um, na ordem do slide.

  var C = global.Carteira;
  var P = global.Partida;
  var F = global.Format;
  var I = global.Icons;
  var E = global.Efeitos;
  var Anel = global.Anel;
  var Pecas = global.Pecas;
  var esc = F.esc;

  var lugar = null;
  var fns = null;           // { rever, novo, nova, sair }
  var op = null;            // o que está na tela
  var lista = [];           // a classificação (Partida.classificacao)
  var chave = "";

  function nome(c) { return C.carteira(c).nome; }
  function ordinal(n) { return n + "º"; }
  function pct(pts) { return F.rent(C.emPct(pts)); }
  function doGrupo(n) { return op.e.grupos.filter(function (g) { return g.g === n; })[0]; }
  function ehMeu(x) { return !x.sozinho && x.g === op.meu; }
  function voces(sim) { return sim ? ' <span class="voces">vocês</span>' : ""; }

  // os que dividem a posição com este (ele mesmo também conta)
  function juntoCom(x) { return lista.filter(function (y) { return y.pos === x.pos; }); }

  /* ============ o alto da página ============ */
  function virou(pontos) { return F.moneyInt(C.REGRAS.dinheiro) + " viraram <strong>" + F.moneyInt(C.emDinheiro(pontos)) + "</strong>."; }
  function rendeu(pontos) { return "<strong>" + pct(pontos) + "</strong>: " + virou(pontos); }

  // para o aluno, o lugar do grupo dele; no projetor (e para quem só está
  // vendo), quem venceu
  function abertura() {
    if (!lista.length) return { titulo: "Nenhum grupo completou uma carteira", txt: "Para entrar no ranking, pelo menos uma das 2 carteiras precisa ficar completa." };
    var primeiro = lista[0];
    if (primeiro.sozinho) {
      return { kicker: "Grupo " + primeiro.g, venceu: true,
        titulo: lista.length === 1 ? "A " + primeiro.nome + " rendeu " + pct(primeiro.pontos)
          : lista[1].pos === 1 ? "As 2 carteiras renderam igual" : "A " + primeiro.nome + " rendeu mais!",
        txt: lista.length === 1 ? virou(primeiro.pontos) : (lista[1].pos === 1 ? "Cada uma rendeu " : "Ela rendeu ") + rendeu(primeiro.pontos) };
    }
    var x = lista.filter(ehMeu)[0];
    if (op.meu && !x) {
      return { kicker: "Grupo " + op.meu, titulo: "Vocês ficaram fora do ranking", txt: "Nenhuma das 2 carteiras do grupo ficou completa. Vejam como os outros montaram as deles." };
    }
    var empate = juntoCom(x || primeiro).length > 1;
    if (x) {
      return { kicker: "Grupo " + x.g, venceu: x.pos === 1,
        titulo: x.pos === 1 ? (empate ? "Empate no 1º lugar!" : "Vocês venceram!") : "Vocês " + (empate ? "empataram" : "ficaram") + " em " + ordinal(x.pos) + " lugar",
        txt: "A " + nome(x.carteira) + " de vocês rendeu " + rendeu(x.pontos) };
    }
    if (empate) {
      var estes = juntoCom(primeiro);
      return { venceu: true, titulo: "Empate no 1º lugar!", txt: "Os Grupos " + F.lista(estes.map(function (y) { return y.g; })) + " renderam " + rendeu(primeiro.pontos) };
    }
    return { venceu: true, titulo: "O Grupo " + primeiro.g + " venceu!", txt: "A " + nome(primeiro.carteira) + " deles rendeu " + rendeu(primeiro.pontos) };
  }

  function htmlAbre() {
    var a = abertura();
    return '<header class="abre' + (a.venceu ? " is-venceu" : "") + '"><p class="card__kicker intro__tag">' + I.svg("trofeu") + (a.kicker ? a.kicker + ": resultado" : "Resultado") +
      '</p><h1 tabindex="-1">' + a.titulo + '</h1><p class="intro__lead">' + a.txt + "</p></header>";
  }

  /* ============ o ranking ============ */
  function integrantes(x) { return x.sozinho ? "" : esc(Pecas.nomes(doGrupo(x.g).membros, 3)); }

  // Um degrau para cada grupo, com o 1º no meio. No celular só cabem 3 lado a
  // lado: o 4º e o 5º viram linhas embaixo (jogo.css).
  function htmlRanking() {
    // empate no alto: um do lado do outro, na ordem dos grupos
    var lado = lista.length > 1 && lista[1].pos === 1;
    var so = lista[0].sozinho;
    return '<section class="ranking card"><h2 class="invcard__title">' + (so ? "As carteiras do Grupo " + lista[0].g : "Ranking dos grupos") + "</h2>" +
      '<p class="invcard__sub">' + (so ? "A rentabilidade de cada carteira."
        : "Vale a carteira que mais rendeu em cada grupo." + (lista.some(function (x) { return x.desempate; }) ? " Deu empate, e a outra carteira decidiu." : "")) + "</p>" +
      '<ol class="podio' + (lado ? " podio--lado" : "") + '" data-n="' + lista.length + '">' + lista.map(function (x) {
        return '<li class="podio__lugar podio__lugar--' + x.pos + (ehMeu(x) ? " is-meu" : "") + '"><span class="podio__medalha">' + (x.pos === 1 ? I.svg("coroa") : "") + Anel.medalha(x.itens, x.numero) + "</span>" +
          '<div class="podio__quem"><p class="podio__nome">' + x.nome + voces(ehMeu(x)) + "</p>" + (so ? "" : '<p class="podio__qual">' + nome(x.carteira) + "</p>") + "</div>" +
          '<p class="podio__v">' + pct(x.pontos) + '</p><div class="podio__degrau"><b>' + ordinal(x.pos) + "</b></div></li>";
      }).join("") + "</ol></section>";
  }

  // a carteira que valeu: a do grupo do aluno ou, no projetor, a campeã. (Com
  // mais de um grupo em 1º, não existe uma campeã só: ela não aparece.)
  function htmlValeu() {
    var x = lista.filter(ehMeu)[0];
    if (!x && (op.meu && !lista[0].sozinho || juntoCom(lista[0]).length > 1)) return "";
    x = x || lista[0];
    return Anel.cartao({
      titulo: ehMeu(x) ? "A carteira de vocês" : x.sozinho ? "A carteira que mais rendeu" : "A carteira campeã",
      sub: x.sozinho ? x.nome : ehMeu(x) ? nome(x.carteira) + ", a que mais rendeu" : nome(x.carteira) + " do Grupo " + x.g + ": " + integrantes(x),
      itens: x.itens, valor: pct(x.pontos), rotulo: "rendeu"
    });
  }

  /* ============ as carteiras por dentro ============ */
  // a mesma conta da planilha: distribuição × rentabilidade, e a soma
  function conta(c, itens, vale) {
    if (!itens) return '<div class="conta conta--vazia"><p class="conta__nome">' + c.nome + "</p><p>Não ficou completa.</p></div>";
    var total = C.pontos(itens);
    return '<div class="conta' + (vale ? " is-vale" : "") + '"><p class="conta__nome">' + c.nome + (vale ? "<span>a que valeu</span>" : "") + "</p>" +
      '<table class="conta__tab"><thead><tr><th scope="col">Ativo</th><th scope="col"><abbr title="Distribuição">Dist.</abbr></th><th scope="col"><abbr title="Rentabilidade">Rent.</abbr></th><th scope="col">Resultado</th></tr></thead><tbody>' +
      itens.map(function (it) {
        var pts = C.pontosDe(it);
        return '<tr data-ativo="' + it.id + '"><th scope="row"><span class="ponto" aria-hidden="true"></span>' + C.ativo(it.id).nome + "</th><td>" + it.pct + "%</td><td>" + F.rent(C.ativo(it.id).rent) +
          "</td><td" + (pts < 0 ? ' class="is-neg"' : "") + ">" + pct(pts) + "</td></tr>";
      }).join("") + '</tbody><tfoot><tr><th scope="row">Total</th><td>100%</td><td></td><td' + (total < 0 ? ' class="is-neg"' : "") + ">" + pct(total) + "</td></tr></tfoot></table></div>";
  }

  function htmlDentro() {
    var fora = op.e.grupos.filter(function (g) { return !g.compete; });
    var ordem = lista[0].sozinho ? [lista[0]] : lista;
    return '<section class="dentro"><h2 class="invcard__title">As carteiras de cada grupo</h2>' +
      '<p class="invcard__sub">Toque num grupo para ver a conta: em cada ativo, a distribuição × a rentabilidade dele. A soma é o resultado da carteira.</p>' +
      ordem.map(function (x) {
        var g = doGrupo(x.g);
        return '<details class="grupo-dentro card"><summary>' + Anel.medalha(x.itens, x.g) + '<span class="grupo-dentro__nome">Grupo ' + x.g + voces(ehMeu(x)) +
          "<small>" + esc(Pecas.nomes(g.membros, 6)) + "</small></span><b>" + pct(x.pontos) + "</b></summary>" +
          '<div class="contas">' + C.CARTEIRAS.map(function (c) { return conta(c, g.vale[c.id], x.carteira === c.id); }).join("") + "</div></details>";
      }).join("") +
      (fora.length ? '<p class="dentro__fora">Fora do ranking, sem nenhuma carteira completa: ' + F.lista(fora.map(function (g) { return "Grupo " + g.g; })) + ".</p>" : "") + "</section>";
  }

  /* ============ a tela ============ */
  function htmlBotoes() {
    function botao(id, icone, txt, forte) {
      return '<button class="btn glass fx ' + (forte ? "btn--primary" : "btn--ghost") + '" type="button" data-fim="' + id + '">' + (icone ? I.svg(icone) : "") + txt + "</button>";
    }
    var rever = lista.length ? botao("rever", "repetir", "Rever a revelação") : "";
    if (op.telao) return '<div class="fim-botoes">' + botao("sair", "", "Sair do modo professor") + rever + botao("nova", "vai", "Nova partida", true) + "</div>";
    return '<div class="fim-botoes">' + rever + (P.ehLivre(op.e.p) || !op.e.comProfessor
      ? botao("novo", "vai", "Jogar de novo", true)
      : '<p class="fim-espera">Quando o professor abrir outra partida, ela aparece aqui sozinha.</p>') + "</div>";
  }

  function desenhar() {
    var valeu = lista.length ? htmlValeu() : "";
    lugar.classList.add("resultado");
    lugar.classList.remove("is-anima");
    lugar.classList.toggle("is-telao", !!op.telao);
    lugar.innerHTML = htmlAbre() + (lista.length
      ? '<div class="resultado__corpo' + (valeu ? "" : " is-so") + '">' + htmlRanking() + valeu + "</div>" + htmlBotoes() + htmlDentro()
      : htmlBotoes()) +
      '<section class="lembrar card"><h2 class="invcard__title">' + I.svg("lampada") + "O que lembrar dessa aula</h2><ol>" +
        C.LEMBRAR.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ol></section>";
  }

  // novo: { e: o estado da partida, meu: o número do grupo (ou 0), telao }
  // animar = o resultado acabou de sair (o pódio sobe, com festa)
  function mostrar(novo, animar) {
    // só redesenha quando muda alguma coisa que aparece aqui
    var k = JSON.stringify([novo.e.p, novo.e.revelada, novo.meu, !!novo.telao, novo.e.comProfessor, novo.e.grupos.map(function (g) {
      return [g.g, g.vale, g.membros.map(function (m) { return m.nome; })];
    })]);
    if (k === chave && !animar) return;
    chave = k;
    op = novo;
    lista = P.classificacao(op.e.grupos);
    desenhar();
    if (animar) festa();
  }

  function festa() {
    lugar.classList.add("is-anima");
    global.scrollTo(0, 0);
    var h = lugar.querySelector("h1");
    if (h) h.focus({ preventScroll: true });
    if (!lista.length) return;
    if (op.comSom) E.tocar("fim");
    if (!abertura().venceu) return;
    setTimeout(function () { E.confete(); }, 500);
    E.vibrar([80, 60, 80, 60, 200]);
  }

  function montar(section, f) {
    lugar = section;
    fns = f;
    lugar.addEventListener("click", function (e) {
      var b = e.target.closest("[data-fim]");
      if (b) fns[b.getAttribute("data-fim")]();
    });
  }

  global.Resultado = { montar: montar, mostrar: mostrar };
})(window);
