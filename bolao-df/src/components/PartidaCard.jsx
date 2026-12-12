import { Clock, MapPin, Calendar } from "lucide-react";
import { StatusBadge, Crest } from "./UI";
import { fmtDate, fmtTime, fmtWeekday } from "../utils";

// Cada partida é um "ingresso": faixa rubro-negra, escudos, placar e canhoto.
export default function PartidaCard({ partida, actions, children }) {
  const isActive = partida.status === "ATIVA";
  const isDone = partida.status === "ENCERRADA";
  const hasScore = partida.golsTimeCasa != null || partida.golsTimeFora != null;
  const serial = String(partida.id ?? 0).padStart(4, "0");
  const hasFoot = Boolean(actions || children);

  return (
    <div className={`partida-card ticket ${isActive ? "is-active" : ""} ${isDone ? "is-done" : ""}`}>
      <div className="ticket-body">
        {/* Topo: status + data/hora */}
        <div className="partida-top">
          <StatusBadge status={partida.status} />
          <div className="partida-meta">
            {partida.data && (
              <span className="meta-item">
                <Calendar size={12} strokeWidth={2} />
                {fmtWeekday(partida.data)} · {fmtDate(partida.data)}
              </span>
            )}
            {partida.horario && (
              <span className="meta-item">
                <Clock size={12} strokeWidth={2} />
                {fmtTime(partida.horario)}
              </span>
            )}
          </div>
        </div>

        {/* Confronto */}
        <div className="partida-matchup">
          <div className="partida-side">
            <Crest name={partida.timeCasa} src={partida.escudoAdversario} />
            <span className="partida-team">{partida.timeCasa}</span>
          </div>

          {hasScore ? (
            <div className="partida-score">
              <span>{partida.golsTimeCasa ?? "–"}</span>
              <span className="partida-score-sep">×</span>
              <span>{partida.golsTimeFora ?? "–"}</span>
            </div>
          ) : (
            <span className="partida-vs">VS</span>
          )}

          <div className="partida-side">
            <Crest name={partida.timeFora} src={partida.escudoAdversario} />
            <span className="partida-team">{partida.timeFora}</span>
          </div>
        </div>
      </div>

      {/* Linha de corte + canhoto */}
      <div className="ticket-tear" aria-hidden="true" />
      <div className="ticket-stub">
        <div className="ticket-stub-left">
          {partida.estadio ? (
            <span className="meta-item">
              <MapPin size={12} strokeWidth={2} />
              {partida.estadio}
            </span>
          ) : (
            <span className="meta-item">Local a definir</span>
          )}
        </div>
        <div className="ticket-stub-right">
          <span className="ticket-serial">Nº {serial}</span>
          <span className="ticket-barcode" aria-hidden="true" />
        </div>
      </div>

      {/* Ações (admin) e conteúdo extra */}
      {hasFoot && (
        <div className="ticket-foot">
          {actions && <div className="partida-actions">{actions}</div>}
          {children}
        </div>
      )}
    </div>
  );
}