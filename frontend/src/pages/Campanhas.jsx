import { api } from "../api";
import { Carregando, Erro, Vazio } from "../components/Estado";
import { SeloGravidade } from "../components/Selo";
import { useDados } from "../components/useDados";
import { CANAIS, formatarData } from "../rotulos";

export default function Campanhas() {
  const { dados, erro, carregando, recarregar } = useDados(api.campanhas);
  const maior = dados?.[0]?.total || 1;

  return (
    <>
      <h1 className="titulo-pagina">Campanhas</h1>
      <p className="subtitulo">Mensagens que usam o mesmo domínio, link ou telefone são agrupadas como uma campanha.</p>

      {carregando && !dados && <Carregando />}
      {erro && <Erro mensagem={erro} aoTentar={recarregar} />}
      {dados && dados.length === 0 && (
        <Vazio icone="fa-solid fa-diagram-project" titulo="Nenhuma campanha identificada">
          <p>Campanhas aparecem quando mensagens suspeitas compartilham indicadores.</p>
        </Vazio>
      )}
      {dados && dados.length > 0 && (
        <ol className="campanhas">
          {dados.map((c) => (
            <li key={c.id} className={`painel vidro campanha campanha--${c.gravidade_max}`}>
              <div className="campanha__topo">
                <h2><code>{c.rotulo}</code></h2>
                <SeloGravidade gravidade={c.gravidade_max} />
              </div>
              <div className="campanha__volume">
                <strong>{c.total}</strong> <span>{c.total === 1 ? "denúncia" : "denúncias"}</span>
                <div className="campanha__barra" aria-hidden="true"><span style={{ width: `${(c.total / maior) * 100}%` }} /></div>
              </div>
              <p className="texto-suave">
                Primeira vez em {formatarData(c.primeira_vez)}, última em {formatarData(c.ultima_vez)}
              </p>
              <p className="campanha__canais">
                {c.canais.map((k) => (
                  <span key={k}><i className={CANAIS[k]?.icone} aria-hidden="true" /> {CANAIS[k]?.texto ?? k}</span>
                ))}
              </p>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
