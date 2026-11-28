import { useRef, useState } from "react";
import { api } from "../api";
import BarraRisco from "../components/BarraRisco";
import Carimbo from "../components/Carimbo";
import { SeloGravidade } from "../components/Selo";
import { CANAIS, TIPOS_IOC, formatarTelefone } from "../rotulos";

const EXEMPLOS = [
  "CORREIOS: sua encomenda foi retida. Pague a taxa de R$ 12,90 hoje em https://correios-liberacao-exemplo.top/rastreio ou ela será devolvida.",
  "Seu pedido foi postado. Acompanhe em https://rastreamento.correios.com.br/app/index.php",
  "Encomenda bloqueada. Envie o comprovante do Pix para (11) 98765-4321 para liberar.",
];

function Reputacao({ rep }) {
  if (!rep || rep.consultado === false) return <span className="texto-suave">Não consultado (modo offline)</span>;
  const partes = [];
  if (rep.virustotal?.maliciosos !== undefined) partes.push(`VirusTotal: ${rep.virustotal.maliciosos} detecções`);
  if (rep.urlhaus) partes.push(rep.urlhaus.listado ? "URLhaus: listado" : "URLhaus: não listado");
  if (typeof rep.idade_dias === "number") partes.push(`registrado há ${rep.idade_dias} dias`);
  return <span>{partes.join(" · ") || "Sem dados"}</span>;
}

