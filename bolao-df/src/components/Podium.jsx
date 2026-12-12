import { useState } from "react";
import { Crown } from "lucide-react";
import { initials } from "../utils";

const PLACE_ORDER = [2, 1, 3]; // ordem visual: prata, ouro, bronze

function PodiumPlace({ player, place, isExpanded, onClick }) {
  if (!player) return <div style={{ flex: 1 }} />;

  return (
    <div
      className={`podium-place place-${place}`}
      onClick={onClick}
      title={player.nomeCompleto}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onClick()}
    >
      <div className="podium-player-info">
        <div className="podium-avatar-wrap">
          {place === 1 && (
            <>
              <Crown className="podium-crown" size={26} fill="currentColor" strokeWidth={1.5} />
              <span className="podium-spark s1" />
              <span className="podium-spark s2" />
              <span className="podium-spark s3" />
            </>
          )}
          <div className={`podium-avatar place-${place}`}>
            {initials(player.nomeCompleto)}
          </div>
        </div>
        <span className="podium-name">{player.nomeCompleto.split(" ")[0]}</span>
        <span className={`podium-pts place-${place}`}>{player.totalPontos} pts</span>

        {isExpanded && (
          <div className="podium-stats">
            <div><strong>{player.totalJogos}</strong> palpites</div>
            <div><strong style={{ color: "var(--green-text)" }}>{player.totalVitorias}</strong> exatos</div>
            <div><strong>{player.taxaVitoria}%</strong> acerto</div>
          </div>
        )}
      </div>

      <div className={`podium-block place-${place}`}>
        <span className={`podium-num place-${place}`}>{place}°</span>
      </div>
    </div>
  );
}

export default function Podium({ top3 }) {
  const [expanded, setExpanded] = useState(null);

  if (!top3 || top3.length === 0) return null;

  const byPos = Object.fromEntries(top3.map((p) => [p.posicao, p]));
  const toggle = (pos) => setExpanded((prev) => (prev === pos ? null : pos));

  return (
    <div className="podium-stage">
      <div className="podium-wrap">
        {PLACE_ORDER.map((place) => (
          <PodiumPlace
            key={place}
            place={place}
            player={byPos[place]}
            isExpanded={expanded === place}
            onClick={() => toggle(place)}
          />
        ))}
      </div>
      <p className="podium-hint">Toque em um jogador para ver detalhes</p>
    </div>
  );
}