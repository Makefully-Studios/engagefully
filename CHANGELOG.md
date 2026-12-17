# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

## [1.5.0] - 2026-12-17

### Added

- **SpeechDevice `processLocally`** — mirrors `SpeechRecognition.processLocally` (default `false`); when `true`, recognition must stay on-device
- `SpeechDevice.processLocallySupported()`, `SpeechDevice.available()`, `SpeechDevice.install()`, optional `speechQuality`

### Notes

- With `processLocally: true`, Engagefully refuses to start when `available()` reports the language pack is not ready (call `install()` first). The browser will not fall back to the cloud when local processing is required

## [1.4.0] - 2026-12-15

### Added

- `ActionMap.getBindings()` — JSON-serializable snapshot of the current bindings (same shape as the constructor / `setBindings`). Apps can persist with `JSON.stringify` / `localStorage` themselves; see README

## [1.3.0] - 2026-12-09

### Added

- **SpeechDevice semantic matching** via the browser Prompt API (`LanguageModel`) when available (Chrome; Edge developer preview). Exact phrase match runs first; on miss, the model picks among the same `mappings` / `phrases` (no second intent table)
- `semanticMatch` (default `true`; set `false` to opt out), `matchIntent` custom async matcher, `semanticTimeoutMs` (default 1500)
- `SpeechDevice.semanticMatchSupported()` and `devices.languageModelSupported`
- Unmatched finals defer `SpeechTranscript` until semantic resolve/timeout when a matcher can run; without `LanguageModel` / `matchIntent`, behavior stays immediate exact-only

### Notes

- Firefox and Safari do not expose `LanguageModel`; semantic match no-ops there. Prefer richer `phrases` (synonyms / natural variants) as both exact keys and semantic hints

## [1.2.0] - 2026-12-07

### Added

- **Gamepad seats:** each pad emits `Pad{index}.{Face}` (`Pad0.AButton`, `Pad1.LeftStick`, …) for local multiplayer, plus the unprefixed face (`AButton`, …) as a single-player “any pad” alias
- `padControl(index, face)` helper and `devices.padControl`
- Events include `padIndex` and `face` for debugging

### Notes

- One shared `VirtualDevice` per host remains correct for HUD / AI; namespace **control ids** (and ActionMap actions) per seat—do not create a VirtualDevice per widget or player

## [1.1.0] - 2026-12-07

### Added

- Public `ActionMap.tick()` for engine-driven `:held` when `autoTick: false`
- `ActionMap.setBindings()` / `ActionMap.rebind(action, controls)` for runtime remapping
- Stick → ActionMap bindings: `{ control: 'LeftStick', sectors: 8 }` (optional `sector`, `deadzone`, `forward`); events include `data.sector`
- `VirtualDevice` — `press` / `release` (Button), `setThrottle` (Throttle 0..1), and `setJoystick` (Joystick) for HUD, virtual sticks/sliders, tests, and AI
- Refcounted gamepad polling: starts on `GamepadDevice` construct (seeds already-connected pads) and stops when the last device is destroyed

### Changed

- `devices` export includes `VirtualDevice`

## [1.0.1] - 2026-12-07

### Fixed

- Release stuck held input when the browser swallows `keyup` / `pointerup`: ActionMap `clearHeld`, KeyboardDevice synthetic Button releases, and PointerDevice press clear on `blur` / `pagehide` / tab hidden / `contextmenu`
- PointerDevice also releases on `pointercancel` and `lostpointercapture`
- SpeechDevice disarms recognition on blur/pagehide/visibility hidden (not on `contextmenu`)

### Added

- `onFocusLoss(handler, { contextmenu })` util (per-registration dispose) exported from the package root

## [1.0.0] - 2026-12-02

### Breaking

