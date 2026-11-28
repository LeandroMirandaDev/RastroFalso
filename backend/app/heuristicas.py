"""Regras de engenharia social típicas do golpe do falso rastreamento.

Cada regra tem um peso. A soma (limitada a 100) é a pontuação de risco.
A interface sempre mostra o motivo em texto, nunca só a cor.
"""
import difflib
import re
import unicodedata

from .extrator import ENCURTADORES, dominio_registravel, eh_ip

DOMINIOS_OFICIAIS = {"correios.com.br"}
TLDS_SUSPEITOS = {
    "top", "xyz", "icu", "shop", "online", "site", "click", "live", "buzz",
    "info", "cfd", "sbs", "lol", "cyou", "rest", "fun", "vip", "store",
}
MARCAS = ["correios", "rastreio", "rastreamento", "sedex", "encomenda", "entrega"]


def _sem_acento(texto: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", texto.lower()) if unicodedata.category(c) != "Mn")


def _sem_acento_com_mapa(texto: str) -> tuple[str, list[int]]:
    """Remove acentos e guarda, para cada caractere resultante, a posição no texto original."""
    saida, mapa = [], []
    for i, c in enumerate(texto):
        for d in unicodedata.normalize("NFD", c.lower()):
            if unicodedata.category(d) != "Mn":
                saida.append(d)
                mapa.append(i)
    return "".join(saida), mapa


def _contem(original: str, termos: list[str]) -> list[str]:
    """Procura os termos sem considerar acentos e devolve as palavras como aparecem na mensagem."""
    normal, mapa = _sem_acento_com_mapa(original)
    achados = []
    for termo in termos:
        m = re.search(rf"\b{re.escape(termo)}\w*", normal)
        if m:
            trecho = original[mapa[m.start()]: mapa[m.end() - 1] + 1]
            if trecho.lower() not in (a.lower() for a in achados):
                achados.append(trecho)
    return achados


GRUPOS_TEXTO = [
    {
        "id": "cobranca",
        "titulo": "Pede pagamento",
        "descricao": "A mensagem cobra taxa, imposto ou pagamento para liberar a encomenda.",
        "peso": 25,
        "termos": ["taxa", "pagamento", "pague", "pagar", "pix", "boleto", "tributacao", "imposto", "regularizar", "quitar"],
    },
    {
        "id": "urgencia",
        "titulo": "Cria urgência",
        "descricao": "Usa prazo curto ou ameaça de devolução para apressar a vítima.",
        "peso": 15,
        "termos": ["hoje", "24 horas", "24h", "imediatamente", "ultimo aviso", "sera devolvid", "prazo", "ultima tentativa", "urgente"],
    },
    {
        "id": "retencao",
        "titulo": "Diz que a encomenda está retida",
        "descricao": "Alega problema na entrega: retida, endereço incompleto ou aguardando liberação.",
        "peso": 15,
        "termos": ["retid", "aguardando pagamento", "nao pode ser entregue", "nao foi possivel entregar", "endereco incompleto", "liberacao", "bloquead"],
    },
    {
        "id": "dados_pessoais",
        "titulo": "Pede dados pessoais",
        "descricao": "Solicita CPF, cartão, senha ou confirmação de dados.",
        "peso": 15,
        "termos": ["cpf", "cartao", "senha", "confirme seus dados", "atualize seus dados", "dados cadastrais"],
    },
]


def _imita_marca(dominio: str) -> bool:
    base = _sem_acento(dominio).replace("0", "o").replace("1", "i").replace("3", "e").replace("4", "a")
    rotulos = re.split(r"[.\-]", base)
    for rotulo in rotulos:
        for marca in MARCAS:
            if marca in rotulo:
                return True
            if len(rotulo) >= 5 and difflib.SequenceMatcher(None, rotulo, marca).ratio() >= 0.8:
                return True
    return False


def avaliar(extraido: dict) -> list[dict]:
    texto = extraido["texto_normalizado"]
    sinais: list[dict] = []

    for grupo in GRUPOS_TEXTO:
        achados = _contem(texto, grupo["termos"])
        if achados:
            sinais.append({
                "id": grupo["id"], "titulo": grupo["titulo"], "descricao": grupo["descricao"],
                "peso": grupo["peso"], "evidencias": achados[:4],
            })

    nao_oficiais = [d for d in extraido["dominios"] if dominio_registravel(d) not in DOMINIOS_OFICIAIS]
    oficiais = [d for d in extraido["dominios"] if dominio_registravel(d) in DOMINIOS_OFICIAIS]

    imitadores = [d for d in nao_oficiais if _imita_marca(d)]
    if imitadores:
        sinais.append({
            "id": "marca_imitada", "titulo": "Domínio imita os Correios",
            "descricao": "O link usa palavras como correios ou rastreio, mas não é o site oficial.",
            "peso": 30, "evidencias": imitadores[:4],
        })

    encurtados = [d for d in nao_oficiais if dominio_registravel(d) in ENCURTADORES or d in ENCURTADORES]
    if encurtados:
        sinais.append({
            "id": "encurtador", "titulo": "Link encurtado",
            "descricao": "Encurtadores escondem o destino real do link.",
            "peso": 15, "evidencias": encurtados[:4],
        })

    tld_ruim = [d for d in nao_oficiais if d.rsplit(".", 1)[-1] in TLDS_SUSPEITOS]
    if tld_ruim:
        sinais.append({
            "id": "tld_suspeito", "titulo": "Terminação de domínio incomum",
            "descricao": "Terminações baratas como .top ou .xyz são muito usadas em golpes.",
            "peso": 15, "evidencias": tld_ruim[:4],
        })

    ips = [d for d in extraido["dominios"] if eh_ip(d)]
    if ips:
        sinais.append({
            "id": "ip_direto", "titulo": "Link aponta para um IP",
            "descricao": "Sites legítimos quase nunca usam endereço IP no lugar do nome.",
            "peso": 20, "evidencias": ips[:4],
        })

    restantes = [d for d in nao_oficiais if d not in imitadores and d not in encurtados and d not in ips]
    if restantes:
        sinais.append({
            "id": "link_externo", "titulo": "Link fora do site oficial",
            "descricao": "A mensagem leva para um endereço que não é dos Correios.",
            "peso": 10, "evidencias": restantes[:4],
        })

    if oficiais and not nao_oficiais:
        sinais.append({
            "id": "so_oficial", "titulo": "Só links oficiais",
            "descricao": "Todos os links apontam para correios.com.br.",
            "peso": -20, "evidencias": oficiais[:4],
        })

    return sinais


def pontuar(sinais: list[dict]) -> int:
    return max(0, min(100, sum(s["peso"] for s in sinais)))
