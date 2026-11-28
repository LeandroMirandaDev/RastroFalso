from typing import Literal

from pydantic import BaseModel, Field

Canal = Literal["telegram", "whatsapp", "sms", "email", "painel", "outro"]


class PedidoAnalise(BaseModel):
    mensagem: str = Field(..., min_length=5, max_length=5000, description="Texto da mensagem suspeita")
    canal: Canal = "painel"


class Sinal(BaseModel):
    id: str
    titulo: str
    descricao: str
    peso: int
    evidencias: list[str]


class Indicador(BaseModel):
    tipo: str
    valor: str
    reputacao: dict


class RespostaAnalise(BaseModel):
    id: int
    veredito: Literal["golpe", "suspeito", "sem_indicios"]
    pontuacao: int
    gravidade: Literal["critica", "alta", "media", "baixa"]
    resposta_cidadao: str
    resumo_analista: str
    sinais: list[Sinal]
    indicadores: list[Indicador]
    fontes: list[dict]
    campanha: dict | None
    motor: str
    alertar_analista: bool
