import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { Send, PenLine, Users, ListChecks, Pencil } from "lucide-react";
import { palpitesApi, partidasApi, participantesApi, jogadoresApi } from "../api";
import {
  ScoreStepper, ScorersPicker, ScorersList, Spinner, PtsBadge, EmptyState, Avatar, StatusBadge, Modal,
} from "../components/UI";
import { fmtDate, fmtTime, flaGols, prepararArtilheiros } from "../utils";

// ── Ponto extra: modo de ajuste ───────────────────────────────
// auto = calculado pelos artilheiros · sim/nao = ajuste manual do admin
const MODOS_EXTRA = [
  ["auto", "Automático"],
  ["sim",  "⚽ +1"],
  ["nao",  "Sem extra"],
];
const modoPontoExtra = (p) => {
  if (!p.pontosExtraManual) return "auto";
  return (p.pontosExtra ?? 0) > 0 ? "sim" : "nao";
};
const extraParaApi = (modo) => (modo === "auto" ? null : modo === "sim" ? 1 : 0);

// ── Modal: Editar Palpite ─────────────────────────────────────
function EditarPalpiteModal({ palpite, partida, jogadores, onClose, onSave }) {
  const encerrada = partida?.status === "ENCERRADA";
  const modoInicial = modoPontoExtra(palpite);

  const [score, setScore]             = useState({ home: palpite.palpiteGolsCasa, away: palpite.palpiteGolsFora });
  const [artilheiros, setArtilheiros] = useState(palpite.artilheiros ?? []);
  const [modo, setModo]               = useState(modoInicial);
  const [erro, setErro]               = useState("");
  const [saving, setSaving]           = useState(false);

  const golsFla = flaGols(partida, score.home, score.away);

  const handleSave = async () => {
    const art = prepararArtilheiros(artilheiros, golsFla);
    if (!art.ok) {
      setErro(`Escolha o autor de cada um dos ${golsFla} gol(s) do Flamengo, ou deixe todos em branco.`);
      return;
    }
    setErro("");
    setSaving(true);
    try {
      await onSave(
        { palpiteGolsCasa: score.home, palpiteGolsFora: score.away, artilheiros: art.lista },
        encerrada && modo !== modoInicial ? modo : null,
      );
    } finally { setSaving(false); }
  };

  return (
    <Modal
      title="Editar Palpite"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? "Salvando…" : "Salvar alterações"}
          </button>
        </>
      }
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
        <Avatar nome={palpite.participanteNome} />
        <span style={{ fontSize: 13, color: "var(--text-2)" }}>
          Palpite de <strong style={{ color: "var(--text)" }}>{palpite.participanteNome}</strong>
        </span>
      </div>

      <ScoreStepper
        homeTeam={partida.timeCasa}
        awayTeam={partida.timeFora}
        home={score.home}
        away={score.away}
        onChange={setScore}
      />

      <ScorersPicker
        count={golsFla}
        value={artilheiros}
        onChange={setArtilheiros}
        options={jogadores}
        label="Quem faz os gols do Flamengo?"
        hint="Opcional: acerte todos os autores e ganhe 1 ponto extra."
      />

      {encerrada && (
        <div className="field" style={{ marginTop: 16 }}>
          <label className="field-label">
            Ponto extra <span style={{ color: "var(--gold)", fontWeight: 500 }}>(artilheiros)</span>
          </label>
          <div className="tab-pills">
            {MODOS_EXTRA.map(([v, label]) => (
              <button
                key={v}
                type="button"
                className={`tab-pill ${modo === v ? "active" : ""}`}
                onClick={() => setModo(v)}
              >
                {label}
              </button>
            ))}
          </div>
          <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 6 }}>
            Automático compara os artilheiros do palpite com os do resultado. “+1” e “Sem extra”
            são ajustes manuais e se mantêm mesmo que o resultado seja corrigido.
          </div>
        </div>
      )}

      {erro && (
        <div style={{ marginTop: 10, fontSize: 13, color: "var(--red-light)" }}>{erro}</div>
      )}
      {encerrada && (
        <div style={{ marginTop: 10, fontSize: 12, color: "var(--text-3)" }}>
          A partida já foi encerrada: os pontos deste palpite serão recalculados ao salvar.
        </div>
      )}
    </Modal>
  );
}

