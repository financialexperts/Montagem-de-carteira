(function (global) {
  "use strict";

  // Os ícones da tela, todos de traço numa grade de 24×24, como nos outros
  // sistemas. A cor vem do texto em volta (currentColor). As peças com classe
  // (ico-line, ico-arco…) são as que se mexem na animação de cada ícone
  // (styles.css e jogo.css). pathLength="1" deixa o traço "se desenhar" sem
  // precisar medir o caminho.
  var PATHS = {
    // o jogo
    carteira: '<path d="M16.5 7V5.6a1.6 1.6 0 0 0-1.6-1.6H5.6A2.1 2.1 0 0 0 3.5 6.1v11.8A2.1 2.1 0 0 0 5.6 20h12.8a2.1 2.1 0 0 0 2.1-2.1V9.1A2.1 2.1 0 0 0 18.4 7H5.6"/><path class="ico-mark" d="M20.5 11.4h-3.6a2.1 2.1 0 0 0 0 4.2h3.6"/>',
    trofeu: '<path d="M7.5 3.5h9v6.2a4.5 4.5 0 0 1-9 0z"/><path d="M7.5 5.2H4.2c0 3.2 1.4 5 3.8 5.4M16.5 5.2h3.3c0 3.2-1.4 5-3.8 5.4"/><path d="M12 14.2v3M8 20.5h8M9.6 20.5c0-2 .9-3.3 2.4-3.3s2.4 1.3 2.4 3.3"/>',
    coroa: '<path d="M4.5 16.5 3 7.5l5 3.6L12 5l4 6.1 5-3.6-1.5 9z"/><path d="M5 20h14"/>',

    // as 5 categorias
    cripto: '<circle cx="12" cy="12" r="9"/><path d="M9.7 8.2h3.4a1.9 1.9 0 0 1 0 3.8H9.7zM9.7 12h3.9a1.9 1.9 0 0 1 0 3.8H9.7zM11 6.6v1.6M13.2 6.6v1.6M11 15.8v1.6M13.2 15.8v1.6"/>',
    predio: '<path d="M5 20.5V5.7L13 3.5v17M13 9.2h5.8v11.3M3 20.5h18"/><path class="ico-pips" d="M8 9h.01M10.4 9h.01M8 12.6h.01M10.4 12.6h.01M8 16.2h.01M10.4 16.2h.01M16 12.6h.01M16 16.2h.01"/>',
    grafico: '<path d="M3.5 3.5v17h17"/><path class="ico-line" pathLength="1" d="M7 15l3.7-4.4 3 2.6L20 6.4"/><path d="M15.9 6.2h4.3v4.3"/>',
    cifrao: '<circle cx="12" cy="12" r="9"/><path class="ico-mark" d="M14.8 9.4c-.4-1-1.4-1.6-2.8-1.6-1.6 0-2.8.8-2.8 2 0 2.8 5.8 1.4 5.8 4.3 0 1.3-1.3 2.1-3 2.1-1.5 0-2.6-.7-3-1.7M12 6.1v11.8"/>',
    cofre: '<rect x="3.5" y="4" width="17" height="14.6" rx="2.2"/><path d="M7 18.6v1.9M17 18.6v1.9"/><g class="ico-gira"><circle cx="12" cy="11.3" r="3.3"/><path d="M12 6.7V8M12 14.6v1.3M7.4 11.3h1.3M15.3 11.3h1.3"/></g>',

    // os grupos e a partida
    pessoas: '<circle cx="9" cy="8.2" r="3.4"/><path d="M2.8 19.4c.4-3.6 2.8-5.6 6.2-5.6s5.8 2 6.2 5.6"/><path d="M15.7 5.1a3.4 3.4 0 0 1 0 6.2M17.6 14.3c2 .8 3.3 2.5 3.6 5.1"/>',
    professor: '<path d="M12 4.5 2.5 9l9.5 4.5L21.5 9z"/><path d="M6.5 11.2v4.4c0 1.5 2.5 2.9 5.5 2.9s5.5-1.4 5.5-2.9v-4.4"/><path class="ico-mark" d="M21.5 9v5.4"/>',
    projetor: '<path d="M3 4h18M4.5 4v11h15V4M12 15v3M8.5 20.5 12 18l3.5 2.5"/><path class="ico-line" pathLength="1" d="M8 11.6l2.7-2.8 2.2 1.7L16 7.4"/>',
    qrcode: '<rect x="4" y="4" width="6" height="6" rx="1.4"/><rect x="14" y="4" width="6" height="6" rx="1.4"/><rect x="4" y="14" width="6" height="6" rx="1.4"/><path class="ico-pips" d="M14.6 14.6h.01M19.4 14.6h.01M17 17h.01M14.6 19.4h.01M19.4 19.4h.01"/>',
    cadeado: '<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path class="ico-arco" d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7"/><path d="M12 14.4v2.2"/>',
    revelar: '<path class="ico-vai" d="M8 5v14l11-7z"/>',
    repetir: '<g class="ico-gira"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4.4v4.2h4.2"/></g>',
    trocar: '<path d="M4 8.5h14.5M15 5l3.5 3.5L15 12"/><path d="M20 15.5H5.5M9 12l-3.5 3.5L9 19"/>',
    sair: '<path d="M13.5 4H6.2A1.7 1.7 0 0 0 4.5 5.7v12.6A1.7 1.7 0 0 0 6.2 20h7.3"/><path class="ico-vai" d="M10 12h10M16.5 8.5 20 12l-3.5 3.5"/>',
    copiar: '<rect x="8.5" y="8.5" width="12" height="12" rx="2.2"/><path d="M15.5 8.5V5.7a2.2 2.2 0 0 0-2.2-2.2H5.7a2.2 2.2 0 0 0-2.2 2.2v7.6a2.2 2.2 0 0 0 2.2 2.2h2.8"/>',

    // os botões e avisos
    mais: '<path d="M12 5.5v13M5.5 12h13"/>',
    menos: '<path d="M5.5 12h13"/>',
    fechar: '<path d="M7 7l10 10M17 7 7 17"/>',
    ampliar: '<path d="M14.5 4H20v5.5M9.5 20H4v-5.5M20 4l-6.5 6.5M4 20l6.5-6.5"/>',
    dividir: '<path d="M4.5 12h15"/><path class="ico-pips" d="M12 6.8h.01M12 17.2h.01"/>',
    vai: '<path class="ico-vai" d="M9.5 5.5 16 12l-6.5 6.5"/>',
    relogio: '<circle cx="12" cy="12" r="9"/><path class="ico-hands" d="M12 7v5l3 2"/>',
    alerta: '<path d="M12 3.5 21.5 20h-19z"/><path class="ico-mark" d="M12 9.8v4.6M12 17.1h.01"/>',
    som: '<path d="M4 9.6v4.8h3.2l4.8 4v-12.8l-4.8 4z"/><path class="ico-mark" d="M15.3 9.2a4 4 0 0 1 0 5.6M17.9 6.8a7.4 7.4 0 0 1 0 10.4"/>',
    mudo: '<path d="M4 9.6v4.8h3.2l4.8 4v-12.8l-4.8 4z"/><path d="M16 9.8l4.4 4.4M20.4 9.8 16 14.2"/>',
    lampada: '<path d="M9.3 17.6h5.4M10.2 20.6h3.6"/><path d="M12 3.4a5.9 5.9 0 0 0-3.5 10.6c.6.5 1 1.1 1 1.9v.2h5v-.2c0-.8.4-1.4 1-1.9A5.9 5.9 0 0 0 12 3.4z"/>' +
      '<path class="ico-rays ico-thin" d="M12 .9v.01M4.6 4.1l.01.01M19.4 4.1l-.01.01M1.9 10.2h.01M22.1 10.2h-.01"/>'
  };

  function svg(name) {
    return '<svg class="ico ico--' + name + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      (PATHS[name] || "") + "</svg>";
  }

  // Os ícones fixos da página são marcados com data-icon="nome" e
  // desenhados aqui, pra os desenhos ficarem num lugar só.
  function mount(root) {
    Array.prototype.forEach.call((root || document).querySelectorAll("[data-icon]"), function (el) {
      el.innerHTML = svg(el.getAttribute("data-icon"));
      el.setAttribute("aria-hidden", "true");
    });
  }

  global.Icons = { svg: svg, mount: mount };
})(window);
