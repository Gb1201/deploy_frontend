import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Trophy, Crosshair, HandHelping, Radar, TrendingUp, Flame, Medal,
  ChevronDown, ChevronUp, BarChart3, Star, Info,
} from "lucide-react";
import { participantesApi, partidasApi, palpitesApi } from "../api";
import { buildStats, dec } from "../stats";
import { fmtDate } from "../utils";
import {
  Avatar, Crest, Modal, Spinner, EmptyState, CountUp, PlayerPhoto,
} from "../components/UI";
import { StatIcon, InlineIcon, PodiumMedal } from "../components/StatIcon";
import "../styles/estatisticas.css";

const ME_KEY = "dfFlaMeuParticipanteId"; // mesma chave usada na página de Ranking

const TAB_ICONS = {
  artilharia: Trophy, cravadas: Crosshair, assistencias: HandHelping,
  faro: Radar, media: TrendingUp, sequencia: Flame, mvp: Medal,
};
const ESTILO_TOM = {
  alvo: "red", perfeita: "gold", garcom: "green", foguete: "red",
  retranca: "blue", chamas: "red", base: "green", engrenagem: "silver",
};
const CAT_VISUAL = {
  artilharia:   { icone: "trofeu",  tom: "gold" },
  cravadas:     { icone: "alvo",    tom: "red" },
  assistencias: { icone: "garcom",  tom: "green" },
  faro:         { icone: "faro",    tom: "violet" },
  media:        { icone: "pontos",  tom: "blue" },
  sequencia:    { icone: "chamas",  tom: "red" },
  mvp:          { icone: "craque",  tom: "gold" },
};
const POS_CLS = { 1: "gold", 2: "silver", 3: "bronze" };
const LIMITE_LISTA = 10;
const LIMITE_JOGOS = 6;

const fmtVal = (v, casas) => (casas ? dec(v, casas) : String(v));

// "Ana Souza" · "Ana Souza e Bruno Lima" · "Ana Souza +2"
const nomesVencedores = (js) =>
  js.length === 1 ? js[0].nome
    : js.length === 2 ? `${js[0].nome} e ${js[1].nome}`
    : `${js[0].nome} +${js.length - 1}`;

// ── Cabeçalho de seção (mesmo padrão da Home) ─────────────────
function Secao({ n, titulo, sub, action, children }) {
  return (
    <section className="st-section">
      <div className="section-header" style={{ marginBottom: sub ? 6 : 18 }}>
        <div className="section-head-lead">
          <span className="section-num">{n}</span>
          <h2 className="section-title">{titulo}</h2>
        </div>
        {action}
      </div>
      {sub && <p className="st-section-sub">{sub}</p>}
      {children}
    </section>
  );
}

// ── Números gerais ────────────────────────────────────────────
function Kpis({ k }) {
  const itens = [
    { v: k.jogos,        l: "Jogos encerrados",    icone: "jogos",    tom: "red" },
    { v: k.palpites,     l: "Palpites avaliados",  icone: "palpites", tom: "blue" },
    { v: k.cravadas,     l: "Gols de placa",       icone: "alvo",     tom: "gold", destaque: true, nota: `${k.pctCravada}% dos palpites` },
    { v: k.assist,       l: "Assistências",        icone: "garcom",   tom: "green" },
    { v: k.autores,      l: "Autores acertados",   icone: "autores",  tom: "violet" },
    { v: k.pontos,       l: "Pontos distribuídos", icone: "pontos",   tom: "gold" },
  ];
  return (
    <div className="st-kpis">
      {itens.map((i, idx) => (
        <div key={i.l} className={`st-kpi tone-${i.tom} ${i.destaque ? "accent" : ""}`} style={{ "--i": idx }}>
          <StatIcon name={i.icone} tone={i.tom} size={22} className="st-kpi-ico" />
          <StatIcon name={i.icone} tone={i.tom} size={92} className="st-kpi-ghost" animate={false} />
          <div className="st-kpi-val"><CountUp value={i.v} /></div>
          <div className="st-kpi-lab">{i.l}</div>
          {i.nota && <div className="st-kpi-note">{i.nota}</div>}
        </div>
      ))}
    </div>
  );
}

