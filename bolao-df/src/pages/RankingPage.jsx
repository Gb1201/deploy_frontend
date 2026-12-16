import { useEffect, useMemo, useState } from "react";
import {
  Trophy, Search, X, ChevronUp, ChevronDown,
  ArrowUp, ArrowDown, Minus, Star, Crown, Target, FileDown, Loader2,
} from "lucide-react";
import { participantesApi } from "../api";
import Vestiario from "../components/Vestiario";
import { gerarRankingPdf } from "../pdf/rankingPdf";
import { Avatar, Spinner, EmptyState, CountUp } from "../components/UI";

const POS_CLS = { 1: "gold", 2: "silver", 3: "bronze" };
const ME_KEY = "dfFlaMeuParticipanteId";
const SNAPSHOT_KEY = "dfFlaRankingSnapshot";

// A partir dessa posição, a linha entra na "zona de rebaixamento".
// Ajuste esse número conforme o tamanho do seu bolão.
const RELEGATION_FROM = 26;

// numeric: false → alinhado à esquerda / ordenação padrão ascendente
// numeric: true  → alinhado à direita / ordenação padrão descendente
const COLUMNS = [
  { key: "posicao",       label: "#",        numeric: false },
  { key: "nomeCompleto",  label: "Jogador",  numeric: false },
  { key: "totalPontos",   label: "Pts",      numeric: true  },
  { key: "totalJogos",    label: "Jogos",    numeric: true  },
  { key: "totalVitorias", label: "Exatos",   numeric: true  },
  { key: "taxaVitoria",   label: "% Acerto", numeric: true  },
];

// Zona da tabela: pódio (verde), neutra, ou rebaixamento (vermelha) — like tabela de campeonato.
function getZone(posicao) {
  if (posicao <= 3) return "top";
  if (posicao >= RELEGATION_FROM) return "relegation";
  return null;
}

