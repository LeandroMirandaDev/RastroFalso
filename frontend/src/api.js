async function pedir(caminho, opcoes = {}) {
  const resposta = await fetch(`/api${caminho}`, {
    headers: { "Content-Type": "application/json" },
    ...opcoes,
  });
  if (!resposta.ok) {
    let detalhe = `Erro ${resposta.status}`;
    try {
      const corpo = await resposta.json();
      if (typeof corpo.detail === "string") detalhe = corpo.detail;
      else if (Array.isArray(corpo.detail)) detalhe = corpo.detail.map((d) => d.msg).join("; ");
    } catch {
      /* resposta sem JSON */
    }
    throw new Error(detalhe);
  }
  return resposta.json();
}

export const api = {
  saude: () => pedir("/saude"),
  analisar: (mensagem, canal) =>
    pedir("/analisar", { method: "POST", body: JSON.stringify({ mensagem, canal }) }),
  denuncias: (veredito) => pedir(`/denuncias${veredito ? `?veredito=${veredito}` : ""}`),
  denuncia: (id) => pedir(`/denuncias/${id}`),
  estatisticas: () => pedir("/estatisticas"),
  campanhas: () => pedir("/campanhas"),
  indicadores: (tipo) => pedir(`/indicadores${tipo ? `?tipo=${tipo}` : ""}`),
  urlExportar: "/api/indicadores/exportar",
};
