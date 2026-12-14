// ═══════════════════════════════════════════════════════════════
//  Motor de estatísticas do bolão — tudo calculado no navegador
//  a partir de: participantes + partidas encerradas + palpites.
//
//  Tradução "futebol → bolão":
//    Gol de placa  = placar exato (3 pts)
//    Assistência   = acertou os gols do Flamengo, mas não o placar (1 pt)
//    Faro de gol   = acertou QUEM fez o gol do Flamengo
//    Noite perfeita= placar exato + todos os autores (4 pts)
//    Craque do jogo= melhor pontuação da partida (a partir de 3 pts)
// ═══════════════════════════════════════════════════════════════
import { isFla, kickoffDate } from "./utils";

export const ZEBRA_LIMITE = 0.25; // "zebra" = menos de 25% do bolão cravou o placar

// 1.5 -> "1,5" (pt-BR)
export const dec = (n, casas = 1) => Number(n).toFixed(casas).replace(".", ",");

const primeiroNome = (n = "") => n.trim().split(/\s+/)[0] || n;

// Conta ocorrências de cada nome numa lista
const contar = (lista = []) =>
  lista.reduce((m, n) => m.set(n, (m.get(n) ?? 0) + 1), new Map());

// Acertos de autores = interseção de multiconjuntos (ordem não importa, repetição conta)
function acertosAutores(palpitados, reais) {
  const r = contar(reais);
  let hits = 0;
  contar(palpitados).forEach((qtd, nome) => {
    hits += Math.min(qtd, r.get(nome) ?? 0);
  });
  return hits;
}

// Maior sequência e sequência atual de itens que satisfazem `pred`
function sequencias(itens, pred) {
  let melhor = 0;
  let atual = 0;
  for (const it of itens) {
    if (pred(it)) {
      atual += 1;
      if (atual > melhor) melhor = atual;
    } else {
      atual = 0;
    }
  }
  return { melhor, atual };
}

// Ranking por competição: empates dividem a posição (1, 1, 3…)
function posicionar(lista, valor) {
  return lista.map((j) => ({
    ...j,
    posicao: 1 + lista.filter((o) => valor(o) > valor(j)).length,
  }));
}

export function golsFlaDaPartida(p) {
  if (p.golsTimeCasa == null || p.golsTimeFora == null) return null;
  return isFla(p.timeCasa) ? p.golsTimeCasa : p.golsTimeFora;
}
export function golsAdvDaPartida(p) {
  if (p.golsTimeCasa == null || p.golsTimeFora == null) return null;
  return isFla(p.timeCasa) ? p.golsTimeFora : p.golsTimeCasa;
}
export const adversarioDaPartida = (p) => (isFla(p.timeCasa) ? p.timeFora : p.timeCasa);

