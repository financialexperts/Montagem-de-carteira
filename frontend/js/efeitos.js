(function (global) {
  "use strict";

  // Os efeitos do jogo, do mesmo jeito dos jogos da Vanessa e da Karine: as
  // faíscas e o confete (num canvas por cima da tela, que não pega toque
  // nenhum), os sons (feitos na hora pelo navegador, sem arquivo) e a vibração
  // do celular. Quem pede menos movimento no sistema não vê faísca nem
  // confete.

  var reduzido = !!(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches);

  /* ============ o canvas ============ */
  var canvas = null, ctx = null, dpr = 1, partes = [], rodando = false;

  function preparar() {
    if (canvas) return;
    canvas = document.getElementById("fx-canvas");
    if (!canvas) return;
    ctx = canvas.getContext("2d");
    medir();
    global.addEventListener("resize", medir);
  }

  function medir() {
    if (!canvas) return;
    dpr = Math.min(global.devicePixelRatio || 1, 2);
    canvas.width = Math.round(global.innerWidth * dpr);
    canvas.height = Math.round(global.innerHeight * dpr);
  }

  function cor(nome, reserva) {
    return getComputedStyle(document.documentElement).getPropertyValue(nome).trim() || reserva;
  }

  function quadro() {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, global.innerWidth, global.innerHeight);
    var agora = performance.now();
    partes = partes.filter(function (p) { return agora - p.nasceu < p.vida; });
    partes.forEach(function (p) {
      var t = Math.max(0, (agora - p.nasceu) / p.vida);
      p.vx *= p.freio; p.vy = p.vy * p.freio + p.g;
      p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.papel ? Math.min(1, (1 - t) * 3) : 1 - t * t);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.cor;
      if (p.papel) {
        // o papelzinho vira no ar: a largura encolhe e cresce
        var w = p.tam * Math.abs(Math.cos(p.rot * 2 + p.fase));
        ctx.fillRect(-w / 2, -p.tam * 0.32, w, p.tam * 0.64);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.tam * (1 - t * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
    if (partes.length) global.requestAnimationFrame(quadro);
    else { rodando = false; ctx.clearRect(0, 0, global.innerWidth, global.innerHeight); }
  }

  function rodar() {
    if (rodando) return;
    rodando = true;
    global.requestAnimationFrame(quadro);
  }

  // as faíscas em volta de um elemento da tela
  function faiscas(node, tom) {
    if (reduzido || !node) return;
    preparar();
    if (!ctx) return;
    var r = node.getBoundingClientRect();
    var x = r.left + r.width / 2, y = r.top + r.height / 2;
    var cores = [tom || cor("--accent", "#2FE39A"), cor("--accent", "#2FE39A"), "#FFD84D", "#FFFFFF"];
    var agora = performance.now();
    for (var i = 0; i < 22; i++) {
      var a = Math.random() * Math.PI * 2;
      var v = 2.4 + Math.random() * 4;
      partes.push({
        x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6, g: 0.08, freio: 0.93,
        rot: 0, vr: 0, tam: 2 + Math.random() * 2.6, cor: cores[i % cores.length],
        nasceu: agora, vida: 520 + Math.random() * 420
      });
    }
    rodar();
  }

  // o confete do fim: sai dos dois cantos de baixo, para o alto, nas cores das
  // 5 categorias
  function confete(quantos) {
    if (reduzido) return;
    preparar();
    if (!ctx) return;
    var cores = ["bitcoin", "ifix", "bova11", "dolar", "selic"].map(function (id) { return cor("--a-" + id, "#2FE39A"); })
      .concat([cor("--accent", "#2FE39A"), "#FFD84D"]);
    var W = global.innerWidth, H = global.innerHeight;
    var n = quantos || (W < 600 ? 90 : 170);
    var agora = performance.now();
    for (var i = 0; i < n; i++) {
      var esq = i % 2 === 0;
      var a = (esq ? -Math.PI / 2 + 0.25 : -Math.PI / 2 - 0.25) + (Math.random() - 0.5) * 0.7;
      var v = (H < 700 ? 13 : 17) + Math.random() * 10;
      partes.push({
        papel: true, x: esq ? -10 : W + 10, y: H * 0.95,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0.32, freio: 0.985,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.35, fase: Math.random() * 3,
        tam: 7 + Math.random() * 6, cor: cores[i % cores.length],
        nasceu: agora + Math.random() * 120, vida: 2300 + Math.random() * 1000
      });
    }
    rodar();
  }

  /* ============ os sons ============ */
  // Notas curtas feitas com o Web Audio. O botão de som é o mesmo dos jogos da
  // Vanessa e da Karine: desligou num, fica desligado nos outros.
  var CHAVE = "ligue-som";
  var mudo = false;
  try { mudo = localStorage.getItem(CHAVE) === "off"; } catch (err) {}
  var audio = null;

  function ac() {
    if (audio) return audio;
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    try { audio = new AC(); } catch (err) { audio = null; }
    return audio;
  }

  function nota(freq, em, dura, tipo, vol, ate) {
    var a = ac();
    if (!a) return;
    var o = a.createOscillator();
    var g = a.createGain();
    var t = a.currentTime + em;
    o.type = tipo || "sine";
    o.frequency.setValueAtTime(freq, t);
    if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + dura);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.1, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    o.connect(g); g.connect(a.destination);
    o.start(t);
    o.stop(t + dura + 0.05);
  }

  var SONS = {
    // montar: o ativo entra, sai e muda de percentual
    entra: function () { nota(520, 0, 0.09, "sine", 0.05, 780); },
    sai: function () { nota(460, 0, 0.1, "sine", 0.04, 300); },
    passo: function () { nota(900, 0, 0.04, "sine", 0.025); },
    pronta: function () { nota(784, 0, 0.16, "triangle", 0.09); nota(1175, 0.07, 0.22, "triangle", 0.08); },
    erro: function () { nota(220, 0, 0.2, "sawtooth", 0.04, 150); },
    // o grupo enviou (o nosso ou outro)
    envio: function () { [659, 880, 1175].forEach(function (f, i) { nota(f, i * 0.07, 0.22, "triangle", 0.08); }); },
    // a revelação
    tique: function () { nota(660, 0, 0.09, "square", 0.03); },
    vai: function () { nota(660, 0, 0.1, "triangle", 0.08); nota(990, 0.09, 0.3, "triangle", 0.09); },
    carta: function () { nota(320, 0, 0.12, "sine", 0.05, 520); },
    sobe: function () { nota(587, 0, 0.14, "triangle", 0.08); nota(880, 0.08, 0.24, "triangle", 0.08); },
    desce: function () { nota(392, 0, 0.16, "triangle", 0.08); nota(262, 0.1, 0.3, "triangle", 0.08); },
    // o suspense do último ativo: os toques vão ficando mais rápidos
    tambor: function () {
      var t = 0, passo = 0.26;
      while (t < 3.1) { nota(110 + t * 16, t, 0.09, "triangle", 0.09); t += passo; passo = Math.max(0.055, passo * 0.9); }
    },
    explode: function () {
      [523, 659, 784, 1047, 1319].forEach(function (f, i) { nota(f, i * 0.055, 0.5, "triangle", 0.08); });
      nota(131, 0, 0.7, "sawtooth", 0.05, 65);
    },
    vitoria: function () {
      [523, 523, 523].forEach(function (f, i) { nota(f, i * 0.12, 0.1, "triangle", 0.08); });
      nota(784, 0.38, 0.5, "triangle", 0.09); nota(1047, 0.52, 0.7, "triangle", 0.08);
    },
    fim: function () {
      [523, 659, 784, 1047].forEach(function (f, i) { nota(f, i * 0.11, 0.3, "triangle", 0.09); });
      nota(1047, 0.5, 0.18, "triangle", 0.08); nota(1319, 0.64, 0.6, "triangle", 0.09);
    }
  };

  function tocar(nome) {
    if (mudo || !SONS[nome]) return;
    var a = ac();
    if (!a) return;
    if (a.state === "suspended") a.resume();
    SONS[nome]();
  }

  function setMudo(v) {
    mudo = !!v;
    try { localStorage.setItem(CHAVE, mudo ? "off" : "on"); } catch (err) {}
  }

  /* ============ a vibração ============ */
  function vibrar(padrao) {
    if (!navigator.vibrate) return;
    try { navigator.vibrate(padrao); } catch (err) {}
  }

  global.Efeitos = {
    faiscas: faiscas,
    confete: confete,
    tocar: tocar,
    vibrar: vibrar,
    mudo: function () { return mudo; },
    setMudo: setMudo,
    reduzido: reduzido
  };
})(window);
