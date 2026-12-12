import { useEffect, useState } from "react";

const pad = (n) => String(n).padStart(2, "0");

// Contagem regressiva até `target` (Date). Atualiza a cada segundo.
export default function Countdown({ target }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const diff = Math.max(0, target.getTime() - now);

  if (diff === 0) {
    return <div className="cd-go">A bola vai rolar!</div>;
  }

  const s = Math.floor(diff / 1000);
  const cells = [
    { v: pad(Math.floor(s / 86400)),        l: "dias" },
    { v: pad(Math.floor((s % 86400) / 3600)), l: "horas" },
    { v: pad(Math.floor((s % 3600) / 60)),  l: "min" },
    { v: pad(s % 60),                       l: "seg" },
  ];

  return (
    <div className="cd" role="timer" aria-label="Tempo até o início da partida">
      {cells.map((c) => (
        <div className="cd-cell" key={c.l}>
          <span className="cd-num" key={c.v}>{c.v}</span>
          <span className="cd-lab">{c.l}</span>
        </div>
      ))}
    </div>
  );
}