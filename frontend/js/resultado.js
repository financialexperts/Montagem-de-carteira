(function (global) {
  "use strict";

  // O resultado: quem venceu, o ranking dos grupos (o pódio), a carteira do
  // grupo, quanto cada ativo rendeu, a conta das carteiras de cada um (a da
  // planilha da aula) e o que lembrar da aula. É a mesma tela no aparelho do
  // aluno e no projetor do professor. O ranking é sempre de um grupo contra o
  // outro: os ativos aparecem na ordem do slide, sem posição.

  var C = global.Carteira;
  var P = global.Partida;
  var F = global.Format;
  var I = global.Icons;
  var E = global.Efeitos;
  var Anel = global.Anel;
  var Pecas = global.Pecas;
  var esc = F.esc;

  var EXEMPLO = 1000;       // o mesmo da revelação: "R$ 1.000 viraram…"

  var lugar = null;
  var fns = null;           // { rever, novo, nova, sair }
  var op = null;            // o que está na tela
  var lista = [];           // a classificação (Partida.classificacao)
  var chave = "";

  function ordinal(n) { return n + "º"; }
  function pct(pts) { return F.rent(C.emPct(pts)); }
  function doGrupo(n) { return op.e.grupos.filter(function (g) { return g.g === n; })[0]; }
  function ehMeu(x) { return x.g === op.meu; }
  function voces(sim) { return sim ? ' <span class="voces">vocês</span>' : ""; }

  // os que dividem a posição com este (ele mesmo também conta)
  function juntoCom(x) { return lista.filter(function (y) { return y.pos === x.pos; }); }
  // ninguém mais jogou: não tem disputa, só quanto o grupo rendeu
  function soUm() { return op.e.grupos.length === 1; }

  /* ============ o alto da página ============ */
  function virou(pontos) { return F.moneyInt(C.REGRAS.dinheiro) + " viraram <strong>" + F.moneyInt(C.emDinheiro(pontos)) + "</strong>."; }
  function rendeu(pontos) { return "<strong>" + pct(pontos) + "</strong>: " + virou(pontos); }

  // Um grupo contra o outro, em dinheiro: quem venceu, contra o que veio logo
  // atrás; e os outros, contra quem venceu. (A diferença é a dos valores como
  // aparecem na página, já sem os centavos.)
  function contra(x) {
    var y = lista.filter(function (z) { return x.pos === 1 ? z.pos > 1 : z.pos === 1; })[0];
    if (!y) return "";
    var eles = juntoCom(y).map(function (z) { return z.g; });
    var varios = eles.length > 1;
    var quais = varios ? "s Grupos " + F.lista(eles) : " Grupo " + eles[0];
    if (x.pontos === y.pontos) {
      return x.pos === 1 ? " Deu empate com o" + quais + ", e a outra carteira de cada um decidiu."
        : " Deu empate com o" + quais + ", que " + (varios ? "venceram" : "venceu") + " pela outra carteira.";
    }
    var dif = Math.abs(Math.round(C.emDinheiro(x.pontos)) - Math.round(C.emDinheiro(y.pontos)));
    var mais = "<strong>" + (dif ? F.moneyInt(dif) : "centavos") + " a mais</strong>";
    return x.pos === 1 ? " São " + mais + " que o" + quais + "." : " O" + quais + (varios ? " venceram" : " venceu") + " com " + mais + ".";
  }

  // para o aluno, o lugar do grupo dele; no projetor (e para quem só está
  // vendo), quem venceu
  function abertura() {
    if (!lista.length) return { titulo: "Nenhum grupo completou uma carteira", txt: "Para entrar no ranking, pelo menos uma das 2 carteiras precisa ficar completa." };
    var primeiro = lista[0];
    var x = lista.filter(ehMeu)[0];
    if (soUm()) {
      return { kicker: "Grupo " + primeiro.g, venceu: true, titulo: (x ? "Vocês renderam " : "O grupo rendeu ") + pct(primeiro.pontos),
        txt: virou(primeiro.pontos) + " Só este grupo jogou: com 2 ou mais, é um grupo contra o outro." };
    }
    if (op.meu && !x) {
      return { kicker: "Grupo " + op.meu, titulo: "Vocês ficaram fora do ranking", txt: "Nenhuma das 2 carteiras do grupo ficou completa. Vejam como os outros montaram as deles." };
    }
    var empate = juntoCom(x || primeiro).length > 1;
    if (x) {
      return { kicker: "Grupo " + x.g, venceu: x.pos === 1,
        titulo: x.pos === 1 ? (empate ? "Empate no 1º lugar!" : "Vocês venceram!") : "Vocês " + (empate ? "empataram" : "ficaram") + " em " + ordinal(x.pos) + " lugar",
        txt: "Vocês renderam " + rendeu(x.pontos) + contra(x) };
    }
    if (empate) {
      var estes = juntoCom(primeiro);
      return { venceu: true, titulo: "Empate no 1º lugar!", txt: "Os Grupos " + F.lista(estes.map(function (y) { return y.g; })) + " renderam " + rendeu(primeiro.pontos) + contra(primeiro) };
    }
    return { venceu: true, titulo: "O Grupo " + primeiro.g + " venceu!", txt: "Eles renderam " + rendeu(primeiro.pontos) + contra(primeiro) };
  }

  function htmlAbre() {
    var a = abertura();
    return '<header class="abre' + (a.venceu ? " is-venceu" : "") + '"><p class="card__kicker intro__tag">' + I.svg("trofeu") + (a.kicker ? a.kicker + ": resultado" : "Resultado") +
      '</p><h1 tabindex="-1">' + a.titulo + '</h1><p class="intro__lead">' + a.txt + "</p></header>";
  }

  /* ============ o ranking ============ */
  // Um degrau para cada grupo, com o 1º no meio. No celular só cabem 3 lado a
  // lado: o 4º e o 5º viram linhas embaixo (jogo.css).
  function htmlRanking() {
    // empate no alto: um do lado do outro, na ordem dos grupos
    var lado = lista.length > 1 && lista[1].pos === 1;
    return '<section class="ranking card"><h2 class="invcard__title">Ranking dos grupos</h2>' +
      '<p class="invcard__sub">' + (soUm() ? "Desta vez, só um grupo jogou." : "Cada grupo entrou com o melhor resultado dele.") + "</p>" +
      '<ol class="podio' + (lado ? " podio--lado" : "") + '" data-n="' + lista.length + '">' + lista.map(function (x) {
        return '<li class="podio__lugar podio__lugar--' + x.pos + (ehMeu(x) ? " is-meu" : "") + '"><span class="podio__medalha">' + (x.pos === 1 && !soUm() ? I.svg("coroa") : "") + Anel.medalha(x.itens, x.g) + "</span>" +
          '<div class="podio__quem"><p class="podio__nome">' + x.nome + voces(ehMeu(x)) + '</p><p class="podio__gente">' + esc(Pecas.nomes(doGrupo(x.g).membros, 3)) + "</p></div>" +
          '<p class="podio__v">' + pct(x.pontos) + '</p><div class="podio__degrau"><b>' + ordinal(x.pos) + "</b></div></li>";
      }).join("") + "</ol></section>";
  }

  // a carteira de onde veio o resultado: a do grupo do aluno ou, no projetor, a
  // de quem venceu. (Com mais de um grupo em 1º, ela não aparece.)
  function htmlValeu() {
    var x = lista.filter(ehMeu)[0];
    if (!x && (op.meu || juntoCom(lista[0]).length > 1)) return "";
    x = x || lista[0];
    return Anel.cartao({
      titulo: ehMeu(x) ? "A carteira de vocês" : "A carteira do Grupo " + x.g,
      sub: !doGrupo(x.g).completo ? "Foi a única que ficou completa." : "Das 2 que " + (ehMeu(x) ? "vocês montaram" : "o grupo montou") + ", foi a que mais rendeu.",
      itens: x.itens, valor: pct(x.pontos), rotulo: "rendeu"
    });
  }

  /* ============ os ativos ============ */
  // quanto cada um rendeu, por categoria, com um aviso no que mais rendeu
  function htmlAtivos() {
    var maior = C.ATIVOS.reduce(function (m, a) { return a.rent > m.rent ? a : m; });
    return '<section class="rendeu card"><h2 class="invcard__title">Quanto cada ativo rendeu</h2><p class="invcard__sub">E quanto virariam ' + F.moneyInt(EXEMPLO) + " em cada um.</p>" +
      '<div class="rendeu__cats">' + C.CATEGORIAS.map(function (cat) {
        return '<div class="rendeu__cat"><h3 data-cat="' + cat.id + '"><span class="legenda__icone">' + I.svg(cat.icone) + "</span>" + cat.nome + "</h3><ul>" +
          C.ATIVOS.filter(function (a) { return a.cat === cat.id; }).map(function (a) {
            return '<li data-ativo="' + a.id + '"><span class="ponto" aria-hidden="true"></span><span class="rendeu__nome">' + a.nome + "<small>" + F.moneyInt(EXEMPLO * (1 + a.rent / 100)) +
              (a === maior ? '<em>o que mais rendeu</em>' : "") + "</small></span><b" + (a.rent < 0 ? ' class="is-neg"' : "") + ">" + F.rent(a.rent) + "</b></li>";
          }).join("") + "</ul></div>";
      }).join("") + "</div></section>";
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
    return '<section class="dentro"><h2 class="invcard__title">As carteiras de cada grupo</h2>' +
      '<p class="invcard__sub">Toque num grupo para ver a conta: em cada ativo, a distribuição × a rentabilidade dele. A soma é o resultado da carteira.</p>' +
      lista.map(function (x) {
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
      ? '<div class="resultado__corpo' + (valeu ? "" : " is-so") + '">' + htmlRanking() + valeu + "</div>" + htmlBotoes() + htmlAtivos() + htmlDentro()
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
