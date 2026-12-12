export const initials = (nome = "") =>
  nome.split(" ").slice(0, 2).map((n) => n[0]).join("").toUpperCase();

export const fmtDate = (d) => {
  if (!d) return "—";
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}`;
};

export const fmtTime = (t) => (t ? t.slice(0, 5) : "");

// "SÁB", "DOM"… a partir de "YYYY-MM-DD"
export const fmtWeekday = (d) => {
  if (!d) return "";
  const [y, m, day] = d.split("-").map(Number);
  return new Date(y, m - 1, day)
    .toLocaleDateString("pt-BR", { weekday: "short" })
    .replace(".", "")
    .toUpperCase();
};

// Data + horário da partida como objeto Date (horário local). null se inválido.
export const kickoffDate = (p) => {
  if (!p?.data) return null;
  const t = new Date(`${p.data}T${(p.horario || "00:00").slice(0, 8)}`);
  return Number.isNaN(t.getTime()) ? null : t;
};

export const isFla = (nome = "") => /flamengo/i.test(nome) || /^fla$/i.test(nome.trim());

// Sigla do escudo (monograma): "FLA", "VAS", "RBB"…
export const crestCode = (nome = "") => {
  if (isFla(nome)) return "FLA";
  const words = nome.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.slice(0, 3).map((w) => w[0]).join("").toUpperCase();
};

export const STATUS_META = {
  AGENDADA:  { cls: "badge-agendada",  label: "Agendada"  },
  ATIVA:     { cls: "badge-ativa",     label: "Ao vivo"   },
  ENCERRADA: { cls: "badge-encerrada", label: "Encerrada" },
  CANCELADA: { cls: "badge-cancelada", label: "Cancelada" },
};

// Gols do Flamengo num placar (home/away) conforme o mando da partida.
export const flaGols = (partida, home, away) =>
  isFla(partida?.timeCasa) ? home : away;

// Valida os artilheiros escolhidos (um por gol do Flamengo).
// Nenhum preenchido -> ok (sem palpite de artilheiro). Parcial -> invalido.
export const prepararArtilheiros = (slots, count) => {
  const lista = Array.from({ length: count }, (_, i) => slots?.[i] ?? "");
  const preenchidos = lista.filter(Boolean).length;
  if (preenchidos === 0) return { ok: true, lista: [] };
  if (preenchidos < count) return { ok: false, lista: [] };
  return { ok: true, lista };
};

// "Saúl Ñíguez" -> "saul-niguez"
export const slugJogador = (nome = "") =>
  nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

// Foto fica em public/jogadores/<slug>.<ext>
export const fotoJogador = (nome, ext = "jpg") => `/jogadores/${slugJogador(nome)}.${ext}`;