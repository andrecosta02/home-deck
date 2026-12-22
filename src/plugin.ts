import streamDeck from "@elgato/streamdeck";
import { ApiExpiry } from "./actions/api-expiry.js";
import { Dimmer } from "./actions/dimmer.js";
import { Group } from "./actions/group.js";
import { Infobar } from "./actions/infobar.js";
import { Sensor } from "./actions/sensor.js";
import { Setup } from "./actions/setup.js";
import { TuyaDevice } from "./actions/tuya-device.js";
import { TuyaScene } from "./actions/tuya-scene.js";
import { VoiceMonkey } from "./actions/voicemonkey.js";
import { initSettings } from "./core/settings.js";

streamDeck.actions.registerAction(new Setup());
streamDeck.actions.registerAction(new TuyaDevice());
streamDeck.actions.registerAction(new Group());
streamDeck.actions.registerAction(new Dimmer());
streamDeck.actions.registerAction(new Sensor());
streamDeck.actions.registerAction(new TuyaScene());
streamDeck.actions.registerAction(new VoiceMonkey());
streamDeck.actions.registerAction(new ApiExpiry());
streamDeck.actions.registerAction(new Infobar());

streamDeck.connect().then(initSettings);
