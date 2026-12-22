# Home Deck

🇬🇧 English · 🇧🇷 [Português](README.pt-BR.md)

An Elgato Stream Deck plugin (tested on the Neo) that controls Tuya devices through the Tuya Cloud
and triggers Alexa routines through Voice Monkey. Written in TypeScript with the official SDK.

## Features

- **Tuya device**: lists the devices on your account (names as shown in the app) and toggles them.
  Multi-channel devices (wall switches) appear as "Device - Channel". The key icon shows the state.
- **Pulse**: for dry-contact modules (gate openers). Turns on, waits, turns off, and never retries the command.
- **Hold to activate**: per-key option (~1 s, with a progress ring). Defaults to "yes" in pulse mode.
- **Tuya scene** (Tap-to-Run): triggers scenes, handy for IR remotes.
- **Voice Monkey**: fires a trigger for Alexa (e.g. a "in a meeting" notice).
- **API validity**: shows "expires in N days" and warns before the IoT Core subscription runs out (you type the date).
- **Offline alert**: a key turns red when its device goes offline (on by default for gates).
- **Gate open/closed**: link a contact sensor to a gate key and it shows Open/Closed after each pulse.
- **Tuya sensor**: temperature, humidity, door open/closed or battery on a key.
- **Tuya group**: one key turns several devices on/off (gates are never listed).
- **Tuya dimmer**: brightness or color temperature in N steps per tap (then off), or + / − keys.
- **Info Bar** (Stream Deck Neo, needs Stream Deck 7.6+): up to 3 blocks with API validity, sensor readings or device state.
- **Languages**: English or Portuguese (Setup > Language, default follows Stream Deck).
- **Setup**: an action that stores keys and the expiry date, with no terminal needed.
- Selectable icons. Failures (no internet, offline device, expired API) are shown on the key.

## Requirements

- Windows, Stream Deck 7.1 or newer, Node.js 24+ (development only).
- A project on the [Tuya IoT Platform](https://iot.tuya.com) with your app account linked
  (Devices > Link App Account) and the IoT Core service enabled.
- Optional: a [Voice Monkey](https://voicemonkey.io) account (API v3).

## Installation

1. Download `com.andre.homedeck.streamDeckPlugin` from the [latest release](https://github.com/andrecosta02/home-deck/releases/latest) (or build it with `npm run build` and `npx streamdeck pack com.andre.homedeck.sdPlugin`).
2. Double-click the file and confirm in Stream Deck.
3. Drag **Setup** (Configurar) onto a key and enter: data center, Access ID, Access Secret
   (and the Voice Monkey token, if you use it). Use **Test connection**.
4. Drag the other actions and pick the device, scene or trigger in each key's inspector.

## Security

- Keys are **never in the code, in Git or in the Stream Deck profile**.
  They are encrypted with DPAPI (current Windows user) in `%APPDATA%\HomeDeck\secrets.dat`.
- The setup panel never receives the saved values back.
- On another PC or Windows user you must enter the keys again.
- One read cycle: a single call lists every device every 10 minutes (min. 5, configurable), shared by all keys, to respect the free ~26,000 calls/month quota.

## Development

```powershell
npm install
npm run typecheck
npm run build                 # builds com.andre.homedeck.sdPlugin/bin/plugin.js
npx streamdeck link com.andre.homedeck.sdPlugin   # load the folder in Stream Deck
npx streamdeck restart com.andre.homedeck
```

Useful scripts: `npm run setup` (keys from the terminal), `npm run devices` (list devices),
`npm run icons` (regenerate icons).

## Disclaimer

- Personal project, not affiliated with Elgato, Tuya or Voice Monkey.
- Tuya's free IoT Core subscription expires and must be extended in the portal
  (Cloud > Cloud Services > IoT Core > Extend Trial Period).
- Use pulse mode and hold-to-activate for gates and other sensitive actuators, at your own risk.

## License

[MIT](LICENSE)
