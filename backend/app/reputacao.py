"""Consulta reputação de domínios por API. Nunca acessa o link suspeito diretamente."""
from datetime import datetime, timezone

import httpx

from . import config
from .extrator import dominio_registravel, eh_ip


def _virustotal(cliente: httpx.Client, dominio: str) -> dict | None:
    if not config.VIRUSTOTAL_API_KEY:
        return None
    caminho = "ip_addresses" if eh_ip(dominio) else "domains"
    r = cliente.get(
        f"https://www.virustotal.com/api/v3/{caminho}/{dominio}",
        headers={"x-apikey": config.VIRUSTOTAL_API_KEY},
    )
    if r.status_code != 200:
        return {"erro": f"HTTP {r.status_code}"}
    stats = r.json().get("data", {}).get("attributes", {}).get("last_analysis_stats", {})
    return {"maliciosos": stats.get("malicious", 0), "suspeitos": stats.get("suspicious", 0)}


def _urlhaus(cliente: httpx.Client, dominio: str) -> dict | None:
    if not config.URLHAUS_AUTH_KEY:
        return None
    r = cliente.post(
        "https://urlhaus-api.abuse.ch/v1/host/",
        data={"host": dominio},
        headers={"Auth-Key": config.URLHAUS_AUTH_KEY},
    )
    if r.status_code != 200:
        return {"erro": f"HTTP {r.status_code}"}
    corpo = r.json()
    return {"listado": corpo.get("query_status") == "ok", "urls": corpo.get("url_count", 0)}


def _idade_dominio(cliente: httpx.Client, dominio: str) -> int | None:
    if eh_ip(dominio):
        return None
    r = cliente.get(f"https://rdap.org/domain/{dominio_registravel(dominio)}", follow_redirects=True)
    if r.status_code != 200:
        return None
    for evento in r.json().get("events", []):
        if evento.get("eventAction") == "registration":
            criado = datetime.fromisoformat(evento["eventDate"].replace("Z", "+00:00"))
            return (datetime.now(timezone.utc) - criado).days
    return None


def consultar(dominios: list[str]) -> dict[str, dict]:
    """Retorna {dominio: reputacao}. Em modo offline, marca como não consultado."""
    if config.MODO_OFFLINE or not dominios:
        return {d: {"consultado": False} for d in dominios}

    resultado = {}
    with httpx.Client(timeout=config.TIMEOUT_EXTERNO) as cliente:
        for dominio in dominios[:5]:  # limite para não estourar cota gratuita das APIs
            info: dict = {"consultado": True}
            for nome, func in (("virustotal", _virustotal), ("urlhaus", _urlhaus)):
                try:
                    dado = func(cliente, dominio)
                    if dado is not None:
                        info[nome] = dado
                except httpx.HTTPError as erro:
                    info[nome] = {"erro": type(erro).__name__}
            try:
                info["idade_dias"] = _idade_dominio(cliente, dominio)
            except (httpx.HTTPError, ValueError, KeyError):
                info["idade_dias"] = None
            resultado[dominio] = info
    for d in dominios[5:]:
        resultado[d] = {"consultado": False}
    return resultado


def sinais_de_reputacao(reputacoes: dict[str, dict]) -> list[dict]:
    sinais = []
    maliciosos = [
        d for d, r in reputacoes.items()
        if r.get("virustotal", {}).get("maliciosos", 0) > 0 or r.get("urlhaus", {}).get("listado")
    ]
    if maliciosos:
        sinais.append({
            "id": "reputacao_maliciosa", "titulo": "Domínio já denunciado",
            "descricao": "Bases de ameaças (VirusTotal ou URLhaus) já marcaram este endereço como malicioso.",
            "peso": 40, "evidencias": maliciosos,
        })
    novos = [d for d, r in reputacoes.items() if isinstance(r.get("idade_dias"), int) and r["idade_dias"] < 30]
    if novos:
        sinais.append({
            "id": "dominio_novo", "titulo": "Domínio criado há menos de 30 dias",
            "descricao": "Golpistas registram domínios novos para cada onda de mensagens.",
            "peso": 20, "evidencias": novos,
        })
    return sinais
