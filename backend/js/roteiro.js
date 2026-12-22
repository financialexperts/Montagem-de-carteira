(function (global) {
  "use strict";

  // O roteiro da revelação: a contagem e o ranking dos grupos, do último lugar
  // até a final entre os 2 melhores. Só contas: quem desenha é o
  // frontend/js/palco.js.
  //
  // Cada momento tem a hora em que começa, contada desde a revelação. Como
  // todos os aparelhos acertam o relógio com o do servidor e montam o mesmo
  // roteiro, a revelação anda junta na sala inteira, e quem recarrega a página
  // no meio volta para o ponto certo.

  // quanto dura cada momento, em milésimos de segundo
  var TEMPO = {
    contagem: 5000,        // "o resultado sai em 5, 4, 3…"
    suspense: 2700,        // "em 4º lugar…", com a luz passando pelos grupos
    lugar: 4000,           // o grupo daquele lugar, a carteira e a rentabilidade
    final: 5000,           // os que sobraram, frente a frente
    campeao: 5800          // quem venceu
  };

  // lista: a classificação (Partida.classificacao), do 1º lugar para o último.
  // Nas cenas, os concorrentes vão pelo lugar deles na lista (0 = o 1º):
  //   quem = os que aparecem agora (mais de um, no empate)
  //   restam = os que ainda não saíram, antes desta cena
  function montar(lista) {
    // quem divide a mesma posição aparece junto
    var blocos = [];
    lista.forEach(function (x, i) {
      var b = blocos[blocos.length - 1];
      if (b && b.pos === x.pos) b.quem.push(i);
      else blocos.push({ pos: x.pos, quem: [i] });
    });

    // A final é entre o 1º e o 2º: mostrar o 2º antes entregaria quem venceu.
    // Se o 1º lugar já é um empate, ela é entre os que empataram.
    var campeao = blocos[0];
    var vice = campeao && campeao.quem.length === 1 ? blocos[1] : null;
    var antes = blocos.slice(vice ? 2 : 1).reverse();

    var cenas = [];
    var t = 0;
    function por(tipo, x) {
      x.tipo = tipo;
      x.ini = t;
      t += TEMPO[tipo];
      x.fim = t;
      cenas.push(x);
    }
    por("contagem", {});
    var restam = lista.map(function (x, i) { return i; });
    antes.forEach(function (b) {
      por("suspense", { pos: b.pos, quem: b.quem, restam: restam });
      por("lugar", { pos: b.pos, quem: b.quem, restam: restam });
      restam = restam.filter(function (i) { return b.quem.indexOf(i) < 0; });
    });
    if (campeao) {
      por("final", { pos: 1, quem: campeao.quem, restam: restam });
      por("campeao", { pos: 1, quem: campeao.quem, vice: vice ? vice.quem : [], restam: restam });
    }
    return { cenas: cenas, dura: t };
  }

  // a posição da cena que está passando no tempo t (ou -1 se já acabou)
  function cenaEm(roteiro, t) {
    if (t >= roteiro.dura) return -1;
    for (var i = roteiro.cenas.length - 1; i > 0; i--) {
      if (t >= roteiro.cenas[i].ini) return i;
    }
    return 0;
  }

  global.Roteiro = { TEMPO: TEMPO, montar: montar, cenaEm: cenaEm };
})(window);
