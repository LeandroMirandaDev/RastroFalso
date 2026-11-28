export function Carregando({ texto = "Carregando" }) {
  return (
    <div className="estado" role="status">
      <i className="fa-solid fa-circle-notch fa-spin" aria-hidden="true" />
      <span>{texto}…</span>
    </div>
  );
}

export function Erro({ mensagem, aoTentar }) {
  return (
    <div className="estado estado--erro" role="alert">
      <i className="fa-solid fa-plug-circle-xmark" aria-hidden="true" />
      <div>
        <p><strong>Não foi possível falar com a API.</strong></p>
        <p>{mensagem}. Confira se o backend está rodando em localhost:8000.</p>
        {aoTentar && (
          <button type="button" className="botao botao--secundario" onClick={aoTentar}>
            <i className="fa-solid fa-rotate-right" aria-hidden="true" /> Tentar de novo
          </button>
        )}
      </div>
    </div>
  );
}

export function Vazio({ icone, titulo, children }) {
  return (
    <div className="estado">
      <i className={icone} aria-hidden="true" />
      <div>
        <p><strong>{titulo}</strong></p>
        {children}
      </div>
    </div>
  );
}
