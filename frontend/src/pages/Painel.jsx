import {
  ArcElement, BarElement, CategoryScale, Chart as ChartJS, Filler, Legend, LinearScale,
  LineElement, PointElement, Tooltip,
} from "chart.js";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import { api } from "../api";
import { Carregando, Erro, Vazio } from "../components/Estado";
import { useDados } from "../components/useDados";
import { useTemaGrafico } from "../components/useTemaGrafico";
import { CANAIS, GRAVIDADES, VEREDITOS } from "../rotulos";

ChartJS.register(ArcElement, BarElement, CategoryScale, Filler, Legend, LinearScale, LineElement, PointElement, Tooltip);

// Quebra rótulos longos em linhas curtas para não serem cortados no eixo.
function quebrarRotulo(texto, limite = 16) {
  const linhas = [];
  let atual = "";
  for (const palavra of texto.split(" ")) {
    if ((atual + " " + palavra).trim().length > limite && atual) {
      linhas.push(atual);
      atual = palavra;
    } else {
      atual = (atual + " " + palavra).trim();
    }
  }
  if (atual) linhas.push(atual);
  return linhas;
}

function TabelaOculta({ titulo, colunas, linhas }) {
  return (
    <table className="so-leitor">
      <caption>{titulo}</caption>
      <thead><tr>{colunas.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
      <tbody>{linhas.map((l, i) => <tr key={i}>{l.map((v, j) => <td key={j}>{v}</td>)}</tr>)}</tbody>
    </table>
  );
}

function Grafico({ titulo, descricao, children, tabela, className = "" }) {
  return (
    <figure className={`painel vidro grafico ${className}`}>
      <figcaption>
        <h2>{titulo}</h2>
        <p>{descricao}</p>
      </figcaption>
      <div className="grafico__area" role="img" aria-label={`${titulo}. ${descricao}. Os dados estão na tabela a seguir.`}>
        {children}
      </div>
      {tabela}
    </figure>
  );
}

export default function Painel({ tema }) {
  const { dados, erro, carregando, recarregar } = useDados(api.estatisticas);
  const c = useTemaGrafico(tema);

  if (carregando && !dados) return <Carregando texto="Carregando painel" />;
  if (erro) return <Erro mensagem={erro} aoTentar={recarregar} />;
  if (!dados.total) {
    return (
      <Vazio icone="fa-solid fa-inbox" titulo="Nenhuma denúncia ainda">
        <p>Analise uma mensagem ou rode <code>python seed.py</code> no backend para carregar exemplos.</p>
      </Vazio>
    );
  }

  const base = {
    responsive: true,
    maintainAspectRatio: false,
    animation: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? false : { duration: 500 },
    plugins: {
      legend: { labels: { color: c["texto"], font: { family: "Atkinson Hyperlegible", size: 13 }, usePointStyle: true } },
      tooltip: { titleFont: { family: "Atkinson Hyperlegible" }, bodyFont: { family: "Atkinson Hyperlegible" } },
    },
  };
  const eixos = {
    x: { ticks: { color: c["texto-suave"] }, grid: { color: c["linha"] } },
    y: { ticks: { color: c["texto-suave"], precision: 0 }, grid: { color: c["linha"] }, beginAtZero: true },
  };

  const dias = dados.diario.dias.map((d) => d.slice(8, 10) + "/" + d.slice(5, 7));
  const serieCor = { golpe: c["golpe"], suspeito: c["suspeito"], sem_indicios: c["limpo"] };
  const linhaDados = {
    labels: dias,
    datasets: Object.entries(dados.diario.series).map(([v, valores]) => ({
      label: VEREDITOS[v].texto,
      data: valores,
      borderColor: serieCor[v],
      backgroundColor: serieCor[v] + "22",
      pointStyle: v === "golpe" ? "triangle" : v === "suspeito" ? "rectRot" : "circle",
      pointRadius: 4,
      borderWidth: 2,
      tension: 0.3,
      cubicInterpolationMode: "monotone",
      fill: v === "golpe",
    })),
  };

  const ordemGrav = ["critica", "alta", "media", "baixa"];
  const gravDados = {
    labels: ordemGrav.map((g) => GRAVIDADES[g].texto),
    datasets: [{
      data: ordemGrav.map((g) => dados.por_gravidade[g] || 0),
      backgroundColor: ordemGrav.map((g) => c[g]),
      borderColor: "transparent",
      borderWidth: 0,
    }],
  };

  const sinaisDados = {
    labels: dados.sinais_frequentes.map((s) => s.titulo),
    datasets: [{ label: "Denúncias", data: dados.sinais_frequentes.map((s) => s.total), backgroundColor: c["info"], borderRadius: 6 }],
  };

  const canais = Object.entries(dados.por_canal);
  const canalDados = {
    labels: canais.map(([k]) => CANAIS[k]?.texto ?? k),
    datasets: [{ label: "Denúncias", data: canais.map(([, n]) => n), backgroundColor: c["marca"], borderRadius: 6 }],
  };

  const golpes = dados.por_veredito.golpe || 0;
  const criticas = dados.por_gravidade.critica || 0;

  return (
    <>
      <section className="destaque" aria-labelledby="titulo-painel">
        <h1 id="titulo-painel">
          <span className="destaque__numero">{golpes}</span>
          <span className="destaque__texto">golpes de falso rastreamento identificados em {dados.total} mensagens denunciadas</span>
        </h1>
        <dl className="indicadores-rapidos">
          <div className="rapido rapido--critica">
            <dt><i className="fa-solid fa-fire" aria-hidden="true" /> Gravidade crítica</dt>
            <dd>{criticas}</dd>
          </div>
          <div className="rapido">
            <dt><i className="fa-solid fa-diagram-project" aria-hidden="true" /> Campanhas recorrentes</dt>
            <dd>{dados.campanhas_ativas}</dd>
          </div>
          <div className="rapido">
            <dt><i className="fa-solid fa-fingerprint" aria-hidden="true" /> Indicadores únicos</dt>
            <dd>{dados.indicadores_unicos}</dd>
          </div>
        </dl>
      </section>

      <div className="grade-graficos">
        <Grafico
          className="grafico--largo"
          titulo="Denúncias por dia"
          descricao="Últimos 14 dias, separadas por veredito"
          tabela={<TabelaOculta titulo="Denúncias por dia" colunas={["Dia", "Golpe", "Suspeito", "Sem indícios"]}
            linhas={dias.map((d, i) => [d, dados.diario.series.golpe[i], dados.diario.series.suspeito[i], dados.diario.series.sem_indicios[i]])} />}
        >
          <Line data={linhaDados} options={{ ...base, scales: eixos, interaction: { mode: "index", intersect: false } }} />
        </Grafico>

        <Grafico
          titulo="Gravidade"
          descricao="Prioridade de atendimento no SOC"
          tabela={<TabelaOculta titulo="Gravidade" colunas={["Gravidade", "Total"]}
            linhas={ordemGrav.map((g) => [GRAVIDADES[g].texto, dados.por_gravidade[g] || 0])} />}
        >
          <Doughnut data={gravDados} options={{ ...base, cutout: "62%", plugins: { ...base.plugins, legend: { ...base.plugins.legend, position: "bottom" } } }} />
        </Grafico>

        <Grafico
          titulo="Táticas mais usadas"
          descricao="Sinais de engenharia social mais frequentes"
          tabela={<TabelaOculta titulo="Táticas mais usadas" colunas={["Sinal", "Denúncias"]}
            linhas={dados.sinais_frequentes.map((s) => [s.titulo, s.total])} />}
        >
          <Bar
            data={sinaisDados}
            options={{
              ...base,
              indexAxis: "y",
              scales: {
                x: eixos.y,
                y: { ...eixos.x, ticks: { ...eixos.x.ticks, autoSkip: false, callback: (v, i) => quebrarRotulo(sinaisDados.labels[i]) } },
              },
              plugins: { ...base.plugins, legend: { display: false } },
            }}
          />
        </Grafico>

        <Grafico
          titulo="Canais"
          descricao="Por onde as mensagens chegaram"
          tabela={<TabelaOculta titulo="Canais" colunas={["Canal", "Denúncias"]} linhas={canais.map(([k, n]) => [CANAIS[k]?.texto ?? k, n])} />}
        >
          <Bar data={canalDados} options={{ ...base, scales: eixos, plugins: { ...base.plugins, legend: { display: false } } }} />
        </Grafico>
      </div>
    </>
  );
}
