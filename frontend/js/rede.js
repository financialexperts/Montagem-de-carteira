(function (global) {
  "use strict";

  // A conversa entre os aparelhos da sala, pelo Supabase do login.
  //
  // O QUE FICA NO BANCO: a tabela game_scores, a mesma dos jogos (Qual é a
  // caixa?, Ligue os pontos, Cruzadinha). A coluna game separa cada um: aqui
  // são "montagem-de-carteira" (uma linha por aluno) e
  // "montagem-de-carteira-prof" (uma linha por professor). Quem está logado lê
  // todas as linhas e só grava a própria. Não precisa criar nada novo.
  //
  // COMO OS OUTROS FICAM SABENDO, por dois caminhos:
  //   1. o canal ao vivo (Supabase Realtime): quem mudou alguma coisa manda a
  //      própria linha na hora, enquanto ela vai para o banco;
  //   2. a leitura do banco de tempos em tempos, que é a garantia. Se a rede
  //      da escola bloquear o canal, o jogo funciona igual, só que com uns 2
  //      segundos de atraso.
  //
  // POR QUE MAIS DE UM CANAL. O plano gratuito do Supabase deixa passar 100
  // mensagens por segundo, e cada aparelho que recebe conta uma. Com a turma
  // inteira num canal só, cada toque de um aluno viraria mais de 30, e poucos
  // alunos mexendo juntos já passariam do limite. Então:
  //   - o canal geral, com todos os aparelhos, leva o que é raro e interessa a
  //     todos: quem entrou, saiu ou trocou de grupo, quem enviou, o professor;
  //   - cada grupo tem o canal dele, com os toques na carteira: só os colegas e
  //     o projetor escutam (Rede.seguir). O andamento dos outros grupos chega
  //     pela leitura do banco.

  var TABLE = "game_scores";
  var ALUNO = "montagem-de-carteira";
  var PROF = "montagem-de-carteira-prof";
  var CANAL = "montagem-de-carteira";
  var JANELA = 12 * 60 * 60 * 1000;     // só interessam as linhas das últimas 12 horas
  var CADA_COM_CANAL = 6000;
  var CADA_SEM_CANAL = 2200;
  var TUDO = 30 * 1000;                 // de quanto em quanto tempo a leitura é da lista inteira
  var FOLGA = 15 * 1000;                // nas outras, só o que mudou desde a última (com esta folga)

  var user = null;
  var linhas = {};                      // "game|user_id" → a linha
  var versao = 0;                       // muda a cada novidade
  var ouvintes = [];
  var sempre = false;                   // o telão não para nem com a aba escondida

  function db() { return global.DB && global.DB.client; }
  function chave(row) { return row.game + "|" + row.user_id; }
  function hora(row) { return Date.parse(row.updated_at) || 0; }

  // Rede ruim às vezes não dá erro: o pedido fica pendurado, sem resposta.
  // Passou do limite, vale como falha (e quem chamou tenta de novo).
  function noMaximo(ms, p) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject({ message: "tempo esgotado" }); }, ms);
      p.then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
    });
  }

  /* ============ o relógio ============ */
  // O tempo da partida e a ordem das mudanças dependem da hora, e a de um
  // celular ou computador pode estar minutos errada. Por isso a hora usada é
  // a do servidor (o cabeçalho Date da resposta dele). Ela vem só até os
  // segundos: a diferença só é corrigida quando passa disso.
  var desvio = 0;
  function agora() { return Date.now() + desvio; }

  function acertarRelogio() {
    var cfg = global.SUPABASE_CONFIG || {};
    return noMaximo(5000, db().auth.getSession().then(function (res) {
      var s = res && res.data && res.data.session;
      if (!s) return null;
      var ida = Date.now();
      return fetch(cfg.url + "/rest/v1/" + TABLE + "?select=game&limit=1", {
        headers: { apikey: cfg.anonKey, Authorization: "Bearer " + s.access_token },
        cache: "no-store"
      }).then(function (r) {
        var servidor = Date.parse(r.headers.get("Date") || "");
        if (!servidor) return;
        var dif = servidor + 500 - (ida + Date.now()) / 2;
        if (Math.abs(dif) > 1500) desvio = Math.round(dif);
      });
    })).then(null, function () { /* fica a hora do aparelho */ });
  }

  /* ============ avisar as telas ============ */
  // várias novidades juntas viram um aviso só
  var avisando = null;
  function avisar() {
    versao++;
    if (avisando) return;
    avisando = setTimeout(function () {
      avisando = null;
      ouvintes.forEach(function (fn) { fn(); });
    }, 0);
  }

  // o que o aluno vê sobre o salvamento: "abrindo", "salvando", "salvo" ou
  // "fora" (sem conexão, com o motivo)
  var situacao = { estado: "abrindo", motivo: "" };
  // a conexão caiu, e ainda falta gravar alguma coisa (ou ler de novo). Fica
  // à parte da situação pra o aviso não piscar a cada toque sem internet.
  var caiu = false;
  function setSituacao(estado, motivo) {
    if (situacao.estado === estado && situacao.motivo === (motivo || "")) return;
    situacao = { estado: estado, motivo: motivo || "" };
    avisar();
  }

  // cada erro, do jeito que o professor e o aluno entendem
  function textoDoErro(err) {
    var msg = ((err && err.message) || "") + " " + ((err && err.code) || "");
    if (/relation .* does not exist|42P01|could not find the table|schema cache/i.test(msg)) {
      return "Falta a tabela game_scores no Supabase.";
    }
    if (/permission denied|42501|row-level security/i.test(msg)) {
      return "O banco não deixou gravar: confira a permissão da tabela game_scores no Supabase.";
    }
    if (/jwt|401|not authenticated/i.test(msg)) return "O seu login venceu. Recarregue a página.";
    return "Sem conexão com o servidor. Confira a internet.";
  }

  /* ============ receber ============ */
  // fica sempre a versão mais nova de cada linha, venha de onde vier
  function guardar(row) {
    var k = chave(row);
    if (linhas[k] && hora(linhas[k]) >= hora(row)) return false;
    linhas[k] = row;
    return true;
  }

  // uma linha que chegou pelo canal ao vivo
  function receber(row) {
    if (!row || typeof row !== "object" || typeof row.user_id !== "string") return;
    if (row.game !== ALUNO && row.game !== PROF) return;
    if (!row.picks || typeof row.picks !== "object" || !hora(row)) return;
    // hora absurda, no futuro: nada mais novo conseguiria entrar no lugar
    if (hora(row) > agora() + 5 * 60 * 1000) return;
    if (guardar(row)) avisar();
  }

  var puxando = null;
  var falhas = 0;
  var leu = 0;          // a hora da última leitura que deu certo
  var leuTudo = 0;      // e a da última lista inteira

  // Lê do banco as linhas de agora. Na leitura de rotina (rotina = true), só as
  // que mudaram há pouco: quase sempre vem vazia, e gasta bem menos internet.
  function puxar(rotina) {
    if (puxando) return puxando;
    var comecou = Date.now();
    var hora0 = agora();
    var parte = rotina === true && hora0 - leuTudo < TUDO;
    var desde = new Date(parte ? leu - FOLGA : hora0 - JANELA).toISOString();
    puxando = noMaximo(9000, db().from(TABLE).select("user_id,game,player_name,picks,updated_at")
      .in("game", [ALUNO, PROF]).gt("updated_at", desde).limit(1000))
      .then(function (res) {
        if (res.error) throw res.error;
        falhas = 0;
        leu = hora0;
        var mudou = false;
        (res.data || []).forEach(function (row) { if (guardar(row)) mudou = true; });
        if (!parte) { leuTudo = hora0; conferirMinhas(res.data || [], comecou); }
        if (!temPendente()) caiu = false;
        if (situacao.estado === "abrindo" || (situacao.estado === "fora" && !caiu)) setSituacao("salvo");
        if (mudou) avisar();
        return true;
      })
      .then(null, function (err) {
        falhas++;
        // uma falha só pode ser um soluço da rede: avisa na segunda
        if (falhas > 1 || situacao.estado === "abrindo") { caiu = true; setSituacao("fora", textoDoErro(err)); }
        return false;
      })
      .then(function (ok) { puxando = null; return ok; });
    return puxando;
  }

  // uma leitura que começa agora: a que está no meio pode ter começado antes da
  // novidade que interessa
  function puxarDeNovo() {
    return puxando ? puxando.then(function () { return puxar(); }) : puxar();
  }

  // Na revelação, todos os aparelhos precisam ter as mesmas carteiras: lê o
  // banco na hora e mais duas vezes durante a contagem (o último toque de
  // alguém pode estar a caminho).
  function conferir() {
    puxarDeNovo();
    setTimeout(puxarDeNovo, 1800);
    setTimeout(puxarDeNovo, 4200);
  }

  var relogio = null;
  function programar() {
    clearTimeout(relogio);
    relogio = setTimeout(function () {
      if (document.hidden && !sempre) { programar(); return; }
      puxar(true).then(programar);
    }, aoVivo() ? CADA_COM_CANAL : CADA_SEM_CANAL);
  }

  /* ============ os canais ao vivo ============ */
  var canais = {};             // nome → { canal, vivo, falta }
  var fechando = {};           // nome → a promessa de que ele fechou
  var seguindo = [CANAL];      // os que este aparelho escuta agora

  function canalDoGrupo(p, g) { return CANAL + ":" + p + ":" + g; }

  // todos os que este aparelho escuta estão no ar?
  function aoVivo() {
    return seguindo.every(function (nome) { return canais[nome] && canais[nome].vivo; });
  }

  function abrirCanal(nome) {
    if (canais[nome] || typeof db().channel !== "function") return;
    // o de antes ainda está fechando (saiu do grupo e voltou logo): espera
    if (fechando[nome]) return;
    var x = canais[nome] = {
      canal: db().channel(nome, { config: { broadcast: { self: false } } }),
      vivo: false,
      falta: {}                // game → a linha que mudou com ele fora do ar
    };
    x.canal.on("broadcast", { event: "linha" }, function (m) { receber(m && m.payload); });
    x.canal.subscribe(function (status) {
      if (canais[nome] !== x) return;
      x.vivo = status === "SUBSCRIBED";
      // ao entrar (ou voltar), busca o que passou enquanto estava fora, e
      // manda o que mudou aqui
      if (x.vivo) {
        puxarDeNovo();
        Object.keys(x.falta).forEach(function (game) { mandarNo(x, x.falta[game]); });
        x.falta = {};
      }
      programar();
    });
  }

  function fecharCanal(nome) {
    var x = canais[nome];
    delete canais[nome];
    function fechou() {
      delete fechando[nome];
      if (seguindo.indexOf(nome) >= 0) abrirCanal(nome);
    }
    fechando[nome] = Promise.resolve(db().removeChannel(x.canal)).then(fechou, fechou);
  }

  // Quais grupos este aparelho acompanha ao vivo: o do aluno, ou os 5 no
  // projetor. Abre os que faltam e fecha os que não interessam mais.
  function seguir(grupos) {
    seguindo = [CANAL].concat(grupos);
    if (!canais[CANAL]) return;            // ainda não começou (ver abrir)
    Object.keys(canais).forEach(function (nome) { if (seguindo.indexOf(nome) < 0) fecharCanal(nome); });
    seguindo.forEach(abrirCanal);
  }

  function mandarNo(x, row) { x.canal.send({ type: "broadcast", event: "linha", payload: row }); }

  // para = "todos" (o canal geral), "grupo" (só o canal do grupo) ou nada (vai
  // só para o banco)
  function mandar(row, para) {
    if (!para) return;
    var x = canais[para === "todos" ? CANAL : canalDoGrupo(row.picks.p, row.picks.g)];
    if (!x) return;                        // sem canal, os outros leem no banco
    if (x.vivo) mandarNo(x, row);
    else x.falta[row.game] = row;
  }

  /* ============ gravar ============ */
  // Cada mudança entra na hora na tela deste aparelho. Daí a pouco ela vai para
  // os outros e para o banco: os toques seguidos na carteira viram um aviso só.
  // Sem conexão, fica tentando de novo sozinho.
  var ESPERA = { todos: 40, grupo: 400 };
  var ESPERA_MAX = 1200;   // arrastando sem parar, manda pelo menos neste ritmo
  var pendente = {};       // game → a linha que falta gravar
  var gravando = {};
  var timers = {};
  var tentativa = {};

  var gravada = {};        // game → a última que gravou

  function temPendente() { return Object.keys(pendente).length > 0; }

  // Uma gravação que ficou pendurada na rede pode chegar ao banco depois da
  // mais nova e tomar o lugar dela. Se a minha linha no banco está mais velha
  // do que a que eu já gravei, ela vai de novo.
  function conferirMinhas(rows, comecou) {
    Object.keys(gravada).forEach(function (game) {
      // uma leitura que começou antes da gravação ainda não a tinha
      if (pendente[game] || comecou < gravada[game].quando) return;
      var noBanco = rows.filter(function (r) { return r.game === game && r.user_id === user.id; })[0];
      if (noBanco && hora(noBanco) >= hora(gravada[game].row)) return;
      if (linhas[game + "|" + user.id] !== gravada[game].row) return;
      pendente[game] = gravada[game];
      enviar(game);
    });
  }

  function gravar(game, dados) {
    var antes = linhas[game + "|" + user.id];
    var row = {
      user_id: user.id,
      game: game,
      player_name: String(dados.nome || "Sem nome").slice(0, 80),
      picks: dados.picks,
      updated_at: new Date(Math.max(agora(), antes ? hora(antes) + 1 : 0)).toISOString()
    };
    linhas[chave(row)] = row;
    // a anterior ainda não saiu: esta vai no lugar dela, para quem ela ia
    var fila = pendente[game] && !pendente[game].mandada ? pendente[game] : null;
    var para = [dados.para, fila && fila.para];
    var p = pendente[game] = {
      row: row,
      scores: dados.scores || {},
      para: para.indexOf("todos") >= 0 ? "todos" : para.indexOf("grupo") >= 0 ? "grupo" : "",
      desde: fila ? fila.desde : Date.now(),
      mandada: false
    };
    if (!caiu) setSituacao("salvando");
    avisar();
    clearTimeout(timers[game]);
    timers[game] = setTimeout(function () { enviar(game); },
      Math.max(0, Math.min(ESPERA[p.para] || ESPERA.grupo, p.desde + ESPERA_MAX - Date.now())));
  }

  function enviar(game) {
    var p = pendente[game];
    if (!p) return;
    if (!p.mandada) { p.mandada = true; mandar(p.row, p.para); }
    if (gravando[game]) return;         // ao terminar, ele grava esta também
    gravando[game] = true;
    noMaximo(9000, db().from(TABLE).upsert({
      user_id: p.row.user_id,
      game: p.row.game,
      player_name: p.row.player_name,
      nickname: null,
      scores: p.scores,
      picks: p.row.picks,
      updated_at: p.row.updated_at
    }, { onConflict: "user_id,game" })).then(function (res) {
      if (res.error) throw res.error;
      gravando[game] = false;
      p.quando = Date.now();
      gravada[game] = p;
      tentativa[game] = 0;
      if (pendente[game] === p) delete pendente[game];
      // a conexão voltou agora: busca já o que os outros mudaram
      if (caiu) { caiu = false; puxar(); }
      // a que chegou enquanto esta gravava (se ainda está juntando toques, ela
      // vai na hora dela)
      if (pendente[game] && pendente[game].mandada) enviar(game);
      if (!temPendente()) setSituacao("salvo");
    }).then(null, function (err) {
      gravando[game] = false;
      caiu = true;
      setSituacao("fora", textoDoErro(err));
      tentativa[game] = Math.min((tentativa[game] || 0) + 1, 6);
      clearTimeout(timers[game]);
      timers[game] = setTimeout(function () { enviar(game); }, 1000 * Math.pow(1.6, tentativa[game]));
    });
  }

  /* ============ começar ============ */
  // devolve uma Promise que termina depois da primeira leitura (com ou sem
  // conexão)
  function abrir(u) {
    user = u;
    document.addEventListener("visibilitychange", function () { if (!document.hidden) puxar(); });
    global.addEventListener("online", function () {
      puxar();
      Object.keys(pendente).forEach(enviar);
    });
    return acertarRelogio().then(function () { return puxar(); }).then(function (ok) {
      seguindo.forEach(abrirCanal);
      programar();
      return ok;
    });
  }

  global.Rede = {
    ALUNO: ALUNO,
    PROF: PROF,
    abrir: abrir,
    agora: agora,
    // dados = { nome, picks, scores, para }; para: ver o mandar
    gravar: gravar,
    canalDoGrupo: canalDoGrupo,
    seguir: seguir,
    conferir: conferir,
    // todas as linhas de um jogo (a dos alunos ou a dos professores)
    linhas: function (game) {
      return Object.keys(linhas).filter(function (k) { return linhas[k].game === game; })
        .map(function (k) { return linhas[k]; });
    },
    versao: function () { return versao; },
    situacao: function () { return situacao; },
    ouvir: function (fn) { ouvintes.push(fn); },
    semPausa: function (v) { sempre = !!v; }
  };
})(window);
