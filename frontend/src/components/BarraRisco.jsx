export default function BarraRisco({ valor }) {
  const faixa = valor >= 60 ? "golpe" : valor >= 30 ? "suspeito" : "limpo";
  const texto = valor >= 60 ? "risco alto" : valor >= 30 ? "risco moderado" : "risco baixo";
  return (
    <div className="barra-risco">
      <div className="barra-risco__topo">
        <span id="rotulo-risco">Risco</span>
        <strong>{valor} de 100 · {texto}</strong>
      </div>
      <div
        className="barra-risco__trilho"
        role="meter"
        aria-labelledby="rotulo-risco"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={valor}
        aria-valuetext={`${valor} de 100, ${texto}`}
      >
        <div className={`barra-risco__preenchimento barra-risco__preenchimento--${faixa}`} style={{ width: `${valor}%` }} />
        <span className="barra-risco__marca" style={{ left: "30%" }} aria-hidden="true" />
        <span className="barra-risco__marca" style={{ left: "60%" }} aria-hidden="true" />
      </div>
    </div>
  );
}
