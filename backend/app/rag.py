"""RAG simples: recupera trechos da base de conhecimento com TF-IDF + similaridade de cosseno.

A base fica em knowledge/*.md. Cada seção iniciada por '## ' vira um trecho.
Para trocar por embeddings densos, basta substituir o vetorizador mantendo a interface `buscar`.
"""
from functools import lru_cache

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from . import config


def _carregar_trechos() -> list[dict]:
    trechos = []
    for arquivo in sorted(config.KNOWLEDGE_DIR.glob("*.md")):
        titulo_atual, linhas = None, []
        for linha in arquivo.read_text(encoding="utf-8").splitlines():
            if linha.startswith("## "):
                if titulo_atual and linhas:
                    trechos.append({"fonte": arquivo.name, "titulo": titulo_atual, "texto": " ".join(linhas).strip()})
                titulo_atual, linhas = linha[3:].strip(), []
            elif titulo_atual and linha.strip() and not linha.startswith("#"):
                linhas.append(linha.strip())
        if titulo_atual and linhas:
            trechos.append({"fonte": arquivo.name, "titulo": titulo_atual, "texto": " ".join(linhas).strip()})
    return trechos


@lru_cache(maxsize=1)
def _indice():
    trechos = _carregar_trechos()
    if not trechos:
        return [], None, None
    vetorizador = TfidfVectorizer(strip_accents="unicode", lowercase=True, ngram_range=(1, 2))
    matriz = vetorizador.fit_transform([f"{t['titulo']} {t['texto']}" for t in trechos])
    return trechos, vetorizador, matriz


def buscar(consulta: str, k: int = 3, minimo: float = 0.05) -> list[dict]:
    trechos, vetorizador, matriz = _indice()
    if not trechos:
        return []
    similaridades = cosine_similarity(vetorizador.transform([consulta]), matriz)[0]
    ordem = similaridades.argsort()[::-1][:k]
    return [
        {**trechos[i], "relevancia": round(float(similaridades[i]), 3)}
        for i in ordem if similaridades[i] >= minimo
    ]
