// ═══════════════════════════════════════════════════════════════
//  PDF da Classificação · 100% vetorial · dependência: jspdf
// ═══════════════════════════════════════════════════════════════
const W = 210, H = 297, M = 12, CW = W - 2 * M, FIM = H - 15;

const C = {
  bg: "#0E0B0C", card: "#181213", card2: "#231B1C", line: "#342A2B",
  red: "#D10B08", redDk: "#6E0503", redLt: "#FF5C50",
  gold: "#F0B429", gold2: "#FFD978", goldDk: "#A86800",
  silver: "#D5D8DE", silverDk: "#6F7580", bronze: "#DC9656", bronzeDk: "#73400F",
  green: "#2FD36B", purple: "#A78BFA", text: "#F8F3F1", muted: "#A0969A", ink: "#1A1213",
};
const METAL = { 1: [C.gold2, C.goldDk], 2: [C.silver, C.silverDk], 3: [C.bronze, C.bronzeDk] };

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => {
  const B = rgb(b);
  return "#" + rgb(a).map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("");
};

// Helvetica só cobre Latin-1. NFKD preserva "letras estilizadas" (𝓙𝓸ã𝓸 → João).
const clean = (s) =>
  [...String(s ?? "").normalize("NFC").replace(/[’‘]/g, "'").replace(/[–—]/g, "-")]
    .map((ch) => (ch.codePointAt(0) <= 255 ? ch : ch.normalize("NFKD").replace(/[^\x20-\xff]/g, "")))
    .join("").normalize("NFC").replace(/[^\x20-\x7e\xa0-\xff]/g, "").replace(/\s+/g, " ").trim();

const curto = (n) => {
  const p = n.split(" ");
  return p.length > 1 ? `${p[0]} ${p[p.length - 1]}` : p[0];
};
const iniciais = (n) => curto(n).split(" ").map((p) => p[0] || "").join("").toUpperCase();
const num = (v) => Number(v) || 0;
const pl = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

