"""Orquestra o pipeline: extração → regras → reputação → RAG → LLM → veredito → campanha."""
import hashlib

from . import llm, rag, reputacao
from .extrator import ENCURTADORES, dominio_registravel, extrair
from .heuristicas import DOMINIOS_OFICIAIS, avaliar, pontuar

LIMITE_GOLPE = 60
LIMITE_SUSPEITO = 30


def veredito_por_pontuacao(pontuacao: int) -> str:
    if pontuacao >= LIMITE_GOLPE:
        return "golpe"
    if pontuacao >= LIMITE_SUSPEITO:
        return "suspeito"
    return "sem_indicios"


def calcular_gravidade(veredito: str, pontuacao: int, sinais: list[dict]) -> str:
    ja_denunciado = any(s["id"] == "reputacao_maliciosa" for s in sinais)
    if veredito == "golpe" and (ja_denunciado or pontuacao >= 85):
        return "critica"
    if veredito == "golpe":
        return "alta"
    if veredito == "suspeito":
        return "media"
    return "baixa"


def identificar_campanha(veredito: str, extraido: dict, sinais: list[dict]) -> dict | None:
    if veredito == "sem_indicios":
        return None
    externos = sorted({
        dominio_registravel(d) for d in extraido["dominios"]
        if dominio_registravel(d) not in DOMINIOS_OFICIAIS
    })
    # link encurtado: o domínio do encurtador é compartilhado por todo mundo, então agrupa pela URL
    proprios = [d for d in externos if d not in ENCURTADORES]
    if proprios:
        return {"chave": f"dominio:{proprios[0]}", "rotulo": proprios[0]}
    if externos:
        url = next((u for u in extraido["urls"] if dominio_registravel(u.split("://")[-1].split("/")[0]) in ENCURTADORES),
                   externos[0])
        return {"chave": f"url:{url.split('://')[-1].lower()}", "rotulo": f"Link encurtado {url.split('://')[-1]}"}
    if extraido["telefones"]:
        return {"chave": f"telefone:{extraido['telefones'][0]}", "rotulo": f"Telefone {extraido['telefones'][0]}"}
    assinatura = "|".join(sorted(s["id"] for s in sinais if s["peso"] > 0))
    resumo = hashlib.sha1(assinatura.encode()).hexdigest()[:8]
    return {"chave": f"texto:{resumo}", "rotulo": "Mensagem sem link (mesmo padrão de texto)"}


def montar_indicadores(extraido: dict, reputacoes: dict) -> list[dict]:
    indicadores = []
    for url in extraido["urls"]:
        host = url.split("://")[-1].split("/")[0].split(":")[0].lower()
        if dominio_registravel(host) not in DOMINIOS_OFICIAIS:
            indicadores.append({"tipo": "url", "valor": url, "reputacao": {}})
    for dominio in extraido["dominios"]:
        if dominio_registravel(dominio) not in DOMINIOS_OFICIAIS:
            indicadores.append({"tipo": "dominio", "valor": dominio, "reputacao": reputacoes.get(dominio, {})})
    for tel in extraido["telefones"]:
        indicadores.append({"tipo": "telefone", "valor": tel, "reputacao": {}})
    for email in extraido["emails"]:
        indicadores.append({"tipo": "email", "valor": email, "reputacao": {}})
    return indicadores


def analisar(mensagem: str) -> dict:
    extraido = extrair(mensagem)
    sinais = avaliar(extraido)

    externos = [d for d in extraido["dominios"] if dominio_registravel(d) not in DOMINIOS_OFICIAIS]
    reputacoes = reputacao.consultar(externos)
    sinais += reputacao.sinais_de_reputacao(reputacoes)

    pontuacao = pontuar(sinais)
    consulta_rag = extraido["texto_normalizado"] + " " + " ".join(s["titulo"] for s in sinais)
    trechos = rag.buscar(consulta_rag)

    gerado = llm.gerar_com_claude(mensagem, sinais, reputacoes, trechos)
    motor = "claude" if gerado else "regras"
    if gerado:
        pontuacao = max(0, min(100, pontuacao + gerado["ajuste"]))
        for extra in gerado["sinais_extras"]:
            sinais.append({"id": "llm", "titulo": extra, "descricao": "Sinal apontado pelo modelo de linguagem.",
                           "peso": 0, "evidencias": []})

    veredito = veredito_por_pontuacao(pontuacao)
    if not gerado:
        gerado = llm.gerar_local(veredito, sinais, extraido, trechos)

    return {
        "veredito": veredito,
        "pontuacao": pontuacao,
        "gravidade": calcular_gravidade(veredito, pontuacao, sinais),
        "resposta_cidadao": gerado["resposta_cidadao"],
        "resumo_analista": gerado["resumo_analista"],
        "sinais": sinais,
        "indicadores": montar_indicadores(extraido, reputacoes),
        "fontes": [{"titulo": t["titulo"], "fonte": t["fonte"], "relevancia": t["relevancia"]} for t in trechos],
        "campanha": identificar_campanha(veredito, extraido, sinais),
        "motor": motor,
    }
