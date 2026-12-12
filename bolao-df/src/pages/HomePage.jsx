import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Calendar, Trophy } from "lucide-react";
import { partidasApi, participantesApi } from "../api";
import PartidaCard from "../components/PartidaCard";
import Podium from "../components/Podium";
import Ticker from "../components/Ticker";
import Countdown from "../components/Countdown";
import { Spinner, EmptyState, CountUp } from "../components/UI";
import { fmtDate, fmtTime, fmtWeekday, kickoffDate } from "../utils";

// Medalhão com o logo e o texto girando em volta
function HeroBadge() {
  return (
    <div className="hero-badge-wrap" aria-hidden="true">
      <div className="hero-ring" />
      <svg className="orbit-text" viewBox="0 0 200 200">
        <defs>
          <path id="orbit-path" d="M100,100 m-86,0 a86,86 0 1,1 172,0 a86,86 0 1,1 -172,0" />
        </defs>
        <text>
          <textPath href="#orbit-path" textLength="535" lengthAdjust="spacing">
            DF FLA NEWS • BOLÃO DO MENGÃO • TEMPORADA 2027 • VAMOS, FLAMENGO •
          </textPath>
        </text>
      </svg>
      <img src="/logo.png" alt="" className="hero-badge" />
    </div>
  );
}

function SectionHead({ n, title, action }) {
  return (
    <div className="section-header">
      <div className="section-head-lead">
        <span className="section-num">{n}</span>
        <h2 className="section-title">{title}</h2>
      </div>
      {action}
    </div>
  );
}