export default function Analisar() {
  const [mensagem, setMensagem] = useState("");
  const [canal, setCanal] = useState("painel");
  const [resultado, setResultado] = useState(null);
  const [erro, setErro] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const resultadoRef = useRef(null);

  async function enviar(e) {
    e.preventDefault();
    if (mensagem.trim().length < 5) {
      setErro("Cole a mensagem completa, com pelo menos 5 caracteres.");
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      const r = await api.analisar(mensagem.trim(), canal);
      setResultado(r);
      requestAnimationFrame(() => resultadoRef.current?.focus());
    } catch (err) {
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  }

  const positivos = resultado?.sinais.filter((s) => s.peso > 0) ?? [];
  const atenuantes = resultado?.sinais.filter((s) => s.peso < 0) ?? [];
  const doModelo = resultado?.sinais.filter((s) => s.id === "llm") ?? [];

  return (
    <>
      <h1 className="titulo-pagina">Analisar mensagem</h1>
      <p className="subtitulo">Cole o SMS, email ou mensagem recebida. Os links são verificados por API, sem serem abertos.</p>

      <form className="painel vidro formulario" onSubmit={enviar} noValidate>
        <label htmlFor="mensagem">Mensagem suspeita</label>
        <textarea
          id="mensagem"
          rows={5}
          value={mensagem}
          onChange={(e) => setMensagem(e.target.value)}
          aria-describedby={erro ? "erro-envio dica-mensagem" : "dica-mensagem"}
          aria-invalid={erro && mensagem.trim().length < 5 ? "true" : undefined}
          placeholder="Ex.: Sua encomenda está retida. Pague a taxa em..."
        />
        <p id="dica-mensagem" className="dica">Links desarmados (hxxp, [.]) também são reconhecidos.</p>

        <div className="exemplos" role="group" aria-label="Exemplos para testar">
          <span className="texto-suave">Testar com:</span>
          {["Golpe com link", "Mensagem oficial", "Golpe por telefone"].map((nome, i) => (
            <button key={nome} type="button" className="botao botao--chip" onClick={() => setMensagem(EXEMPLOS[i])}>
              {nome}
            </button>
          ))}
        </div>

        <div className="formulario__linha">
          <div className="campo">
            <label htmlFor="canal">Canal de origem</label>
            <select id="canal" value={canal} onChange={(e) => setCanal(e.target.value)}>
              {Object.entries(CANAIS).map(([k, v]) => <option key={k} value={k}>{v.texto}</option>)}
            </select>
          </div>
          <button type="submit" className="botao botao--primario" disabled={enviando} aria-busy={enviando}>
            <i className={enviando ? "fa-solid fa-circle-notch fa-spin" : "fa-solid fa-shield-halved"} aria-hidden="true" />
            {enviando ? "Analisando…" : "Analisar"}
          </button>
        </div>
        {erro && <p id="erro-envio" className="erro-campo" role="alert"><i className="fa-solid fa-circle-exclamation" aria-hidden="true" /> {erro}</p>}
      </form>

      <div aria-live="polite">
        {resultado && (
          <section className="resultado" aria-labelledby="titulo-resultado" tabIndex={-1} ref={resultadoRef}>
            <h2 id="titulo-resultado" className="so-leitor">Resultado da análise</h2>

            <article className={`painel vidro cidadao cidadao--${resultado.veredito}`} aria-labelledby="titulo-cidadao">
              <Carimbo veredito={resultado.veredito} />
              <div>
                <h3 id="titulo-cidadao"><i className="fa-solid fa-user" aria-hidden="true" /> Para quem recebeu</h3>
                <p className="cidadao__texto">{resultado.resposta_cidadao}</p>
                <BarraRisco valor={resultado.pontuacao} />
              </div>
            </article>

            <article className="painel vidro analista" aria-labelledby="titulo-analista">
              <header className="analista__topo">
                <h3 id="titulo-analista"><i className="fa-solid fa-user-shield" aria-hidden="true" /> Para o analista de SOC</h3>
                <div className="analista__selos">
                  <SeloGravidade gravidade={resultado.gravidade} />
                  {resultado.alertar_analista && (
                    <span className="selo selo--alerta"><i className="fa-solid fa-bell" aria-hidden="true" /> Alerta enviado</span>
                  )}
                </div>
              </header>
              <p>{resultado.resumo_analista}</p>
              <p className="texto-suave">
                Denúncia nº {resultado.id} · Motor: {resultado.motor === "claude" ? "Claude + regras" : "regras locais"}
                {resultado.campanha && <> · Campanha: <strong>{resultado.campanha.rotulo}</strong></>}
              </p>

              <h4>Sinais encontrados ({positivos.length})</h4>
              {positivos.length === 0 ? <p className="texto-suave">Nenhum sinal de golpe.</p> : (
                <ul className="sinais">
                  {positivos.map((s) => (
                    <li key={s.id} className="sinal">
                      <span className="sinal__peso" aria-label={`peso ${s.peso}`}>+{s.peso}</span>
                      <div>
                        <strong>{s.titulo}</strong>
                        <p>{s.descricao}</p>
                        {s.evidencias.length > 0 && <p className="sinal__evidencia">Encontrado: {s.evidencias.join(", ")}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {atenuantes.map((s) => (
                <p key={s.id} className="atenuante"><i className="fa-solid fa-circle-check" aria-hidden="true" /> {s.titulo}: {s.descricao}</p>
              ))}
              {doModelo.length > 0 && (
                <>
                  <h4>Apontados pelo modelo</h4>
                  <ul className="lista-simples">{doModelo.map((s) => <li key={s.titulo}>{s.titulo}</li>)}</ul>
                </>
              )}

              <h4>Indicadores de comprometimento ({resultado.indicadores.length})</h4>
              {resultado.indicadores.length === 0 ? <p className="texto-suave">Nenhum indicador extraído.</p> : (
                <ul className="iocs">
                  {resultado.indicadores.map((i) => (
                    <li key={i.tipo + i.valor}>
                      <span className="ioc__tipo"><i className={TIPOS_IOC[i.tipo].icone} aria-hidden="true" /> {TIPOS_IOC[i.tipo].texto}</span>
                      <code>{i.tipo === "telefone" ? formatarTelefone(i.valor) : i.valor}</code>
                      {i.tipo === "dominio" && <span className="ioc__rep"><Reputacao rep={i.reputacao} /></span>}
                    </li>
                  ))}
                </ul>
              )}

              {resultado.fontes.length > 0 && (
                <>
                  <h4>Base de conhecimento consultada</h4>
                  <ul className="lista-simples">
                    {resultado.fontes.map((f) => <li key={f.titulo}><i className="fa-solid fa-book" aria-hidden="true" /> {f.titulo}</li>)}
                  </ul>
                </>
              )}
            </article>
          </section>
        )}
      </div>
    </>
  );
}
