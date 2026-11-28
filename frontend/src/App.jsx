import { useEffect, useRef, useState } from "react";
import Navegacao, { PAGINAS } from "./components/Navegacao";
import Analisar from "./pages/Analisar";
import Campanhas from "./pages/Campanhas";
import Denuncias from "./pages/Denuncias";
import Indicadores from "./pages/Indicadores";
import Painel from "./pages/Painel";

const IDS = PAGINAS.map((p) => p.id);

function paginaDoHash() {
  const id = window.location.hash.slice(1);
  return IDS.includes(id) ? id : "painel";
}

function temaInicial() {
  try {
    const salvo = localStorage.getItem("rastro-tema");
    if (salvo === "dark" || salvo === "light") return salvo;
  } catch {
    /* armazenamento indisponível */
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export default function App() {
  const [pagina, setPagina] = useState(paginaDoHash);
  const [tema, setTema] = useState(temaInicial);
  const principal = useRef(null);
  const primeiraVez = useRef(true);

  useEffect(() => {
    const aoMudar = () => setPagina(paginaDoHash());
    window.addEventListener("hashchange", aoMudar);
    return () => window.removeEventListener("hashchange", aoMudar);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = tema;
    try { localStorage.setItem("rastro-tema", tema); } catch { /* ignora */ }
  }, [tema]);

  useEffect(() => {
    const titulo = PAGINAS.find((p) => p.id === pagina)?.texto;
    document.title = `${titulo} · Rastro Falso`;
    if (primeiraVez.current) { primeiraVez.current = false; return; }
    principal.current?.focus(); // leva o foco ao conteúdo novo para quem usa teclado ou leitor de tela
  }, [pagina]);

  const conteudo = {
    painel: <Painel tema={tema} />,
    analisar: <Analisar />,
    denuncias: <Denuncias />,
    campanhas: <Campanhas />,
    indicadores: <Indicadores />,
  }[pagina];

  return (
    <div className="app">
      <a
        className="pular"
        href="#conteudo"
        onClick={(e) => { e.preventDefault(); principal.current?.focus(); }}
      >
        Pular para o conteúdo
      </a>
      <Navegacao atual={pagina} tema={tema} aoTrocarTema={() => setTema(tema === "dark" ? "light" : "dark")} />
      <main id="conteudo" ref={principal} tabIndex={-1} className="principal">
        {conteudo}
      </main>
    </div>
  );
}
