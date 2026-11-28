// Toda informação de status usa ícone + texto + cor, nunca só a cor (WCAG 1.4.1).
export const VEREDITOS = {
  golpe: { texto: "Golpe", carimbo: "Golpe", icone: "fa-solid fa-skull-crossbones", classe: "golpe" },
  suspeito: { texto: "Suspeito", carimbo: "Suspeito", icone: "fa-solid fa-triangle-exclamation", classe: "suspeito" },
  sem_indicios: { texto: "Sem indícios", carimbo: "Sem indícios", icone: "fa-solid fa-circle-check", classe: "limpo" },
};

export const GRAVIDADES = {
  critica: { texto: "Crítica", icone: "fa-solid fa-fire", classe: "critica" },
  alta: { texto: "Alta", icone: "fa-solid fa-arrow-up", classe: "alta" },
  media: { texto: "Média", icone: "fa-solid fa-minus", classe: "media" },
  baixa: { texto: "Baixa", icone: "fa-solid fa-arrow-down", classe: "baixa" },
};

export const CANAIS = {
  telegram: { texto: "Telegram", icone: "fa-brands fa-telegram" },
  whatsapp: { texto: "WhatsApp", icone: "fa-brands fa-whatsapp" },
  sms: { texto: "SMS", icone: "fa-solid fa-comment-sms" },
  email: { texto: "Email", icone: "fa-solid fa-envelope" },
  painel: { texto: "Painel", icone: "fa-solid fa-desktop" },
  outro: { texto: "Outro", icone: "fa-solid fa-ellipsis" },
};

export const TIPOS_IOC = {
  dominio: { texto: "Domínio", icone: "fa-solid fa-globe" },
  url: { texto: "URL", icone: "fa-solid fa-link" },
  telefone: { texto: "Telefone", icone: "fa-solid fa-phone" },
  email: { texto: "Email", icone: "fa-solid fa-at" },
};

export function formatarData(iso) {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
  });
}

export function formatarTelefone(t) {
  const d = t.replace(/^55(?=\d{10,11}$)/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return t;
}
