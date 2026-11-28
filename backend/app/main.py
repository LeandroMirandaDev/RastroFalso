import csv
import io
import json
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from . import config, database
from .analisador import analisar
from .schemas import PedidoAnalise, RespostaAnalise


@asynccontextmanager
async def ciclo_de_vida(_app: FastAPI):
    database.iniciar_banco()
    yield


app = FastAPI(
    title="Rastro Falso API",
    description="Triagem de golpes de falso rastreamento de encomendas, com saída para o cidadão e para o SOC.",
    version="1.0.0",
    lifespan=ciclo_de_vida,
)
app.add_middleware(
    CORSMiddleware, allow_origins=config.CORS_ORIGINS, allow_methods=["GET", "POST"], allow_headers=["*"],
)


@app.get("/api/saude")
def saude():
    return {
        "status": "ok",
        "modo_offline": config.MODO_OFFLINE,
        "llm": bool(config.ANTHROPIC_API_KEY) and not config.MODO_OFFLINE,
        "virustotal": bool(config.VIRUSTOTAL_API_KEY) and not config.MODO_OFFLINE,
        "urlhaus": bool(config.URLHAUS_AUTH_KEY) and not config.MODO_OFFLINE,
    }


@app.post("/api/analisar", response_model=RespostaAnalise)
def analisar_mensagem(pedido: PedidoAnalise):
    resultado = analisar(pedido.mensagem)
    denuncia_id = database.salvar_analise(resultado, pedido.canal, pedido.mensagem)
    return {**resultado, "id": denuncia_id, "alertar_analista": resultado["gravidade"] in {"critica", "alta"}}


@app.get("/api/denuncias")
def listar_denuncias(
    veredito: str | None = Query(None, pattern="^(golpe|suspeito|sem_indicios)$"),
    limite: int = Query(50, ge=1, le=500),
):
    sql = """SELECT d.*, c.rotulo AS campanha_rotulo FROM denuncias d
             LEFT JOIN campanhas c ON c.id = d.campanha_id"""
    params: list = []
    if veredito:
        sql += " WHERE d.veredito = ?"
        params.append(veredito)
    sql += " ORDER BY d.criado_em DESC LIMIT ?"
    params.append(limite)
    with database.conexao() as con:
        return [database.linha_para_denuncia(l) for l in con.execute(sql, params).fetchall()]


@app.get("/api/denuncias/{denuncia_id}")
def obter_denuncia(denuncia_id: int):
    with database.conexao() as con:
        linha = con.execute(
            """SELECT d.*, c.rotulo AS campanha_rotulo FROM denuncias d
               LEFT JOIN campanhas c ON c.id = d.campanha_id WHERE d.id = ?""",
            (denuncia_id,),
        ).fetchone()
        if not linha:
            raise HTTPException(404, "Denúncia não encontrada")
        denuncia = database.linha_para_denuncia(linha)
        denuncia["indicadores"] = [
            {**dict(i), "reputacao": json.loads(i["reputacao"])}
            for i in con.execute("SELECT tipo, valor, reputacao FROM indicadores WHERE denuncia_id = ?", (denuncia_id,))
        ]
        return denuncia