export default function HomePage() {
  const navigate = useNavigate();
  const heroRef = useRef(null);
  const [partidas, setPartidas] = useState([]);
  const [ranking, setRanking] = useState([]);
  const [loading, setLoading] = useState(true);
  const [nowTs] = useState(() => Date.now()); // "agora" no momento em que a página abriu

  useEffect(() => {
    Promise.all([partidasApi.listar(), participantesApi.classificacao()])
      .then(([p, r]) => {
        setPartidas(p);
        // Garantir ordem decrescente de pontos
        const sorted = [...r].sort((a, b) => b.totalPontos - a.totalPontos || b.totalVitorias - a.totalVitorias);
        setRanking(sorted.map((item, i) => ({ ...item, posicao: i + 1 })));
      })
      .finally(() => setLoading(false));
  }, []);

  const ativa    = partidas.find((p) => p.status === "ATIVA");
  const proximas = partidas.filter((p) => p.status === "AGENDADA").slice(0, 3);
  const top3     = ranking.slice(0, 3);
  const encerradas = partidas.filter((p) => p.status === "ENCERRADA").length;

  // Próximo jogo = a partida agendada com o apito mais cedo
  const proximoJogo = useMemo(() => {
    const list = partidas
      .filter((p) => p.status === "AGENDADA")
      .map((p) => ({ p, t: kickoffDate(p) }))
      // ignora agendadas muito antigas (mantém até 3h após o horário marcado)
      .filter((x) => x.t && x.t.getTime() > nowTs - 3 * 3600 * 1000)
      .sort((a, b) => a.t - b.t);
    return list[0] ?? null;
  }, [partidas, nowTs]);

  // Alvo da contagem: o bolão aberto (se ainda não começou) ou o próximo jogo
  const alvo = useMemo(() => {
    if (ativa) {
      const t = kickoffDate(ativa);
      if (t && t.getTime() > nowTs) return { p: ativa, t };
    }
    return proximoJogo;
  }, [ativa, proximoJogo, nowTs]);

  // Numeração das seções, na ordem em que aparecem
  const num = (key) => {
    const seq = [];
    if (ativa) seq.push("ativa");
    if (top3.length > 0) seq.push("top");
    if (proximas.length > 0) seq.push("prox");
    seq.push("pontuar");
    return String(seq.indexOf(key) + 1).padStart(2, "0");
  };

  // Itens da faixa de destaques
  const tickerItems = useMemo(() => {
    const items = [];
    if (ativa) {
      items.push({ tag: "AO VIVO", live: true, text: `${ativa.timeCasa} × ${ativa.timeFora}` });
    }
    if (proximoJogo) {
      const { p } = proximoJogo;
      items.push({
        tag: "PRÓXIMO",
        text: `${p.timeCasa} × ${p.timeFora} · ${fmtWeekday(p.data)} ${fmtDate(p.data).slice(0, 5)}${p.horario ? ` ${fmtTime(p.horario)}` : ""}`,
      });
    }
    const ultima = partidas
      .filter((p) => p.status === "ENCERRADA" && p.golsTimeCasa != null && p.golsTimeFora != null)
      .sort((a, b) => `${b.data}${b.horario ?? ""}`.localeCompare(`${a.data}${a.horario ?? ""}`))[0];
    if (ultima) {
      items.push({
        tag: "ÚLTIMO JOGO",
        text: `${ultima.timeCasa} ${ultima.golsTimeCasa} × ${ultima.golsTimeFora} ${ultima.timeFora}`,
      });
    }
    if (ranking[0]) {
      items.push({ tag: "LÍDER", text: `${ranking[0].nomeCompleto} · ${ranking[0].totalPontos} pts` });
    }
    if (ranking.length > 0) {
      items.push({ tag: "NA DISPUTA", text: `${ranking.length} jogadores` });
    }
    items.push({ tag: "TEMPORADA", text: "2027 · Vamos, Mengão!" });
    return items;
  }, [ativa, proximoJogo, partidas, ranking]);

  // Holofote e parallax que seguem o mouse (só em dispositivos com mouse)
  const onHeroMove = (e) => {
    const el = heroRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
    el.style.setProperty("--px", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    el.style.setProperty("--py", ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  };

  if (loading) return <Spinner />;

  return (
    <div>
      {/* Hero */}
      <div className="hero" ref={heroRef} onMouseMove={onHeroMove}>
        <div className="hero-fx" aria-hidden="true">
          <div className="hero-lights">
            <span /><span /><span /><span />
          </div>
          <svg className="hero-pitch" viewBox="0 0 920 360" strokeWidth="2">
            <rect x="10" y="10" width="900" height="340" rx="4" />
            <line x1="460" y1="10" x2="460" y2="350" />
            <circle cx="460" cy="180" r="62" />
            <circle cx="460" cy="180" r="3" fill="#fff" />
            <rect x="10" y="95" width="120" height="170" />
            <rect x="790" y="95" width="120" height="170" />
            <path d="M130,140 a50,50 0 0 1 0,80" />
            <path d="M790,140 a50,50 0 0 0 0,80" />
          </svg>
          <div className="hero-year">2027</div>
        </div>

        <div className="container">
          <div className="hero-inner">
            <div className="hero-copy">
              <span className="hero-kicker">
                <span className="live-dot" />
                DF FLA News · Temporada 2027
              </span>
              <h1 className="hero-title">
                <span className="hero-title-top">Bolão do</span>
                <span className="hero-title-main">Mengão</span>
              </h1>
              <p className="hero-sub">
                Dê seu palpite, acompanhe os jogos do Flamengo e dispute o topo do ranking. A bola vai rolar de novo.
              </p>

              <div className="scoreboard">
                <div className="sb-tile">
                  <div className="sb-val"><CountUp value={partidas.length} /></div>
                  <div className="sb-label">Partidas</div>
                </div>
                <div className="sb-tile">
                  <div className="sb-val"><CountUp value={encerradas} /></div>
                  <div className="sb-label">Encerradas</div>
                </div>
                <div className="sb-tile">
                  <div className="sb-val"><CountUp value={ranking.length} /></div>
                  <div className="sb-label">Jogadores</div>
                </div>
              </div>
            </div>
            <HeroBadge />
          </div>

          {/* Contagem regressiva para o próximo apito */}
          {alvo && (
            <div className="kickoff">
              <div>
                <div className="kickoff-label"><span className="live-dot" /> Próximo apito</div>
                <div className="kickoff-match">
                  {alvo.p.timeCasa}<em>×</em>{alvo.p.timeFora}
                </div>
                <div className="kickoff-when">
                  {fmtWeekday(alvo.p.data)} · {fmtDate(alvo.p.data)}
                  {alvo.p.horario && ` · ${fmtTime(alvo.p.horario)}`}
                  {alvo.p.estadio && ` · ${alvo.p.estadio}`}
                </div>
              </div>
              <Countdown target={alvo.t} />
            </div>
          )}
        </div>
      </div>

      <Ticker items={tickerItems} />

      <div className="container page">
        {/* Bolão ativo */}
        {ativa && (
          <section style={{ marginBottom: 40 }}>
            <SectionHead n={num("ativa")} title="Bolão aberto" />
            <PartidaCard partida={ativa}>
              <button
                className="btn btn-primary btn-full"
                onClick={() => navigate("/palpites", { state: { partidaId: ativa.id, partida: ativa } })}
              >
                <ArrowRight size={16} />
                Fazer palpite
              </button>
            </PartidaCard>
          </section>
        )}

        {/* Pódio */}
        {top3.length > 0 && (
          <section style={{ marginBottom: 40 }}>
            <SectionHead
              n={num("top")}
              title="Classificação"
              action={
                <button className="btn btn-ghost btn-sm" onClick={() => navigate("/ranking")}>
                  Ver tudo <ArrowRight size={13} />
                </button>
              }
            />
            <div className="card" style={{ paddingTop: 10, overflow: "hidden" }}>
              <Podium top3={top3} />
            </div>
          </section>
        )}

        {/* Próximas partidas */}
        {proximas.length > 0 && (
          <section style={{ marginBottom: 40 }}>
            <SectionHead
              n={num("prox")}
              title="Próximas partidas"
              action={
                <button className="btn btn-ghost btn-sm" onClick={() => navigate("/partidas")}>
                  Ver todas <ArrowRight size={13} />
                </button>
              }
            />
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {proximas.map((p) => (
                <PartidaCard key={p.id} partida={p} />
              ))}
            </div>
          </section>
        )}

        {/* Como pontuar */}
        {partidas.length > 0 && (
          <section>
            <SectionHead n={num("pontuar")} title="Como pontuar" />
            <div className="scoring-grid">
              <div className="scoring-tile t3">
                <span className="big">3<small>PTS</small></span>
                <p>Acertou o placar exato</p>
              </div>
              <div className="scoring-tile t1">
                <span className="big">1<small>PT</small></span>
                <p>Acertou apenas os gols do Flamengo</p>
              </div>
              <div className="scoring-tile t0">
                <span className="big">0<small>PTS</small></span>
                <p>Não acertou nenhum critério</p>
              </div>
            </div>
          </section>
        )}

        {partidas.length === 0 && (
          <EmptyState icon={Calendar} message="Nenhuma partida cadastrada ainda." />
        )}

        {partidas.length > 0 && !ativa && proximas.length === 0 && top3.length === 0 && (
          <EmptyState icon={Trophy} message="Aguardando dados do bolão..." />
        )}
      </div>
    </div>
  );
}