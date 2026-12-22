(function (global) {
  "use strict";

  // As regras da partida: quem está em qual grupo, a carteira que o grupo
  // está montando junto e quando o resultado foi revelado. Só contas em cima
  // das linhas do banco: nada daqui mexe na tela nem grava nada.
  //
  // COMO O GRUPO MONTA JUNTO. No banco, cada aluno só pode gravar a própria
  // linha (RLS). Então cada um guarda na sua linha a carteira inteira do
  // grupo, com a hora em que cada ativo mudou pela última vez:
  //   { bitcoin: [15, 1766430000000], dolar: [-1, 1766430005000] }
  // (15% em Bitcoin; Dólar foi tirado). Para montar a carteira do grupo,
  // junta-se a de todos os integrantes e, em cada ativo, vale a mudança mais
  // nova. Dois alunos mexendo ao mesmo tempo em ativos diferentes não apagam
  // um ao outro, e não importa a ordem em que as linhas chegam.
  //
  // AS PARTIDAS. "prof-…" é a partida que um professor abriu no botão
  // Professor (é ele quem revela o resultado). "livre-2026-12-22-1" é a do
  // dia, usada quando nenhum professor abriu partida: a primeira do dia
  // termina em 1, a seguinte em 2…

  var C = global.Carteira;

  var TIRADO = -1;                       // o ativo que saiu da carteira
  var MIN = 60 * 1000;
  var PROF_PRESENTE = 10 * MIN;          // sem sinal do professor por mais que isso, os alunos podem revelar
  var PROF_VALE = 4 * 60 * MIN;          // até quando dá para voltar para a partida de um professor
  var LIVRE_VALE = 90 * MIN;             // a partida livre parada por mais que isso acabou
  var FOLGA = 5000;                      // depois da revelação, o que ainda vale (ver ateEla)

  /* ============ ler as linhas do banco ============ */
  // O que vem do banco foi escrito por outro aparelho: aqui só passa o que
  // tem o formato certo.
  function numero(v) { return typeof v === "number" && isFinite(v) ? v : 0; }
  function texto(v, max) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, max); }

  function lerMapa(m) {
    var out = {};
    if (!m || typeof m !== "object") return out;
    C.ATIVOS.forEach(function (a) {
      var x = m[a.id];
      if (!Array.isArray(x) || numero(x[1]) <= 0) return;
      var pct = Math.round(numero(x[0]));
      out[a.id] = [pct < C.REGRAS.minimo ? TIRADO : Math.min(100, pct), x[1]];
    });
    return out;
  }

  // { bitcoin: 60, dolar: 40 } vira a lista na ordem dos ativos, ou null se a
  // carteira não estiver completa
  function lerItens(o, idCarteira) {
    if (!o || typeof o !== "object") return null;
    var itens = C.ATIVOS.filter(function (a) { return numero(o[a.id]) > 0; })
      .map(function (a) { return { id: a.id, pct: Math.round(o[a.id]) }; });
    return C.situacao(itens, idCarteira).ok ? itens : null;
  }

  // o envio do grupo: as 2 carteiras congeladas na hora de enviar (ok), ou o
  // aviso de que reabriram para mudar (sem ok)
  function lerEnvio(e) {
    if (!e || typeof e !== "object" || numero(e.t) <= 0) return null;
    var out = { t: e.t, ok: !!e.ok, por: texto(e.por, 40) };
    C.CARTEIRAS.forEach(function (c) { out[c.id] = out.ok ? lerItens(e[c.id], c.id) : null; });
    out.ok = out.ok && C.CARTEIRAS.every(function (c) { return !!out[c.id]; });
    return out;
  }

  function lerAluno(row) {
    var k = row && row.picks;
    if (!k || typeof k !== "object" || typeof k.p !== "string" || !k.p) return null;
    var g = Math.round(numero(k.g));
    if (g < 1 || g > C.REGRAS.grupos) return null;
    var c = {};
    C.CARTEIRAS.forEach(function (x) { c[x.id] = lerMapa(k[x.id]); });
    return {
      user: row.user_id,
      nome: texto(row.player_name, 40) || "Sem nome",
      p: k.p,
      g: g,
      t: numero(k.t),
      c: c,
      e: lerEnvio(k.e),
      r: numero(k.r),
      em: Date.parse(row.updated_at) || 0
    };
  }

  // a linha do professor: a partida que ele abriu (p), quando mexeu pela
  // última vez (m), o fim do tempo (fim), a revelação (r), se ele pulou para o
  // resultado (s) e se ele saiu (x)
  function lerProf(row) {
    var k = row && row.picks;
    if (!k || typeof k !== "object" || typeof k.p !== "string" || !k.p) return null;
    return {
      user: row.user_id,
      nome: texto(row.player_name, 60) || "Professor",
      p: k.p,
      t: numero(k.t),
      m: numero(k.m),
      fim: numero(k.fim),
      r: numero(k.r),
      s: !!k.s,
      x: !!k.x,
      em: Date.parse(row.updated_at) || 0
    };
  }

  function ler(linhasAlunos, linhasProfs) {
    function limpas(rows, fn) { return rows.map(fn).filter(Boolean); }
    return { alunos: limpas(linhasAlunos, lerAluno), profs: limpas(linhasProfs, lerProf) };
  }

  /* ============ juntar o que cada um mudou ============ */
  // a anotação [valor, hora] mais nova (na mesma hora, a de maior valor, pra
  // todo mundo escolher a mesma)
  function maisNova(a, b) {
    if (!a) return b;
    if (!b) return a;
    if (a[1] !== b[1]) return a[1] > b[1] ? a : b;
    return a[0] >= b[0] ? a : b;
  }

  function juntarMapas(a, b) {
    var out = {};
    C.ATIVOS.forEach(function (x) {
      var m = maisNova(a[x.id], b[x.id]);
      if (m) out[x.id] = m;
    });
    return out;
  }

  function envioMaisNovo(a, b) {
    if (!a) return b || null;
    if (!b) return a;
    if (a.t !== b.t) return a.t > b.t ? a : b;
    return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
  }

  // os ativos que estão na carteira agora
  function itensDe(mapa) {
    return C.ATIVOS.filter(function (a) { return mapa[a.id] && mapa[a.id][0] !== TIRADO; })
      .map(function (a) { return { id: a.id, pct: mapa[a.id][0] }; });
  }

  // O que alguém muda depois que o resultado saiu não vale: já sabendo quanto
  // cada ativo rendeu, seria fácil (um celular em modo avião, por exemplo,
  // continuaria mexendo). A folga é para quem estava mexendo bem na hora: o
  // aviso leva um instante para chegar a cada aparelho.
  function ateEla(mapa, limite) {
    if (!limite) return mapa;
    var out = {};
    Object.keys(mapa).forEach(function (id) { if (mapa[id][1] <= limite) out[id] = mapa[id]; });
    return out;
  }

  // revelada (opcional) = a hora em que o resultado saiu
  function juntarGrupo(g, membros, revelada) {
    var limite = revelada ? revelada + FOLGA : 0;
    var out = {
      g: g,
      membros: membros.slice().sort(function (a, b) { return a.t - b.t || (a.user < b.user ? -1 : 1); }),
      mapas: {},
      envio: null,
      itens: {},      // o que está em cada carteira
      sit: {},        // o que falta em cada uma (Carteira.situacao)
      vale: {}        // o que vale na disputa: a carteira completa, ou null
    };
    membros.forEach(function (m) {
      if (!limite || (m.e && m.e.t <= limite)) out.envio = envioMaisNovo(out.envio, m.e);
    });
    out.enviou = !!(out.envio && out.envio.ok);
    C.CARTEIRAS.forEach(function (c) {
      out.mapas[c.id] = membros.reduce(function (s, m) { return juntarMapas(s, ateEla(m.c[c.id], limite)); }, {});
      out.itens[c.id] = out.enviou ? out.envio[c.id] : itensDe(out.mapas[c.id]);
      out.sit[c.id] = C.situacao(out.itens[c.id], c.id);
      out.vale[c.id] = out.sit[c.id].ok ? out.itens[c.id] : null;
    });
    out.completo = C.CARTEIRAS.every(function (c) { return !!out.vale[c.id]; });
    // com pelo menos uma carteira completa, o grupo entra no ranking
    out.compete = C.CARTEIRAS.some(function (c) { return !!out.vale[c.id]; });
    out.comecou = C.CARTEIRAS.some(function (c) { return out.itens[c.id].length > 0; });
    return out;
  }

  // só os grupos que têm alguém: com 1, 2, 3, 4 ou 5, é a mesma conta
  function grupos(alunos, p, revelada) {
    var out = [];
    for (var g = 1; g <= C.REGRAS.grupos; g++) {
      var membros = alunos.filter(function (a) { return a.p === p && a.g === g; });
      if (membros.length) out.push(juntarGrupo(g, membros, revelada));
    }
    return out;
  }

  // Quem disputa o 1º lugar, já na ordem do ranking: os grupos, cada um com a
  // melhor das suas 2 carteiras. É o que a revelação e o resultado mostram:
  //   [{ g, numero: 3, nome: "Grupo 3", pos: 1, pontos, carteira: "c1", itens }, …]
  // Com um grupo só na aula não tem outro grupo para comparar: quem disputa são
  // as 2 carteiras dele (sozinho: true).
  function classificacao(lista) {
    var disputam = lista.filter(function (x) { return x.compete; });
    if (disputam.length !== 1) {
      return C.ranking(disputam.map(function (x) { return { g: x.g, c1: x.vale.c1, c2: x.vale.c2 }; })).map(function (r, i, todos) {
        var g = disputam.filter(function (x) { return x.g === r.g; })[0];
        return {
          g: r.g, numero: r.g, nome: "Grupo " + r.g, pos: r.pos, pontos: r.pontos, carteira: r.melhor, itens: g.vale[r.melhor], sozinho: false,
          // rendeu igual a outro grupo, e quem separou os dois foi a outra carteira
          desempate: todos.some(function (y) { return y.pontos === r.pontos && y.pos !== r.pos; })
        };
      });
    }
    var so = disputam[0];
    var out = C.CARTEIRAS.map(function (c, i) {
      var itens = so.vale[c.id];
      return itens && { g: so.g, numero: i + 1, nome: c.nome, pos: 1, pontos: C.pontos(itens), carteira: c.id, itens: itens, sozinho: true };
    }).filter(Boolean).sort(function (a, b) { return b.pontos - a.pontos; });
    out.forEach(function (x, i) { x.pos = i && out[i - 1].pontos === x.pontos ? out[i - 1].pos : i + 1; });
    return out;
  }

  /* ============ a partida ============ */
  function idDoProf(user, agora) {
    return "prof-" + String(user).replace(/-/g, "").slice(0, 8) + "-" + Math.round(agora).toString(36);
  }
  function dono(p) {
    var m = /^prof-([^-]+)-/.exec(p || "");
    return m ? m[1] : "";
  }
  function ehLivre(p) { return /^livre-/.test(p || ""); }
  function presente(prof, agora) { return !!prof && !prof.x && agora - prof.em < PROF_PRESENTE; }

  // tudo o que a tela precisa saber da partida p
  function estado(p, dados, agora) {
    var prof = dados.profs.filter(function (x) { return x.p === p; })[0] || null;
    var ultima = 0;
    var r = prof ? prof.r : 0;
    dados.alunos.forEach(function (a) {
      if (a.p !== p) return;
      ultima = Math.max(ultima, a.em);
      // sem professor, quem revela é um aluno: vale o primeiro pedido
      if (a.r) r = r ? Math.min(r, a.r) : a.r;
    });
    return {
      p: p,
      prof: prof,
      comProfessor: presente(prof, agora),
      revelada: r,
      pulada: !!(r && prof && prof.s),
      fim: prof && !r ? prof.fim : 0,
      ultima: ultima,
      grupos: grupos(dados.alunos, p, r)
    };
  }

  // As partidas de professor abertas agora, da mais nova para a mais antiga:
  // as que têm o professor ali e as que ele deixou com os alunos ainda jogando
  // (quem chega atrasado entra na mesma).
  function abertas(dados, agora) {
    return dados.profs.filter(function (x) { return presente(x, agora) || andando(x, dados, agora); })
      .sort(function (a, b) { return b.t - a.t; });
  }
  function andando(x, dados, agora) {
    var alunos = dados.alunos.filter(function (a) { return a.p === x.p; });
    return !x.r && !alunos.some(function (a) { return a.r; }) &&
      alunos.some(function (a) { return agora - a.em < PROF_PRESENTE; });
  }

  // o dia no horário de Brasília, igual em todos os aparelhos
  function dia(agora) { return new Date(agora - 3 * 60 * MIN).toISOString().slice(0, 10); }

  // a partida livre de hoje: a que está valendo (ou null) e o nome da próxima
  function livre(dados, agora) {
    var comeco = "livre-" + dia(agora) + "-";
    var n = 0;
    dados.alunos.forEach(function (a) {
      if (a.p.indexOf(comeco) === 0) n = Math.max(n, parseInt(a.p.slice(comeco.length), 10) || 0);
    });
    var atual = n ? estado(comeco + n, dados, agora) : null;
    if (atual && agora - atual.ultima > LIVRE_VALE) atual = null;
    return { atual: atual, proxima: comeco + (n + 1) };
  }

  // a partida em que o aluno estava ainda vale? (ao recarregar a página; entrou
  // = a hora em que ele entrou nela)
  function aindaVale(p, dados, agora, entrou) {
    var e = estado(p, dados, agora);
    if (ehLivre(p)) return agora - Math.max(e.ultima, entrou || 0) < LIVRE_VALE;
    return !!e.prof && agora - Math.max(e.prof.em, e.ultima) < PROF_VALE;
  }

  // o professor desta partida já abriu outra no lugar?
  function trocada(p, dados) {
    var d = dono(p);
    if (!d) return null;
    return dados.profs.filter(function (x) { return dono(x.p) === d && x.p !== p; })[0] || null;
  }

  global.Partida = {
    TIRADO: TIRADO,
    ler: ler,
    juntarMapas: juntarMapas,
    envioMaisNovo: envioMaisNovo,
    itensDe: itensDe,
    grupos: grupos,
    classificacao: classificacao,
    idDoProf: idDoProf,
    ehLivre: ehLivre,
    estado: estado,
    abertas: abertas,
    livre: livre,
    aindaVale: aindaVale,
    trocada: trocada
  };
})(window);