- Package is **ESM-only** (`"type": "module"`) with explicit `.js` import specifiers
- Removed the webpack `lib/engagefully.js` browser bundle (and webpack/babel toolchain)
- Prefer `import` from `@makefully/engagefully` via your bundler or Node ESM
- `PageDevice` / `PageAction` use native `BroadcastChannel` (removed `broadcast-channel` dependency)

### Added

- Shipped TypeScript declarations (`types/`) generated from JSDoc + `checkJs`
- Device `destroy()` lifecycle; `Controller.dispose()` destroys attached devices

## [0.5.0] - 2026-12-02

### Added

- `Wheel` action — scroll/wheel ticks (`deltaX` / `deltaY` / `deltaZ`, `deltaMode`); emits on every update
- `WheelDevice` — DOM `wheel` events (mouse / trackpad scroll) with optional `preventDefault`
- `Throttle` action — intensity axis clamped to `0..1` with `:pressed` / `:released` at idle (0) edges

### Changed

- Gamepad `LeftTrigger` / `RightTrigger` (L2/R2) emit as `Throttle` instead of `Button`

## [0.4.2] - 2026-12-02

### Changed

- Slim webpack config (JS-only babel-loader; drop unused asset `file-loader` rules)
- Babel preset-env follows package `browserslist` (single target source of truth)
- Refresh `@babel/core`, `@babel/preset-env`, and `babel-loader`; remove unused `file-loader`
- Align CI Node to 24 (same as release); release workflow continues to run `npm test` before publish

## [0.4.1] - 2026-12-02

### Changed

- Build targets evergreen ES modules (drop IE11 / legacy Android-iOS Babel targets)
- Remove deprecated `@babel/polyfill` from the webpack bundle entry

## [0.4.0] - 2026-12-02

### Added

- Input precedence on `Controller`: `inputPrecedence`, `preferredInput`, `noteInput()`, and `input-precedence-updated` (most recent method at index 0)
- Device `inputMethod` defaults (`keyboard` / `gamepad` / `pointer` / `speech`); pointer refined via `pointerType`
- `input-activity` on gamepad connect and SpeechDevice mic arm (`setActive(true)` / `start()`)

## [0.3.1] - 2026-12-01

### Added

- Vitest unit tests for core controls, `Controller`, `ActionMap`, utils, devices, and `SpeechDevice`; `npm test` / CI workflow
- Device contract tests for `KeyboardDevice`, `GamepadDevice`, `PointerDevice`; smoke tests for experimental `PageDevice`, `FabricDevice`, `PixiDevice`, `BLEDevice`

### Fixed

- `PixiDevice` pointer-up listener referenced undefined `options` (always bind `pointerup`)

## [0.3.0] - 2026-12-01

### Added

- `SpeechDevice` (experimental) — Web Speech API device: `SpeechTranscript` as `Data`, typed phrase `mappings` (`Button` / `Amount` / `Joystick` / `Dial`), hardened start/stop lifecycle (`setActive`, `start`/`stop`, `destroy`)

## [0.2.1] - 2026-11-20

### Fixed

- Verify npm Trusted Publisher OIDC publish from GitHub Actions `release.yml`

## [0.2.0] - 2026-11-20

### Added

- `ActionMap` — bind many physical controls to named logical actions (`:pressed` / `:released` / `:held`), with aggregate hold state, blur clear, optional `preventDefault`, and `autoTick`
- `quantizeStick(x, y, { sectors, deadzone, forward })` — pure stick → sector helper
- `focusGate({ extra })` — `enabled` predicate that skips editable focus (+ optional chrome gate)

### Changed

- README quickstart centers on ActionMap + utils alongside raw Controller events

## [0.1.0] - 2026-11-20

### Added

- Public `@makefully/engagefully` package metadata, MIT license, and Keep-a-Changelog
- GitHub Actions `release.yml`: version-bump on `main` → npm OIDC publish + GitHub release
- README quickstart for Controller + Keyboard/Gamepad

### Changed

- Package name from `engagefully` to `@makefully/engagefully`