// ── Artilharia & cia (placares por categoria) ─────────────────
function Placares({ stats, meuId, onAbrir }) {
  const [tab, setTab] = useState("artilharia");
  const [todos, setTodos] = useState(false);

  const board = stats.boards[tab];
  const completa = board.lista.filter((j) => j.valorBoard > 0);
  const lista = todos ? completa : completa.slice(0, LIMITE_LISTA);
  const maxVal = board.max || 1;

  return (
    <>
      <div className="st-tabs" role="tablist">
        {stats.boardsOrdem.map((key) => {
          const b = stats.boards[key];
          const Icon = TAB_ICONS[key];
          return (
            <button
              key={key}
              role="tab"
              aria-selected={tab === key}
              className={`tab-pill st-tab ${tab === key ? "active" : ""}`}
              onClick={() => { setTab(key); setTodos(false); }}
            >
              <Icon size={14} />
              {b.label}
            </button>
          );
        })}
      </div>

      <div className="card st-board">
        <div className="st-board-desc">
          <Info size={14} />
          <span>{board.desc} {board.nota}</span>
        </div>

        {completa.length === 0 ? (
          <EmptyState icon={BarChart3} message="Ninguém marcou nessa categoria ainda." />
        ) : (
          <div key={tab}>
            {lista.map((j, idx) => {
              const ehEu = String(meuId) === String(j.id);
              const medal = POS_CLS[j.posicao] || "";
              return (
                <button
                  key={j.id}
                  className={`st-row ${medal ? `m-${medal}` : ""} ${ehEu ? "st-row-me" : ""}`}
                  style={{ "--i": Math.min(idx, 14) }}
                  onClick={() => onAbrir(j.id)}
                >
                  <span className={`st-pos ${medal}`}>{j.posicao}°</span>
                  <div className="st-who">
                    <Avatar nome={j.nome} />
                    <div className="st-who-info">
                      <div className="st-name">
                        {j.nome}
                        {ehEu && <span className="badge badge-ativa">Você</span>}
                      </div>
                      <div className="st-sub">{j.subBoard}</div>
                      <div className="st-bar"><i style={{ width: `${Math.max(3, (j.valorBoard / maxVal) * 100)}%` }} /></div>
                    </div>
                  </div>
                  <div className="st-val">
                    {fmtVal(j.valorBoard, board.casas)}
                    <small>{board.unit}</small>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {completa.length > LIMITE_LISTA && (
          <button className="st-more" onClick={() => setTodos((v) => !v)}>
            {todos ? <>Mostrar menos <ChevronUp size={14} /></> : <>Ver todos os {completa.length} <ChevronDown size={14} /></>}
          </button>
        )}
      </div>
    </>
  );
}

// ── Pódio de cada categoria ───────────────────────────────────
const ORDEM_PODIO = [2, 1, 3]; // prata · ouro · bronze

function MiniPodio({ board, meuId, onAbrir, idx }) {
  const vis = CAT_VISUAL[board.key];
  const com = board.lista.filter((j) => j.valorBoard > 0);
  const porPos = (n) => com.filter((j) => j.posicao === n);

  return (
    <div className={`card st-pod tone-${vis.tom}`} style={{ "--i": idx }}>
      <div className="st-pod-head">
        <StatIcon name={vis.icone} tone={vis.tom} size={20} />
        <div>
          <h3>{board.label}</h3>
          <span>{board.unit}</span>
        </div>
      </div>
      <p className="st-pod-desc">{board.desc}{board.nota ? ` ${board.nota}` : ""}</p>

      {com.length === 0 ? (
        <p className="st-pod-empty">Ninguém pontuou nessa categoria ainda.</p>
      ) : (
        <div className="st-pod-stage">
          {ORDEM_PODIO.map((n) => {
            const grupo = porPos(n);
            const empate = grupo.length > 1;
            const VISIVEIS = 3;
            const mostra = grupo.slice(0, VISIVEIS);
            const resto = grupo.length - mostra.length;
            return (
              <div key={n} className={`st-pod-col p${n}`}>
                {grupo.length > 0 ? (
                  <div className={`st-pod-who ${empate ? "tie" : ""}`}>
                    <div className="st-pod-avs">
                      {n === 1 && <InlineIcon name="coroa" size={18} color="var(--gold-2)" style={{ position: "absolute", top: -17, left: "50%", marginLeft: -9 }} />}
                      {mostra.map((g) => (
                        <button
                          key={g.id}
                          className={`st-pod-av ${String(g.id) === String(meuId) ? "me" : ""}`}
                          onClick={() => onAbrir(g.id)}
                          title={g.nome}
                        >
                          <Avatar nome={g.nome} />
                        </button>
                      ))}
                      {resto > 0 && <em className="st-pod-more" title={grupo.slice(VISIVEIS).map((g) => g.nome).join(", ")}>+{resto}</em>}
                    </div>
                    <b title={grupo.map((g) => g.nome).join(", ")}>
                      {mostra.map((g) => g.nome.split(" ")[0]).join(", ")}{resto > 0 ? ` +${resto}` : ""}
                    </b>
                    <span className="st-pod-val">{fmtVal(grupo[0].valorBoard, board.casas)}</span>
                    {empate && <small className="st-pod-tie">empate</small>}
                  </div>
                ) : (
                  <span className="st-pod-who ghost" />
                )}
                <div className={`st-pod-block ${grupo.length === 0 ? "vago" : ""}`}>
                  <span>{grupo.length === 0 ? "—" : `${n}°`}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PodiosCategorias({ stats, meuId, onAbrir }) {
  return (
    <div className="st-pods">
      {stats.boardsOrdem.map((key, idx) => (
        <MiniPodio key={key} board={stats.boards[key]} meuId={meuId} onAbrir={onAbrir} idx={idx} />
      ))}
    </div>
  );
}

// ── Prêmios da temporada ──────────────────────────────────────
function Premios({ premios, onAbrir }) {
  return (
    <div className="st-awards">
      {premios.map((p, idx) => (
        <button
          key={p.key}
          className={`st-award tone-${p.tom}`}
          style={{ "--i": idx }}
          onClick={() => onAbrir(p.jogadores[0].id)}
        >
          <div className="st-award-top">
            <StatIcon name={p.icone} tone={p.tom} size={30} className="st-award-ico" />
            <span className="st-award-title">{p.titulo}</span>
          </div>
          <p className="st-award-blurb">{p.texto}</p>
          <div className="st-award-winner">
            <div className="st-avatars">
              {p.jogadores.slice(0, 3).map((j) => <Avatar key={j.id} nome={j.nome} />)}
            </div>
            <div className="st-award-who">
              <b>{nomesVencedores(p.jogadores)}</b>
              <span>{p.valorTxt}</span>
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}

// ── Raio-x do Flamengo ────────────────────────────────────────
function RaioX({ stats }) {
  const { apostados, artilhariaReal, placares, dist, media } = stats;
  const topApostas = apostados.slice(0, 6);
  const topReal = artilhariaReal.slice(0, 6);
  const topPlacares = placares.slice(0, 6);
  const maxPicks = topApostas[0]?.picks || 1;
  const maxReal = topReal[0]?.gols || 1;
  const maxPlacar = topPlacares[0]?.qtd || 1;

  const pct = (n) => (dist.total ? (n / dist.total) * 100 : 0);
  const dif = media.palpitada - media.real;
  const humor =
    dif > 0.3 ? "O bolão é otimista: palpita mais gols do que o Mengão faz."
    : dif < -0.3 ? "O bolão é cauteloso: palpita menos gols do que o Mengão faz."
    : "O bolão está calibrado: palpites e realidade andam juntos.";

  return (
    <div className="st-grid2">
      <div className="card">
        <h3 className="st-card-title">Quem o bolão manda pra bola</h3>
        <p className="st-card-sub">Jogadores mais apostados para marcar e o quanto a aposta se pagou.</p>
        {topApostas.length === 0 ? (
          <EmptyState icon={Crosshair} message="Ninguém palpitou autores ainda." />
        ) : topApostas.map((a) => (
          <div key={a.nome} className="st-pl">
            <PlayerPhoto nome={a.nome} size={44} />
            <div className="st-pl-info">
              <div className="st-pl-name">
                <span>{a.nome}</span>
                <b>{a.picks}×</b>
              </div>
              <div className="st-bar"><i style={{ width: `${(a.picks / maxPicks) * 100}%` }} /></div>
              <div className="st-sub">
                {a.precisao != null ? `${a.precisao}% de acerto` : "sem jogo avaliado"}
                {" · "}fã nº 1: {a.fa.nome.split(" ")[0]} ({a.fa.qtd}×)
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <h3 className="st-card-title">Artilharia real do Flamengo</h3>
        <p className="st-card-sub">Quem de fato balançou a rede nos jogos encerrados.</p>
        {topReal.length === 0 ? (
          <EmptyState icon={Trophy} message="Nenhum gol registrado ainda." />
        ) : topReal.map((a, i) => (
          <div key={a.nome} className="st-pl">
            <PlayerPhoto nome={a.nome} size={44} />
            <div className="st-pl-info">
              <div className="st-pl-name">
                <span>{i === 0 && <InlineIcon name="coroa" size={14} color="var(--gold)" style={{ marginRight: 6, verticalAlign: -2 }} />}{a.nome}</span>
                <b>{a.gols} {a.gols === 1 ? "gol" : "gols"}</b>
              </div>
              <div className="st-bar real"><i style={{ width: `${(a.gols / maxReal) * 100}%` }} /></div>
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <h3 className="st-card-title">Placares queridinhos</h3>
        <p className="st-card-sub">Gols do Flamengo × adversário, e quantas vezes o resultado de fato saiu.</p>
        {topPlacares.map((p) => {
          const [a, b] = p.placar.split("x");
          return (
            <div key={p.placar} className="st-score-row">
              <span className="st-scoreline">{a}<i>×</i>{b}</span>
              <div className="st-score-info">
                <div className="st-bar"><i style={{ width: `${(p.qtd / maxPlacar) * 100}%` }} /></div>
                <div className="st-sub">
                  {p.qtd} {p.qtd === 1 ? "palpite" : "palpites"} ({p.pct}%) ·{" "}
                  {p.aconteceu > 0 ? `aconteceu ${p.aconteceu}×` : "nunca aconteceu"}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="card">
        <h3 className="st-card-title">Como o bolão pontua</h3>
        <p className="st-card-sub">Distribuição de todos os {dist.total} palpites avaliados.</p>
        <div className="st-stack" role="img" aria-label="Distribuição de pontos">
          <i className="s-exato"   style={{ width: `${pct(dist.exato)}%` }} />
          <i className="s-parcial" style={{ width: `${pct(dist.parcial)}%` }} />
          <i className="s-zero"    style={{ width: `${pct(dist.zero)}%` }} />
        </div>
        <ul className="st-legend">
          <li><i className="s-exato" /> <b>{dist.exato}</b> gols de placa <em>({Math.round(pct(dist.exato))}%)</em></li>
          <li><i className="s-parcial" /> <b>{dist.parcial}</b> assistências <em>({Math.round(pct(dist.parcial))}%)</em></li>
          <li><i className="s-zero" /> <b>{dist.zero}</b> em branco <em>({Math.round(pct(dist.zero))}%)</em></li>
        </ul>
        <div className="st-callout">
          <div>
            <span>Gols do Mengão por jogo</span>
            <strong>{dec(media.palpitada, 1)} <small>palpitado</small></strong>
            <strong>{dec(media.real, 1)} <small>real</small></strong>
          </div>
          <p>{humor}</p>
        </div>
        {dist.extra > 0 && (
          <p className="st-card-sub" style={{ marginTop: 12, marginBottom: 0 }}>
            <InlineIcon name="gol" size={14} color="var(--gold)" style={{ marginRight: 6, verticalAlign: -2, display: "inline" }} />
            <b style={{ color: "var(--gold)" }}>{dist.extra}</b>{" "}
            {dist.extra === 1 ? "palpite levou" : "palpites levaram"} o ponto extra por acertar todos os autores.
          </p>
        )}
      </div>
    </div>
  );
}

// ── Jogo a jogo ───────────────────────────────────────────────
function JogoAJogo({ jogos }) {
  const [todos, setTodos] = useState(false);
  const lista = todos ? jogos : jogos.slice(0, LIMITE_JOGOS);

  return (
    <>
      <div className="st-games">
        {lista.map((j) => {
          const placar = j.mandoFla
            ? `Flamengo ${j.golsFla} × ${j.golsAdv} ${j.adversario}`
            : `${j.adversario} ${j.golsAdv} × ${j.golsFla} Flamengo`;
          return (
            <div key={j.id} className="card st-game">
              <Crest name={j.adversario} src={j.escudo} />
              <div className="st-game-main">
                <div className="st-game-title">{placar}</div>
                <div className="st-sub">{fmtDate(j.data)} · {j.n} {j.n === 1 ? "palpite" : "palpites"}</div>
                <div className="st-chips">
                  <span className="chip"><b>{j.pctPontuou}%</b> pontuaram</span>
                  <span className="chip gold"><b>{j.pctCravada}%</b> cravaram</span>
                  <span className="chip">média <b>{dec(j.media, 2)}</b></span>
                  {j.craques.length > 0 && (
                    <span className="chip st-chip-ico"><InlineIcon name="craque" color="var(--gold)" /> {j.craques.length <= 2 ? j.craques.map((c) => c.split(" ")[0]).join(" e ") : `${j.craques.length} craques`}</span>
                  )}
                </div>
              </div>
              <div className="st-tags">
                {j.destaque === "dificil" && <span className="st-tag hard"><InlineIcon name="chamas" size={12} /> Mais traiçoeiro</span>}
                {j.destaque === "facil" && <span className="st-tag easy"><InlineIcon name="garcom" size={12} /> Mais generoso</span>}
                {j.ehZebra && <span className="st-tag zebra"><InlineIcon name="zebra" size={12} /> Zebra</span>}
              </div>
            </div>
          );
        })}
      </div>
      {jogos.length > LIMITE_JOGOS && (
        <button className="st-more st-more-solo" onClick={() => setTodos((v) => !v)}>
          {todos ? <>Mostrar menos <ChevronUp size={14} /></> : <>Ver todos os {jogos.length} jogos <ChevronDown size={14} /></>}
        </button>
      )}
    </>
  );
}

// ── Súmula do jogador (modal) ─────────────────────────────────
function Sumula({ j, onClose }) {
  const grade = [
    { l: "Pontos",          v: j.pts,        icone: "pontos" },
    { l: "Jogos",           v: j.jogos,      icone: "jogos" },
    { l: "Pts / jogo",      v: dec(j.media, 2), icone: "palpites" },
    { l: "Gols de placa",   v: j.cravadas,   icone: "alvo", gold: true },
    { l: "Assistências",    v: j.assist,     icone: "garcom" },
    { l: "Em branco",       v: j.zeros,      icone: "gelo" },
    { l: "Autores certos",  v: j.autoresPalpitados ? `${j.autoresAcertados}/${j.autoresPalpitados}` : "—", icone: "autores" },
    { l: "Melhor sequência",v: j.melhorSeq,  icone: "chamas" },
    { l: "Craque do jogo",  v: j.mvp,        icone: "craque" },
  ];
  const kind = (f) => (f.base === 3 ? "exato" : f.base === 1 ? "parcial" : "zero");
  const melhores = [...j.posicoes].filter((p) => p.posicao <= 3 && p.valor > 0)
    .sort((a, b) => a.posicao - b.posicao);

  return (
    <Modal title="Súmula do jogador" onClose={onClose}>
      <div className="st-sum-head">
        <div className="st-sum-avatar">
          <Avatar nome={j.nome} size="lg" />
          <StatIcon name={j.estilo.icone} tone={ESTILO_TOM[j.estilo.icone] || "gold"} size={26} className="st-sum-badge" />
        </div>
        <div>
          <div className="st-sum-name">{j.nome}</div>
          <span className="chip gold st-chip-ico" title={j.estilo.texto}>
            <InlineIcon name={j.estilo.icone} color="var(--gold)" /> {j.estilo.nome}
          </span>
        </div>
      </div>
      <p className="st-sum-style">{j.estilo.texto}</p>

      <div className="st-sum-grid">
        {grade.map((g) => (
          <div key={g.l} className={`st-sum-cell ${g.gold ? "gold" : ""}`}>
            <InlineIcon name={g.icone} size={15} color={g.gold ? "var(--gold)" : "var(--text-3)"} style={{ margin: "0 auto 6px" }} />
            <strong>{g.v}</strong>
            <span>{g.l}</span>
          </div>
        ))}
      </div>

      <div className="st-sum-block">
        <div className="st-sum-label">Forma · últimos {j.forma.length} {j.forma.length === 1 ? "jogo" : "jogos"} (mais recente à direita)</div>
        <div className="st-form">
          {j.forma.map((f) => (
            <span
              key={f.partidaId}
              className={`st-dot ${kind(f)}`}
              title={`vs ${f.adversario}: palpitou ${f.gf}×${f.ga}, deu ${f.realGf}×${f.realGa} → ${f.total} pts`}
            >
              {f.total}
            </span>
          ))}
        </div>
      </div>

      <div className="st-sum-two">
        {j.placarFav && j.placarFav.qtd >= 2 && (
          <div className="st-sum-block">
            <div className="st-sum-label">Placar favorito</div>
            <div className="st-sum-fav">
              <span className="st-scoreline sm">{j.placarFav.placar.replace("x", " × ")}</span>
              <small>{j.placarFav.qtd}× palpitado</small>
            </div>
          </div>
        )}
        {j.jogadorFav && j.jogadorFav.qtd >= 2 && (
          <div className="st-sum-block">
            <div className="st-sum-label">Aposta pra marcar</div>
            <div className="st-sum-fav">
              <PlayerPhoto nome={j.jogadorFav.nome} size={34} />
              <span>{j.jogadorFav.nome}<small>{j.jogadorFav.qtd}× escolhido</small></span>
            </div>
          </div>
        )}
      </div>

      {melhores.length > 0 && (
        <div className="st-sum-block">
          <div className="st-sum-label">Pódio por categoria</div>
          <div className="st-chips">
            {melhores.map((p) => (
              <span key={p.key} className="chip gold st-chip-ico">
                <PodiumMedal pos={p.posicao} /> {p.label} · {p.posicao}°
              </span>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}

// ── Página ────────────────────────────────────────────────────
export default function EstatisticasPage() {
  const [raw, setRaw] = useState(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(false);
  const [aberto, setAberto] = useState(null);
  const [meuId] = useState(() => {
    try { return localStorage.getItem(ME_KEY) || ""; } catch { return ""; }
  });

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const [parts, partidas] = await Promise.all([participantesApi.listar(), partidasApi.listar()]);
        const encerradas = partidas.filter((p) => p.status === "ENCERRADA");
        const resp = await Promise.allSettled(encerradas.map((p) => palpitesApi.porPartida(p.id)));
        const falhas = resp.filter((r) => r.status === "rejected").length;
        const palpites = resp.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
        if (vivo) setRaw({ parts, partidas, palpites, falhas });
      } catch {
        if (vivo) setErro(true);
      } finally {
        if (vivo) setLoading(false);
      }
    })();
    return () => { vivo = false; };
  }, []);

  const stats = useMemo(
    () => (raw ? buildStats({ participantes: raw.parts, partidas: raw.partidas, palpites: raw.palpites }) : null),
    [raw]
  );

  if (loading) return <Spinner />;

  const cabecalho = (
    <header className="page-head">
      <div>
        <span className="eyebrow">Temporada 2027 · Súmula do bolão</span>
        <h2 className="page-title">Estatísticas</h2>
      </div>
      {stats && !stats.vazio && <span className="page-count">{stats.kpis.jogos} jogos analisados</span>}
    </header>
  );

  if (erro) {
    return (
      <div className="container page">
        {cabecalho}
        <EmptyState icon={BarChart3} message="Não consegui carregar as estatísticas agora. Tente de novo em instantes." />
      </div>
    );
  }

  if (!stats || stats.vazio) {
    return (
      <div className="container page">
        {cabecalho}
        <EmptyState icon={BarChart3} message="As estatísticas aparecem depois do primeiro apito final: assim que uma partida for encerrada, a artilharia começa a rolar." />
      </div>
    );
  }

  const sumula = aberto != null ? stats.porId.get(aberto) : null;
  const eu = meuId ? stats.porId.get(Number(meuId)) : null;

  return (
    <div className="container page">
      {cabecalho}

      {raw.falhas > 0 && (
        <div className="st-warn">
          <Info size={14} /> Não consegui carregar {raw.falhas} {raw.falhas === 1 ? "partida" : "partidas"}; os números abaixo podem estar incompletos.
        </div>
      )}

      <Kpis k={stats.kpis} />

      <Secao
        n="01"
        titulo="Artilharia & cia"
        sub="Toque em alguém para abrir a súmula completa."
        action={eu && (
          <button className="st-me-btn" onClick={() => setAberto(eu.id)}>
            <Star size={13} fill="var(--gold)" color="var(--gold)" /> Minha súmula
          </button>
        )}
      >
        <Placares stats={stats} meuId={meuId} onAbrir={setAberto} />
      </Secao>

      <Secao n="02" titulo="Pódio por categoria" sub="Os três primeiros de cada disputa. Empates dividem a posição (+N).">
        <PodiosCategorias stats={stats} meuId={meuId} onAbrir={setAberto} />
      </Secao>

      {stats.premios.length > 0 && (
        <Secao n="03" titulo="Prêmios da temporada" sub="Os troféus de cada categoria. Empates dividem o prêmio.">
          <Premios premios={stats.premios} onAbrir={setAberto} />
        </Secao>
      )}

      <Secao n="04" titulo="Raio-x do Mengão" sub="O que o bolão aposta, o que realmente acontece em campo.">
        <RaioX stats={stats} />
      </Secao>

      <Secao n="05" titulo="Jogo a jogo" sub="Como cada partida mexeu com o bolão.">
        <JogoAJogo jogos={stats.jogos} />
      </Secao>

      {/* Portal: fora do <main>, para o modal ficar acima da barra de navegação mobile */}
      {sumula && createPortal(<Sumula j={sumula} onClose={() => setAberto(null)} />, document.body)}
    </div>
  );
}