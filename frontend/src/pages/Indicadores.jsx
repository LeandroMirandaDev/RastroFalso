import { useState } from "react";
import { api } from "../api";
import { Carregando, Erro, Vazio } from "../components/Estado";
import { SeloGravidade } from "../components/Selo";
import { useDados } from "../components/useDados";
import { TIPOS_IOC, formatarData, formatarTelefone } from "../rotulos";

export default function Indicadores() {
  const [tipo, setTipo] = useState("");
  const [copiado, setCopiado] = useState(null);
  const { dados, erro, carregando, recarregar } = useDados(() => api.indicadores(tipo), [tipo]);

  async function copiar(valor) {
    try {
      await navigator.clipboard.writeText(valor);
      setCopiado(valor);
      setTimeout(() => setCopiado(null), 2000);
    } catch {
      setCopiado(null);
    }
  }

  return (
    <>
      <div className="titulo-com-acao">
        <div>
          <h1 className="titulo-pagina">Indicadores</h1>
          <p className="subtitulo">Domínios, links e telefones extraídos das denúncias, prontos para a watchlist do SIEM.</p>
        </div>
        <a className="botao botao--primario" href={api.urlExportar} download>
          <i className="fa-solid fa-file-csv" aria-hidden="true" /> Exportar CSV
        </a>
      </div>

      <div className="filtros" role="group" aria-label="Filtrar por tipo">
        {[["", "Todos", "fa-solid fa-layer-group"], ...Object.entries(TIPOS_IOC).map(([k, v]) => [k, v.texto, v.icone])].map(([k, texto, icone]) => (
          <button key={k || "todos"} type="button" className="botao botao--chip" aria-pressed={tipo === k} onClick={() => setTipo(k)}>
            <i className={icone} aria-hidden="true" /> {texto}
          </button>
        ))}
      </div>

      <p className="so-leitor" aria-live="polite">{copiado ? `${copiado} copiado` : ""}</p>

      {carregando && !dados && <Carregando />}
      {erro && <Erro mensagem={erro} aoTentar={recarregar} />}
      {dados && dados.length === 0 && (
        <Vazio icone="fa-solid fa-fingerprint" titulo="Nenhum indicador desse tipo">
          <p>Indicadores são extraídos automaticamente de cada mensagem analisada.</p>
        </Vazio>
      )}
      {dados && dados.length > 0 && (
        <div className="painel vidro tabela-rolagem">
          <table className="tabela">
            <caption className="so-leitor">Indicadores de comprometimento</caption>
            <thead>
              <tr>
                <th scope="col">Tipo</th>
                <th scope="col">Valor</th>
                <th scope="col" className="num">Ocorrências</th>
                <th scope="col">Gravidade</th>
                <th scope="col">Última vez</th>
                <th scope="col"><span className="so-leitor">Copiar</span></th>
              </tr>
            </thead>
            <tbody>
              {dados.map((i) => (
                <tr key={i.tipo + i.valor} className={`linha--${i.gravidade}`}>
                  <td className="nao-quebra"><i className={TIPOS_IOC[i.tipo].icone} aria-hidden="true" /> {TIPOS_IOC[i.tipo].texto}</td>
                  <td><code>{i.tipo === "telefone" ? formatarTelefone(i.valor) : i.valor}</code></td>
                  <td className="num">{i.ocorrencias}</td>
                  <td><SeloGravidade gravidade={i.gravidade} /></td>
                  <td className="nao-quebra">{formatarData(i.ultima_vez)}</td>
                  <td>
                    <button type="button" className="botao botao--icone" onClick={() => copiar(i.valor)} aria-label={`Copiar ${i.valor}`}>
                      <i className={copiado === i.valor ? "fa-solid fa-check" : "fa-regular fa-copy"} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
