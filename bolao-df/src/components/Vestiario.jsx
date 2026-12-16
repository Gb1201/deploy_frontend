import { useId, useState } from "react";
import { CountUp } from "./UI";
import "../styles/ranking.css";

// Top 3 do ranking como camisas penduradas no vestiário.
// Por padrão a camisa aparece de costas (sobrenome + número da posição).
// Ao tocar, ela vira e mostra os números do jogador na frente.

const ORDER = [2, 1, 3]; // ordem visual: prata, ouro, bronze

const SHIRT =
  "M62 10 L24 30 L10 76 L36 90 L40 68 L40 200 Q40 206 46 206 L154 206 Q160 206 160 200 L160 68 L164 90 L190 76 L176 30 L138 10 Q100 34 62 10 Z";

const primeiroNome = (nome = "") => nome.trim().split(/\s+/)[0] || "";
const sobrenome = (nome = "") => {
  const partes = nome.trim().split(/\s+/);
  return partes[partes.length - 1] || "";
};

// Quanto maior o nome, menor a fonte nas costas da camisa.
const nomeSize = (txt) => (txt.length <= 7 ? "s1" : txt.length <= 10 ? "s2" : txt.length <= 13 ? "s3" : "s4");

function narrativa(top3) {
  const [a, b] = top3;
  if (!a) return "";
  if (!b) return `${primeiroNome(a.nomeCompleto)} abre a temporada com ${a.totalPontos} pts.`;
  const gap = a.totalPontos - b.totalPontos;
  const A = primeiroNome(a.nomeCompleto);
  const B = primeiroNome(b.nomeCompleto);
  if (gap === 0) return `Empate no topo: ${A} e ${B} com ${a.totalPontos} pts. Quem tiver mais placares exatos fica na frente.`;
  if (gap <= 4) return `${A} lidera por ${gap} pt${gap > 1 ? "s" : ""} sobre ${B}. Dá para virar em uma única partida.`;
  return `${A} lidera com ${a.totalPontos} pts, ${gap} à frente de ${B}.`;
}

function Hanger() {
  return (
    <svg className="jr-hanger" viewBox="0 0 60 30" aria-hidden="true" focusable="false">
      <path d="M30 13 V9.5 C30 4 37 3 36.5 7.5" />
      <path d="M30 13 L4 26.5 Q2 28 4.5 28 H55.5 Q58 28 56 26.5 Z" />
    </svg>
  );
}

// Desenho da camisa rubro-negra: listras horizontais, sombra nas laterais, gola e punhos.
function JerseyArt({ uid }) {
  return (
    <svg className="jr-art" viewBox="0 0 200 210" aria-hidden="true" focusable="false">
      <defs>
        <pattern id={`${uid}-h`} width="200" height="30" patternUnits="userSpaceOnUse">
          <rect width="200" height="15" fill="#D10B08" />
          <rect y="15" width="200" height="15" fill="#0A0708" />
        </pattern>
        <linearGradient id={`${uid}-s`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity=".42" />
          <stop offset=".24" stopColor="#000" stopOpacity="0" />
          <stop offset=".76" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".42" />
        </linearGradient>
        <linearGradient id={`${uid}-v`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".18" />
          <stop offset=".45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".32" />
        </linearGradient>
        <clipPath id={`${uid}-c`}>
          <path d={SHIRT} />
        </clipPath>
      </defs>
      <path d={SHIRT} fill={`url(#${uid}-h)`} />
      <path d={SHIRT} fill={`url(#${uid}-s)`} />
      <path d={SHIRT} fill={`url(#${uid}-v)`} />
      <g clipPath={`url(#${uid}-c)`} className="jr-trim">
        <path d="M10 76 L36 90" strokeWidth="9" />
        <path d="M190 76 L164 90" strokeWidth="9" />
      </g>
      <path d="M64 15 Q100 39 136 15" className="jr-neck-in" />
      <path d="M62 10 Q100 34 138 10" className="jr-collar" />
      <path d={SHIRT} className="jr-outline" />
    </svg>
  );
}

function Slot({ player, place, virada, onToggle, isMe, gap }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const nome = player.nomeCompleto;
  const sob = sobrenome(nome).toLocaleUpperCase("pt-BR");
  const label =
    `${nome}, ${place}º lugar, ${player.totalPontos} pontos. ` +
    (virada ? "Toque para ver a camisa de costas." : "Toque para virar a camisa e ver os números.");

  return (
    <div className={`vs-slot jr-place-${place}`}>
      <div className="jr-hang-box">
        <div className="jr-hang">
          <Hanger />
          <button type="button" className="jr-btn" aria-pressed={virada} aria-label={label} onClick={onToggle}>
            <span className="jr-flip">
              {/* De costas: sobrenome + número da posição */}
              <span className="jr-face jr-back">
                <JerseyArt uid={`${uid}b`} />
                <span className="jr-back-ui">
                  <span className={`jr-name ${nomeSize(sob)}`}>{sob}</span>
                  <span className="jr-num">{place}</span>
                </span>
              </span>

              {/* De frente: escudo + faixa de patrocínio com os números */}
              <span className="jr-face jr-front">
                <JerseyArt uid={`${uid}f`} />
                <span className="jr-front-ui">
                  <span className="jr-place-tag">{place}°</span>
                  <span className="jr-crest">
                    {place === 1 && <i className="jr-star">★</i>}
                    FLA
                  </span>
                  <span className="jr-sponsor">
                    <span className="jr-stats">
                      <span><b>{player.totalPontos}</b><em>pts</em></span>
                      <span><b>{player.totalVitorias}</b><em>exatos</em></span>
                      <span><b>{player.taxaVitoria}%</b><em>acerto</em></span>
                    </span>
                    <span className="jr-games">em {player.totalJogos} {player.totalJogos === 1 ? "jogo" : "jogos"}</span>
                  </span>
                </span>
              </span>
            </span>
          </button>
        </div>
      </div>

      <div className="vs-meta">
        {isMe && <span className="badge badge-ativa vs-me">Você</span>}
        <span className="vs-first">{primeiroNome(nome)}</span>
        <span className="vs-pts">
          <CountUp value={player.totalPontos} /><small>pts</small>
        </span>
        <span className="vs-gap">
          {place === 1 ? "líder" : gap === 0 ? "empate no topo" : `${gap} pt${gap > 1 ? "s" : ""} atrás`}
        </span>
      </div>
    </div>
  );
}

export default function Vestiario({ top3, meuId }) {
  const [viradas, setViradas] = useState({});
  if (!top3 || top3.length === 0) return null;

  const byPos = Object.fromEntries(top3.map((p) => [p.posicao, p]));
  const lider = byPos[1];
  const toggle = (pos) => setViradas((v) => ({ ...v, [pos]: !v[pos] }));

  return (
    <section className="vs-stage" aria-label="Os três primeiros do ranking">
      <div className="vs-row">
        <span className="vs-rail" aria-hidden="true" />
        <span className="vs-bench" aria-hidden="true" />
        {ORDER.map((place) =>
          byPos[place] ? (
            <Slot
              key={place}
              place={place}
              player={byPos[place]}
              virada={!!viradas[place]}
              onToggle={() => toggle(place)}
              isMe={String(meuId) === String(byPos[place].participanteId)}
              gap={lider ? lider.totalPontos - byPos[place].totalPontos : 0}
            />
          ) : (
            <div key={place} className="vs-slot" />
          )
        )}
      </div>
      <p className="vs-story">{narrativa(top3)}</p>
      <p className="vs-hint">Toque em uma camisa para virar e ver os números.</p>
    </section>
  );
}