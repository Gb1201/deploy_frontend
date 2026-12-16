const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080/api";

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    // O backend devolve a mensagem em "mensagem"; as telas leem "message".
    return Promise.reject({ ...err, message: err.message ?? err.mensagem ?? "Erro inesperado." });
  }
  return res.status === 204 ? null : res.json();
}

export const api = {
  get:    (path)        => request(path),
  post:   (path, body)  => request(path, { method: "POST",  body: JSON.stringify(body) }),
  put:    (path, body)  => request(path, { method: "PUT",   body: JSON.stringify(body) }),
  patch:  (path, body)  => request(path, { method: "PATCH", body: body ? JSON.stringify(body) : undefined }),
  delete: (path)        => request(path, { method: "DELETE" }),
};

// ── Participantes ─────────────────────────────────────────────
export const participantesApi = {
  listar:        ()       => api.get("/participantes"),
  buscar:        (id)     => api.get(`/participantes/${id}`),
  classificacao: ()       => api.get("/participantes/classificacao"),
  cadastrar:     (body)   => api.post("/participantes", body),
  atualizar:     (id, b)  => api.put(`/participantes/${id}`, b),
  desativar:     (id)     => api.delete(`/participantes/${id}`),
};

// ── Partidas ──────────────────────────────────────────────────
export const partidasApi = {
  listar:       ()       => api.get("/partidas"),
  disponiveis:  ()       => api.get("/partidas/disponiveis"),
  buscar:       (id)     => api.get(`/partidas/${id}`),
  cadastrar:    (body)   => api.post("/partidas", body),
  atualizar:    (id, b)  => api.put(`/partidas/${id}`, b),
  ativar:       (id)     => api.patch(`/partidas/${id}/ativar`),
  cancelar:     ()       => api.patch("/partidas/cancelar-ativo"),
  resultado:    (id, b)  => api.patch(`/partidas/${id}/resultado`, b),
  corrigirResultado: (id, b) => api.put(`/partidas/${id}/resultado`, b),
};

// ── Jogadores (elenco do Flamengo + "Gol contra") ─────────────
export const jogadoresApi = {
  listar: () => api.get("/jogadores"),
};

// ── Palpites ──────────────────────────────────────────────────
export const palpitesApi = {
  registrar:        (body) => api.post("/palpites", body),
  atualizar:        (id, b) => api.put(`/palpites/${id}`, b),
  // { pontosExtra: 0 | 1 } = ajuste manual · { pontosExtra: null } = volta ao automático
  pontoExtra:       (id, b) => api.patch(`/palpites/${id}/ponto-extra`, b),
  porPartida:       (id)   => api.get(`/palpites/partida/${id}`),
  porParticipante:  (id)   => api.get(`/palpites/participante/${id}`),
};