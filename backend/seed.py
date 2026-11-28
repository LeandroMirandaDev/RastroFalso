"""Popula o banco com denúncias de exemplo distribuídas nos últimos 14 dias.

Os domínios abaixo são fictícios e servem só para demonstração. Rode com:
    python seed.py
"""
import random
from datetime import datetime, timedelta, timezone

from app import database
from app.analisador import analisar

EXEMPLOS = [
    ("sms", "CORREIOS: Sua encomenda foi retida por falta de pagamento da taxa de R$ 12,90. Regularize hoje em https://correios-liberacao-exemplo.top/rastreio ou ela sera devolvida."),
    ("sms", "Correios informa: objeto aguardando pagamento. Pague a taxa via Pix em 24h: correios-liberacao-exemplo.top/pagar"),
    ("whatsapp", "Ola! Sua entrega nao pode ser entregue por endereco incompleto. Atualize seus dados e CPF: https://rastreio-entregas-exemplo.xyz/atualizar"),
    ("whatsapp", "Ultimo aviso: sua encomenda sera devolvida ao remetente. Taxa de liberacao R$ 9,87: bit.ly/rastreio-exemplo"),
    ("email", "Prezado cliente, identificamos tributacao pendente no seu pacote. Efetue o pagamento do boleto em http://sedex-tributos-exemplo.online/boleto em ate 24 horas."),
    ("telegram", "Sua encomenda esta bloqueada. Para liberar, envie o comprovante do Pix para (11) 98765-4321."),
    ("sms", "Encomenda retida. Pague R$ 7,45 hoje: https://c0rreios-rastreio-exemplo.icu/r"),
    ("telegram", "Seu pedido foi postado. Acompanhe em https://rastreamento.correios.com.br/app/index.php"),
    ("email", "Seu pacote saiu para entrega e chega amanhã. Detalhes no app da loja."),
    ("whatsapp", "Promoção da loja: frete grátis acima de R$ 99 em https://loja-exemplo.com.br/ofertas"),
]


def main():
    database.iniciar_banco()
    agora = datetime.now(timezone.utc)
    random.seed(42)
    total = 0
    for dia in range(14):
        for _ in range(random.randint(2, 6)):
            canal, msg = random.choice(EXEMPLOS)
            quando = (agora - timedelta(days=dia, hours=random.randint(0, 20))).isoformat(timespec="seconds")
            database.salvar_analise(analisar(msg), canal, msg, quando)
            total += 1
    print(f"{total} denúncias de exemplo inseridas em {database.config.DB_PATH}")


if __name__ == "__main__":
    main()
