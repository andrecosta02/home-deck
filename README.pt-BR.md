# Home Deck
🇬🇧 [English](README.md) · 🇧🇷 Português

Plugin para Elgato Stream Deck (testado no Neo) que controla dispositivos Tuya pela nuvem
e dispara rotinas do Alexa via Voice Monkey. Escrito em TypeScript com o SDK oficial.

## Recursos

- **Dispositivo Tuya**: lista os dispositivos da sua conta (nomes do app) e liga/desliga.
  Dispositivos com vários canais (interruptores) aparecem como "Dispositivo - Canal".
  O ícone da tecla mostra o estado.
- **Pulso**: para módulos de contato seco (portão). Liga, espera e desliga, sem nunca repetir o comando.
- **Segurar para acionar**: opção por tecla (~1 s, com anel de progresso). Padrão "sim" no modo pulso.
- **Cena Tuya** (Tap-to-Run): dispara cenas, útil para controles IR.
- **Voice Monkey**: aciona um gatilho para a Alexa (ex.: aviso de reunião).
- **Validade da API**: mostra "expira em N dias" e avisa antes do vencimento do IoT Core (data digitada por você).
- **Alerta offline**: a tecla fica vermelha quando o dispositivo sai do ar (ligado por padrão no portão).
- **Portão aberto/fechado**: ligue um sensor de contato à tecla do portão e ela mostra Aberto/Fechado depois de cada pulso.
- **Sensor Tuya**: temperatura, umidade, porta aberta/fechada ou bateria na tecla.
- **Grupo Tuya**: uma tecla liga/desliga vários dispositivos (portões nunca aparecem).
- **Brilho Tuya**: brilho ou temperatura da luz em N etapas por toque (depois desliga), ou teclas + / −.
- **Barra de informações** (Stream Deck Neo, exige Stream Deck 7.6+): até 3 blocos com validade da API, leitura de sensores ou estado de dispositivos.
- **Idiomas**: inglês ou português (Configurar > Idioma, padrão segue o Stream Deck).
- **Configurar**: ação que guarda as chaves e a data de validade, sem terminal.
- Ícones selecionáveis; falhas (sem internet, dispositivo offline, API expirada) aparecem na tecla.

## Requisitos

- Windows, Stream Deck 7.1 ou superior, Node.js 24+ (só para desenvolver).
- Projeto no [Tuya IoT Platform](https://iot.tuya.com) com a conta do app vinculada
  (Devices > Link App Account) e o serviço IoT Core ativo.
- Opcional: conta no [Voice Monkey](https://voicemonkey.io) (API v3).

## Instalação

1. Baixe `com.andre.homedeck.streamDeckPlugin` na [última release](https://github.com/andrecosta02/home-deck/releases/latest) (ou gere com `npm run build` e `npx streamdeck pack com.andre.homedeck.sdPlugin`).
2. Dê dois cliques no arquivo e confirme no Stream Deck.
3. Arraste **Configurar** para uma tecla e informe: data center, Access ID, Access Secret
   (e o token do Voice Monkey, se usar). Use **Testar conexão**.
4. Arraste as demais ações e escolha dispositivo, cena ou gatilho no painel de cada tecla.

## Segurança

- As chaves **não ficam no código, no Git nem no perfil do Stream Deck**.
  São cifradas com DPAPI (usuário atual do Windows) em `%APPDATA%\HomeDeck\secrets.dat`.
- O painel de configuração nunca recebe os valores salvos de volta.
- Em outro PC ou usuário do Windows é preciso informar as chaves novamente.
- Um único ciclo de leitura: uma chamada lista todos os dispositivos a cada 10 minutos (mín. 5, configurável), compartilhada por todas as teclas, para respeitar a cota gratuita de ~26.000 chamadas/mês.

## Desenvolvimento

```powershell
npm install
npm run typecheck
npm run build                 # gera com.andre.homedeck.sdPlugin/bin/plugin.js
npx streamdeck link com.andre.homedeck.sdPlugin   # carrega a pasta no Stream Deck
npx streamdeck restart com.andre.homedeck
```

Scripts úteis: `npm run setup` (chaves pelo terminal), `npm run devices` (lista dispositivos),
`npm run icons` (regera os ícones).

## Avisos

- Projeto pessoal, sem vínculo com Elgato, Tuya ou Voice Monkey.
- A assinatura gratuita do IoT Core da Tuya expira e precisa ser estendida no portal
  (Cloud > Cloud Services > IoT Core > Extend Trial Period).
- Use o modo pulso e o "segurar" em portões e outros acionamentos sensíveis, por sua conta e risco.

## Licença

[MIT](LICENSE)