export default function PalpitesPage({ toast }) {
  const location = useLocation();
  const initialPartidaId = location.state?.partidaId ?? null;

  const [partidas,      setPartidas]      = useState([]);
  const [participantes, setParticipantes] = useState([]);
  const [loading,       setLoading]       = useState(true);

  const [selectedId,    setSelectedId]    = useState(initialPartidaId);
  const [palpites,      setPalpites]      = useState([]);
  const [loadingP,      setLoadingP]      = useState(false);

  const [participanteId, setParticipanteId] = useState("");
  const [score, setScore]                   = useState({ home: 0, away: 0 });
  const [saving, setSaving]                 = useState(false);
  const [jogadores,   setJogadores]         = useState([]);
  const [artilheiros, setArtilheiros]       = useState([]);
  const [editando,    setEditando]          = useState(null);

  useEffect(() => {
    Promise.all([
      partidasApi.listar(),
      participantesApi.listar(),
      jogadoresApi.listar().catch(() => []),
    ])
      .then(([p, part, jog]) => {
        setPartidas(p.filter((x) => x.status !== "CANCELADA"));
        setParticipantes(part);
        setJogadores(jog);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedId) { setPalpites([]); return; }
    setLoadingP(true);
    palpitesApi.porPartida(selectedId).then(setPalpites).finally(() => setLoadingP(false));
  }, [selectedId]);

  const partida = partidas.find((p) => p.id === selectedId) ?? location.state?.partida ?? null;

  const selectedParticipante = participantes.find(
    (p) => String(p.id) === String(participanteId)
  );

  const respondentCount   = palpites.length;
  const totalParticipants = participantes.length;
  const respondPct = totalParticipants
    ? Math.round((respondentCount / totalParticipants) * 100)
    : 0;

  // Quando a partida já foi encerrada (resultado conhecido), mostra os melhores palpites primeiro.
  const sortedPalpites = useMemo(() => {
    if (partida?.status !== "ENCERRADA") return palpites;
    return [...palpites].sort((a, b) => (b.pontos ?? -1) - (a.pontos ?? -1));
  }, [palpites, partida]);

  const disponiveis = useMemo(() => partidas.filter((p) => p.status !== "ENCERRADA"), [partidas]);
  const encerradas  = useMemo(
    () => partidas.filter((p) => p.status === "ENCERRADA").reverse(),
    [partidas],
  );
  const encerrada = partida?.status === "ENCERRADA";

  const handleEditar = async (body, modoExtra) => {
    try {
      await palpitesApi.atualizar(editando.id, body);
      if (modoExtra) {
        await palpitesApi.pontoExtra(editando.id, { pontosExtra: extraParaApi(modoExtra) });
      }
      toast("Palpite atualizado!", "success");
      setEditando(null);
    } catch (e) {
      toast(e.message || "Erro ao atualizar palpite", "error");
    } finally {
      const fresh = await palpitesApi.porPartida(selectedId).catch(() => null);
      if (fresh) setPalpites(fresh);
    }
  };

  const handleRegistrar = async () => {
    if (!participanteId || !selectedId) {
      toast("Selecione participante e partida", "error"); return;
    }
    const golsFla = flaGols(partida, score.home, score.away);
    const art = prepararArtilheiros(artilheiros, golsFla);
    if (!art.ok) {
      toast(`Escolha o autor de cada um dos ${golsFla} gol(s) do Flamengo, ou deixe todos em branco`, "error");
      return;
    }
    setSaving(true);
    try {
      await palpitesApi.registrar({
        participanteId: Number(participanteId),
        partidaId: selectedId,
        palpiteGolsCasa: score.home,
        palpiteGolsFora: score.away,
        artilheiros: art.lista,
      });
      toast("Palpite registrado!", "success");
      setParticipanteId("");
      setScore({ home: 0, away: 0 });
      setArtilheiros([]);
      const fresh = await palpitesApi.porPartida(selectedId);
      setPalpites(fresh);
    } catch (e) {
      toast(e.message || "Erro ao registrar palpite", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner />;

  return (
    <div className="container page">
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 22 }}>
        <div
          style={{
            width: 40, height: 40, borderRadius: "var(--radius)",
            background: "var(--red-glow)", display: "flex",
            alignItems: "center", justifyContent: "center", flexShrink: 0,
          }}
        >
          <PenLine size={19} color="var(--red-light)" />
        </div>
        <div>
          <h2 className="section-title bebas" style={{ margin: 0 }}>Palpites</h2>
          <p style={{ margin: 0, fontSize: 13, color: "var(--text-2)" }}>
            Registre e acompanhe os palpites de cada partida
          </p>
        </div>
      </div>

      {/* Selecionar partida */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="field">
          <label className="field-label">Partida</label>
          <select
            className="select"
            value={selectedId ?? ""}
            onChange={(e) => setSelectedId(Number(e.target.value) || null)}
          >
            <option value="">Selecione uma partida…</option>
            <optgroup label="Disponíveis">
              {disponiveis.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.timeCasa} × {p.timeFora} — {fmtDate(p.data)} [{p.status}]
                </option>
              ))}
            </optgroup>
            {encerradas.length > 0 && (
              <optgroup label="Encerradas">
                {encerradas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.timeCasa} × {p.timeFora} — {fmtDate(p.data)} [{p.status}]
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </div>

        {/* Preview da partida selecionada */}
        {partida && (
          <div
            style={{
              marginTop: 14, padding: "14px 16px",
              background: "var(--dark-3)", border: "1px solid var(--border)",
              borderRadius: "var(--radius-sm)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <StatusBadge status={partida.status} />
              <span style={{ fontSize: 12, color: "var(--text-3)" }}>
                {fmtDate(partida.data)}{partida.horario && ` · ${fmtTime(partida.horario)}`}
              </span>
            </div>
            <div className="partida-matchup">
              <span className="partida-team">{partida.timeCasa}</span>
              <span className="bebas" style={{ fontSize: 22, color: "var(--text-3)" }}>×</span>
              <span className="partida-team">{partida.timeFora}</span>
            </div>
            {partida.artilheiros?.length > 0 && (
              <div style={{ marginTop: 10, textAlign: "center", fontSize: 12, color: "var(--text-2)" }}>
                ⚽ Gols do Flamengo
                <div style={{ display: "flex", justifyContent: "center" }}>
                  <ScorersList nomes={partida.artilheiros} size={24} />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Partida encerrada: não aceita novos palpites, só edição */}
        {partida && encerrada && (
          <div style={{ marginTop: 14, fontSize: 13, color: "var(--text-2)" }}>
            Partida encerrada — não aceita novos palpites. Use o lápis nos palpites abaixo para
            editar o palpite ou ajustar o ponto extra.
          </div>
        )}

        {/* Form de palpite (apenas se partida selecionada e ainda aberta) */}
        {partida && !encerrada && (
          <>
            <div className="divider" />

            <div
              style={{
                padding: 16, borderRadius: "var(--radius)",
                background: "rgba(204,0,0,0.04)", border: "1px solid rgba(204,0,0,0.15)",
              }}
            >
              <div className="field" style={{ marginBottom: 4 }}>
                <label className="field-label">Participante</label>
                <select
                  className="select"
                  value={participanteId}
                  onChange={(e) => setParticipanteId(e.target.value)}
                >
                  <option value="">Selecione…</option>
                  {participantes.map((p) => (
                    <option key={p.id} value={p.id}>{p.nomeCompleto}</option>
                  ))}
                </select>
              </div>

              {selectedParticipante && (
                <div
                  style={{
                    display: "flex", alignItems: "center", gap: 8, marginTop: 10,
                    padding: "7px 10px", background: "var(--dark-3)", borderRadius: "var(--radius-sm)",
                  }}
                >
                  <Avatar nome={selectedParticipante.nomeCompleto} />
                  <span style={{ fontSize: 13, color: "var(--text-2)" }}>
                    Palpite de <strong style={{ color: "var(--text)" }}>{selectedParticipante.nomeCompleto}</strong>
                  </span>
                </div>
              )}

              <ScoreStepper
                homeTeam={partida.timeCasa}
                awayTeam={partida.timeFora}
                home={score.home}
                away={score.away}
                onChange={setScore}
              />

              <ScorersPicker
                count={flaGols(partida, score.home, score.away)}
                value={artilheiros}
                onChange={setArtilheiros}
                options={jogadores}
                label="Quem faz os gols do Flamengo?"
                hint="Opcional: acerte todos os autores e ganhe 1 ponto extra."
              />

              <button
                className="btn btn-primary btn-full"
                onClick={handleRegistrar}
                disabled={!participanteId || saving}
              >
                <Send size={15} />
                {saving ? "Registrando…" : "Registrar palpite"}
              </button>
            </div>
          </>
        )}
      </div>

      {/* Lista de palpites */}
      {selectedId && (
        <div className="card">
          <div className="section-header" style={{ marginBottom: 4 }}>
            <span className="field-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <ListChecks size={14} />
              Palpites registrados
            </span>
            <span style={{ fontSize: 12, color: "var(--text-3)" }}>{palpites.length} total</span>
          </div>

          {/* Barra de progresso: quantos já palpitaram */}
          {totalParticipants > 0 && (
            <div style={{ margin: "12px 0 4px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-2)" }}>
                  <Users size={13} />
                  {respondentCount} de {totalParticipants} já palpitaram
                </span>
                <span style={{ fontSize: 12, fontWeight: 700, color: "var(--red-light)" }}>{respondPct}%</span>
              </div>
              <div style={{ height: 6, background: "var(--dark-3)", borderRadius: 100, overflow: "hidden" }}>
                <div
                  style={{
                    height: "100%", width: `${respondPct}%`,
                    background: "linear-gradient(90deg, var(--red-dark), var(--red-light))",
                    borderRadius: 100, transition: "width 0.4s ease",
                  }}
                />
              </div>
            </div>
          )}

          <div className="divider" style={{ margin: "16px 0 2px" }} />

          {loadingP ? (
            <Spinner />
          ) : sortedPalpites.length === 0 ? (
            <EmptyState icon={PenLine} message="Nenhum palpite ainda." />
          ) : (
            sortedPalpites.map((p) => {
              const base = p.pontosBase ?? p.pontos;
              const accent = base === 3 ? "var(--gold)" : base === 1 ? "var(--green-text)" : "transparent";
              return (
                <div
                  key={p.id}
                  className="palpite-row"
                  style={{ borderLeft: `3px solid ${accent}`, paddingLeft: 10 }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <Avatar nome={p.participanteNome} />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{p.participanteNome}</div>
                      <div style={{ fontSize: 12, color: "var(--text-2)" }}>
                        {p.palpiteGolsCasa} × {p.palpiteGolsFora}
                      </div>
                      <ScorersList nomes={p.artilheiros} />
                      {p.pontosExtraManual && (
                        <div style={{ fontSize: 11, color: "var(--gold)", marginTop: 4 }}>
                          ponto extra ajustado manualmente
                        </div>
                      )}
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <PtsBadge pts={base} extra={p.pontosExtra ?? 0} />
                    <button
                      className="btn btn-ghost btn-sm btn-icon"
                      onClick={() => setEditando(p)}
                      title="Editar palpite"
                      aria-label={`Editar palpite de ${p.participanteNome}`}
                    >
                      <Pencil size={14} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {editando && partida && (
        <EditarPalpiteModal
          palpite={editando}
          partida={partida}
          jogadores={jogadores}
          onClose={() => setEditando(null)}
          onSave={handleEditar}
        />
      )}
    </div>
  );
}