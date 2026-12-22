# Home Deck: plano e arquitetura

## Correções ao briefing
- **SDK Elgato**: versão atual `@elgato/streamdeck` 2.x. Exige Node.js 24+ e Stream Deck 7.1+. Seu Node (v24.24) serve. Docs antigas citam Node 20; ignorar.
- **Voice Monkey**: a API v2 está obsoleta. A atual é a v3 (`api-v3.voicemonkey.io`, endpoints `/trigger`, `/announce`). Token v2 não funciona na v3; é preciso criar um token novo em app.voicemonkey.io/tokens. Formato exato a confirmar na doc oficial na etapa 3.
- **Renovação Tuya**: o caminho que você citou (Cloud > Cloud Services > IoT Core > My Subscriptions > Subscribed Resources > Extend Trial Period) bate com relatos. A extensão é de até 6 meses por pedido, com resposta em cerca de 1 dia útil. Sua data "abril de 2027" é plausível, mas confira no portal.
- **Cota**: não achei número oficial. Um site de terceiros fala em 26 mil chamadas/mês, 50 dispositivos e uso não comercial no Trial. Confirmar no portal (etapa 2). O uso do plugin é bem abaixo disso.
- **Neo**: a barra de informação e os botões de toque são do próprio app (página/navegação). Provavelmente o plugin só controla as 8 teclas. A confirmar no manifesto/doc.
- **Erro 28841002**: confirmado por relatos como "assinatura expirada / precisa renovar IoT Core".

## Arquitetura
```
src/
  actions/        tuya-device.ts, voicemonkey.ts, api-expiry.ts   (só UI + eventos de tecla)
  core/
    hold.ts       lógica de segurar p/ acionar (keyDown/keyUp + timer, trava anti-repetição)
    render.ts     ícones/estados SVG (ligado, desligado, offline, expirado, progresso do hold)
    secrets.ts    leitura das chaves fora do projeto
  providers/
    provider.ts   interface DeviceProvider { listDevices, getState, setSwitch, pulse }
    tuya-cloud.ts fase 1 (assinatura HMAC-SHA256, token, cache do token)
    tuya-local.ts fase 2 (opcional)
  voicemonkey/client.ts
ui/               property inspectors (HTML) com menu de dispositivos vindo da API
```
Ações trocam de nuvem para local só pelo `DeviceProvider`.

## Decisões
- **Chamadas Tuya**: `fetch` + assinatura própria (poucas dependências). Endpoints a validar no script da etapa 2: token, lista de dispositivos do usuário vinculado, status e comandos.
- **Estado**: consulta ao exibir a tecla, após comando e em intervalo longo (ex.: 10 min, configurável). Erros mapeados para o visual da tecla: sem internet, hub offline, dispositivo offline, expirado (28841002), cota esgotada.
- **Hold**: `keyDown` inicia timer de ~1 s com barra de progresso; `keyUp` antes disso cancela; ao disparar, marca "já acionado" até o `keyUp`. Padrão "sim" para portão.
- **Portão**: primeiro verificar no app/API se o módulo está em modo pulso (inching). Se não estiver: liga, aguarda e desliga em bloco `finally`. **Nunca** repetir comando de portão que falhou ou expirou (sem retry, e a tecla bloqueia reenvio por alguns segundos).
- **Aviso de validade**: data digitada na config; alerta amarelo a 15 dias, vermelho "expirado" com data vencida ou erro 28841002.
- **Rede/casa nova**: IP do hub e região/endpoint configuráveis; nada fixo no código.

## Segredos (preciso da sua decisão)
Os "global settings" do Stream Deck ficam em texto puro no perfil. Opções:
1. Arquivo `%APPDATA%\HomeDeck\secrets.json`, fora do projeto e do Git (simples, recomendado para começar).
2. Mesmo arquivo, mas protegido com DPAPI do Windows (só seu usuário decifra).
Em ambos, `.gitignore` e `.env.example` sem valores.

## Fase 2 (local)
Subdispositivos Zigbee atrás do hub costumam não funcionar bem com TuyAPI puro (ele fala com dispositivos Wi-Fi; gateways exigem endereçar o `cid` do subdispositivo). Probabilidade média/baixa. Teste isolado com a lâmpada só se você quiser, depois do plugin na nuvem.

## Etapas
1. Este plano (você aprova).
2. Script Node: conferir projeto Tuya (data center, vínculo da conta do app, cota, validade), listar dispositivos, ligar/desligar a lâmpada.
3. Scaffold do plugin (CLI oficial) + ação Tuya + ação Voice Monkey + aviso de validade.
4. Segurar para acionar + pulso do portão.
5. Empacotar (`streamdeck pack`) e instalar no Windows.
6. Teste local (opcional).

## O que preciso de você para a etapa 2
- Data center do projeto (portal Tuya > Project > Overview). Para Brasil costuma ser Western America ou Eastern America.
- Access ID e Access Secret: **coloque você mesmo** no arquivo de segredos que eu criar; não os cole no chat.
- Um UID/ID de dispositivo da lâmpada (o script lista, então pode vir depois).
- Modelo exato do hub (T1?) e do módulo de contato seco do portão.