@app.get("/api/estatisticas")
def estatisticas(dias: int = Query(14, ge=1, le=90)):
    inicio = (datetime.now(timezone.utc) - timedelta(days=dias - 1)).date()
    with database.conexao() as con:
        total = con.execute("SELECT COUNT(*) FROM denuncias").fetchone()[0]
        por_veredito = {r["veredito"]: r["n"] for r in con.execute(
            "SELECT veredito, COUNT(*) n FROM denuncias GROUP BY veredito")}
        por_gravidade = {r["gravidade"]: r["n"] for r in con.execute(
            "SELECT gravidade, COUNT(*) n FROM denuncias GROUP BY gravidade")}
        por_canal = {r["canal"]: r["n"] for r in con.execute(
            "SELECT canal, COUNT(*) n FROM denuncias GROUP BY canal ORDER BY n DESC")}
        diario_bruto = con.execute(
            """SELECT substr(criado_em, 1, 10) dia, veredito, COUNT(*) n FROM denuncias
               WHERE substr(criado_em, 1, 10) >= ? GROUP BY dia, veredito""",
            (inicio.isoformat(),),
        ).fetchall()
        sinais_contagem: dict[str, dict] = {}
        for (sinais_json,) in con.execute("SELECT sinais FROM denuncias"):
            for s in json.loads(sinais_json):
                if s["peso"] > 0 and s["id"] != "llm":
                    item = sinais_contagem.setdefault(s["id"], {"titulo": s["titulo"], "total": 0})
                    item["total"] += 1
        campanhas_ativas = con.execute(
            "SELECT COUNT(*) FROM campanhas WHERE total >= 2").fetchone()[0]
        iocs = con.execute("SELECT COUNT(DISTINCT valor) FROM indicadores").fetchone()[0]

    dias_lista = [(inicio + timedelta(days=i)).isoformat() for i in range(dias)]
    serie = {v: [0] * dias for v in ("golpe", "suspeito", "sem_indicios")}
    for linha in diario_bruto:
        if linha["dia"] in dias_lista:
            serie[linha["veredito"]][dias_lista.index(linha["dia"])] = linha["n"]

    return {
        "total": total,
        "por_veredito": por_veredito,
        "por_gravidade": por_gravidade,
        "por_canal": por_canal,
        "diario": {"dias": dias_lista, "series": serie},
        "sinais_frequentes": sorted(sinais_contagem.values(), key=lambda s: s["total"], reverse=True)[:6],
        "campanhas_ativas": campanhas_ativas,
        "indicadores_unicos": iocs,
    }


@app.get("/api/campanhas")
def listar_campanhas():
    with database.conexao() as con:
        campanhas = [dict(r) for r in con.execute("SELECT * FROM campanhas ORDER BY total DESC, ultima_vez DESC")]
        for c in campanhas:
            c["canais"] = [r["canal"] for r in con.execute(
                "SELECT DISTINCT canal FROM denuncias WHERE campanha_id = ?", (c["id"],))]
            c["gravidade_max"] = con.execute(
                """SELECT gravidade FROM denuncias WHERE campanha_id = ? ORDER BY
                   CASE gravidade WHEN 'critica' THEN 0 WHEN 'alta' THEN 1 WHEN 'media' THEN 2 ELSE 3 END
                   LIMIT 1""", (c["id"],)).fetchone()["gravidade"]
        return campanhas


@app.get("/api/indicadores")
def listar_indicadores(tipo: str | None = Query(None, pattern="^(url|dominio|telefone|email)$")):
    sql = """SELECT i.tipo, i.valor, COUNT(*) ocorrencias, MAX(d.criado_em) ultima_vez,
             MAX(CASE d.gravidade WHEN 'critica' THEN 4 WHEN 'alta' THEN 3 WHEN 'media' THEN 2 ELSE 1 END) nivel
             FROM indicadores i JOIN denuncias d ON d.id = i.denuncia_id"""
    params = []
    if tipo:
        sql += " WHERE i.tipo = ?"
        params.append(tipo)
    sql += " GROUP BY i.tipo, i.valor ORDER BY ocorrencias DESC, ultima_vez DESC"
    nomes = {4: "critica", 3: "alta", 2: "media", 1: "baixa"}
    with database.conexao() as con:
        return [{**dict(r), "gravidade": nomes[r["nivel"]]} for r in con.execute(sql, params)]


@app.get("/api/indicadores/exportar")
def exportar_indicadores():
    """CSV pronto para importar como watchlist em um SIEM."""
    buffer = io.StringIO()
    escritor = csv.writer(buffer)
    escritor.writerow(["tipo", "valor", "ocorrencias", "gravidade", "ultima_vez"])
    for ioc in listar_indicadores(None):
        escritor.writerow([ioc["tipo"], ioc["valor"], ioc["ocorrencias"], ioc["gravidade"], ioc["ultima_vez"]])
    buffer.seek(0)
    return StreamingResponse(
        iter([buffer.getvalue()]), media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=indicadores_rastro_falso.csv"},
    )
