# Base de conhecimento do Rastro Falso

> Texto de referência escrito para o projeto, com base em orientações públicas de segurança.
> Antes de usar em produção, substitua ou complemente com os textos oficiais dos Correios
> e de órgãos de defesa do consumidor, citando a fonte e a data de cada trecho.

## Como funciona o golpe do falso rastreamento
O golpista envia SMS, email ou mensagem de WhatsApp dizendo que uma encomenda está retida, com endereço incompleto ou aguardando pagamento. A mensagem traz um link para um site que imita a página de rastreio e pede uma taxa de liberação, normalmente por Pix ou cartão. O valor costuma ser baixo para a vítima não desconfiar.

## Onde consultar uma encomenda com segurança
O rastreio deve ser feito digitando o endereço oficial no navegador ou pelo aplicativo oficial dos Correios. Não use links recebidos por mensagem, mesmo que o código de rastreio pareça verdadeiro, porque golpistas podem obter códigos reais.

## Taxas de importação
Compras internacionais podem ter tributos e despacho postal, mas o pagamento é feito dentro do ambiente oficial dos Correios, acessado diretamente pelo site ou aplicativo. Cobrança por link em SMS ou WhatsApp, ou pagamento por Pix para pessoa física, é sinal forte de golpe.

## Sinais de engenharia social
Os golpes exploram urgência (prazo de 24 horas, último aviso, devolução ao remetente), autoridade (uso do nome e das cores dos Correios) e medo de perder a compra. Erros de português, links encurtados e domínios com palavras como rastreio, entrega ou correios seguidas de terminações incomuns também são comuns.

## O que fazer se clicou ou pagou
Se a pessoa pagou, deve contatar o banco imediatamente e pedir a contestação ou o Mecanismo Especial de Devolução do Pix, registrar boletim de ocorrência e guardar prints da conversa. Se informou dados de cartão, deve pedir o bloqueio do cartão. Se digitou senhas, deve trocá-las.

## Resposta do SOC a uma campanha
Para o time de segurança, cada domínio, URL e telefone do golpe é um indicador de comprometimento. As ações recomendadas são bloquear os domínios no DNS e no proxy, adicionar os indicadores à watchlist do SIEM, procurar acessos de usuários internos a esses endereços e notificar o provedor de hospedagem ou o registrador para derrubada do site.

## Domínios de vida curta
Campanhas de phishing costumam registrar domínios novos a cada onda de mensagens e abandoná-los em poucos dias. Um domínio com menos de 30 dias de registro, associado a uma marca conhecida, merece prioridade na triagem.
