import { useEffect, useState } from "react";
import { X, CheckCircle2, XCircle } from "lucide-react";
import { initials, STATUS_META, crestCode, isFla, fotoJogador } from "../utils";

// ── ToastContainer ────────────────────────────────────────────
export function ToastContainer({ toasts }) {
  return (
    <div className="toast-container">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.type}`}>
          {t.type === "success"
            ? <CheckCircle2 size={16} color="var(--green-text)" />
            : <XCircle     size={16} color="#F87171" />
          }
          <span>{t.msg}</span>
        </div>
      ))}
    </div>
  );
}

// ── Spinner ───────────────────────────────────────────────────
export function Spinner() {
  return (
    <div className="spinner-wrap" role="status" aria-label="Carregando">
      <div className="spinner-orbit">
        <img src="/logo.png" alt="" className="spinner-logo" />
        <div className="spinner" />
      </div>
    </div>
  );
}

// ── StatusBadge ───────────────────────────────────────────────
export function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.AGENDADA;
  return <span className={`badge ${meta.cls}`}>{meta.label}</span>;
}

// ── Avatar ────────────────────────────────────────────────────
export function Avatar({ nome, size = "md" }) {
  return (
    <div className={`avatar ${size === "lg" ? "avatar-lg" : ""}`}>
      {initials(nome)}
    </div>
  );
}

// ── Crest (escudo em monograma) ─────────────────────────────────
// Escudo do Flamengo: 1) arquivo public/escudos/flamengo.png (se existir)
// 2) busca automática no TheSportsDB (guardada no navegador) 3) monograma.
// Adversário: URL salva na partida (src), senão monograma.
let flaEscudoPromise = null;
function buscarEscudoFlamengo() {
  try {
    const salvo = localStorage.getItem("escudoFlamengo");
    if (salvo) return Promise.resolve(salvo);
  } catch { /* sem storage */ }
  if (!flaEscudoPromise) {
    flaEscudoPromise = fetch("https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=Flamengo")
      .then((r) => r.json())
      .then((j) => {
        const times = (j.teams || []).filter(
          (t) => t.strBadge && (!t.strSport || t.strSport === "Soccer") && t.strCountry === "Brazil"
        );
        const alvo =
          times.find((t) => (t.strTeam || "").trim().toLowerCase() === "flamengo") ||
          times.find((t) => /flamengo/i.test(t.strTeam || ""));
        const url = alvo?.strBadge || "";
        if (url) { try { localStorage.setItem("escudoFlamengo", url); } catch { /* ok */ } }
        return url;
      })
      .catch(() => { flaEscudoPromise = null; return ""; });
  }
  return flaEscudoPromise;
}

export function Crest({ name, src }) {
  const fla = isFla(name);
  const [url, setUrl] = useState(fla ? "/escudos/flamengo.png" : src);
  const [tentouApi, setTentouApi] = useState(false);

  useEffect(() => {
    setUrl(fla ? "/escudos/flamengo.png" : src);
    setTentouApi(false);
  }, [fla, src]);

  const falhou = () => {
    if (fla && !tentouApi) {
      setTentouApi(true);
      setUrl("");
      buscarEscudoFlamengo().then((u) => setUrl(u || ""));
    } else {
      setUrl("");
    }
  };

  if (url) {
    return (
      <div
        className="crest"
        style={{ background: "rgba(255,255,255,0.08)", padding: 7, boxSizing: "border-box" }}
        aria-hidden="true"
      >
        <img
          src={url}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={falhou}
          style={{ width: "100%", height: "100%", objectFit: "contain" }}
        />
      </div>
    );
  }
  return (
    <div className={`crest ${fla ? "is-fla" : ""}`} aria-hidden="true">
      {crestCode(name)}
    </div>
  );
}

// ── Modal ─────────────────────────────────────────────────────
export function Modal({ title, onClose, footer, children }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title bebas">{title}</h2>
          <button className="modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        {children}
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

// ── ScoreStepper ──────────────────────────────────────────────
export function ScoreStepper({ homeTeam, awayTeam, home, away, onChange }) {
  const change = (side, delta) => {
    const next = side === "home"
      ? { home: Math.max(0, home + delta), away }
      : { home, away: Math.max(0, away + delta) };
    onChange(next);
  };

  return (
    <div className="score-area">
      <div className="score-team">
        <span className="score-team-name">{homeTeam}</span>
        <div className="score-stepper">
          <button className="score-btn" onClick={() => change("home", -1)}>−</button>
          <span className="score-value">{home}</span>
          <button className="score-btn" onClick={() => change("home", +1)}>+</button>
        </div>
      </div>
      <span className="score-divider">×</span>
      <div className="score-team">
        <span className="score-team-name">{awayTeam}</span>
        <div className="score-stepper">
          <button className="score-btn" onClick={() => change("away", -1)}>−</button>
          <span className="score-value">{away}</span>
          <button className="score-btn" onClick={() => change("away", +1)}>+</button>
        </div>
      </div>
    </div>
  );
}

// ── PtsBadge ──────────────────────────────────────────────────
// pts = pontos base (3/1/0) · extra = ponto extra por acertar os artilheiros
export function PtsBadge({ pts, extra = 0 }) {
  if (pts == null) return null;
  const cls = pts === 3 ? "pts-3" : pts === 1 ? "pts-1" : "pts-0";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      <span className={`pts-badge ${cls}`}>{pts}pts</span>
      {extra > 0 && (
        <span
          className="pts-badge pts-3"
          style={{ fontSize: 13 }}
          title="Ponto extra por acertar os artilheiros"
        >
          ⚽ +{extra}
        </span>
      )}
    </span>
  );
}

// ── PlayerPhoto ───────────────────────────────────────────────
// Foto em public/jogadores/<slug>.jpg (ou .png). Sem foto: inicial do jogador.
export function PlayerPhoto({ nome, size = 40 }) {
  const [ext, setExt] = useState("jpg");
  useEffect(() => { setExt("jpg"); }, [nome]);

  const base = {
    width: size, height: size, borderRadius: "50%", flexShrink: 0,
    background: "var(--dark-4)", border: "1px solid var(--border-md)",
  };
  if (ext === "none") {
    return (
      <div
        style={{
          ...base, display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: Math.round(size * 0.4), fontWeight: 700, color: "var(--text-2)",
        }}
      >
        {nome === "Gol contra" ? "⚽" : initials(nome)}
      </div>
    );
  }
  return (
    <img
      src={fotoJogador(nome, ext)}
      alt={nome}
      loading="lazy"
      style={{ ...base, objectFit: "cover", objectPosition: "center top" }}
      onError={() => setExt(ext === "jpg" ? "png" : "none")}
    />
  );
}

// ── ScorersList ───────────────────────────────────────────────
// Lista compacta de artilheiros com foto ("Pedro ×2" quando repete).
export function ScorersList({ nomes, size = 20 }) {
  if (!nomes?.length) return null;
  const contagem = nomes.reduce((acc, n) => acc.set(n, (acc.get(n) ?? 0) + 1), new Map());
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
      {[...contagem].map(([nome, qtd]) => (
        <span
          key={nome}
          style={{
            display: "inline-flex", alignItems: "center", gap: 5,
            padding: "2px 8px 2px 3px", borderRadius: 100,
            background: "rgba(255,255,255,0.06)", fontSize: 11.5, color: "var(--text-2)",
          }}
        >
          <PlayerPhoto nome={nome} size={size} />
          {nome}{qtd > 1 ? ` ×${qtd}` : ""}
        </span>
      ))}
    </div>
  );
}

// ── ScorersPicker ─────────────────────────────────────────────
// Um seletor por gol do Flamengo; ao tocar abre a grade de jogadores com foto.
export function ScorersPicker({ count, value, onChange, options, label, hint }) {
  const [open, setOpen] = useState(null);
  if (!count || !options?.length) return null;
  const slots = Array.from({ length: count }, (_, i) => value?.[i] ?? "");
  const set = (i, v) => {
    const next = [...slots];
    next[i] = v;
    onChange(next);
    setOpen(null);
  };

  return (
    <div className="field" style={{ marginTop: 14 }}>
      <label className="field-label">
        {label}{" "}
        <span style={{ color: "var(--gold)", fontWeight: 500 }}>⚽ +1 ponto extra</span>
      </label>
      <div style={{ display: "grid", gap: 8 }}>
        {slots.map((v, i) => (
          <div key={i}>
            <button
              type="button"
              onClick={() => setOpen(open === i ? null : i)}
              style={{
                width: "100%", display: "flex", alignItems: "center", gap: 10,
                padding: "8px 12px", cursor: "pointer", textAlign: "left",
                background: "var(--dark-3)", color: v ? "var(--text)" : "var(--text-3)",
                border: `1px solid ${open === i ? "var(--red-light)" : "var(--border-md)"}`,
                borderRadius: "var(--radius-sm)", fontFamily: "inherit", fontSize: 14,
              }}
            >
              {v ? <PlayerPhoto nome={v} size={34} /> : (
                <span style={{ width: 34, height: 34, borderRadius: "50%", flexShrink: 0,
                  border: "1px dashed var(--border-md)", display: "flex",
                  alignItems: "center", justifyContent: "center" }}>⚽</span>
              )}
              <span style={{ flex: 1 }}>{v || `Gol ${i + 1} — toque para escolher`}</span>
              {v && (
                <span
                  role="button"
                  onClick={(e) => { e.stopPropagation(); set(i, ""); }}
                  style={{ fontSize: 12, color: "var(--text-3)" }}
                >
                  limpar
                </span>
              )}
            </button>

            {open === i && (
              <div
                style={{
                  marginTop: 8, padding: 8, maxHeight: 280, overflowY: "auto",
                  display: "grid", gap: 8,
                  gridTemplateColumns: "repeat(auto-fill, minmax(88px, 1fr))",
                  background: "var(--dark-2)", border: "1px solid var(--border)",
                  borderRadius: "var(--radius-sm)",
                }}
              >
                {options.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => set(i, n)}
                    style={{
                      display: "flex", flexDirection: "column", alignItems: "center", gap: 6,
                      padding: "8px 4px", cursor: "pointer", fontFamily: "inherit",
                      background: n === v ? "rgba(240,180,41,0.14)" : "var(--dark-3)",
                      color: "var(--text)", fontSize: 11.5, lineHeight: 1.2, textAlign: "center",
                      border: `1px solid ${n === v ? "var(--gold)" : "var(--border)"}`,
                      borderRadius: "var(--radius-sm)",
                    }}
                  >
                    <PlayerPhoto nome={n} size={52} />
                    {n}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      {hint && (
        <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 6 }}>{hint}</div>
      )}
    </div>
  );
}

// ── EmptyState ────────────────────────────────────────────────
export function EmptyState({ icon: Icon, message }) {
  return (
    <div className="empty-state">
      {Icon && <Icon size={40} />}
      <p>{message}</p>
    </div>
  );
}

// ── CountUp ───────────────────────────────────────────────────
// Anima um número subindo de 0 até `value` quando ele aparece/muda.
export function CountUp({ value, duration = 700 }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const target = Number(value) || 0;
    let raf;
    const start = performance.now();
    const animate = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      setDisplay(Math.round(target * eased));
      if (progress < 1) raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return display;
}