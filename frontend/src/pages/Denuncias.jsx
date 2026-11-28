import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import BarraRisco from "../components/BarraRisco";
import Carimbo from "../components/Carimbo";
import { Carregando, Erro, Vazio } from "../components/Estado";
import { SeloGravidade, SeloVeredito } from "../components/Selo";
import { useDados } from "../components/useDados";
import { CANAIS, TIPOS_IOC, VEREDITOS, formatarData, formatarTelefone } from "../rotulos";

function Detalhe({ id, aoFechar }) {
  const dialogo = useRef(null);
  const [dados, setDados] = useState(null);

  useEffect(() => {
    dialogo.current?.showModal();
    api.denuncia(id).then(setDados).catch(() => setDados({ erro: true }));
  }, [id]);

  return (
    <dialog ref={dialogo} className="dialogo vidro" onClose={aoFechar} aria-labelledby="titulo-detalhe">
      <header className="dialogo__topo">
        <h2 id="titulo-detalhe">Denúncia nº {id}</h2>
        <button type="button" className="botao botao--icone" onClick={() => dialogo.current.close()} aria-label="Fechar detalhes">
          <i className="fa-solid fa-xmark" aria-hidden="true" />
        </button>
      </header>
      {!dados && <Carregando texto="Carregando denúncia" />}
      {dados?.erro && <p role="alert">Não foi possível carregar esta denúncia.</p>}
      {dados && !dados.erro && (
        <div className="dialogo__corpo">
          <div className="dialogo__veredito">
            <Carimbo veredito={dados.veredito} tamanho="pequeno" />
            <div>
              <SeloGravidade gravidade={dados.gravidade} />
              <BarraRisco valor={dados.pontuacao} />
            </div>
          </div>
          <h3>Mensagem recebida</h3>
          <blockquote className="mensagem-original">{dados.mensagem}</blockquote>
          <h3>Resumo para o SOC</h3>
          <p>{dados.resumo_analista}</p>
          <h3>Indicadores</h3>
          {dados.indicadores.length === 0 ? <p className="texto-suave">Nenhum.</p> : (
            <ul className="iocs">
              {dados.indicadores.map((i) => (
                <li key={i.tipo + i.valor}>
                  <span className="ioc__tipo"><i className={TIPOS_IOC[i.tipo].icone} aria-hidden="true" /> {TIPOS_IOC[i.tipo].texto}</span>
                  <code>{i.tipo === "telefone" ? formatarTelefone(i.valor) : i.valor}</code>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </dialog>
  );
}

export default function Denuncias() {
  const [filtro, setFiltro] = useState("");
  const [aberta, setAberta] = useState(null);
  const { dados, erro, carregando, recarregar } = useDados(() => api.denuncias(filtro), [filtro]);

  return (
    <>
      <h1 className="titulo-pagina">Denúncias</h1>
      <p className="subtitulo">Mensagens recebidas pelo bot e pelo painel, das mais recentes para as mais antigas.</p>

      <div className="filtros" role="group" aria-label="Filtrar por veredito">
        {[["", "Todas", "fa-solid fa-layer-group"], ...Object.entries(VEREDITOS).map(([k, v]) => [k, v.texto, v.icone])].map(([k, texto, icone]) => (
          <button key={k || "todas"} type="button" className="botao botao--chip" aria-pressed={filtro === k} onClick={() => setFiltro(k)}>
            <i className={icone} aria-hidden="true" /> {texto}
          </button>
        ))}
      </div>

      {carregando && !dados && <Carregando />}
      {erro && <Erro mensagem={erro} aoTentar={recarregar} />}
      {dados && dados.length === 0 && (
        <Vazio icone="fa-solid fa-filter-circle-xmark" titulo="Nenhuma denúncia com esse filtro">
          <p>Escolha outro veredito ou analise uma nova mensagem.</p>
        </Vazio>
      )}
      {dados && dados.length > 0 && (
        <div className="painel vidro tabela-rolagem">
          <table className="tabela">
            <caption className="so-leitor">Lista de denúncias</caption>
            <thead>
              <tr>
                <th scope="col">Quando</th>
                <th scope="col">Canal</th>
                <th scope="col">Mensagem</th>
                <th scope="col">Veredito</th>
                <th scope="col">Gravidade</th>
                <th scope="col"><span className="so-leitor">Ações</span></th>
              </tr>
            </thead>
            <tbody>
              {dados.map((d) => (
                <tr key={d.id} className={`linha--${d.gravidade}`}>
                  <td className="nao-quebra">{formatarData(d.criado_em)}</td>
                  <td className="nao-quebra"><i className={CANAIS[d.canal]?.icone} aria-hidden="true" /> {CANAIS[d.canal]?.texto}</td>
                  <td className="tabela__mensagem">{d.mensagem}</td>
                  <td><SeloVeredito veredito={d.veredito} /></td>
                  <td><SeloGravidade gravidade={d.gravidade} /></td>
                  <td>
                    <button type="button" className="botao botao--secundario botao--pequeno" onClick={() => setAberta(d.id)}>
                      Ver detalhes<span className="so-leitor"> da denúncia {d.id}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {aberta && <Detalhe id={aberta} aoFechar={() => setAberta(null)} />}
    </>
  );
}
