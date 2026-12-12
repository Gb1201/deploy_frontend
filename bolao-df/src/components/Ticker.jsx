// Faixa de destaques que corre na horizontal (pausa ao passar o mouse).
// items: [{ tag: "LÍDER", text: "Fulano · 42 pts", live?: boolean }]
export default function Ticker({ items }) {
  if (!items || items.length === 0) return null;

  // repete os itens até a faixa ficar larga o suficiente p/ o loop não "falhar"
  const reps = Math.max(1, Math.ceil(8 / items.length));
  const filled = Array.from({ length: reps }).flatMap(() => items);

  const group = (hidden) => (
    <div className="ticker-group" aria-hidden={hidden || undefined}>
      {filled.map((it, i) => (
        <span className="ticker-item" key={`${it.tag}-${i}`}>
          {it.live && <i className="ticker-live" />}
          <b>{it.tag}</b>
          {it.text}
        </span>
      ))}
    </div>
  );

  return (
    <div className="ticker" aria-label="Destaques do bolão">
      <div className="ticker-track">
        {group(false)}
        {group(true)}
      </div>
    </div>
  );
}