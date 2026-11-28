import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone

from . import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS campanhas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    chave TEXT UNIQUE NOT NULL,
    rotulo TEXT NOT NULL,
    primeira_vez TEXT NOT NULL,
    ultima_vez TEXT NOT NULL,
    total INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS denuncias (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    criado_em TEXT NOT NULL,
    canal TEXT NOT NULL,
    mensagem TEXT NOT NULL,
    veredito TEXT NOT NULL,
    pontuacao INTEGER NOT NULL,
    gravidade TEXT NOT NULL,
    resposta_cidadao TEXT NOT NULL,
    resumo_analista TEXT NOT NULL,
    sinais TEXT NOT NULL,
    fontes TEXT NOT NULL,
    motor TEXT NOT NULL,
    campanha_id INTEGER REFERENCES campanhas(id)
);

CREATE TABLE IF NOT EXISTS indicadores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    denuncia_id INTEGER NOT NULL REFERENCES denuncias(id) ON DELETE CASCADE,
    tipo TEXT NOT NULL,
    valor TEXT NOT NULL,
    reputacao TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_denuncias_criado ON denuncias(criado_em);
CREATE INDEX IF NOT EXISTS idx_indicadores_valor ON indicadores(valor);
"""


def agora_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


@contextmanager
def conexao():
    con = sqlite3.connect(config.DB_PATH)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys = ON")
    try:
        yield con
        con.commit()
    finally:
        con.close()


def iniciar_banco() -> None:
    with conexao() as con:
        con.executescript(SCHEMA)


def registrar_campanha(con, chave: str, rotulo: str, quando: str) -> int:
    linha = con.execute("SELECT id FROM campanhas WHERE chave = ?", (chave,)).fetchone()
    if linha:
        con.execute(
            "UPDATE campanhas SET ultima_vez = MAX(ultima_vez, ?), primeira_vez = MIN(primeira_vez, ?), "
            "total = total + 1 WHERE id = ?",
            (quando, quando, linha["id"]),
        )
        return linha["id"]
    cur = con.execute(
        "INSERT INTO campanhas (chave, rotulo, primeira_vez, ultima_vez, total) VALUES (?, ?, ?, ?, 1)",
        (chave, rotulo, quando, quando),
    )
    return cur.lastrowid


def salvar_analise(resultado: dict, canal: str, mensagem: str, quando: str | None = None) -> int:
    quando = quando or agora_iso()
    with conexao() as con:
        campanha_id = None
        if resultado["campanha"]:
            campanha_id = registrar_campanha(
                con, resultado["campanha"]["chave"], resultado["campanha"]["rotulo"], quando
            )
        cur = con.execute(
            """INSERT INTO denuncias (criado_em, canal, mensagem, veredito, pontuacao, gravidade,
               resposta_cidadao, resumo_analista, sinais, fontes, motor, campanha_id)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                quando, canal, mensagem, resultado["veredito"], resultado["pontuacao"],
                resultado["gravidade"], resultado["resposta_cidadao"], resultado["resumo_analista"],
                json.dumps(resultado["sinais"], ensure_ascii=False),
                json.dumps(resultado["fontes"], ensure_ascii=False),
                resultado["motor"], campanha_id,
            ),
        )
        denuncia_id = cur.lastrowid
        for ioc in resultado["indicadores"]:
            con.execute(
                "INSERT INTO indicadores (denuncia_id, tipo, valor, reputacao) VALUES (?, ?, ?, ?)",
                (denuncia_id, ioc["tipo"], ioc["valor"], json.dumps(ioc.get("reputacao", {}), ensure_ascii=False)),
            )
        return denuncia_id


def linha_para_denuncia(linha) -> dict:
    d = dict(linha)
    d["sinais"] = json.loads(d["sinais"])
    d["fontes"] = json.loads(d["fontes"])
    return d
