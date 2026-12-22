(function (global) {
  "use strict";

  // Os 11 ativos da atividade "Montando uma carteira", as regras e a conta da
  // rentabilidade. Só dados e contas: nada daqui mexe na tela nem no banco.
  //
  // De onde vêm os números: da planilha da aula (DIVERSIFICAÇÃO). A
  // rentabilidade de cada ativo é a da aba "Página3", e a conta é a da aba
  // "CARTEIRA": distribuição × rentabilidade em cada ativo, e a soma de tudo.

  /* ============ o que dá para mudar ============ */
  var REGRAS = {
    grupos: 5,                 // os grupos que a turma pode ter (de 1 a 5)
    passo: 5,                  // as porcentagens andam de 5 em 5
    minimo: 5,                 // o menos que um ativo escolhido pode ter, em %
    dinheiro: 100000,          // o valor investido em cada carteira (o exemplo da aula)
    senhaProfessor: "2929"     // a senha do botão "Professor"
  };

  // as 2 carteiras que cada grupo monta, e quantos ativos cada uma leva
  var CARTEIRAS = [
    { id: "c1", nome: "Carteira 1", ativos: 5 },
    { id: "c2", nome: "Carteira 2", ativos: 2 }
  ];

  // as 5 categorias do slide "Categoria de ativo", na ordem dele
  var CATEGORIAS = [
    { id: "cripto", nome: "Criptomoedas", icone: "cripto" },
    { id: "imoveis", nome: "Imóveis", icone: "predio" },
    { id: "acoes", nome: "Ações", icone: "grafico" },
    { id: "moedas", nome: "Moedas", icone: "cifrao" },
    { id: "fixa", nome: "Renda fixa", icone: "cofre" }
  ];

  // rent = a rentabilidade, em %. Para trocar um número, é só aqui: a conta, a
  // revelação e o ranking se ajustam sozinhos.
  // curto = o nome que cabe na carta, quando o inteiro não cabe
  var ATIVOS = [
    { id: "bitcoin", nome: "Bitcoin", sub: "Criptomoeda", cat: "cripto", rent: 473.80 },
    { id: "hash11", nome: "HASH11", sub: "ETF de criptomoedas", cat: "cripto", rent: 4.77 },
    { id: "ifix", nome: "IFIX", sub: "Índice de fundos imobiliários", cat: "imoveis", rent: 5.91 },
    { id: "hglg11", nome: "HGLG11", sub: "Fundo imobiliário", cat: "imoveis", rent: -4.35 },
    { id: "bova11", nome: "BOVA11", sub: "ETF de ações", cat: "acoes", rent: -7.16 },
    { id: "ibx50", nome: "IBX50", sub: "Índice de ações", cat: "acoes", rent: 3.52 },
    { id: "fundo-acoes", nome: "Fundo de ações", curto: "Ações", sub: "Fundo de investimento", cat: "acoes", rent: -1.50 },
    { id: "fundo-cambial", nome: "Fundo cambial", curto: "Cambial", sub: "Fundo de moedas", cat: "moedas", rent: 5.00 },
    { id: "dolar", nome: "Dólar", sub: "Moeda dos EUA", cat: "moedas", rent: 4.34 },
    { id: "selic", nome: "Tesouro Selic", curto: "Selic", sub: "Título público", cat: "fixa", rent: 4.08 },
    { id: "fundo-rf", nome: "Fundo de renda fixa", curto: "Renda fixa", sub: "Fundo de investimento", cat: "fixa", rent: 5.00 }
  ];

  // o ativo que serve de comparação no resultado ("e se tudo estivesse nele?")
  var REFERENCIA = "selic";

  // o slide "O que você precisa lembrar dessa aula"
  var LEMBRAR = [
    "Diversificar é uma forma de diminuir o risco, já que não conseguimos prever o futuro.",
    "Ter ativos de diferentes categorias ajuda a diminuir o risco da carteira.",
    "Com fundos e ETFs, conseguimos um nível maior de diversificação, comprando mais ativos com menos dinheiro.",
    "Use a correlação para escolher os ativos da sua carteira de investimentos."
  ];

  /* ============ procurar ============ */
  function indice(lista) {
    var out = {};
    lista.forEach(function (x, i) { out[x.id] = { item: x, pos: i }; });
    return out;
  }
  var porAtivo = indice(ATIVOS);
  var porCategoria = indice(CATEGORIAS);
  var porCarteira = indice(CARTEIRAS);

  function ativo(id) { return porAtivo[id] ? porAtivo[id].item : null; }
  function categoria(id) { return porCategoria[id] ? porCategoria[id].item : null; }
  function carteira(id) { return porCarteira[id] ? porCarteira[id].item : null; }

  /* ============ a conta ============ */
  // Uma carteira montada é uma lista [{ id: "dolar", pct: 15 }, …].
  //
  // A conta é feita em números inteiros (a rentabilidade em centésimos de
  // por cento vezes a porcentagem), pra não sobrar resto de vírgula: 15% em
  // Dólar (4,34%) dá 15 × 434 = 6510 pontos, e 10.000 pontos são 1%. Assim,
  // duas carteiras iguais dão sempre exatamente o mesmo resultado, e o empate
  // no ranking é empate de verdade.
  var PONTOS_POR_CENTO = 10000;

  // zerar (opcional) = o ativo que conta como se tivesse rendido 0%
  function pontosDe(item, zerar) {
    var a = ativo(item.id);
    if (!a || item.id === zerar) return 0;
    return item.pct * Math.round(a.rent * 100);
  }

  function pontos(itens, zerar) {
    return itens.reduce(function (s, it) { return s + pontosDe(it, zerar); }, 0);
  }

  // pontos em %: 740120 vira 74.012
  function emPct(pts) { return pts / PONTOS_POR_CENTO; }

  // quanto viraram os R$ 100.000 com essa rentabilidade
  function emDinheiro(pts) { return REGRAS.dinheiro + REGRAS.dinheiro * pts / PONTOS_POR_CENTO / 100; }

  function rentabilidade(itens, zerar) { return emPct(pontos(itens, zerar)); }

  /* ============ a carteira está completa? ============ */
  // faltam/sobram: quantos ativos e quantos % faltam (negativo = passou)
  function situacao(itens, idCarteira) {
    var regra = carteira(idCarteira);
    var pct = itens.reduce(function (s, it) { return s + it.pct; }, 0);
    var faltaAtivos = regra.ativos - itens.length;
    var faltaPct = 100 - pct;
    return {
      ativos: itens.length,
      pct: pct,
      faltaAtivos: faltaAtivos,
      faltaPct: faltaPct,
      ok: faltaAtivos === 0 && faltaPct === 0 &&
        itens.every(function (it) { return it.pct >= REGRAS.minimo && !!ativo(it.id); })
    };
  }

  // as categorias diferentes que a carteira tem, na ordem do slide
  function categoriasDe(itens) {
    return CATEGORIAS.filter(function (c) {
      return itens.some(function (it) { return ativo(it.id) && ativo(it.id).cat === c.id; });
    });
  }

  // 100% dividido em n partes, de 5 em 5 (3 partes: 35, 35 e 30)
  function partesIguais(n) {
    var blocos = 100 / REGRAS.passo;
    var base = Math.floor(blocos / n);
    var resto = blocos - base * n;
    var out = [];
    for (var i = 0; i < n; i++) out.push((base + (i < resto ? 1 : 0)) * REGRAS.passo);
    return out;
  }

  /* ============ a revelação ============ */
  // Do ativo que menos mexeu (pra cima ou pra baixo) para o que mais mexeu: o
  // que decide o jogo fica por último, sejam quais forem os números.
  function ordemDaRevelacao() {
    return ATIVOS.slice().sort(function (a, b) {
      return Math.abs(a.rent) - Math.abs(b.rent) || porAtivo[a.id].pos - porAtivo[b.id].pos;
    }).map(function (a) { return a.id; });
  }

  // o ativo que mais mexeu (é o do "E se…?" do resultado)
  function decisivo() {
    var ordem = ordemDaRevelacao();
    return ativo(ordem[ordem.length - 1]);
  }

  /* ============ o ranking dos grupos ============ */
  // grupos: [{ g: 1, c1: itens ou null, c2: itens ou null }] (null = a
  // carteira não ficou completa). Vence quem tiver a carteira com a maior
  // rentabilidade (o slide): vale a melhor das duas. No empate, decide a
  // outra carteira; se ela também empatar, os grupos dividem a posição
  // ("1º, 1º, 3º").
  function ranking(grupos, zerar) {
    function nota(itens) { return itens ? pontos(itens, zerar) : null; }
    function melhorPrimeiro(a, b) {
      if (a === b) return 0;
      if (a === null) return 1;
      if (b === null) return -1;
      return b - a;
    }
    var lista = grupos.map(function (x) {
      var r = { g: x.g, c1: nota(x.c1), c2: nota(x.c2) };
      r.melhor = melhorPrimeiro(r.c1, r.c2) > 0 ? "c2" : "c1";
      r.pontos = r[r.melhor];
      r.outra = r[r.melhor === "c1" ? "c2" : "c1"];
      return r;
    }).filter(function (r) { return r.pontos !== null; });

    lista.sort(function (a, b) {
      return melhorPrimeiro(a.pontos, b.pontos) || melhorPrimeiro(a.outra, b.outra) || a.g - b.g;
    });
    lista.forEach(function (r, i) {
      var ant = lista[i - 1];
      r.pos = ant && ant.pontos === r.pontos && ant.outra === r.outra ? ant.pos : i + 1;
    });
    return lista;
  }

  global.Carteira = {
    REGRAS: REGRAS,
    CARTEIRAS: CARTEIRAS,
    CATEGORIAS: CATEGORIAS,
    ATIVOS: ATIVOS,
    REFERENCIA: REFERENCIA,
    LEMBRAR: LEMBRAR,
    ativo: ativo,
    categoria: categoria,
    carteira: carteira,
    pontosDe: pontosDe,
    pontos: pontos,
    emPct: emPct,
    emDinheiro: emDinheiro,
    rentabilidade: rentabilidade,
    situacao: situacao,
    categoriasDe: categoriasDe,
    partesIguais: partesIguais,
    ordemDaRevelacao: ordemDaRevelacao,
    decisivo: decisivo,
    ranking: ranking
  };
})(window);