export function buildRankingPdf({ jsPDF, ranking = [], deltas = {}, meuId = "", logo = null, relegationFrom = 26, agora = new Date() }) {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  doc.setProperties({ title: "Classificação · DF FLA NEWS", subject: "Bolão Temporada 2027", author: "DF FLA NEWS" });
  doc.setCharSpace(0);

  const alpha = (o) => doc.setGState(new doc.GState({ opacity: o, "stroke-opacity": o }));
  const box = (x, y, w, h, c, r = 0) => { doc.setFillColor(c); r ? doc.roundedRect(x, y, w, h, r, r, "F") : doc.rect(x, y, w, h, "F"); };
  const circle = (x, y, r, c) => { doc.setFillColor(c); doc.circle(x, y, r, "F"); };
  const font = (size, style = "bold") => { doc.setFont("helvetica", style); doc.setFontSize(size); };
  // alinhamento calculado à mão: o jsPDF ignora o espaçamento entre letras ao centralizar/alinhar
  const largura = (s, cs = 0) => doc.getTextWidth(s) + cs * Math.max(0, [...s].length - 1);
  const txt = (s, x, y, { c = C.text, size, style, align, cs = 0, max } = {}) => {
    if (size) font(size, style);
    let t = clean(s);
    if (max && largura(t, cs) > max) {
      while (t.length > 1 && largura(t + "...", cs) > max) t = t.slice(0, -1);
      t = t.trimEnd() + "...";
    }
    const w = largura(t, cs);
    doc.setTextColor(c);
    doc.text(t, x - (align === "right" ? w : align === "center" ? w / 2 : 0), y, { charSpace: cs });
    return w;
  };
  const grad = (x, y, w, h, a, b, horizontal = false, n = 32) => {
    for (let i = 0; i < n; i++) {
      const c = mix(a, b, i / (n - 1));
      // a sobreposição evita frestas sem ultrapassar o retângulo
      if (horizontal) box(x + (w * i) / n, y, i < n - 1 ? w / n + 0.2 : w / n, h, c);
      else box(x, y + (h * i) / n, w, i < n - 1 ? h / n + 0.2 : h / n, c);
    }
  };
  const recorte = (path, fn) => {
    doc.saveGraphicsState(); path(); doc.clip(); doc.discardPath(); fn(); doc.restoreGraphicsState();
  };
  const glow = (x, y, r, c, max = 0.25) => {
    alpha(max / 20);
    for (let i = 20; i >= 1; i--) circle(x, y, (r * i) / 20, c);
    alpha(1);
  };
  const card = (x, y, w, h, tom) => {
    box(x, y, w, h, C.card, 3);
    recorte(() => doc.roundedRect(x, y, w, h, 3, 3, null), () => { glow(x + 4, y, 18, tom, 0.3); box(x, y, w, 0.9, tom); });
  };
  // devolve false se a imagem falhar, para o selo "FLA" entrar no lugar
  const escudo = (x, y, r) => {
    circle(x, y, r + 0.8, C.gold);
    circle(x, y, r, C.red);
    let ok = false;
    if (logo) {
      try {
        const p = doc.getImageProperties(logo);
        const k = (2 * r) / Math.max(p.width, p.height); // mantém a proporção
        recorte(() => doc.circle(x, y, r, null), () => {
          doc.addImage(logo, p.fileType, x - (p.width * k) / 2, y - (p.height * k) / 2, p.width * k, p.height * k, "logo");
        });
        ok = true;
      } catch { /* imagem inválida */ }
    }
    if (!ok) txt("FLA", x, y + r * 0.22, { size: r * 1.6, align: "center" });
  };
  const avatar = (x, y, r, p) => {
    const [a, b] = METAL[p.posicao] || [C.redLt, C.redDk];
    circle(x, y, r, a);
    circle(x, y, r * 0.86, mix(a, b, 0.75));
    txt(iniciais(p.nome) || "?", x, y + r * 0.34, { size: r * 2.6 * 0.52, align: "center" });
  };

  // ── Dados ────────────────────────────────────────────────────
  const lista = ranking.map((p, i) => ({
    ...p, nome: clean(p.nomeCompleto) || "Sem nome", posicao: num(p.posicao) || i + 1,
    pts: num(p.totalPontos), jogos: num(p.totalJogos), exatos: num(p.totalVitorias), taxa: num(p.taxaVitoria),
    delta: deltas[p.participanteId],
  })).sort((a, b) => a.posicao - b.posicao);
  const lider = lista[0];
  const maxPts = Math.max(1, ...lista.map((p) => p.pts));
  const maxJogos = Math.max(0, ...lista.map((p) => p.jogos));
  const melhor = (arr, ...ks) => [...arr].sort((a, b) => ks.reduce((r, k) => r || num(b[k]) - num(a[k]), 0))[0];
  const rei = melhor(lista, "exatos", "pts");
  const preciso = melhor(lista.filter((p) => p.jogos >= Math.max(1, Math.ceil(maxJogos / 2))), "taxa", "pts");
  const foguete = melhor(lista.filter((p) => p.delta > 0), "delta", "pts");
  const eu = lista.find((p) => String(p.participanteId) === String(meuId));
  const data = agora.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  const hora = agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

  const fundo = () => { box(0, 0, W, H, C.bg); grad(0, 0, W, 2, C.gold, C.red, true); };

  // ═════ CAPA ═════
  fundo();
  // faixas diagonais rubro-negras
  recorte(() => doc.rect(0, 2, W, 48, null), () => {
    doc.setFillColor(C.redDk);
    for (let i = 0; i < 6; i++) {
      alpha(0.2 + i * 0.13);
      doc.lines([[10, 0], [-30, 48], [-10, 0]], 130 + i * 20, 2, [1, 1], "F", true);
    }
    alpha(1);
  });
  escudo(M + 13, 26, 12.5);
  txt("DF FLA NEWS  ·  BOLÃO 2027", M + 31, 17, { c: C.gold, size: 8.5, cs: 0.8 });
  txt("CLASSIFICAÇÃO", M + 30.5, 31, { size: 37 });
  txt(`${data} às ${hora}  ·  ${pl(lista.length, "jogador", "jogadores")}`, M + 31, 40, { size: 9.5, style: "normal" });

  // ── Pódio sob holofotes ──
  box(M, 50, CW, 86, C.card, 4);
  recorte(() => doc.roundedRect(M, 50, CW, 86, 4, 4, null), () => {
    doc.setFillColor(C.gold2);
    alpha(0.05);
    [40, 105, 170].forEach((x) => doc.triangle(x, 46, 77, 136, 133, 136, "F"));
    alpha(1);
    glow(105, 82, 40, C.gold, 0.3);
    // confete (posições fixas)
    for (let i = 0; i < 44; i++) {
      const x = M + 4 + ((i * 47) % 178), y = 54 + ((i * 29) % 46);
      if (Math.abs(x - 105) > 16) { alpha(0.55); box(x, y, i % 3 ? 1.6 : 0.8, i % 3 ? 0.7 : 1.8, [C.gold, C.redLt, C.text][i % 3]); }
    }
    alpha(1);
  });
  txt("O PÓDIO", M + 6, 58, { c: C.muted, size: 7.5, cs: 1 });
  [[1, 105, 34], [0, 105, 34], [2, 154, 18], [1, 56, 25]].slice(1).forEach(([i, x, h]) => {
    const p = lista[i];
    if (!p) return;
    const [a, b] = METAL[i + 1], by = 133 - h, r = i ? 8.5 : 10, ay = by - r - 15;
    grad(x - 22, by, 44, h, a, b);
    box(x - 22, by, 44, 1.2, mix(a, "#FFFFFF", 0.6));
    // usa a posição real: empates aparecem como empates
    txt(`${p.posicao}º`, x, by + h / 2 + 4, { c: mix(b, C.ink, 0.45), size: i ? 22 : 30, align: "center" });
    if (!i) {
      doc.setFillColor(C.gold);
      doc.lines([[2.5, -4.5], [2, 3], [2, -3], [2.5, 4.5], [0, 3.6], [-9, 0]], x - 4.5, ay - r - 4, [1, 1], "F", true);
    }
    avatar(x, ay, r, p);
    txt(curto(p.nome), x, by - 10.5, { size: i ? 9.5 : 11.5, align: "center", max: 46 });
    txt(pl(p.pts, "ponto", "pontos"), x, by - 3.5, { c: a, size: i ? 12 : 15, align: "center" });
  });

  // ── Destaques ──
  const destaques = [
    ["REI DOS EXATOS", rei && curto(rei.nome), rei && pl(rei.exatos, "placar na mosca", "placares na mosca"), C.redLt],
    ["MAIS PRECISO", preciso && curto(preciso.nome), preciso && `${preciso.taxa}% de acerto`, C.green],
    ["FOGUETE DA RODADA", foguete ? curto(foguete.nome) : "Ninguém", foguete ? `subiu ${pl(foguete.delta, "posição", "posições")}` : "sem subidas agora", C.purple],
  ];
  const dw = (CW - 8) / 3;
  destaques.forEach(([t, v, s, tom], i) => {
    const x = M + i * (dw + 4);
    card(x, 140, dw, 23, tom);
    txt(t, x + 5, 147, { c: C.muted, size: 6.5, cs: 0.6 });
    txt(v || "-", x + 5, 154, { size: 11, max: dw - 9 });
    txt(s || "", x + 5, 159.5, { c: tom, size: 7.5, style: "normal", max: dw - 9 });
  });

  // ── Faixa personalizada (ou corrida pelo título) ──
  let titulo, frase;
  if (eu) {
    const g3 = lista[2], falta = g3 ? g3.pts - eu.pts : 0;
    titulo = `SEU RAIO-X  ·  ${curto(eu.nome)}`;
    frase = `${eu.posicao}º lugar com ${pl(eu.pts, "ponto", "pontos")}. ` + (
      eu === lider ? "A liderança é sua. Segure!" :
      eu.posicao <= 3 ? `Está no pódio, a ${pl(lider.pts - eu.pts, "ponto", "pontos")} do líder.` :
      `${falta > 0 ? `Faltam ${pl(falta, "ponto", "pontos")}` : "Empatado em pontos"} para alcançar o 3º lugar.`);
  } else {
    const dif = lista[1] ? lider.pts - lista[1].pts : 0;
    titulo = "CORRIDA PELO TÍTULO";
    frase = !lider ? "Ainda não há jogadores na classificação." :
      !lista[1] ? `${curto(lider.nome)} está sozinho na disputa.` :
      dif === 0 ? "Empate em pontos no topo. Tudo aberto!" :
      `${curto(lider.nome)} lidera por ${pl(dif, "ponto", "pontos")}.`;
  }
  box(M, 167, CW, 14, mix(C.card, C.gold, 0.14), 3);
  box(M + 4, 170, 1.2, 8, C.gold);
  txt(titulo, M + 9, 172.5, { c: C.gold, size: 6.5, cs: 0.6, max: CW - 14 });
  txt(frase, M + 9, 178, { size: 10, max: CW - 14 });

  // ═════ TABELA ═════
  const ROW = 9;
  const X = { pos: M + 6, delta: M + 12, av: M + 25, nome: M + 31, pts: 134, dif: 149, jogos: 163, exatos: 176, pct: M + CW - 3 };
  let y = 185;
  const cabecalho = () => {
    box(M, y, CW, 7.5, C.card2, 2);
    const o = { c: C.muted, size: 6.5, cs: 0.4 }, d = { ...o, align: "right" };
    txt("POS", X.pos, y + 4.9, { ...o, align: "center" });
    txt("JOGADOR", X.nome, y + 4.9, o);
    [["PTS", X.pts], ["DIF.", X.dif], ["JOGOS", X.jogos], ["EXATOS", X.exatos], ["% ACERTO", X.pct]].forEach(([t, x]) => txt(t, x, y + 4.9, d));
    y += 9;
  };
  const novaPagina = () => {
    doc.addPage(); fundo();
    escudo(M + 6, 13, 5.5);
    txt("CLASSIFICAÇÃO", M + 15, 13.5, { size: 15 });
    txt(`DF FLA NEWS  ·  ${data}`, M + 15, 18.5, { c: C.gold, size: 7, cs: 0.4 });
    y = 24;
  };
  cabecalho();

  let zonaAtual = "";
  lista.forEach((p) => {
    const zona = p.posicao >= relegationFrom ? "rel" : p.posicao <= 3 ? "top" : "meio";
    const [rotulo, tom] = { top: ["ZONA DO PÓDIO", C.gold], meio: ["NA BRIGA", C.muted], rel: ["ZONA DE REBAIXAMENTO", C.redLt] }[zona];
    const abre = zona !== zonaAtual;
    // rótulo de zona nunca fica órfão no fim da página
    if (y + ROW + (abre ? 6 : 0) > FIM) { novaPagina(); cabecalho(); }
    if (abre) {
      const w = txt(rotulo, M + 2, y + 3.8, { c: tom, size: 6.5, cs: 1 });
      box(M + 5 + w, y + 2.5, CW - 5 - w, 0.25, mix(C.bg, tom, 0.4));
      y += 6; zonaAtual = zona;
    }
    const sou = p === eu, base = y + 5.7;
    box(M, y, CW, ROW - 1, sou ? mix(C.card, C.gold, 0.2) : zona === "rel" ? mix(C.card, C.red, 0.14) : C.card, 2);
    if (sou) { doc.setDrawColor(C.gold); doc.setLineWidth(0.35); doc.roundedRect(M, y, CW, ROW - 1, 2, 2, "S"); }

    const metal = METAL[p.posicao]?.[0];
    if (metal) circle(X.pos, y + 4.2, 3.1, metal);
    txt(metal ? String(p.posicao) : `${p.posicao}º`, X.pos, base - 0.4, { c: metal ? C.ink : C.muted, size: 8, align: "center" });

    if (p.delta) {
      const sobe = p.delta > 0, cor = sobe ? C.green : C.redLt;
      doc.setFillColor(cor);
      doc.triangle(X.delta, y + (sobe ? 5.6 : 3), X.delta + 3, y + (sobe ? 5.6 : 3), X.delta + 1.5, y + (sobe ? 3 : 5.6), "F");
      txt(String(Math.abs(p.delta)), X.delta + 4, base - 0.4, { c: cor, size: 6.5 });
    } else if (p.delta === 0) box(X.delta, y + 4, 3, 0.6, C.line);

    avatar(X.av, y + 4.2, 3.2, p);
    // o nome para antes da coluna PTS, mesmo com o selo VOCÊ
    const nw = txt(p.nome, X.nome, y + 4.7, { size: 9, max: sou ? 64 : 76 });
    if (sou) {
      box(X.nome + nw + 2, y + 1.6, 9.5, 3.8, C.gold, 1.9);
      txt("VOCÊ", X.nome + nw + 6.75, y + 4.3, { c: C.ink, size: 5.5, align: "center" });
    }
    box(X.nome, y + 6.3, 60, 0.9, C.line);
    if (p.pts > 0) grad(X.nome, y + 6.3, (60 * p.pts) / maxPts, 0.9, C.red, zona === "rel" ? C.redLt : C.gold, true, 16);

    const r = { align: "right" }, n = { ...r, c: C.muted, size: 8.5, style: "normal" };
    txt(String(p.pts), X.pts, base, { ...r, c: metal || C.text, size: 12 });
    txt(p.pts === maxPts ? "-" : `-${maxPts - p.pts}`, X.dif, base - 0.3, n);
    txt(String(p.jogos), X.jogos, base - 0.3, n);
    txt(String(p.exatos), X.exatos, base - 0.3, n);
    txt(`${p.taxa}%`, X.pct, base - 0.3, p.taxa >= 50 ? { ...n, c: C.green, style: "bold" } : n);
    y += ROW;
  });

  // ═════ PONTUAÇÃO ═════
  if (y + 27 > FIM) novaPagina();
  y += 5;
  txt("COMO SE PONTUA", M, y + 1, { size: 10, cs: 0.5 });
  y += 4;
  [["3", "Acertou o", "placar exato", C.gold], ["1", "Acertou só os", "gols do Flamengo", C.green], ["0", "Não acertou", "nenhum critério", C.muted]]
    .forEach(([n, a, b, tom], i) => {
      const x = M + i * (dw + 4);
      card(x, y, dw, 18, tom);
      txt(n, x + 9, y + 13, { c: tom, size: 28, align: "center" });
      txt(a, x + 18, y + 8, { size: 8, style: "normal" });
      txt(b, x + 18, y + 13, { size: 8.5, style: "bold" });
    });

  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    box(M, H - 12, CW, 0.25, C.line);
    txt("DF FLA NEWS  ·  Bolão Temporada 2027", M, H - 7, { c: C.muted, size: 7, style: "normal" });
    txt(`${i} / ${total}`, W - M, H - 7, { c: C.gold, size: 7, align: "right" });
  }
  return doc;
}

