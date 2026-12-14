// ═══════════════════════════════════════════════════════════════
//  PDF da Classificação · desenhado 100% em vetor (nítido no zap)
//  Dependência: jspdf (carregada sob demanda, não pesa no site)
// ═══════════════════════════════════════════════════════════════

const W = 210;
const H = 297;
const M = 14; // margem lateral

const C = {
  bg:     "#0E0B0C",
  card:   "#171213",
  card2:  "#1F1819",
  line:   "#2E2526",
  red:    "#D10B08",
  redDk:  "#7A0503",
  redLt:  "#FF4A3D",
  gold:   "#F0B429",
  gold2:  "#FFD978",
  goldDk: "#B26F00",
  silver: "#C3C6CC",
  silverDk: "#7A808B",
  bronze: "#D08746",
  bronzeDk: "#7A4515",
  green:  "#22C55E",
  text:   "#F6F1EF",
  muted:  "#948A8C",
  dim:    "#5E5557",
};

// ── helpers ───────────────────────────────────────────────────
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => {
  const A = hex(a), B = hex(b);
  return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("");
};

// Helvetica padrão só entende Latin-1: mantém acentos do português e remove o resto.
const clean = (s = "") =>
  [...String(s)].map((ch) =>
    ch.charCodeAt(0) <= 255 ? ch : ch.normalize("NFD").replace(/[\u0100-\uffff]/g, "")
  ).join("");

const iniciais = (n = "") => clean(n).split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
const primeiroUltimo = (n = "") => {
  const p = clean(n).trim().split(/\s+/);
  return p.length > 1 ? `${p[0]} ${p[p.length - 1]}` : p[0] || "";
};

