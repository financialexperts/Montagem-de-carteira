(function (global) {
  "use strict";

  // A entrada do jogo: o nome do aluno e o grupo dele (o professor diz qual é
  // na sala). Aqui também se decide em qual partida ele vai cair:
  //   - um professor abriu partida: é nela;
  //   - mais de um professor abriu (duas turmas ao mesmo tempo): o aluno diz
  //     de quem é a turma dele;
  //   - ninguém abriu: a partida livre do dia.

  var C = global.Carteira;
  var P = global.Partida;
  var R = global.Rede;
  var J = global.Jogo;
  var F = global.Format;
  var I = global.Icons;
  var Pecas = global.Pecas;
  var esc = F.esc;

  function el(id) { return document.getElementById(id); }

  var grupo = 0;            // o grupo marcado
  var recusadas = {};       // as partidas em que o aluno disse "não é a minha turma"
  var escolhida = "";       // com mais de um professor, a partida escolhida
  var mexeuNoNome = false;
  var aoEntrar = null;
  var aoVoltar = null;

  /* ============ qual partida ============ */
  function alvo() {
    // trocando de grupo: a partida é a mesma
    var eu = J.eu();
    if (eu) return { p: eu.p, estado: J.partida(), abertas: [], recusou: false, anterior: "" };

    var d = J.dados();
    var agora = R.agora();
    var todas = P.abertas(d, agora);
    var abertas = todas.filter(function (x) { return !recusadas[x.p]; });
    if (abertas.length) {
      var uma = abertas.length === 1 ? abertas[0] : abertas.filter(function (x) { return x.p === escolhida; })[0];
      return { p: uma ? uma.p : "", estado: uma ? P.estado(uma.p, d, agora) : null, abertas: abertas, recusou: false, anterior: "" };
    }
    var l = P.livre(d, agora);
    // a última já terminou: quem entra agora começa outra
    var acabou = !!(l.atual && l.atual.revelada);
    return {
      p: l.atual && !acabou ? l.atual.p : l.proxima,
      estado: acabou ? null : l.atual,
      abertas: [],
      recusou: todas.length > 0,
      anterior: acabou ? l.atual.p : ""
    };
  }

  /* ============ desenhar ============ */
  var carts = {};

  function montar() {
    // os 5 grupos
    var html = "";
    for (var g = 1; g <= C.REGRAS.grupos; g++) {
      html += '<label class="grupo" data-g="' + g + '"><input type="radio" name="grupo" value="' + g + '" aria-label="Grupo ' + g + '">' +
        '<span class="grupo__card"><span class="grupo__n">' + g + '</span><span class="grupo__qtd"></span></span></label>';
    }
    el("entrada-grupos").innerHTML = html;

    // as 2 carteiras do "como funciona": cartas sem nome nenhum, pra não
    // sugerir ativo pra ninguém
    var exemplo = { c1: [30, 15, 25, 10, 20], c2: [60, 40] };
    C.CARTEIRAS.forEach(function (c) {
      var x = carts[c.id] = Pecas.cart(c.id);
      document.querySelector('[data-demo="' + c.id + '"]').appendChild(x.el);
      x.exemplo = exemplo[c.id].map(function (p, i) { return { id: "exemplo" + i, pct: p }; });
    });

    el("entrada-grupos").addEventListener("change", function (e) {
      grupo = Number(e.target.value);
      erro("");
      global.Efeitos.tocar("passo");
      atualizar();
    });
    el("entrada-nome").addEventListener("input", function () { mexeuNoNome = true; erro(""); });
    el("entrada-partida").addEventListener("change", function (e) {
      if (e.target.name === "turma") { escolhida = e.target.value; erro(""); atualizar(); }
    });
    el("form-entrada").addEventListener("click", function (e) {
      var b = e.target.closest("[data-entrada]");
      if (!b) return;
      var a = alvo();
      var acao = b.getAttribute("data-entrada");
      if (acao === "nao-e") a.abertas.forEach(function (x) { recusadas[x.p] = true; });
      else if (acao === "mostrar") { recusadas = {}; escolhida = ""; }
      else if (acao === "resultado") { J.assistir(a.anterior || a.p); aoEntrar(); return; }
      atualizar();
    });
    // (sem estar em grupo nenhum, ele é o "Ver o resultado…", tratado ali em cima)
    el("entrada-voltar").addEventListener("click", function () { if (J.eu()) aoVoltar(); });
    el("form-entrada").addEventListener("submit", function (e) { e.preventDefault(); entrar(); });
  }

  function erro(txt, campo) {
    var p = el("entrada-erro");
    p.textContent = txt;
    p.classList.toggle("is-on", !!txt);
    el("entrada-nome-box").classList.toggle("is-error", campo === "nome");
    el("entrada-nome").setAttribute("aria-invalid", campo === "nome" ? "true" : "false");
    el("entrada-grupos").classList.toggle("is-error", campo === "grupo");
  }

  // a faixinha com o professor da partida
  function htmlPartida(a) {
    var naoE = '<button class="linklike" type="button" data-entrada="nao-e">';
    if (a.abertas.length > 1) {
      return '<fieldset class="turmas"><legend>De qual professor é a sua turma?</legend>' +
        a.abertas.map(function (x) {
          return '<label class="turma"><input type="radio" name="turma" value="' + esc(x.p) + '"><span class="turma__card">' + esc(x.nome) + "</span></label>";
        }).join("") + naoE + "Nenhuma dessas</button></fieldset>";
    }
    if (a.abertas.length) {
      var ab = '<p class="partida"><span class="aovivo" aria-hidden="true"></span><span>Partida de <strong>' + esc(a.abertas[0].nome) + "</strong></span>" +
        naoE + "Não é a minha turma</button></p>";
      if (a.estado.revelada) {
        ab += '<p class="partida__fim">O resultado desta partida já saiu. Quando o professor abrir outra, ela aparece aqui.</p>' +
          '<button class="btn btn--primary glass fx entrada__ok" type="button" data-entrada="resultado">' + I.svg("trofeu") + "Ver o resultado</button>";
      }
      return ab;
    }
    if (a.recusou) {
      return '<p class="partida"><span>Partida sem professor</span><button class="linklike" type="button" data-entrada="mostrar">Mostrar as dos professores</button></p>';
    }
    return "";
  }

  function atualizar() {
    var a = alvo();
    var eu = J.eu();

    if (Pecas.pintar(el("entrada-partida"), htmlPartida(a))) {
      var r = el("entrada-partida").querySelector('input[value="' + escolhida + '"]');
      if (r) r.checked = true;
    }
    // a partida do professor já terminou: só resta ver o resultado
    var soVer = a.abertas.length === 1 && !!a.estado.revelada;
    el("entrada-campos").hidden = soVer;

    el("entrada-form-title").textContent = eu ? "Trocar de grupo" : "Entrar no jogo";
    var nome = el("entrada-nome");
    var sugestao = J.nome() || global.Session.fullName();
    if (!mexeuNoNome && nome.value !== sugestao) nome.value = sugestao;

    // quem já está em cada grupo
    var grupos = a.estado ? a.estado.grupos : [];
    Array.prototype.forEach.call(el("entrada-grupos").children, function (label) {
      var g = Number(label.getAttribute("data-g"));
      var x = grupos.filter(function (y) { return y.g === g; })[0];
      var n = x ? x.membros.length : 0;
      label.querySelector("input").checked = g === grupo;
      Pecas.pintar(label.querySelector(".grupo__qtd"), n ? I.svg("pessoas") + n : "vazio");
      label.classList.toggle("tem-gente", n > 0);
    });

    var meu = grupos.filter(function (y) { return y.g === grupo; })[0];
    var quem = "";
    if (grupo) {
      quem = meu
        ? "No Grupo " + grupo + ": " + F.lista(meu.membros.map(function (m) { return m.user === J.userId() ? "você" : m.nome; })) + "."
        : "Ninguém entrou no Grupo " + grupo + " ainda.";
    }
    if (el("entrada-quem").textContent !== quem) el("entrada-quem").textContent = quem;

    Pecas.pintar(el("entrada-ok"), I.svg("vai") + (grupo ? (eu && eu.g === grupo ? "Continuar no Grupo " : "Entrar no Grupo ") + grupo : "Entrar no jogo"));

    var volta = el("entrada-voltar");
    volta.hidden = !(eu || a.anterior);
    if (eu) { volta.textContent = "Voltar para o Grupo " + eu.g; volta.removeAttribute("data-entrada"); }
    else { volta.textContent = "Ver o resultado da última partida"; volta.setAttribute("data-entrada", "resultado"); }

    C.CARTEIRAS.forEach(function (c) { carts[c.id].mostrar({ g: grupo, itens: carts[c.id].exemplo }); });
  }

  // a tela abriu: com o grupo de antes já marcado, se tiver
  function abrir() {
    grupo = J.eu() ? J.eu().g : J.grupoAnterior();
    mexeuNoNome = false;
    escolhida = "";
    erro("");
    atualizar();
  }

  function entrar() {
    var a = alvo();
    var nome = el("entrada-nome").value.replace(/\s+/g, " ").trim();
    if (!a.p) { erro("Escolha de qual professor é a sua turma."); return; }
    if (nome.length < 2) { erro("Escreva o seu nome.", "nome"); el("entrada-nome").focus(); return; }
    if (!grupo) { erro("Escolha o seu grupo.", "grupo"); el("entrada-grupos").querySelector("input").focus(); return; }
    global.Efeitos.tocar("pronta");
    J.entrar({ nome: nome, g: grupo, p: a.p });
    aoEntrar();
  }

  global.Entrada = {
    // fns: { entrou, voltar }
    montar: function (fns) { aoEntrar = fns.entrou; aoVoltar = fns.voltar; montar(); },
    abrir: abrir,
    atualizar: atualizar,
    // o aluno não quer a partida deste professor (respondeu na janela)
    recusar: function (p) { recusadas[p] = true; },
    recusou: function (p) { return !!recusadas[p]; }
  };
})(window);
