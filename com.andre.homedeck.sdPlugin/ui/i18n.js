/* Traduz os paineis. O idioma vem do plugin (Configurar > Idioma; "Automatico" segue o Stream Deck). */
(function () {
  const D = {
    en: {
      device: "Device", chooseDevice: "Choose a device", type: "Type", icon: "Icon", hold: "Hold", alert: "Offline alert",
      gateSensor: "Open/closed sensor", gateNote: "Gates only: pick the contact sensor that reports open/closed.",
      loading: "Loading...", scene: "Scene", chooseScene: "Choose a scene",
      keyName: "Key name", keyNamePh: "E.g.: In a meeting", triggerId: "Trigger ID", triggerPh: "Routine Trigger ID (Voice Monkey console)",
      vmNote: "The token is stored encrypted for your Windows user (set it in the Setup action), not here.",
      apiExpires: "API expires on", warnDays: "Warn (days)",
      expiryNote: "IoT Core expiry date from the Tuya portal. Shared by all validity keys and also editable in the Setup action.",
      dataCenter: "Data center", accessId: "Access ID", accessIdPh: "Access ID / Client ID", accessSecret: "Access Secret",
      vmToken: "Voice Monkey token", vmTokenPh: "v3 token (optional)", save: "Save keys", test: "Test connection",
      keepNote: "Empty fields keep the saved value.", saved: "✔ saved (leave empty to keep)", language: "Language", pollMin: "Check every (min)",
      pollNote: "How often the plugin reads all devices at once (min. 5). The free Tuya quota is about 26,000 calls per month.",
      renewed: "I renewed today", renewedNote: "Sets the expiry to today + 6 months after you extend the trial in the Tuya portal.",
      sensor: "Sensor", chooseSensor: "Choose a sensor", show: "Show",
      sensorNote: "Updated every few minutes together with all other keys; tap the key to refresh now.",
      name: "Name", groupNamePh: "E.g.: Living room", devices: "Devices",
      groupNote: "Turns everything off if any item is on; otherwise turns everything on. Gates are never listed.",
      light: "Light", chooseLight: "Choose a light", adjust: "Adjust", mode: "Mode", steps: "Steps", stepSize: "Step size (%)",
      dimNote: "Steps: with 5 steps each tap goes 20%, 40%… 100%, then off. Use two keys (+ and −) for the other modes.",
      colorOn: "On color", colorOff: "Off color", colorBg: "Background", resetColors: "Reset colors",
      colorNote: "Background is used by idle keys: scenes, Voice Monkey, sensors and gates. Text contrast adjusts automatically.",
      shows1: "Block 1: shows", shows2: "Block 2: shows", shows3: "Block 3: shows", infobarNote: "Stream Deck Neo info bar (needs Stream Deck 7.6+). Pick what each block shows; leave Empty to hide it. Uses Sensor when \"Shows\" is Sensor reading, Device when it is Device on/off.",
      customName: "Name (optional)", customNamePh: "Uses the app name",
      noPlugin: "Could not reach the plugin: ", saving: "Saving...", testing: "Testing...",
    },
    pt: {
      device: "Dispositivo", chooseDevice: "Escolha um dispositivo", type: "Tipo", icon: "Ícone", hold: "Segurar", alert: "Alerta offline",
      gateSensor: "Sensor aberto/fechado", gateNote: "Só para portões: escolha o sensor de contato que informa aberto/fechado.",
      loading: "Carregando...", scene: "Cena", chooseScene: "Escolha uma cena",
      keyName: "Nome na tecla", keyNamePh: "Ex.: Em reunião", triggerId: "ID do gatilho", triggerPh: "ID do Routine Trigger (console Voice Monkey)",
      vmNote: "O token fica cifrado no seu usuário do Windows (configure na ação Configurar), não aqui.",
      apiExpires: "API vence em", warnDays: "Avisar (dias)",
      expiryNote: "Data de vencimento do IoT Core no portal da Tuya. Vale para todas as teclas de validade e também pode ser editada na ação Configurar.",
      dataCenter: "Data center", accessId: "Access ID", accessIdPh: "Access ID / Client ID", accessSecret: "Access Secret",
      vmToken: "Token Voice Monkey", vmTokenPh: "Token v3 (opcional)", save: "Salvar chaves", test: "Testar conexão",
      keepNote: "Campos vazios mantêm o valor já salvo.", saved: "✔ salvo (deixe vazio para manter)", language: "Idioma", pollMin: "Consultar a cada (min)",
      pollNote: "De quanto em quanto tempo o plugin lê todos os dispositivos de uma vez (mín. 5). A cota gratuita da Tuya é de cerca de 26.000 chamadas por mês.",
      renewed: "Renovei hoje", renewedNote: "Define a validade para hoje + 6 meses depois que você estender o período de teste no portal da Tuya.",
      sensor: "Sensor", chooseSensor: "Escolha um sensor", show: "Mostrar",
      sensorNote: "Atualiza a cada alguns minutos junto com as demais teclas; toque na tecla para atualizar agora.",
      name: "Nome", groupNamePh: "Ex.: Sala", devices: "Dispositivos",
      groupNote: "Desliga tudo se algum item estiver ligado; senão liga tudo. Portões nunca aparecem na lista.",
      light: "Luz", chooseLight: "Escolha uma luz", adjust: "Ajustar", mode: "Modo", steps: "Etapas", stepSize: "Tamanho do passo (%)",
      dimNote: "Etapas: com 5 etapas cada toque vai a 20%, 40%… 100% e depois desliga. Use duas teclas (+ e −) para os outros modos.",
      colorOn: "Cor de ligado", colorOff: "Cor de desligado", colorBg: "Cor de fundo", resetColors: "Restaurar cores",
      colorNote: "O fundo vale para teclas em repouso: cenas, Voice Monkey, sensores e portões. O contraste do texto se ajusta sozinho.",
      shows1: "Bloco 1: mostra", shows2: "Bloco 2: mostra", shows3: "Bloco 3: mostra", infobarNote: "Barra de informações do Stream Deck Neo (exige Stream Deck 7.6+). Escolha o que cada bloco mostra; deixe Vazio para ocultar. Usa Sensor quando \"Mostra\" é Leitura de sensor, e Dispositivo quando é Dispositivo ligado/desligado.",
      customName: "Nome (opcional)", customNamePh: "Usa o nome do app",
      noPlugin: "Não consegui falar com o plugin: ", saving: "Salvando...", testing: "Testando...",
    },
  };
  let dict = D.en;
  const t = (k) => dict[k] ?? D.en[k] ?? k;
  function apply() {
    document.querySelectorAll("[data-i18n]").forEach((e) => { e.textContent = t(e.dataset.i18n); });
    document.querySelectorAll("[data-i18n-label]").forEach((e) => e.setAttribute("label", t(e.dataset.i18nLabel)));
    document.querySelectorAll("[data-i18n-ph]").forEach((e) => e.setAttribute("placeholder", t(e.dataset.i18nPh)));
    document.querySelectorAll("[data-i18n-loading]").forEach((e) => e.setAttribute("loading", t(e.dataset.i18nLoading)));
  }
  const ready = (async () => {
    try {
      const c = SDPIComponents.streamDeckClient;
      const r = await c.get("sendToPlugin", "sendToPropertyInspector", (m) => m.payload?.event === "getLang", { event: "getLang" });
      dict = D[(r.payload ?? r).lang] ?? D.en;
    } catch { dict = D.en; }
    apply();
  })();
  window.HD = { t, ready };
})();
