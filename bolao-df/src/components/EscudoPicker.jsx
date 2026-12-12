import { useEffect, useRef, useState } from "react";

// Busca de escudos no TheSportsDB (API gratuita, chamada direto do navegador).
// Assim não é preciso cadastrar o escudo de cada time do Brasileirão/Libertadores.
const SEARCH_URL = "https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=";

const normalizar = (s = "") =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/**
 * Props:
 *  - nome:      nome do adversário digitado
 *  - value:     URL do escudo escolhido ("" = nenhum)
 *  - onChange:  (url) => void
 *  - historico: partidas já cadastradas (reaproveita o escudo de um adversário repetido)
 */
export default function EscudoPicker({ nome, value, onChange, historico = [] }) {
  const [candidatos, setCandidatos] = useState([]);
  const [buscando, setBuscando]     = useState(false);
  const [erro, setErro]             = useState(false);
  const [manual, setManual]         = useState("");
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const termo = nome.trim();
    setCandidatos([]);
    setErro(false);

    // 1) Adversário que já jogou antes: reaproveita o escudo salvo.
    const anterior = historico.find(
      (p) => p.escudoAdversario && normalizar(p.timeCasa === "Flamengo" ? p.timeFora : p.timeCasa) === normalizar(termo)
    );
    onChangeRef.current(anterior ? anterior.escudoAdversario : "");
    if (anterior || termo.length < 3) { setBuscando(false); return; }

    // 2) Senão, busca na API (com debounce).
    const ctrl = new AbortController();
    setBuscando(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(SEARCH_URL + encodeURIComponent(termo), { signal: ctrl.signal });
        const json = await res.json();
        const lista = (json.teams || [])
          .filter((x) => x.strBadge && (!x.strSport || x.strSport === "Soccer"))
          .slice(0, 6)
          .map((x) => ({ nome: x.strTeam, pais: x.strCountry, url: x.strBadge }));
        setCandidatos(lista);
        setBuscando(false);
      } catch (e) {
        if (e.name !== "AbortError") { setErro(true); setBuscando(false); }
      }
    }, 500);

    return () => { clearTimeout(t); ctrl.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nome]);

  const imgStyle = { width: 40, height: 40, objectFit: "contain" };

  return (
    <div className="field">
      <label className="field-label pp-field-label">Escudo do adversário (opcional)</label>

      {value ? (
        <div
          style={{
            display: "flex", alignItems: "center", gap: 12, padding: "8px 12px",
            background: "var(--dark-3)", border: "1px solid var(--gold)",
            borderRadius: "var(--radius-sm)",
          }}
        >
          <img src={value} alt="" referrerPolicy="no-referrer" style={{ ...imgStyle, width: 48, height: 48 }} />
          <span style={{ flex: 1, fontSize: 13, color: "var(--text-2)" }}>Escudo selecionado</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange("")}>
            Remover
          </button>
        </div>
      ) : (
        <>
          {buscando && <div style={{ fontSize: 12, color: "var(--text-3)" }}>Buscando escudos…</div>}
          {erro && (
            <div style={{ fontSize: 12, color: "var(--text-3)" }}>
              Não foi possível buscar escudos agora. Cole o link da imagem abaixo ou deixe em branco.
            </div>
          )}
          {!buscando && !erro && candidatos.length === 0 && nome.trim().length >= 3 && (
            <div style={{ fontSize: 12, color: "var(--text-3)" }}>
              Nenhum escudo encontrado. Cole o link da imagem abaixo ou deixe em branco.
            </div>
          )}
          {candidatos.length > 0 && (
            <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))" }}>
              {candidatos.map((c) => (
                <button
                  key={c.url}
                  type="button"
                  onClick={() => onChange(c.url)}
                  style={{
                    display: "flex", flexDirection: "column", alignItems: "center", gap: 6,
                    padding: "8px 4px", cursor: "pointer", fontFamily: "inherit",
                    background: "var(--dark-3)", color: "var(--text)", fontSize: 11.5,
                    lineHeight: 1.2, textAlign: "center",
                    border: "1px solid var(--border)", borderRadius: "var(--radius-sm)",
                  }}
                >
                  <img src={c.url} alt="" loading="lazy" referrerPolicy="no-referrer" style={imgStyle} />
                  {c.nome}
                  {c.pais && <span style={{ color: "var(--text-3)" }}>{c.pais}</span>}
                </button>
              ))}
            </div>
          )}
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <input
              className="input"
              placeholder="ou cole o link (https://…) de uma imagem"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={!/^https?:\/\//i.test(manual.trim())}
              onClick={() => { onChange(manual.trim()); setManual(""); }}
            >
              Usar
            </button>
          </div>
        </>
      )}
    </div>
  );
}