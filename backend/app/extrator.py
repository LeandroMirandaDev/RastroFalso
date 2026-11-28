"""Extrai indicadores (IOCs) de uma mensagem: URLs, domínios, telefones, emails e valores."""
import re
from urllib.parse import urlparse

SUFIXOS_COMPOSTOS = {
    "com.br", "net.br", "org.br", "gov.br", "app.br", "art.br", "blog.br", "log.br",
    "co.uk", "com.ar", "com.mx", "com.pt",
}

ENCURTADORES = {
    "bit.ly", "tinyurl.com", "cutt.ly", "is.gd", "t.co", "encurtador.com.br",
    "rb.gy", "shorturl.at", "s.id", "tiny.cc", "ow.ly",
}

_URL = re.compile(
    r"""(?ix)
    \b(?:(?:https?|hxxps?)://)?          # esquema opcional (inclui hxxp "desarmado")
    (?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.|\[\.\]))+  # rótulos
    [a-z]{2,24}\b                         # TLD
    (?::\d{2,5})?
    (?:/[^\s<>"']*)?
    """
)
_IP_URL = re.compile(r"(?i)\b(?:https?|hxxps?)://\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?(?:/[^\s<>\"']*)?")
_EMAIL = re.compile(r"(?i)\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b")
_TELEFONE = re.compile(r"(?<!\d)(?:\+?55\s?)?\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}(?!\d)")
_VALOR = re.compile(r"(?i)R\$\s?\d{1,3}(?:\.\d{3})*(?:,\d{2})?")
_RASTREIO = re.compile(r"\b[A-Z]{2}\d{9}[A-Z]{2}\b")


def desarmar(texto: str) -> str:
    """Converte formatos 'desarmados' (hxxp, [.]) para o formato normal antes da análise."""
    return (
        texto.replace("[.]", ".").replace("(.)", ".")
        .replace("hxxps://", "https://").replace("hxxp://", "http://")
    )


def dominio_registravel(host: str) -> str:
    partes = host.lower().strip(".").split(".")
    if len(partes) >= 3 and ".".join(partes[-2:]) in SUFIXOS_COMPOSTOS:
        return ".".join(partes[-3:])
    return ".".join(partes[-2:])


def _host_de(url: str) -> str:
    alvo = url if "://" in url else f"http://{url}"
    return (urlparse(alvo).hostname or "").lower()


def extrair(mensagem: str) -> dict:
    texto = desarmar(mensagem)
    emails = sorted(set(m.lower() for m in _EMAIL.findall(texto)))
    texto_sem_email = _EMAIL.sub(" ", texto)

    urls, dominios = [], set()
    for bruto in _URL.findall(texto_sem_email) + _IP_URL.findall(texto_sem_email):
        url = bruto.rstrip(".,;:!?)")
        host = _host_de(url)
        if not host or "." not in host:
            continue
        # evita confundir valores como "R$ 12.90" ou abreviações com domínios
        if re.fullmatch(r"[\d.]+", host) is None and host.split(".")[-1].isdigit():
            continue
        if url not in urls:
            urls.append(url)
        dominios.add(host)

    telefones = sorted(set(re.sub(r"\D", "", t) for t in _TELEFONE.findall(texto)))
    telefones = [t for t in telefones if 10 <= len(t) <= 13]

    return {
        "urls": urls,
        "dominios": sorted(dominios),
        "emails": emails,
        "telefones": telefones,
        "valores": sorted(set(v.replace(" ", "") for v in _VALOR.findall(texto))),
        "codigos_rastreio": sorted(set(_RASTREIO.findall(texto))),
        "texto_normalizado": texto,
    }


def eh_ip(host: str) -> bool:
    return re.fullmatch(r"\d{1,3}(?:\.\d{1,3}){3}", host) is not None