export default function RankingPage() {
  const [ranking, setRanking] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deltas, setDeltas] = useState({});

  const [search, setSearch] = useState("");
  const [scope, setScope]   = useState("todos"); // "todos" | "top10"
  const [sort, setSort]     = useState({ key: "posicao", dir: "asc" });

  const [meuId, setMeuId] = useState(() => {
    try { return localStorage.getItem(ME_KEY) || ""; } catch { return ""; }
  });

  useEffect(() => {
    participantesApi.classificacao()
      .then((data) => {
        const sorted = [...data].sort(
          (a, b) => b.totalPontos - a.totalPontos || b.totalVitorias - a.totalVitorias
        );
        const withPos = sorted.map((item, i) => ({ ...item, posicao: i + 1 }));
        setRanking(withPos);

        // Compara com a última visita salva no navegador p/ mostrar quem subiu/desceu
        try {
          const raw = localStorage.getItem(SNAPSHOT_KEY);
          const prev = raw ? JSON.parse(raw) : {};
          const d = {};
          withPos.forEach((p) => {
            const before = prev[p.participanteId];
            if (before != null) d[p.participanteId] = before - p.posicao;
          });
          setDeltas(d);
          const next = Object.fromEntries(withPos.map((p) => [p.participanteId, p.posicao]));
          localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(next));
        } catch { /* localStorage indisponível — segue sem comparação */ }
      })
      .finally(() => setLoading(false));
  }, []);

  const top3 = ranking.slice(0, 3);
  const maxPts = ranking[0]?.totalPontos || 1;

  // Painel "sua posição": quem eu sou, quanto falta pro líder e pro de cima
  const me = ranking.find((p) => String(p.participanteId) === String(meuId));
  const acima = me && me.posicao > 1 ? ranking[me.posicao - 2] : null;
  const gapLider = me ? ranking[0].totalPontos - me.totalPontos : 0;
  const gapAcima = me && acima ? acima.totalPontos - me.totalPontos : 0;

  const displayList = useMemo(() => {
    let list = scope === "top10" ? ranking.slice(0, 10) : ranking;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((p) => p.nomeCompleto.toLowerCase().includes(q));
    }
    const { key, dir } = sort;
    const mult = dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      if (key === "nomeCompleto") return a.nomeCompleto.localeCompare(b.nomeCompleto) * mult;
      return (a[key] - b[key]) * mult;
    });
  }, [ranking, search, scope, sort]);

  const toggleSort = (col) => {
    setSort((prev) => {
      if (prev.key === col.key) return { key: col.key, dir: prev.dir === "asc" ? "desc" : "asc" };
      return { key: col.key, dir: col.numeric ? "desc" : "asc" };
    });
  };

  const toggleMe = (id) => {
    const next = String(meuId) === String(id) ? "" : String(id);
    setMeuId(next);
    try {
      if (next) localStorage.setItem(ME_KEY, next);
      else localStorage.removeItem(ME_KEY);
    } catch { /* ignora se localStorage bloqueado */ }
  };

  const [gerandoPdf, setGerandoPdf] = useState(false);
  const [pdfMsg, setPdfMsg] = useState("");

  const baixarPdf = async () => {
    if (gerandoPdf || ranking.length === 0) return;
    setGerandoPdf(true);
    setPdfMsg("");
    try {
      const r = await gerarRankingPdf({ ranking, deltas, meuId, relegationFrom: RELEGATION_FROM });
      if (r === "baixado") setPdfMsg("PDF baixado! É só mandar no grupo.");
    } catch {
      setPdfMsg("Não consegui gerar o PDF agora. Tente de novo.");
    } finally {
      setGerandoPdf(false);
      setTimeout(() => setPdfMsg(""), 4000);
    }
  };

  if (loading) return <Spinner />;

  return (
    <div className="container page rk">
      <header className="page-head">
        <div>
          <span className="eyebrow">Temporada 2027</span>
          <h2 className="page-title">Classificação</h2>
        </div>
        {ranking.length > 0 && (
          <div className="page-head-actions">
            <span className="page-count">{ranking.length} jogadores</span>
            <button className="btn btn-primary pdf-btn" onClick={baixarPdf} disabled={gerandoPdf}>
              {gerandoPdf ? <Loader2 size={16} className="pdf-spin" /> : <FileDown size={16} />}
              {gerandoPdf ? "Gerando…" : "Gerar PDF"}
            </button>
          </div>
        )}
      </header>
      {pdfMsg && <div className="pdf-toast" role="status">{pdfMsg}</div>}

      {ranking.length === 0 ? (
        <EmptyState icon={Trophy} message="Nenhum participante na classificação ainda." />
      ) : (
        <>
          {/* Top 3: camisas penduradas no vestiário */}
          {top3.length >= 1 && <Vestiario top3={top3} meuId={meuId} />}

          {/* Sua posição */}
          {me ? (
            <div className="me-panel">
              <div className="me-pos">{me.posicao}<small>°</small></div>
              <div className="me-info">
                <span className="eyebrow">Sua posição</span>
                <div className="me-name">{me.nomeCompleto}</div>
                <div className="me-chips">
                  <span className="chip"><b>{me.totalPontos}</b> pts</span>
                  {me.posicao === 1 ? (
                    <span className="chip gold"><Crown size={12} /> Você é o líder!</span>
                  ) : (
                    <>
                      <span className="chip"><b>{gapLider}</b> pts do líder</span>
                      {acima && (
                        <span className="chip gold">
                          <Target size={12} />
                          {gapAcima > 0
                            ? <>faltam <b>{gapAcima}</b> pts p/ passar {acima.nomeCompleto.split(" ")[0]}</>
                            : <>empatado em pts com {acima.nomeCompleto.split(" ")[0]} — decide nos exatos</>}
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="me-hint">
              <Star size={16} />
              Toque na estrela ao lado do seu nome para ver sua posição aqui em cima.
            </div>
          )}

          {/* Busca + escopo */}
          <div className="ranking-controls">
            <div className="search-field">
              <Search size={15} className="search-icon" />
              <input
                className="input"
                style={{ paddingLeft: 34, paddingRight: search ? 32 : 14 }}
                placeholder="Buscar jogador…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button className="search-clear" onClick={() => setSearch("")} aria-label="Limpar busca">
                  <X size={14} />
                </button>
              )}
            </div>
            <div className="tab-pills" style={{ margin: 0 }}>
              <button
                className={`tab-pill ${scope === "todos" ? "active" : ""}`}
                onClick={() => setScope("todos")}
              >
                Todos
              </button>
              <button
                className={`tab-pill ${scope === "top10" ? "active" : ""}`}
                onClick={() => setScope("top10")}
              >
                Top 10
              </button>
            </div>
          </div>

          {/* Legenda das zonas */}
          <div className="zone-legend">
            <span><i className="zone-dot top" />Pódio (Top 3)</span>
            <span><i className="zone-dot rel" />Zona de rebaixamento (a partir da {RELEGATION_FROM}ª posição)</span>
          </div>

          {/* Tabela completa */}
          <div className="card" style={{ padding: 0, overflow: "hidden" }}>
            <div style={{ overflowX: "auto" }}>
              <table className="rank-table">
                <thead>
                  <tr>
                    {COLUMNS.map((c) => (
                      <th
                        key={c.key}
                        className={`sortable-th ${c.numeric ? "col-num" : ""}`}
                        onClick={() => toggleSort(c)}
                      >
                        <span className="sortable-th-inner">
                          {c.label}
                          {sort.key === c.key && (
                            sort.dir === "asc"
                              ? <ChevronUp size={12} />
                              : <ChevronDown size={12} />
                          )}
                        </span>
                      </th>
                    ))}
                    <th className="rank-th-pin" aria-hidden="true"></th>
                  </tr>
                </thead>
                <tbody>
                  {displayList.length === 0 ? (
                    <tr>
                      <td colSpan={COLUMNS.length + 1}>
                        <EmptyState icon={Search} message="Nenhum jogador encontrado." />
                      </td>
                    </tr>
                  ) : displayList.map((p, idx) => {
                    const isMe = String(meuId) === String(p.participanteId);
                    const delta = deltas[p.participanteId];
                    const zone = getZone(p.posicao);
                    const zoneCls = zone === "top" ? "zone-top" : zone === "relegation" ? "zone-rel" : "";
                    const pct = Math.max(2, Math.round((p.totalPontos / maxPts) * 100));

                    return (
                      <tr
                        key={p.participanteId}
                        className={`rank-row ${zoneCls} ${isMe ? "rank-row-me" : ""}`}
                        style={{ "--i": Math.min(idx, 20) }}
                      >
                        <td>
                          <span className={`rank-pos ${POS_CLS[p.posicao] || ""}`}>
                            {p.posicao === 1 && <Crown size={13} style={{ marginRight: 3, verticalAlign: 2 }} />}
                            {p.posicao}°
                          </span>
                          {delta > 0 && <span className="delta delta-up"><ArrowUp size={11} />{delta}</span>}
                          {delta < 0 && <span className="delta delta-down"><ArrowDown size={11} />{Math.abs(delta)}</span>}
                          {delta === 0 && <span className="delta delta-same"><Minus size={11} /></span>}
                        </td>
                        <td>
                          <div className="rank-player">
                            <Avatar nome={p.nomeCompleto} />
                            <div className="rank-player-info">
                              <div className="rank-player-name">
                                {p.nomeCompleto}
                                {isMe && <span className="badge badge-ativa">Você</span>}
                              </div>
                              <div className="rank-bar"><i style={{ width: `${pct}%` }} /></div>
                            </div>
                          </div>
                        </td>
                        <td className="col-num">
                          <span className="rank-pts"><CountUp value={p.totalPontos} /></span>
                        </td>
                        <td className="col-num" style={{ color: "var(--text-2)" }}>{p.totalJogos}</td>
                        <td className="col-num" style={{ color: "var(--text-2)" }}>{p.totalVitorias}</td>
                        <td className="col-num">
                          <span className={`rank-pct ${p.taxaVitoria >= 50 ? "good" : ""}`}>
                            {p.taxaVitoria}%
                          </span>
                        </td>
                        <td className="rank-pin-cell">
                          <button
                            className="pin-btn"
                            onClick={() => toggleMe(p.participanteId)}
                            title={isMe ? "Deixar de me destacar" : "Esse sou eu"}
                            aria-label={isMe ? "Deixar de me destacar" : "Esse sou eu"}
                          >
                            <Star
                              size={15}
                              fill={isMe ? "var(--gold)" : "none"}
                              color={isMe ? "var(--gold)" : "var(--text-3)"}
                            />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Legenda pontuação */}
          <div style={{ marginTop: 28 }}>
            <div className="section-header" style={{ marginBottom: 14 }}>
              <h3 className="section-title" style={{ fontSize: 22 }}>Sistema de pontuação</h3>
            </div>
            <div className="scoring-grid">
              <div className="scoring-tile t3">
                <span className="big">3<small>PTS</small></span>
                <p>Acertou o placar exato</p>
              </div>
              <div className="scoring-tile t1">
                <span className="big">1<small>PT</small></span>
                <p>Acertou apenas os gols do Flamengo</p>
              </div>
              <div className="scoring-tile tx">
                <span className="big">+1<small>PT</small></span>
                <p>Extra por acertar todos os autores dos gols do Flamengo</p>
              </div>
              <div className="scoring-tile t0">
                <span className="big">0<small>PTS</small></span>
                <p>Não acertou nenhum critério</p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}