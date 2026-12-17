# Engagefully

**Engagefully** by [Makefully](https://makefullystudios.com) turns keyboard, gamepad, pointer, and other devices into a single controller of typed actions (Button, Joystick, Pointer, …), plus a logical **ActionMap** for named game actions.

> **1.x** — ESM-only package with shipped TypeScript types.

## Install

```bash
npm install @makefully/engagefully
```

ESM-only (`"type": "module"`). Bundlers (Vite, etc.) may need the Node `events` polyfill — it is declared as a dependency. TypeScript picks up types from the package `exports.types` entry (no separate `@types` package). The old webpack `lib/` script-tag bundle was removed in 1.0.

## Quickstart

```js
import {
  Controller,
  ActionMap,
  devices,
  quantizeStick,
  focusGate,
  onFocusLoss,
} from '@makefully/engagefully';

const controller = new Controller([
  new devices.KeyboardDevice(),
  new devices.GamepadDevice(),
]);

const actions = new ActionMap(controller, {
  take: ['Space', 'AButton'],
  drop: ['KeyF', 'BButton'],
  move: [
    { control: 'KeyW', data: { offset: 0 } },
    { control: 'KeyE', data: { offset: 1 } },
  ],
}, {
  enabled: focusGate({ extra: () => helpOpen }),
  preventDefault: true,
  autoTick: true,
});

actions.on('take:pressed', () => { /* pickup */ });
actions.on('move:pressed', (e) => { /* e.data.offset */ });
actions.on('move:held', (e) => { /* each frame while held */ });
actions.on('move:released', () => { /* stop chaining */ });

// Stick → N sectors (game maps sector → direction):
controller.on('LeftStick', (event) => {
  const q = quantizeStick(event.x, event.y, { sectors: 6, deadzone: 0.35 });
  // q?.sector → 0..5 or null in deadzone
});

// Preferred input method for glyphs / instructional VO:
controller.on('input-precedence-updated', (methods) => {
  // methods[0] === controller.preferredInput → 'keyboard' | 'gamepad' | 'touch' | …
});
```

### Input precedence

`Controller` tracks which input method the player used most recently (Platypus-style):

- `controller.inputPrecedence` — ordered list; **index 0 is preferred**
- `controller.preferredInput` — same as `inputPrecedence[0]`, or `null`
- `input-precedence-updated` — fires when the preferred method changes

Methods come from device activity (`keyboard`, `gamepad`, `mouse` / `touch` / `pen` via pointer, `speech`, …). Gamepad connect and speech mic-arm (`setActive(true)`) also bump preference. Turning a method off does not demote it.

### Lifecycle

Call `device.destroy()` (or `controller.dispose()`, which destroys all attached devices) when tearing down a scene / HMR. `ActionMap.dispose()` remains separate for map listeners. Gamepad polling is **refcounted**: it starts when the first `GamepadDevice` is constructed (and seeds already-connected pads) and stops when the last instance is destroyed.

### Engine tick + remapping

```js
const actions = new ActionMap(controller, {
  jump: ['Space', 'AButton'],
  move: [{ control: 'LeftStick', sectors: 8 }],
}, { autoTick: false, enabled: focusGate() });

// Drive :held from your game loop:
function tick () {
  actions.tick();
}

// Runtime remap (e.g. settings UI / SpringRoll keyBinding bridge):
actions.rebind('jump', ['KeyJ', 'AButton']);
actions.setBindings({ jump: ['Space'], move: ['KeyW'] });

// Persist / restore (app-owned storage — Engagefully does not write localStorage):
const KEY = 'mygame.actionBindings';
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || '');
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
    actions.setBindings(saved);
  }
} catch (_) { /* keep defaults */ }

// after settings UI remaps:
localStorage.setItem(KEY, JSON.stringify(actions.getBindings()));
```

### VirtualDevice

Inject synthetic Button / Throttle / Joystick input (HUD, on-screen sticks, sliders, tests) without Pixi knowledge:

```js
const virtual = new devices.VirtualDevice();
const controller = new Controller([
  new devices.KeyboardDevice(),
  new devices.GamepadDevice(),
  virtual,
]);

virtual.press('Jump');
virtual.release('Jump');
virtual.setThrottle('Boost', 0.7);          // same Throttle path as LeftTrigger
virtual.setJoystick('VirtualStick', 0, -1); // same Joystick path as LeftStick
```

Use **one** `VirtualDevice` per host (HUD + tests + AI injectors). Same-screen seats are separate **control ids** (`P1Jump` / `P2Jump`), not separate device instances.

Held keyboard / pointer / ActionMap state also clears on focus-loss (`blur`, `pagehide`, tab `visibilityState === 'hidden'`, and `contextmenu`). Devices synthesize physical releases so `poll()` and `:released` stay consistent when the browser swallows `keyup` / `pointerup`. Speech recognition disarms on hide/blur only (not right-click).

### Physical control ids

| Device | Examples |
|--------|----------|
| Keyboard | `KeyW`, `Space`, `ArrowUp` (`event.code`) |
| Gamepad | Unprefixed `AButton`, `LeftStick`, … (any pad, single-player); seat ids `Pad0.AButton`, `Pad1.LeftStick`, … (`padControl(index, face)`); triggers are `Throttle` 0..1 |
| Pointer | `Pointer` |
| Wheel | `Wheel` (`deltaX` / `deltaY` / `deltaZ`, `deltaMode`, cursor `x` / `y`) |
| Speech (experimental) | `SpeechTranscript` (`Data`); mapped ids e.g. `SayTake` (`Button`), `SayThrottle` (`Amount`), `SayMoveStick` (`Joystick`) |

You can still listen to physical ids on `Controller` directly (`KeyW:pressed`, `poll('Space')`).

### Local multiplayer (two gamepads)

Bind seats to `Pad{N}.*` only (unprefixed faces merge every pad—fine for single-player, wrong for seats):

```js
import { ActionMap, Controller, devices, padControl } from '@makefully/engagefully';

const controller = new Controller([
  new devices.KeyboardDevice(),
  new devices.GamepadDevice(),
]);

const actions = new ActionMap(controller, {
  'p1-jump': ['Space', padControl(0, 'AButton')],
  'p2-jump': ['Enter', padControl(1, 'AButton')],
  'p1-move': [{ control: padControl(0, 'LeftStick'), sectors: 8 }],
  'p2-move': [{ control: padControl(1, 'LeftStick'), sectors: 8 }],
});
```

### Throttle

`Throttle` is a **0..1** intensity axis (gamepad L2/R2, levers, …). It emits on value change like `Amount`, and also `:pressed` / `:released` when leaving or returning to idle (`0`) so it can bind into ActionMap like a button while still exposing analog `poll()` / event values.

### Wheel

`Wheel` is a typed action for scroll ticks (mouse wheel, trackpad scroll, or any device that emits `type: 'Wheel'`). Unlike `Amount` / `Joystick`, it **emits on every update** so repeated identical deltas still fire.

```js
const wheel = new devices.WheelDevice(window, 'Wheel', { preventDefault: true });
const controller = new Controller([wheel /*, … */]);

controller.on('Wheel', (e) => {
  // e.deltaY > 0 → scroll down (typical); e.deltaMode is DOM delta mode
});
```

### SpeechDevice (experimental)

Wraps the Web Speech API. Does **not** auto-start — call `setActive(true)` / `start()` after a user gesture (mic UI stays app-owned). Chromium has the best support. Requires a secure context (HTTPS / localhost).

- Final transcripts emit as `Data` on `SpeechTranscript` (`value.text`, `value.isFinal`, `value.matchedControls`).
- Phrase `mappings` emit typed controls: `Button` (momentary press/release for ActionMap), or latched `Amount` / `Joystick` / `Dial` (clear with another mapping or `releaseMs`).
- **`processLocally`** (default `false`) — mirrors `SpeechRecognition.processLocally` (Chrome 139+ / Edge 139+). When `true`, recognition must stay on-device; the browser will not fall back to the cloud. If `available()` reports the language pack is not ready, Engagefully will not start and disarms the mic (call `SpeechDevice.install()` after a user gesture, then `setActive(true)` again).
- Helpers: `SpeechDevice.processLocallySupported()`, `SpeechDevice.available({ langs, processLocally, quality })`, `SpeechDevice.install({ langs, quality })`. Optional `speechQuality` (`'command'` | `'dictation'` | `'conversation'`) is passed through when querying on-device availability for this device.
- **Matching:** normalized **exact** phrase match first. If that misses and `semanticMatch` is on (default `true`), Engagefully uses the browser **Prompt API** (`LanguageModel`) when available to pick among the **same** `mappings` — no second intent table. Values (`value` / `x` / `y` / `releaseMs`) stay on the mapping; the model only chooses a `control`.
- **Phrases are exact keys and semantic hints.** Include short synonyms and natural variants so exact match catches common wording and the on-device model can resolve paraphrases (e.g. `phrases: ['take', 'grab', 'pick up']` helps `"pick that up"` → `SayTake`).
- **Availability:** `LanguageModel` is supported in Chrome (shipped) and Edge (developer preview / origin trial). Firefox and Safari do not expose it — semantic matching no-ops there (exact-only). Check `SpeechDevice.semanticMatchSupported()` or `devices.languageModelSupported`. On-device inference is free (no API key); the browser may download a model on first use and needs capable hardware / disk.
- Opt out with `semanticMatch: false`, or supply `matchIntent(text, mappings, signal)` for a custom matcher (remote / local LLM, embeddings, etc.). `semanticTimeoutMs` (default `1500`) bounds deferred finals while semantic match runs.
- Use `matchedControls` to skip chat when a command consumed the line.

```js
const speech = new devices.SpeechDevice({
  processLocally: true, // require on-device; omit / false to allow cloud
  // semanticMatch: true by default; set false to disable LanguageModel
  mappings: [
    { control: 'SayTake', type: 'Button', phrases: ['take', 'grab', 'pick up'] },
    { control: 'SayThrottle', type: 'Amount', phrases: ['slow down'], value: 0.25 },
    { control: 'SayMoveStick', type: 'Joystick', phrases: ['go north'], x: 0, y: -1 },
  ],
});
const controller = new Controller([speech /*, keyboard, gamepad */]);

// Optional: ensure the on-device language pack is installed (needs a user gesture).
if (await SpeechDevice.available({ lang: 'en-US', processLocally: true }) === 'downloadable') {
  await SpeechDevice.install({ lang: 'en-US' });
}
speech.setActive(true);

controller.on('SpeechTranscript', (e) => {
  if (!e.value?.isFinal || e.value.matchedControls?.length) return;
  // side-channel chat / logging
});
// With LanguageModel available, "pick that up" can match SayTake via semantic match.
```

### ActionMap

- Many physical controls → one logical action; `:pressed` / `:released` aggregate across bindings.
- Binding `data` is passed through on events (keep game-specific metadata in the game).
- `held(action)` / `heldEvent(action)` / `clearHeld()` / `dispose()`.
- `preventDefault: true` captures keyboard codes in the map so Space/arrows don’t scroll the page.
- `enabled` (e.g. `focusGate`) ignores presses while typing or when chrome blocks input.
- `clearHeld()` also runs automatically on focus-loss (including `contextmenu`) so `:held` does not stick after a right-click menu or tab hide.

### Utils

- **`quantizeStick(x, y, { sectors, deadzone, forward })`** → `{ sector }` or `null`
- **`focusGate({ extra })`** → `() => boolean` for `ActionMap` `enabled`
- **`onFocusLoss(handler, { contextmenu })`** → `dispose()`; shared blur/pagehide/visibility/(optional)contextmenu registration

## Devices

**First-class:** `KeyboardDevice`, `GamepadDevice`, `PointerDevice`, `WheelDevice`

**Also included (experimental):** `BLEDevice`, `FabricDevice`, `PixiDevice`, `PageDevice`, `SpeechDevice`

## Tests

```bash
npm test
```

Vitest + happy-dom. Watch mode: `npm run test:watch`.

## Publishing

Bump `package.json` `version`, add a `## [x.y.z]` section to `CHANGELOG.md`, push `main`. CI runs tests, emits `types/` via `tsc`, publishes to npm (OIDC trusted publisher), and creates a GitHub release `vX.Y.Z`.

## License

MIT