export function buildStats({ participantes = [], partidas = [], palpites = [] }) {
  // ── 1. Partidas encerradas em ordem cronológica ──────────────
  const encerradas = partidas
    .filter((p) => p.status === "ENCERRADA")
    .sort((a, b) => {
      const ta = kickoffDate(a)?.getTime() ?? 0;
      const tb = kickoffDate(b)?.getTime() ?? 0;
      return ta - tb || a.id - b.id;
    });
  const ordem = new Map(encerradas.map((p, i) => [p.id, i]));
  const partidaPorId = new Map(encerradas.map((p) => [p.id, p]));

  // ── 2. Ficha de cada participante ativo ──────────────────────
  const fichas = new Map(
    participantes.map((p) => [
      p.id,
      {
        id: p.id,
        nome: p.nomeCompleto,
        primeiro: primeiroNome(p.nomeCompleto),
        palpites: [],
        picks: new Map(),      // jogador apostado → vezes
        placares: new Map(),   // "2x0" → vezes
        pts: 0, jogos: 0,
        cravadas: 0, assist: 0, zeros: 0,
        extras: 0,
        autoresPalpitados: 0, autoresAcertados: 0,
        golsFlaPalpitados: 0,
        mvp: 0, zebras: 0,
      },
    ])
  );

  // Agrupa palpites por partida (para MVP e zebra)
  const porPartida = new Map();
  const validos = palpites.filter(
    (pl) => fichas.has(pl.participanteId) && partidaPorId.has(pl.partidaId)
  );
  validos.forEach((pl) => {
    if (!porPartida.has(pl.partidaId)) porPartida.set(pl.partidaId, []);
    porPartida.get(pl.partidaId).push(pl);
  });

  // ── 3. Globais ───────────────────────────────────────────────
  const apostasPorJogador = new Map(); // nome → { picks, avaliados, hits, fas: Map }
  const placaresGlobais = new Map();
  const dist = { zero: 0, parcial: 0, exato: 0, extra: 0, total: 0 };
  let golsFlaPalpitadosTotal = 0;

  // ── 4. Resumo por partida + marcações de MVP/zebra ───────────
  const jogos = encerradas.map((partida) => {
    const lista = porPartida.get(partida.id) ?? [];
    const n = lista.length;
    const cravaram = lista.filter((l) => l.pontosBase === 3).length;
    const pontuaram = lista.filter((l) => l.pontosBase + l.pontosExtra > 0).length;
    const somaPts = lista.reduce((s, l) => s + l.pontosBase + l.pontosExtra, 0);
    const maxPts = n ? Math.max(...lista.map((l) => l.pontosBase + l.pontosExtra)) : 0;
    const craques =
      maxPts >= 3
        ? lista.filter((l) => l.pontosBase + l.pontosExtra === maxPts).map((l) => l.participanteId)
        : [];
    const ehZebra = n >= 4 && cravaram >= 1 && cravaram / n <= ZEBRA_LIMITE;

    craques.forEach((id) => { fichas.get(id).mvp += 1; });

    return {
      id: partida.id,
      adversario: adversarioDaPartida(partida),
      escudo: partida.escudoAdversario,
      data: partida.data,
      golsFla: golsFlaDaPartida(partida),
      golsAdv: golsAdvDaPartida(partida),
      mandoFla: isFla(partida.timeCasa),
      n, cravaram, pontuaram,
      pctCravada: n ? Math.round((cravaram / n) * 100) : 0,
      pctPontuou: n ? Math.round((pontuaram / n) * 100) : 0,
      media: n ? somaPts / n : 0,
      craques: craques.map((id) => fichas.get(id).nome),
      ehZebra,
      destaque: null, // "dificil" | "facil"
    };
  });
  const jogoPorId = new Map(jogos.map((j) => [j.id, j]));

  // Jogo mais traiçoeiro / mais generoso (precisa de amostra mínima)
  const comAmostra = jogos.filter((j) => j.n >= 3);
  if (comAmostra.length >= 2) {
    const dificil = comAmostra.reduce((a, b) =>
      b.pctPontuou < a.pctPontuou || (b.pctPontuou === a.pctPontuou && b.media < a.media) ? b : a);
    const facil = comAmostra.reduce((a, b) =>
      b.pctPontuou > a.pctPontuou || (b.pctPontuou === a.pctPontuou && b.media > a.media) ? b : a);
    if (dificil.id !== facil.id) {
      jogoPorId.get(dificil.id).destaque = "dificil";
      jogoPorId.get(facil.id).destaque = "facil";
    }
  }

  // ── 5. Passa pelos palpites ──────────────────────────────────
  validos.forEach((pl) => {
    const f = fichas.get(pl.participanteId);
    const partida = partidaPorId.get(pl.partidaId);
    const jogo = jogoPorId.get(pl.partidaId);

    const base = pl.pontosBase ?? 0;
    const extra = pl.pontosExtra ?? 0;
    const total = base + extra;
    const gf = pl.palpiteGolsFlamengo ?? 0;
    const ga = pl.palpiteGolsAdversario ?? 0;
    const bet = pl.artilheiros ?? [];
    const reais = partida.artilheiros ?? [];
    const placar = `${gf}x${ga}`;

    f.jogos += 1;
    f.pts += total;
    f.extras += extra > 0 ? 1 : 0;
    f.golsFlaPalpitados += gf;
    golsFlaPalpitadosTotal += gf;
    if (base === 3) f.cravadas += 1;
    else if (base === 1) f.assist += 1;
    else f.zeros += 1;
    if (base === 3 && jogo.ehZebra) f.zebras += 1;

    f.placares.set(placar, (f.placares.get(placar) ?? 0) + 1);
    placaresGlobais.set(placar, (placaresGlobais.get(placar) ?? 0) + 1);

    // Autores — só avalia quando o resultado real tem os artilheiros registrados
    const avaliavel = reais.length > 0;
    if (bet.length && avaliavel) {
      f.autoresPalpitados += bet.length;
      f.autoresAcertados += acertosAutores(bet, reais);
    }
    const realCont = contar(reais);
    contar(bet).forEach((qtd, nome) => {
      f.picks.set(nome, (f.picks.get(nome) ?? 0) + qtd);
      if (!apostasPorJogador.has(nome)) {
        apostasPorJogador.set(nome, { nome, picks: 0, avaliados: 0, hits: 0, fas: new Map() });
      }
      const a = apostasPorJogador.get(nome);
      a.picks += qtd;
      a.fas.set(f.id, (a.fas.get(f.id) ?? 0) + qtd);
      if (avaliavel) {
        a.avaliados += qtd;
        a.hits += Math.min(qtd, realCont.get(nome) ?? 0);
      }
    });

    dist.total += 1;
    if (base === 3) dist.exato += 1;
    else if (base === 1) dist.parcial += 1;
    else dist.zero += 1;
    if (extra > 0) dist.extra += 1;

    f.palpites.push({
      partidaId: pl.partidaId,
      ordem: ordem.get(pl.partidaId),
      base, extra, total, gf, ga, placar,
      adversario: jogo.adversario,
      realGf: jogo.golsFla, realGa: jogo.golsAdv,
    });
  });

  // ── 6. Métricas derivadas por participante ───────────────────
  const todos = [...fichas.values()]
    .filter((f) => f.jogos > 0)
    .map((f) => {
      f.palpites.sort((a, b) => a.ordem - b.ordem);
      const seq = sequencias(f.palpites, (p) => p.total > 0);
      const jejum = sequencias(f.palpites, (p) => p.total === 0);
      const [placarFav] = [...f.placares].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      const [jogFav] = [...f.picks].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      return {
        id: f.id, nome: f.nome, primeiro: f.primeiro,
        pts: f.pts, jogos: f.jogos,
        cravadas: f.cravadas, assist: f.assist, zeros: f.zeros,
        extras: f.extras,
        noitesPerfeitas: f.palpites.filter((p) => p.total === 4).length,
        autoresPalpitados: f.autoresPalpitados,
        autoresAcertados: f.autoresAcertados,
        media: f.pts / f.jogos,
        pctCravada: Math.round((f.cravadas / f.jogos) * 100),
        pctPontuou: Math.round(((f.jogos - f.zeros) / f.jogos) * 100),
        melhorSeq: seq.melhor, seqAtual: seq.atual,
        jejumMax: jejum.melhor, jejumAtual: jejum.atual,
        mvp: f.mvp, zebras: f.zebras,
        mediaGolsFla: f.golsFlaPalpitados / f.jogos,
        placarFav: placarFav ? { placar: placarFav[0], qtd: placarFav[1] } : null,
        jogadorFav: jogFav ? { nome: jogFav[0], qtd: jogFav[1] } : null,
        forma: f.palpites.slice(-5),
      };
    });

  // ── 7. Rankings por categoria ────────────────────────────────
  const maxJogos = todos.reduce((m, j) => Math.max(m, j.jogos), 0);
  const minJogosMedia = Math.max(1, Math.ceil(maxJogos * 0.5));

  const defs = [
    {
      key: "artilharia", label: "Artilharia", unit: "pts",
      desc: "Quem mais pontuou no bolão. A bola de ouro mora aqui.",
      valor: (j) => j.pts,
      sub: (j) => `${j.jogos} jogos · ${dec(j.media, 2)} pts por jogo`,
    },
    {
      key: "cravadas", label: "Gols de placa", unit: "cravadas",
      desc: "Placares exatos. É o gol de bicicleta do bolão: 3 pontos de pura classe.",
      valor: (j) => j.cravadas,
      sub: (j) => `${j.pctCravada}% de aproveitamento em ${j.jogos} jogos`,
    },
    {
      key: "assistencias", label: "Assistências", unit: "assist.",
      desc: "Acertou os gols do Flamengo, mas errou o placar. A jogada foi linda, faltou o finalizador.",
      valor: (j) => j.assist,
      sub: (j) => `${j.assist + j.cravadas} jogos acertando os gols do Mengão`,
    },
    {
      key: "faro", label: "Faro de gol", unit: "autores",
      desc: "Quantos autores de gol do Flamengo a pessoa acertou. Sabe quem vai balançar a rede antes do apito.",
      valor: (j) => j.autoresAcertados,
      sub: (j) =>
        j.autoresPalpitados
          ? `${j.autoresAcertados} de ${j.autoresPalpitados} palpitados · ${j.extras} ${j.extras === 1 ? "ponto extra" : "pontos extras"}`
          : "ainda não palpitou autores",
    },
    {
      key: "media", label: "Média de gols", unit: "pts/jogo", casas: 2,
      desc: "Pontos por jogo, como a média de gols de um camisa 9.",
      nota: `Só quem tem pelo menos ${minJogosMedia} ${minJogosMedia === 1 ? "jogo" : "jogos"}.`,
      valor: (j) => j.media,
      sub: (j) => `${j.pts} pts em ${j.jogos} jogos`,
      elegivel: (j) => j.jogos >= minJogosMedia,
    },
    {
      key: "sequencia", label: "Sequência", unit: "jogos",
      desc: "Maior série de jogos seguidos pontuando. Quem está embalado não para.",
      valor: (j) => j.melhorSeq,
      sub: (j) => (j.seqAtual > 0 ? `em chamas agora: ${j.seqAtual} seguidos` : "sequência atual: zerada"),
    },
    {
      key: "mvp", label: "Craque do jogo", unit: "vezes",
      desc: "Quantas vezes teve a melhor pontuação da partida (mínimo de 3 pts). Empate divide o troféu.",
      valor: (j) => j.mvp,
      sub: (j) => `${j.noitesPerfeitas} ${j.noitesPerfeitas === 1 ? "noite perfeita" : "noites perfeitas"} (4 pts)`,
    },
  ];

  const boards = {};
  defs.forEach((d) => {
    const elegivel = d.elegivel ?? (() => true);
    const base = todos.filter(elegivel).sort(
      (a, b) => d.valor(b) - d.valor(a) || b.pts - a.pts || a.nome.localeCompare(b.nome)
    );
    const posicionados = posicionar(base, d.valor).map((j) => ({
      ...j, valorBoard: d.valor(j), subBoard: d.sub(j),
    }));
    boards[d.key] = {
      ...d,
      valor: undefined, sub: undefined, elegivel: undefined,
      lista: posicionados,
      max: posicionados[0]?.valorBoard || 0,
    };
  });

  // posição de cada pessoa em cada categoria (para o perfil)
  const posicoes = {};
  Object.values(boards).forEach((b) => {
    b.lista.forEach((j) => {
      (posicoes[j.id] ??= []).push({ key: b.key, label: b.label, posicao: j.posicao, valor: j.valorBoard });
    });
  });

  // ── 8. Prêmios ───────────────────────────────────────────────
  const vencedores = (lista, fn, { min = null, menor = false, exige = 0, elegivel = () => true } = {}) => {
    const pool = lista.filter(elegivel);
    if (!pool.length) return null;
    const alvo = menor
      ? Math.min(...pool.map(fn))
      : Math.max(...pool.map(fn));
    if (!menor && alvo <= exige) return null;
    if (menor && min != null && alvo > min) return null;
    return { valor: alvo, jogadores: pool.filter((j) => fn(j) === alvo) };
  };
  const plural = (n, s, p) => `${n} ${n === 1 ? s : p}`;

  const premiosBrutos = [
    {
      key: "bola-ouro", icone: "trofeu", titulo: "Bola de Ouro", tom: "gold",
      texto: "Dono da artilharia do bolão.",
      v: vencedores(todos, (j) => j.pts),
      fmt: (v) => `${v} pts`,
    },
    {
      key: "sniper", icone: "alvo", titulo: "Sniper", tom: "red",
      texto: "Quando chuta, é no ângulo. Rei dos placares exatos.",
      v: vencedores(todos, (j) => j.cravadas),
      fmt: (v) => plural(v, "gol de placa", "gols de placa"),
    },
    {
      key: "garcom", icone: "garcom", titulo: "Garçom", tom: "green",
      texto: "Serve a jogada na bandeja. Acerta os gols do Mengão, o placar fica pra outro.",
      v: vencedores(todos, (j) => j.assist),
      fmt: (v) => plural(v, "assistência", "assistências"),
    },
    {
      key: "faro", icone: "faro", titulo: "Faro de Gol", tom: "violet",
      texto: "Sabe quem vai balançar a rede antes do apito inicial.",
      v: vencedores(todos, (j) => j.autoresAcertados),
      fmt: (v) => plural(v, "autor certo", "autores certos"),
    },
    {
      key: "chamas", icone: "chamas", titulo: "Em Chamas", tom: "red",
      texto: "A maior sequência de jogos seguidos pontuando.",
      v: vencedores(todos, (j) => j.melhorSeq, { exige: 1 }),
      fmt: (v) => `${v} jogos seguidos`,
    },
    {
      key: "perfeita", icone: "perfeita", titulo: "Noite Perfeita", tom: "gold",
      texto: "Placar e artilheiros no mesmo palpite. Nível Maracanã lotado.",
      v: vencedores(todos, (j) => j.noitesPerfeitas),
      fmt: (v) => plural(v, "noite de 4 pts", "noites de 4 pts"),
    },
    {
      key: "zebra", icone: "zebra", titulo: "Caçador de Zebra", tom: "silver",
      texto: "Cravou o que quase ninguém viu chegar.",
      v: vencedores(todos, (j) => j.zebras),
      fmt: (v) => plural(v, "zebra cravada", "zebras cravadas"),
    },
    {
      key: "craque", icone: "craque", titulo: "Craque do Jogo", tom: "gold",
      texto: "Melhor da partida mais vezes que todo mundo.",
      v: vencedores(todos, (j) => j.mvp),
      fmt: (v) => plural(v, "troféu", "troféus"),
    },
    {
      key: "retranca", icone: "retranca", titulo: "Retranqueiro", tom: "blue",
      texto: "Palpita com o ônibus estacionado na frente do gol.",
      v: vencedores(todos, (j) => j.mediaGolsFla, {
        menor: true, elegivel: (j) => j.jogos >= minJogosMedia,
      }),
      fmt: (v) => `${dec(v, 1)} gols/jogo`,
    },
    {
      key: "ataque", icone: "foguete", titulo: "Ataque Total", tom: "red",
      texto: "Pra essa pessoa, todo jogo do Flamengo termina em goleada.",
      v: vencedores(todos, (j) => j.mediaGolsFla, {
        elegivel: (j) => j.jogos >= minJogosMedia,
      }),
      fmt: (v) => `${dec(v, 1)} gols/jogo`,
    },
    {
      key: "geladeira", icone: "gelo", titulo: "Geladeira", tom: "blue",
      texto: "Maior jejum sem pontuar. O VAR ainda está revendo o lance.",
      v: vencedores(todos, (j) => j.jejumMax, { exige: 1 }),
      fmt: (v) => `${v} jogos em branco`,
    },
  ];
  const retr = premiosBrutos.find((p) => p.key === "retranca")?.v;
  const atq = premiosBrutos.find((p) => p.key === "ataque")?.v;
  const mediasIguais = retr && atq && retr.valor === atq.valor;

  const premios = premiosBrutos
    .filter((p) => !(mediasIguais && (p.key === "retranca" || p.key === "ataque")))
    .filter((p) => p.v && p.v.jogadores.length)
    .map(({ v, fmt, ...resto }) => ({
      ...resto,
      valorTxt: fmt(v.valor),
      jogadores: v.jogadores,
    }));

  // ── 9. Raio-x do Flamengo ────────────────────────────────────
  const apostados = [...apostasPorJogador.values()]
    .map((a) => {
      const [faId, faQtd] = [...a.fas].sort((x, y) => y[1] - x[1])[0];
      return {
        nome: a.nome,
        picks: a.picks,
        hits: a.hits,
        avaliados: a.avaliados,
        precisao: a.avaliados ? Math.round((a.hits / a.avaliados) * 100) : null,
        fa: { id: faId, nome: fichas.get(faId)?.nome ?? "", qtd: faQtd },
      };
    })
    .sort((a, b) => b.picks - a.picks || a.nome.localeCompare(b.nome));

  const artilhariaReal = [...contar(encerradas.flatMap((p) => p.artilheiros ?? []))]
    .map(([nome, gols]) => ({ nome, gols }))
    .sort((a, b) => b.gols - a.gols || a.nome.localeCompare(b.nome));

  const placaresReais = contar(
    encerradas.filter((p) => golsFlaDaPartida(p) != null)
      .map((p) => `${golsFlaDaPartida(p)}x${golsAdvDaPartida(p)}`)
  );
  const placares = [...placaresGlobais]
    .map(([placar, qtd]) => ({
      placar, qtd,
      pct: dist.total ? Math.round((qtd / dist.total) * 100) : 0,
      aconteceu: placaresReais.get(placar) ?? 0,
    }))
    .sort((a, b) => b.qtd - a.qtd || a.placar.localeCompare(b.placar));

  // ── 10. Números gerais ───────────────────────────────────────
  const golsFlaReais = encerradas.reduce((s, p) => s + (golsFlaDaPartida(p) ?? 0), 0);
  const kpis = {
    jogos: encerradas.length,
    palpites: dist.total,
    cravadas: dist.exato,
    pctCravada: dist.total ? Math.round((dist.exato / dist.total) * 100) : 0,
    assist: dist.parcial,
    pontos: todos.reduce((s, j) => s + j.pts, 0),
    autores: todos.reduce((s, j) => s + j.autoresAcertados, 0),
    participantes: todos.length,
  };

  const mediaGolsPalpitada = dist.total ? golsFlaPalpitadosTotal / dist.total : 0;
  const mediaGolsReal = encerradas.length ? golsFlaReais / encerradas.length : 0;

  // "Estilo de jogo" de cada pessoa, para o perfil
  const estiloDe = (j) => {
    if (j.jogos < 2) return { icone: "base", nome: "Promessa da base", texto: "Poucos jogos ainda — o perfil se forma com o tempo." };
    if (kpis.pctCravada > 0 && j.pctCravada >= Math.max(kpis.pctCravada * 1.5, 20))
      return { icone: "alvo", nome: "Sniper", texto: "Crava placar com frequência acima da média do bolão." };
    if (j.noitesPerfeitas >= 2)
      return { icone: "perfeita", nome: "Craque de decisão", texto: "Costuma acertar placar e artilheiros juntos." };
    if (j.assist > j.cravadas && j.assist >= 2)
      return { icone: "garcom", nome: "Garçom", texto: "Lê bem o jogo do Flamengo, mas o placar exato escapa." };
    if (j.mediaGolsFla >= mediaGolsPalpitada + 0.6)
      return { icone: "foguete", nome: "Ataque Total", texto: "Palpita mais gols do Mengão que o resto do bolão." };
    if (j.mediaGolsFla <= mediaGolsPalpitada - 0.6)
      return { icone: "retranca", nome: "Retranqueiro", texto: "Palpita placares mais fechados que o resto do bolão." };
    if (j.melhorSeq >= 4)
      return { icone: "chamas", nome: "Regular", texto: "Costuma emendar jogos seguidos pontuando." };
    return { icone: "engrenagem", nome: "Meio-campista", texto: "Jogo equilibrado, sem exageros." };
  };
  const jogadores = todos.map((j) => ({ ...j, estilo: estiloDe(j), posicoes: posicoes[j.id] ?? [] }));
  const porId = new Map(jogadores.map((j) => [j.id, j]));

  return {
    vazio: encerradas.length === 0 || dist.total === 0,
    kpis,
    boards,
    boardsOrdem: defs.map((d) => d.key),
    premios,
    jogadores,
    porId,
    apostados,
    artilhariaReal,
    placares,
    dist,
    jogos: [...jogos].reverse(), // mais recentes primeiro
    media: { palpitada: mediaGolsPalpitada, real: mediaGolsReal },
    minJogosMedia,
  };
}