// ── Carregamento com cache ─────────────────────────────────────
let recursos;
export function prepararRankingPdf() {
  recursos ??= Promise.all([
    import("jspdf"),
    fetch("/logo.png")
      .then(async (res) => {
        if (!res.ok) return null;
        const blob = await res.blob();
        if (!blob.type.startsWith("image/")) return null;
        return new Promise((ok, fail) => {
          const r = new FileReader();
          r.onload = () => ok(r.result);
          r.onerror = fail;
          r.readAsDataURL(blob);
        });
      })
      .catch(() => null),
  ]).catch((e) => { recursos = undefined; throw e; }); // permite tentar de novo
  return recursos;
}

export async function gerarRankingPdf({ ranking, deltas, meuId, relegationFrom }) {
  const [{ jsPDF }, logo] = await prepararRankingPdf();
  const agora = new Date();
  const doc = buildRankingPdf({ jsPDF, ranking, deltas, meuId, logo, relegationFrom, agora });
  // data local: toISOString() virava "amanhã" depois das 21h no Brasil
  const dia = [agora.getFullYear(), agora.getMonth() + 1, agora.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
  const nome = `classificacao-df-fla-${dia}.pdf`;
  const file = new File([doc.output("blob")], nome, { type: "application/pdf" });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Classificação · DF FLA NEWS" });
      return "compartilhado";
    } catch (e) {
      if (e?.name === "AbortError") return "cancelado";
    }
  }
  doc.save(nome);
  return "baixado";
}