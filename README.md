# Rastro Falso

Triagem automática de golpes de falso rastreamento de encomendas, com duas saídas: uma resposta simples para quem recebeu a mensagem e um relatório técnico para o analista de SOC.

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white" alt="Python 3.12">
  <img src="https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white" alt="FastAPI">
  <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black" alt="React 18">
  <img src="https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white" alt="Vite 6">
  <img src="https://img.shields.io/badge/Chart.js-4-FF6384?logo=chartdotjs&logoColor=white" alt="Chart.js">
  <img src="https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white" alt="SQLite">
  <img src="https://img.shields.io/badge/n8n-EA4B71?logo=n8n&logoColor=white" alt="n8n">
  <img src="https://img.shields.io/badge/Telegram_Bot-26A5E4?logo=telegram&logoColor=white" alt="Telegram Bot">
  <img src="https://img.shields.io/badge/Claude-Anthropic-D97757?logo=anthropic&logoColor=white" alt="Claude">
  <img src="https://img.shields.io/badge/scikit--learn-F7931E?logo=scikitlearn&logoColor=white" alt="scikit-learn">
  <img src="https://img.shields.io/badge/licença-MIT-green" alt="Licença MIT">
</p>

> Projeto pessoal de estudo. Não é um serviço oficial dos Correios. Os domínios dos dados de exemplo são fictícios.

![Painel no tema escuro](docs/painel-escuro.png)

| Análise de golpe | Bot no Telegram |
|---|---|
| ![Análise de uma denúncia de golpe](docs/analise-golpe.png) | ![Resposta ao cidadão e alerta do SOC no Telegram](docs/telegram.png) |

## O problema

Todo dia chegam SMS, emails e mensagens de WhatsApp dizendo que uma encomenda está retida e cobrando uma "taxa de liberação" por link. É um dos golpes de phishing mais comuns do Brasil. Quem recebe precisa de uma resposta rápida: é golpe ou não? Quem defende uma organização precisa de outra coisa: quais domínios bloquear, se a mensagem faz parte de uma campanha maior e qual a prioridade.

## Como funciona

```mermaid
flowchart LR
    U[Cidadão no Telegram] --> N[n8n: Telegram Trigger]
    N --> API[FastAPI /api/analisar]
    P[Painel React] --> API
    API --> E[Extração de IOCs]
    E --> R[Regras de engenharia social]
    R --> REP[Reputação: VirusTotal, URLhaus, RDAP]
    REP --> RAG[RAG: base de conhecimento]
    RAG --> LLM[Claude: resposta e resumo]
    LLM --> DB[(SQLite)]
    DB --> C[Agrupamento em campanhas]
    API --> N2[n8n: resposta ao cidadão]
    API --> N3[n8n: alerta ao SOC se gravidade alta]
```

O pipeline tem seis etapas:

1. **Extração de indicadores:** URLs, domínios, telefones e emails, inclusive em formato desarmado (`hxxp`, `[.]`).
2. **Regras de engenharia social:** cobrança, urgência, retenção da encomenda, pedido de dados, domínio que imita a marca (com detecção de troca de letras por números, como `c0rreios`), encurtadores, terminações suspeitas e links para IP. Cada regra tem peso e a soma vira a pontuação de risco.
3. **Reputação por API:** VirusTotal, URLhaus e idade do domínio via RDAP. O sistema nunca abre o link suspeito.
4. **RAG:** recupera da base de conhecimento os trechos mais relevantes (TF-IDF e similaridade de cosseno) para embasar a resposta.
5. **LLM:** o Claude gera a resposta ao cidadão e o resumo técnico e pode ajustar a pontuação em até 15 pontos. A mensagem denunciada vai delimitada como conteúdo não confiável, para resistir a prompt injection.
6. **Campanhas:** mensagens com o mesmo domínio, link encurtado ou telefone são agrupadas, mostrando o volume e a evolução de cada golpe.

Sem chaves de API, tudo funciona em modo offline: regras, RAG e textos gerados localmente.

O workflow do n8n recebe a mensagem no Telegram, chama a API, responde a quem enviou e, quando a gravidade é alta ou crítica, manda um alerta com o resumo e os indicadores para o grupo do SOC.

![Workflow do n8n](docs/workflow-n8n.png)

Mensagens que compartilham o mesmo domínio, link ou telefone são agrupadas como uma campanha:

![Campanhas agrupadas por domínio](docs/campanhas.png)

A interface tem tema escuro e claro:

![Painel no tema claro](docs/tema-claro.png)

## Stack

Backend em Python com FastAPI, SQLite, scikit-learn (RAG) e httpx. Frontend em React com Vite, Chart.js e Font Awesome. Automação com n8n, bot do Telegram e ngrok. LLM via API da Anthropic.

