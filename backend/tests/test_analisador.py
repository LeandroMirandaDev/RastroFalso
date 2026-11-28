import os

os.environ["MODO_OFFLINE"] = "true"

from app.analisador import analisar  # noqa: E402
from app.extrator import desarmar, dominio_registravel, extrair  # noqa: E402


def test_golpe_classico_e_detectado():
    r = analisar("Sua encomenda foi retida. Pague a taxa de R$ 12,90 hoje em https://correios-taxa-exemplo.top/x")
    assert r["veredito"] == "golpe"
    assert r["gravidade"] in {"alta", "critica"}
    ids = {s["id"] for s in r["sinais"]}
    assert {"cobranca", "marca_imitada", "tld_suspeito"} <= ids
    assert any(i["tipo"] == "dominio" for i in r["indicadores"])


def test_link_oficial_sem_cobranca_nao_e_golpe():
    r = analisar("Seu pedido foi postado. Acompanhe em https://rastreamento.correios.com.br/app")
    assert r["veredito"] == "sem_indicios"
    assert r["campanha"] is None
    assert all(i["tipo"] != "dominio" for i in r["indicadores"])


def test_typosquatting_com_numeros():
    r = analisar("Pague agora: https://c0rre1os-exemplo.com/pix")
    assert any(s["id"] == "marca_imitada" for s in r["sinais"])


def test_links_desarmados_sao_extraidos():
    texto = desarmar("acesse hxxps://golpe-exemplo[.]top/abc")
    assert "golpe-exemplo.top" in extrair(texto)["dominios"]


def test_dominio_registravel_com_sufixo_composto():
    assert dominio_registravel("rastreamento.correios.com.br") == "correios.com.br"
    assert dominio_registravel("a.b.exemplo.top") == "exemplo.top"


def test_valor_em_reais_nao_vira_dominio():
    assert extrair("Taxa de R$ 12.90 pendente")["dominios"] == []


def test_mesmo_dominio_agrupa_na_mesma_campanha():
    a = analisar("Taxa pendente, pague hoje: https://x.correios-exemplo.top/a")
    b = analisar("Encomenda retida, pague em https://y.correios-exemplo.top/b")
    assert a["campanha"]["chave"] == b["campanha"]["chave"] == "dominio:correios-exemplo.top"


def test_encurtador_agrupa_por_url_e_nao_pelo_servico():
    a = analisar("Taxa pendente, pague hoje: bit.ly/golpe-a")
    b = analisar("Taxa pendente, pague hoje: bit.ly/outro-b")
    assert a["campanha"]["chave"] != b["campanha"]["chave"]
