import { getLang, t } from "./i18n.js";

/** Icones de tecla (viewBox 24x24, tracado). `label` = [ingles, portugues], mostrado no menu do painel. */
export const ICONS: Record<string, { label: [string, string]; svg: string }> = {
  bulb:     { label: ["Bulb", "Lâmpada"], svg: `<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>` },
  lamp:     { label: ["Lamp", "Luminária"], svg: `<path d="M6 21h12M12 21v-7M5 14h14l-3-9H8z"/>` },
  spot:     { label: ["Spotlight", "Refletor"], svg: `<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>` },
  sun:      { label: ["Brightness", "Brilho"], svg: `<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/>` },
  plug:     { label: ["Outlet", "Tomada"], svg: `<path d="M9 2v6M15 2v6M6 8h12v3a6 6 0 0 1-12 0V8zM12 17v5"/>` },
  charger:  { label: ["Charger", "Carregador"], svg: `<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 11v2M7 10v4M11 10v4"/>` },
  switch:   { label: ["Switch", "Interruptor"], svg: `<rect x="6" y="3" width="12" height="18" rx="2"/><rect x="10" y="7" width="4" height="6" rx="1"/>` },
  power:    { label: ["On/off", "Liga/desliga"], svg: `<path d="M12 3v9M6.5 6.5a8 8 0 1 0 11 0"/>` },
  fan:      { label: ["Fan", "Ventilador"], svg: `<circle cx="12" cy="12" r="1.5"/><path d="M12 10.5C12 6 10 3 8 3.5S6.5 8 10.5 11M13.5 12c4.5 0 7.5 2 7 4s-4.5 1.5-8-1.5M12 13.5C12 18 14 21 16 20.5s1.5-4.5-2.5-8M10.5 12C6 12 3 10 3.5 8s4.5-1.5 8 1.5"/>` },
  ac:       { label: ["Air conditioner", "Ar-condicionado"], svg: `<rect x="3" y="4" width="18" height="8" rx="2"/><path d="M7 16c0 2 2 2 2 4M12 16c0 2 2 2 2 4M17 16c0 2 2 2 2 4"/>` },
  tv:       { label: ["TV", "TV"], svg: `<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>` },
  computer: { label: ["Computer", "Computador"], svg: `<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M2 20h20"/>` },
  gate:     { label: ["Gate", "Portão"], svg: `<path d="M3 21V5M21 21V5M3 8h18M3 14h18M8 8v13M13 8v13M18 8v13"/>` },
  door:     { label: ["Door", "Porta"], svg: `<rect x="6" y="3" width="12" height="18"/><circle cx="15" cy="12" r=".8"/>` },
  lock:     { label: ["Padlock", "Cadeado"], svg: `<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>` },
  thermo:   { label: ["Thermometer", "Termômetro"], svg: `<path d="M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z"/>` },
  drop:     { label: ["Humidity", "Umidade"], svg: `<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>` },
  rooms:    { label: ["Group / room", "Grupo / cômodo"], svg: `<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/>` },
  play:     { label: ["Scene / play", "Cena / play"], svg: `<path d="M8 5l11 7-11 7z"/>` },
  speaker:  { label: ["Alexa / sound", "Alexa / som"], svg: `<path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a9 9 0 0 1 0 12"/>` },
  mic:      { label: ["Meeting", "Reunião"], svg: `<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>` },
  bell:     { label: ["Doorbell / alert", "Campainha / aviso"], svg: `<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>` },
};

/** Itens do menu "Icone" do painel. */
export const iconItems = () => [
  { label: t("iconAuto"), value: "" },
  ...Object.entries(ICONS).map(([value, i]) => ({ label: i.label[getLang() === "pt" ? 1 : 0], value })),
];