export function buildRankingPdf({ jsPDF, ranking, deltas = {}, meuId = "", logo = null, relegationFrom = 26, agora = new Date() }) {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  doc.setProperties({ title: "Classificação · DF FLA NEWS", subject: "Bolão Temporada 2027", author: "DF FLA NEWS" });

  const fill  = (c) => doc.setFillColor(c);
  const stroke = (c) => doc.setDrawColor(c);
  const color = (c) => doc.setTextColor(c);
  const alpha = (o) => doc.setGState(new doc.GState({ opacity: o, "stroke-opacity": o }));
  const opaque = () => alpha(1);
  const font = (size, style = "bold") => { doc.setFont("helvetica", style); doc.setFontSize(size); };
  const txt = (s, x, y, o = {}) => doc.text(clean(s), x, y, o);
  const fitText = (s, maxW) => {
    let t = clean(s);
    if (doc.getTextWidth(t) <= maxW) return t;
    while (t.length > 1 && doc.getTextWidth(t + "...") > maxW) t = t.slice(0, -1);
    return t.trimEnd() + "...";
  };

  // degradê simulado com faixas finas
  const grad = (x, y, w, h, c1, c2, vertical = true, steps = 48) => {
    for (let i = 0; i < steps; i++) {
      fill(mix(c1, c2, steps > 1 ? i / (steps - 1) : 0));
      if (vertical) doc.rect(x, y + (h / steps) * i, w, h / steps + 0.25, "F");
      else doc.rect(x + (w / steps) * i, y, w / steps + 0.25, h, "F");
    }
  };
  const glow = (cx, cy, r, c, max = 0.28) => {
    const N = 28;
    for (let i = N; i >= 1; i--) {
      alpha((max / N) * 0.9);
      fill(c);
      doc.circle(cx, cy, (r / N) * i, "F");
    }
    opaque();
  };
  // desenha dentro de um retângulo arredondado (recorta o brilho)
  const dentro = (x, y, w, h, r, fn) => {
    doc.saveGraphicsState();
    doc.roundedRect(x, y, w, h, r, r, null); doc.clip(); doc.discardPath();
    fn();
    doc.restoreGraphicsState();
  };
  const pagebg = () => { fill(C.bg); doc.rect(0, 0, W, H, "F"); };
  const crown = (cx, cy, s, c) => {
    // coroa de 3 pontas
    fill(c);
    doc.lines(
      [[s * 0.28, -s * 0.5], [s * 0.22, s * 0.32], [s * 0.22, -s * 0.32], [s * 0.28, s * 0.5], [0, s * 0.42], [-s, 0]],
      cx - s / 2, cy + s * 0.08, [1, 1], "F", true
    );
  };
  const avatar = (cx, cy, r, nome, tom = "red", font_ = null) => {
    const [c1, c2] = tom === "gold" ? [C.gold2, C.goldDk] : tom === "silver" ? ["#F1F3F7", C.silverDk]
      : tom === "bronze" ? ["#F0B27A", C.bronzeDk] : [C.redLt, C.redDk];
    fill(c2); doc.circle(cx, cy, r, "F");
    fill(mix(c1, c2, 0.35)); doc.circle(cx - r * 0.12, cy - r * 0.14, r * 0.82, "F");
    fill(mix(c1, c2, 0.7)); doc.circle(cx + r * 0.1, cy + r * 0.14, r * 0.55, "F");
    // anel
    stroke(c1); doc.setLineWidth(0.35); doc.circle(cx, cy, r, "S");
    color(tom === "silver" ? "#20242B" : "#FFFFFF");
    font(font_ ?? r * 1.45);
    txt(iniciais(nome), cx, cy + r * 0.36, { align: "center" });
  };

  // ── Dados ────────────────────────────────────────────────────
  const lista = ranking;
  const totalPts = lista.reduce((s, p) => s + p.totalPontos, 0);
  const totalExatos = lista.reduce((s, p) => s + p.totalVitorias, 0);
  const maxJogos = lista.reduce((m, p) => Math.max(m, p.totalJogos), 0);
  const maxPts = lista[0]?.totalPontos || 1;
  const rei = [...lista].sort((a, b) => b.totalVitorias - a.totalVitorias || b.totalPontos - a.totalPontos)[0];
  const elegiveis = lista.filter((p) => p.totalJogos >= Math.max(1, Math.ceil(maxJogos * 0.5)));
  const preciso = [...elegiveis].sort((a, b) => b.taxaVitoria - a.taxaVitoria || b.totalPontos - a.totalPontos)[0];
  const subiu = Object.entries(deltas).map(([id, d]) => ({ id, d })).sort((a, b) => b.d - a.d)[0];
  const foguete = subiu && subiu.d > 0 ? lista.find((p) => String(p.participanteId) === String(subiu.id)) : null;

  const data = agora.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  const hora = agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

  // ═════════════ PÁGINA 1 · HERO ═════════════
  pagebg();

  // listras de camisa (rubro-negro) no topo
  for (let i = 0; i < 24; i++) {
    const y = i * 5;
    if (i % 2 === 0) { alpha(0.9 - i * 0.034); fill(C.redDk); doc.rect(0, y, W, 5, "F"); }
  }
  opaque();
  // véu escuro p/ leitura
  alpha(0.45); fill(C.bg); doc.rect(0, 0, W, 112, "F"); opaque();
  for (let i = 0; i < 30; i++) { alpha(i / 29); fill(C.bg); doc.rect(0, 84 + i, W, 1.1, "F"); }
  opaque();
  glow(W - 10, 20, 60, C.red, 0.5);
  glow(20, 100, 50, C.gold, 0.18);

  // faixa dourada superior
  grad(0, 0, W, 2.2, C.gold, C.red, false, 40);

  // logo
  const lx = M + 13, ly = 27, lr = 13;
  glow(lx, ly, 26, C.red, 0.55);
  fill(C.gold); doc.circle(lx, ly, lr + 0.9, "F");
  if (logo) {
    doc.saveGraphicsState();
    doc.circle(lx, ly, lr, null); doc.clip(); doc.discardPath();
    try { doc.addImage(logo, "PNG", lx - lr, ly - lr, lr * 2, lr * 2); } catch { /* ignora */ }
    doc.restoreGraphicsState();
  } else {
    fill(C.red); doc.circle(lx, ly, lr, "F"); color("#FFFFFF"); font(14); txt("FLA", lx, ly + 2, { align: "center" });
  }

  color(C.gold); font(8.5); txt("DF FLA NEWS   ·   BOLÃO TEMPORADA 2027", M + 32, 19, { charSpace: 0.7 });
  color(C.text); font(40); txt("CLASSIFICAÇÃO", M + 32, 34, { charSpace: 0.4 });
  grad(M + 32, 38.5, 52, 1.4, C.red, C.gold, false, 30);
  color("#D9CFCC"); font(9.5, "normal");
  txt(`Atualizado em ${data} às ${hora}`, M + 32, 46);

  // selo "N jogadores"
  fill(C.card2); doc.roundedRect(W - M - 38, 14, 38, 10, 5, 5, "F");
  stroke(C.gold); doc.setLineWidth(0.3); doc.roundedRect(W - M - 38, 14, 38, 10, 5, 5, "S");
  color(C.gold2); font(8.5); txt(`${lista.length} JOGADORES`, W - M - 19, 20.4, { align: "center", charSpace: 0.4 });

  // ── Pódio ─────────────────────────────────────────────────────
  const top = lista.slice(0, 3);
  const podY = 138; // linha de base dos degraus
  const cols = [
    { pos: 2, x: 58,  h: 26, tom: "silver", c1: "#F1F3F7", c2: C.silverDk },
    { pos: 1, x: 105, h: 36, tom: "gold",   c1: C.gold2,   c2: C.goldDk },
    { pos: 3, x: 152, h: 18, tom: "bronze", c1: "#F0B27A", c2: C.bronzeDk },
  ];
  // holofote atrás do campeão
  glow(105, podY - 62, 52, C.gold, 0.34);
  // palco
  fill(C.card); doc.roundedRect(M, 55, W - 2 * M, 87, 4, 4, "F");
  alpha(0.9); stroke(C.line); doc.setLineWidth(0.25); doc.roundedRect(M, 55, W - 2 * M, 87, 4, 4, "S"); opaque();
  glow(105, 92, 48, C.gold, 0.22);

  color(C.muted); font(7.5); txt("O PÓDIO", M + 6, 63, { charSpace: 1 });

  cols.forEach(({ pos, x, h, tom, c1, c2 }) => {
    const p = top[pos - 1];
    const bw = 40;
    const bx = x - bw / 2;
    const by = podY - h;
    // degrau
    grad(bx, by, bw, h, c1, c2, true, 36);
    alpha(0.28); fill("#FFFFFF"); doc.rect(bx, by, bw, 1.4, "F"); opaque();
    doc.setTextColor(0, 0, 0);
    alpha(0.38); font(pos === 1 ? 30 : 24); txt(String(pos), x, by + h * 0.72 + (pos === 1 ? 4 : 3), { align: "center" }); opaque();
    if (!p) return;

    const ar = pos === 1 ? 10.5 : 8.5;
    const ay = by - ar - 15;
    if (pos === 1) { glow(x, ay, 22, C.gold, 0.5); crown(x, ay - ar - 4.5, 9, C.gold); }
    avatar(x, ay, ar, p.nomeCompleto, tom);

    color(C.text); font(pos === 1 ? 11 : 9.5);
    txt(fitText(primeiroUltimo(p.nomeCompleto), 42), x, by - 11, { align: "center" });
    color(pos === 1 ? C.gold2 : pos === 2 ? C.silver : C.bronze);
    font(pos === 1 ? 17 : 14);
    txt(`${p.totalPontos} pts`, x, by - 3.6, { align: "center" });
  });

  // ── Cartões de destaque ──────────────────────────────────────
  const destaques = [
    { t: "LÍDER",              v: lista[0] ? primeiroUltimo(lista[0].nomeCompleto) : "-", s: lista[0] ? `${lista[0].totalPontos} pontos` : "", tom: C.gold },
    { t: "REI DOS EXATOS",     v: rei ? primeiroUltimo(rei.nomeCompleto) : "-",           s: rei ? `${rei.totalVitorias} placares na mosca` : "", tom: C.redLt },
    { t: "MAIS PRECISO",       v: preciso ? primeiroUltimo(preciso.nomeCompleto) : "-",   s: preciso ? `${preciso.taxaVitoria}% de acerto` : "", tom: C.green },
    { t: foguete ? "FOGUETE DA RODADA" : "PLACARES EXATOS", v: foguete ? primeiroUltimo(foguete.nomeCompleto) : String(totalExatos), s: foguete ? `subiu ${subiu.d} ${subiu.d === 1 ? "posição" : "posições"}` : `${totalPts} pts distribuídos`, tom: "#8B5CF6" },
  ];
  const cw = (W - 2 * M - 3 * 4) / 4;
  destaques.forEach((d, i) => {
    const x = M + i * (cw + 4), y = 148, h = 24;
    fill(C.card); doc.roundedRect(x, y, cw, h, 3, 3, "F");
    dentro(x, y, cw, h, 3, () => glow(x + 6, y + 4, 16, d.tom, 0.3));
    fill(d.tom); doc.roundedRect(x, y + 3, 1.3, h - 6, 0.6, 0.6, "F");
    color(C.muted); font(6.2); txt(d.t, x + 5, y + 7, { charSpace: 0.5 });
    color(C.text); font(10); txt(fitText(d.v, cw - 8), x + 5, y + 14.5);
    color(d.tom); font(7.2, "normal"); txt(fitText(d.s, cw - 8), x + 5, y + 20);
  });

  // ═════════════ TABELA ═════════════
  const ROW = 9.4;
  const COL = { pos: M + 3, delta: M + 19, av: M + 29, nome: M + 36.5, pts: W - M - 64, jogos: W - M - 44, exatos: W - M - 27, pct: W - M - 3 };
  const BAR_W = 58;

  const cabecalhoTabela = (y) => {
    fill(C.card2); doc.roundedRect(M, y, W - 2 * M, 8, 2, 2, "F");
    color(C.muted); font(6.8);
    txt("#", COL.pos, y + 5.2, { charSpace: 0.6 });
    txt("JOGADOR", COL.nome, y + 5.2, { charSpace: 0.6 });
    txt("PTS", COL.pts, y + 5.2, { align: "right", charSpace: 0.6 });
    txt("JOGOS", COL.jogos, y + 5.2, { align: "right", charSpace: 0.6 });
    txt("EXATOS", COL.exatos, y + 5.2, { align: "right", charSpace: 0.6 });
    txt("% ACERTO", COL.pct - 2, y + 5.2, { align: "right", charSpace: 0.6 });
  };

  const paginaInterna = () => {
    doc.addPage(); pagebg();
    grad(0, 0, W, 1.8, C.gold, C.red, false, 40);
    for (let i = 0; i < 6; i++) if (i % 2 === 0) { alpha(0.5 - i * 0.07); fill(C.redDk); doc.rect(0, 1.8 + i * 3, W, 3, "F"); }
    opaque();
    glow(W - 8, 8, 30, C.red, 0.35);
    if (logo) {
      doc.saveGraphicsState(); doc.circle(M + 5, 14, 5, null); doc.clip(); doc.discardPath();
      try { doc.addImage(logo, "PNG", M, 9, 10, 10); } catch { /* ignora */ }
      doc.restoreGraphicsState();
    }
    color(C.text); font(15); txt("CLASSIFICAÇÃO", M + 14, 15, { charSpace: 0.3 });
    color(C.gold); font(7); txt("DF FLA NEWS · TEMPORADA 2027", M + 14, 19.6, { charSpace: 0.5 });
    return 26;
  };

  let y = 180;
  cabecalhoTabela(y); y += 15;

  const linhaZona = (yy) => {
    fill(C.red); alpha(0.16); doc.roundedRect(M, yy, W - 2 * M, 6.5, 2, 2, "F"); opaque();
    color(C.redLt); font(6.6); txt("ZONA DE REBAIXAMENTO", W / 2, yy + 4.4, { align: "center", charSpace: 1.2 });
  };

  lista.forEach((p, idx) => {
    const zona = p.posicao <= 3 ? "top" : p.posicao >= relegationFrom ? "rel" : null;
    const abreRel = zona === "rel" && lista[idx - 1] && lista[idx - 1].posicao < relegationFrom;
    const precisa = ROW + (abreRel ? 8.2 : 0);
    if (y + precisa > H - 18) { y = paginaInterna(); cabecalhoTabela(y); y += 15; }
    if (abreRel) { linhaZona(y - 6.2); y += 8.2; }

    const eu = String(meuId) === String(p.participanteId);
    const ry = y - 6.2;

    // fundo da linha
    if (eu) { fill(mix(C.card, C.gold, 0.16)); doc.roundedRect(M, ry, W - 2 * M, ROW - 0.8, 2, 2, "F"); stroke(C.gold); doc.setLineWidth(0.3); doc.roundedRect(M, ry, W - 2 * M, ROW - 0.8, 2, 2, "S"); }
    else if (zona === "top") { fill(mix(C.card, C.green, 0.1)); doc.roundedRect(M, ry, W - 2 * M, ROW - 0.8, 2, 2, "F"); }
    else if (zona === "rel") { fill(mix(C.card, C.red, 0.12)); doc.roundedRect(M, ry, W - 2 * M, ROW - 0.8, 2, 2, "F"); }
    else if (idx % 2 === 0) { fill(C.card); doc.roundedRect(M, ry, W - 2 * M, ROW - 0.8, 2, 2, "F"); }
    if (zona === "top") { fill(C.green); doc.rect(M, ry + 1, 0.9, ROW - 2.8, "F"); }
    if (zona === "rel") { fill(C.red); doc.rect(M, ry + 1, 0.9, ROW - 2.8, "F"); }

    // posição
    const medal = p.posicao === 1 ? C.gold : p.posicao === 2 ? C.silver : p.posicao === 3 ? C.bronze : null;
    if (medal) {
      fill(medal); doc.circle(COL.pos + 2.6, y - 1.7, 3.1, "F");
      color("#1A1213"); font(7.6); txt(String(p.posicao), COL.pos + 2.6, y - 0.6, { align: "center" });
    } else {
      color(C.muted); font(9); txt(`${p.posicao}º`, COL.pos + 2.6, y - 0.4, { align: "center" });
    }

    // variação
    const d = deltas[p.participanteId];
    if (d > 0) { fill(C.green); doc.triangle(COL.delta, y - 0.2, COL.delta + 3, y - 0.2, COL.delta + 1.5, y - 3, "F"); color(C.green); font(6.4); txt(String(d), COL.delta + 4, y - 0.3); }
    else if (d < 0) { fill(C.redLt); doc.triangle(COL.delta, y - 2.8, COL.delta + 3, y - 2.8, COL.delta + 1.5, y, "F"); color(C.redLt); font(6.4); txt(String(Math.abs(d)), COL.delta + 4, y - 0.3); }
    else if (d === 0) { fill(C.dim); doc.rect(COL.delta, y - 1.7, 3, 0.7, "F"); }

    // avatar + nome + barra
    avatar(COL.av, y - 1.6, 3.1, p.nomeCompleto, medal ? (p.posicao === 1 ? "gold" : p.posicao === 2 ? "silver" : "bronze") : "red", 6);
    color(C.text); font(9);
    const nome = fitText(p.nomeCompleto, 78);
    txt(nome, COL.nome, y - 2.1);
    if (eu) {
      const nw = doc.getTextWidth(clean(nome));
      fill(C.gold); doc.roundedRect(COL.nome + nw + 2, y - 5.6, 9, 4, 2, 2, "F");
      color("#1A1213"); font(5.6); txt("VOCÊ", COL.nome + nw + 6.5, y - 2.9, { align: "center", charSpace: 0.3 });
    }
    fill(C.line); doc.roundedRect(COL.nome, y + 0.2, BAR_W, 1.1, 0.55, 0.55, "F");
    const bw = Math.max(1.2, (p.totalPontos / maxPts) * BAR_W);
    grad(COL.nome, y + 0.2, bw, 1.1, zona === "rel" ? C.redDk : C.red, zona === "rel" ? C.red : C.gold, false, 16);

    // números
    color(medal || C.text); font(12); txt(String(p.totalPontos), COL.pts, y - 0.9, { align: "right" });
    color(C.muted); font(9, "normal");
    txt(String(p.totalJogos), COL.jogos, y - 0.9, { align: "right" });
    txt(String(p.totalVitorias), COL.exatos, y - 0.9, { align: "right" });
    const bom = p.taxaVitoria >= 50;
    if (bom) { fill(mix(C.card, C.green, 0.22)); doc.roundedRect(COL.pct - 11.5, y - 5, 12, 5.2, 2.6, 2.6, "F"); }
    color(bom ? C.green : C.muted); font(8.4, bom ? "bold" : "normal");
    txt(`${p.taxaVitoria}%`, COL.pct - 1, y - 1.2, { align: "right" });

    y += ROW;
  });

  // ═════════════ SISTEMA DE PONTUAÇÃO ═════════════
  if (y + 40 > H - 18) y = paginaInterna();
  y += 6;
  color(C.text); font(12); txt("SISTEMA DE PONTUAÇÃO", M, y, { charSpace: 0.5 });
  grad(M, y + 2, 34, 1, C.red, C.gold, false, 20);
  y += 8;
  const regras = [
    { n: "3", u: "PTS", t: "Acertou o placar exato", c: C.gold },
    { n: "1", u: "PT",  t: "Acertou só os gols do Flamengo", c: C.green },
    { n: "0", u: "PTS", t: "Não acertou nenhum critério", c: C.dim },
  ];
  const rw = (W - 2 * M - 2 * 5) / 3;
  regras.forEach((r, i) => {
    const x = M + i * (rw + 5);
    fill(C.card); doc.roundedRect(x, y, rw, 24, 3, 3, "F");
    dentro(x, y, rw, 24, 3, () => glow(x + 10, y + 12, 18, r.c, 0.25));
    fill(r.c); doc.roundedRect(x, y + 3, 1.3, 18, 0.6, 0.6, "F");
    color(r.c); font(34);
    const nw = doc.getTextWidth(r.n);
    txt(r.n, x + 7, y + 17.5);
    color(C.muted); font(7); txt(r.u, x + 7 + nw + 1.5, y + 17.5, { charSpace: 0.6 });
    color(C.text); font(8.4, "normal");
    doc.text(doc.splitTextToSize(clean(r.t), rw - 32), x + 28, y + 10.5);
  });

  // ═════════════ RODAPÉ ═════════════
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    stroke(C.line); doc.setLineWidth(0.25); doc.line(M, H - 12, W - M, H - 12);
    color(C.muted); font(7, "normal");
    txt("DF FLA NEWS  ·  Bolão Temporada 2027", M, H - 7.5);
    color(C.gold); font(7);
    txt(`${i} / ${total}`, W - M, H - 7.5, { align: "right" });
  }

  return doc;
}

// Gera o PDF no navegador: tenta compartilhar (celular → WhatsApp), senão baixa.
export async function gerarRankingPdf({ ranking, deltas, meuId, relegationFrom }) {
  const { jsPDF } = await import("jspdf");

  let logo = null;
  try {
    const res = await fetch("/logo.png");
    const blob = await res.blob();
    logo = await new Promise((ok, fail) => {
      const r = new FileReader();
      r.onload = () => ok(r.result);
      r.onerror = fail;
      r.readAsDataURL(blob);
    });
  } catch { /* sem logo, segue com o selo FLA */ }

  const doc = buildRankingPdf({ jsPDF, ranking, deltas, meuId, logo, relegationFrom });
  const hoje = new Date().toISOString().slice(0, 10);
  const nome = `classificacao-df-fla-${hoje}.pdf`;
  const blob = doc.output("blob");
  const file = new File([blob], nome, { type: "application/pdf" });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Classificação · DF FLA NEWS" });
      return "compartilhado";
    } catch (e) {
      if (e?.name === "AbortError") return "cancelado";
      // qualquer outra falha cai no download
    }
  }
  doc.save(nome);
  return "baixado";
}