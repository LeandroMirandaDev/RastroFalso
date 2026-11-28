import { useEffect, useState } from "react";

const VARS = ["--texto", "--texto-suave", "--linha", "--golpe", "--suspeito", "--limpo", "--info", "--marca",
  "--critica", "--alta", "--media", "--baixa"];

function ler() {
  const estilo = getComputedStyle(document.documentElement);
  return Object.fromEntries(VARS.map((v) => [v.slice(2), estilo.getPropertyValue(v).trim()]));
}

// Lê as cores do CSS para os gráficos acompanharem o tema claro/escuro.
export function useTemaGrafico(tema) {
  const [cores, setCores] = useState(ler);
  useEffect(() => {
    const id = requestAnimationFrame(() => setCores(ler()));
    return () => cancelAnimationFrame(id);
  }, [tema]);
  return cores;
}
