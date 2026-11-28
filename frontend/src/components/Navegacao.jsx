const PAGINAS = [
  { id: "painel", texto: "Painel", icone: "fa-solid fa-chart-line" },
  { id: "analisar", texto: "Analisar mensagem", icone: "fa-solid fa-magnifying-glass" },
  { id: "denuncias", texto: "Denúncias", icone: "fa-solid fa-inbox" },
  { id: "campanhas", texto: "Campanhas", icone: "fa-solid fa-diagram-project" },
  { id: "indicadores", texto: "Indicadores", icone: "fa-solid fa-fingerprint" },
];

export { PAGINAS };

export default function Navegacao({ atual, tema, aoTrocarTema }) {
  return (
    <header className="lateral">
      <a className="marca" href="#painel" aria-label="Rastro Falso, ir para o painel">
        <span className="marca__icone" aria-hidden="true">
          <i className="fa-solid fa-box-open" />
        </span>
        <span className="marca__nome">Rastro<br />Falso</span>
      </a>

      <nav aria-label="Seções">
        <ul className="lateral__lista">
          {PAGINAS.map((p) => (
            <li key={p.id}>
              <a href={`#${p.id}`} className="lateral__link" aria-current={atual === p.id ? "page" : undefined}>
                <i className={p.icone} aria-hidden="true" />
                <span>{p.texto}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <button
        type="button"
        className="botao-tema"
        onClick={aoTrocarTema}
        aria-label={tema === "dark" ? "Mudar para tema claro" : "Mudar para tema escuro"}
      >
        <i className={tema === "dark" ? "fa-solid fa-sun" : "fa-solid fa-moon"} aria-hidden="true" />
        <span>{tema === "dark" ? "Tema claro" : "Tema escuro"}</span>
      </button>
    </header>
  );
}