## Como rodar

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # preencha as chaves que quiser usar
python seed.py                   # opcional: carrega denúncias de exemplo
uvicorn app.main:app --reload --port 8000
```

A documentação interativa da API fica em http://localhost:8000/docs.

Para usar o Claude e as consultas de reputação, preencha `ANTHROPIC_API_KEY`, `VIRUSTOTAL_API_KEY` e `URLHAUS_AUTH_KEY` no `.env` e mude `MODO_OFFLINE=false`.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Abra http://localhost:5173. O Vite encaminha as chamadas `/api` para o backend.

### Bot do Telegram com n8n

O Telegram só entrega mensagens para um endereço público, então o n8n local precisa de um túnel. Este projeto usa o ngrok.

1. Crie um bot com o @BotFather no Telegram e copie o token.
2. Instale o ngrok (no macOS: `brew install ngrok`), crie uma conta gratuita em ngrok.com e conecte o authtoken:
   ```bash
   ngrok config add-authtoken SEU_AUTHTOKEN
   ```
3. Abra o túnel para a porta do n8n e copie o endereço `https://` da linha "Forwarding":
   ```bash
   ngrok http 5678
   ```
4. Em outro terminal, inicie o n8n com esse endereço:
   ```bash
   NODE_OPTIONS="--dns-result-order=ipv4first" WEBHOOK_URL=https://SEU-ENDERECO.ngrok-free.dev/ npx n8n start
   ```
   O `NODE_OPTIONS` força o uso de IPv4. Sem ele, em redes com IPv6 instável, o envio de mensagens para o Telegram pode expirar.
5. Abra http://localhost:5678, crie a conta local e importe `n8n/rastro-falso-telegram.json` (menu de três pontos, "Import from file").
6. No nó "Analisar na API", use a URL `http://127.0.0.1:8000/api/analisar`. Se o n8n roda em Docker, use `http://host.docker.internal:8000/api/analisar`.
7. Crie uma credencial do Telegram com o token do bot e selecione-a nos quatro nós do Telegram.
8. No nó "Alertar o SOC", troque `COLOQUE_O_CHAT_ID_DO_GRUPO_DO_SOC` pelo chat que receberá os alertas. Para descobrir o seu, execute o workflow, mande uma mensagem ao bot e veja `message.chat.id` na saída do "Telegram Trigger".
9. Teste com "Execute workflow" e, quando funcionar, clique em "Publish" para o bot responder sempre que o n8n estiver aberto.

Como o editor do n8n fica acessível pelo endereço do ngrok, use uma senha forte na conta local.

## Endpoints

| Método | Rota | O que faz |
|---|---|---|
| POST | `/api/analisar` | Analisa uma mensagem e salva a denúncia |
| GET | `/api/denuncias` | Lista denúncias, com filtro por veredito |
| GET | `/api/denuncias/{id}` | Detalhe de uma denúncia com seus indicadores |
| GET | `/api/estatisticas` | Números do painel e séries dos gráficos |
| GET | `/api/campanhas` | Campanhas agrupadas por indicador em comum |
| GET | `/api/indicadores` | Indicadores únicos com ocorrências e gravidade |
| GET | `/api/indicadores/exportar` | CSV para importar como watchlist em um SIEM |
| GET | `/api/saude` | Status e integrações ativas |

## Acessibilidade

Todo status aparece com ícone, texto e cor, nunca só pela cor. A interface tem link para pular ao conteúdo, foco visível, navegação completa por teclado, região `aria-live` para o resultado da análise, barra de risco com `role="meter"`, tabelas com cabeçalhos e legenda, e cada gráfico acompanha uma tabela com os mesmos dados para leitores de tela. A fonte do texto é a Atkinson Hyperlegible, criada para leitores com baixa visão. As animações são desligadas quando o sistema pede movimento reduzido, e o modo de alto contraste do Windows é respeitado.

## Testes

```bash
cd backend
pytest
```

## Próximos passos

- Ler prints de tela com OCR, já que muita gente encaminha a imagem e não o texto.
- Trocar o TF-IDF por embeddings densos no RAG.
- Enviar os indicadores direto para um SIEM, como o Wazuh.
- Substituir a base de conhecimento por textos oficiais, com fonte e data de cada trecho.

## Autor

**Leandro Alves Miranda**  
Desenvolvedor em formação com foco em IA, automação e segurança.

[![LinkedIn](https://img.shields.io/badge/LinkedIn-Leandro_Alves_Miranda-0A66C2?logo=linkedin&logoColor=white)](https://www.linkedin.com/in/leandro-alves-miranda-5a4101367)
[![GitHub](https://img.shields.io/badge/GitHub-LeandroMirandaDev-181717?logo=github&logoColor=white)](https://github.com/LeandroMirandaDev)
