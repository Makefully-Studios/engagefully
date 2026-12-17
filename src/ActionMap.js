import EventEmitter from 'events';
import { onFocusLoss } from './utils/onFocusLoss.js';
import { quantizeStick } from './utils/quantizeStick.js';

/**
 * Normalize a binding entry.
 * @param {string|{ control: string, data?: *, sectors?: number, sector?: number, deadzone?: number, forward?: string }} entry
 */
function normalizeBinding (entry) {
    if (typeof entry === 'string') {
        return {
            control: entry,
            data: undefined,
            sectors: undefined,
            sector: undefined,
            deadzone: undefined,
            forward: undefined
        };
    }
    return {
        control: entry.control,
        data: entry.data,
        sectors: entry.sectors,
        sector: entry.sector,
        deadzone: entry.deadzone,
        forward: entry.forward
    };
}

/**
 * Keyboard-ish control ids use event.code shape (KeyW, Space, ArrowUp, Digit1, …).
 * Gamepad ids are named (AButton, LeftStick, UpDPad, …).
 */
function isKeyboardControl (control) {
    return (
        control.startsWith('Key') ||
        control.startsWith('Arrow') ||
        control.startsWith('Digit') ||
        control.startsWith('Numpad') ||
        control === 'Space' ||
        control === 'Enter' ||
        control === 'Escape' ||
        control === 'Tab' ||
        control === 'Backspace' ||
        control === 'ShiftLeft' ||
        control === 'ShiftRight' ||
        control === 'ControlLeft' ||
        control === 'ControlRight' ||
        control === 'AltLeft' ||
        control === 'AltRight'
    );
}

function isStickBinding (binding) {
    return typeof binding.sectors === 'number' && binding.sectors > 0;
}

/**
 * Synthetic hold id for a stick sector binding (unique per action/control/sector filter).
 * @param {{ control: string, sectors: number, sector?: number }} binding
 * @param {string} action
 * @param {number} activeSector
 */
function stickHoldId (binding, action, activeSector) {
    if (typeof binding.sector === 'number') {
        return `${binding.control}#${action}@${binding.sector}`;
    }
    return `${binding.control}#${action}*${activeSector}`;
}

/**
 * Map many physical controls onto named logical actions.
 *
 * @param {import('./Controller.js').default} controller
 * @param {Record<string, Array<string|{ control: string, data?: *, sectors?: number, sector?: number }>>} bindings
 * @param {{
 *   enabled?: () => boolean,
 *   preventDefault?: boolean,
 *   autoTick?: boolean,
 * }} [options]
 */
class ActionMap extends EventEmitter {
    constructor (controller, bindings = {}, options = {}) {
        super();

        this.controller = controller;
        this.enabled = typeof options.enabled === 'function'
            ? options.enabled
            : () => true;
        this.preventDefault = options.preventDefault !== false;
        this.autoTick = options.autoTick !== false;

        /** @type {Map<string, Array<ReturnType<typeof normalizeBinding>>>} */
        this._bindings = new Map();
        /** control → [{ action, data }] for Button/Throttle edges */
        this._controlIndex = new Map();
        /** action → Set of currently held control ids */
        this._heldByAction = new Map();
        /** action → last event payload while held (for :held ticks) */
        this._lastEvent = new Map();
        this._listeners = [];
        /** @type {Map<string, { sector: number | null, bindings: Array<{ action: string, binding: ReturnType<typeof normalizeBinding> }> }>} */
        this._stickState = new Map();
        this._disposed = false;
        this._wasEnabled = true;
        this._raf = 0;
        this._keyboardCodes = new Set();

        this._applyBindings(bindings);

        if (this.preventDefault) {
            this._onKeyDownCapture = (event) => {
                if (!this.enabled()) return;
                if (!this._keyboardCodes.has(event.code)) return;
                event.preventDefault();
            };
            window.addEventListener('keydown', this._onKeyDownCapture, true);
        }

        this._disposeFocusLoss = onFocusLoss(() => {
            this.clearHeld();
        }, { contextmenu: true });

        if (this.autoTick) {
            const tick = () => {
                if (this._disposed) return;
                this._raf = requestAnimationFrame(tick);
                this._emitHeld();
            };
            this._raf = requestAnimationFrame(tick);
        }
    }

    _clearBindingListeners () {
        for (const { event, fn } of this._listeners) {
            this.controller.off(event, fn);
        }
        this._listeners.length = 0;
    }

    _applyBindings (bindings) {
        this._clearBindingListeners();
        this._bindings = new Map();
        this._controlIndex = new Map();
        this._heldByAction = new Map();
        this._lastEvent = new Map();
        this._stickState = new Map();
        this._keyboardCodes = new Set();

        for (const [action, entries] of Object.entries(bindings)) {
            const list = (entries || []).map(normalizeBinding);
            this._bindings.set(action, list);
            this._heldByAction.set(action, new Set());

            for (const binding of list) {
                if (isKeyboardControl(binding.control)) {
                    this._keyboardCodes.add(binding.control);
                }

                if (isStickBinding(binding)) {
                    let state = this._stickState.get(binding.control);
                    if (!state) {
                        state = { sector: null, bindings: [] };
                        this._stickState.set(binding.control, state);
                        const onStick = (raw) => this._onStickUpdate(binding.control, raw);
                        this.controller.on(binding.control, onStick);
                        this._listeners.push({ event: binding.control, fn: onStick });
                    }
                    state.bindings.push({ action, binding });
                    continue;
                }

                let bucket = this._controlIndex.get(binding.control);
                if (!bucket) {
                    bucket = [];
                    this._controlIndex.set(binding.control, bucket);
                }
                bucket.push({ action, data: binding.data });

                const onPressed = (raw) => this._onPhysicalPressed(binding.control, raw);
                const onReleased = (raw) => this._onPhysicalReleased(binding.control, raw);

                this.controller.on(`${binding.control}:pressed`, onPressed);
                this.controller.on(`${binding.control}:released`, onReleased);
                this._listeners.push(
                    { event: `${binding.control}:pressed`, fn: onPressed },
                    { event: `${binding.control}:released`, fn: onReleased }
                );
            }
        }
    }

    /**
     * Snapshot of current bindings in the same JSON-serializable shape accepted by
     * the constructor / setBindings (strings or plain binding objects).
     * @returns {Record<string, Array<string|{ control: string, data?: *, sectors?: number, sector?: number, deadzone?: number, forward?: string }>>}
     */
    getBindings () {
        return this._exportBindings();
    }

    /**
     * @returns {Record<string, Array<string|{ control: string, data?: *, sectors?: number, sector?: number, deadzone?: number, forward?: string }>>}
     */
    _exportBindings () {
        /** @type {Record<string, Array<string|{ control: string, data?: *, sectors?: number, sector?: number, deadzone?: number, forward?: string }>>} */
        const next = {};
        for (const [name, list] of this._bindings) {
            next[name] = list.map((b) => {
                if (isStickBinding(b)) {
                    return {
                        control: b.control,
                        data: b.data,
                        sectors: b.sectors,
                        sector: b.sector,
                        deadzone: b.deadzone,
                        forward: b.forward
                    };
                }
                return b.data === undefined
                    ? b.control
                    : { control: b.control, data: b.data };
            });
        }
        return next;
    }

    /**
     * Replace all bindings. Clears held actions first.
     * @param {Record<string, Array<string|{ control: string, data?: *, sectors?: number, sector?: number }>>} bindings
     */
    setBindings (bindings = {}) {
        if (this._disposed) return;
        this.clearHeld();
        this._applyBindings(bindings);
    }

    /**
     * Replace bindings for a single action. Clears held state for that action first.
     * @param {string} action
     * @param {Array<string|{ control: string, data?: *, sectors?: number, sector?: number }>} controls
     */
    rebind (action, controls = []) {
        if (this._disposed) return;
        const next = this._exportBindings();
        next[action] = controls;
        this.setBindings(next);
    }

    _isEnabled () {
        const on = this.enabled();
        if (this._wasEnabled && !on) {
            this.clearHeld();
        }
        this._wasEnabled = on;
        return on;
    }

    _onPhysicalPressed (control, raw) {
        if (!this._isEnabled()) return;

        const targets = this._controlIndex.get(control);
        if (!targets) return;

        for (const { action, data } of targets) {
            this._holdControl(action, control, data, raw);
        }
    }

    _onPhysicalReleased (control, raw) {
        const targets = this._controlIndex.get(control);
        if (!targets) return;

        for (const { action, data } of targets) {
            this._releaseControl(action, control, data, raw);
        }
    }

    _holdControl (action, control, data, raw) {
        let held = this._heldByAction.get(action);
        if (!held) {
            held = new Set();
            this._heldByAction.set(action, held);
        }
        const wasEmpty = held.size === 0;
        held.add(control);

        const event = {
            action,
            control,
            data,
            device: raw?.device,
            raw
        };
        this._lastEvent.set(action, event);

        if (wasEmpty) {
            this.emit(`${action}:pressed`, event);
        }
        this.emit(action, event);
    }

    _releaseControl (action, control, data, raw) {
        const held = this._heldByAction.get(action);
        if (!held || !held.has(control)) return;
        held.delete(control);

        const event = {
            action,
            control,
            data,
            device: raw?.device,
            raw
        };

        if (held.size === 0) {
            this._lastEvent.delete(action);
            this.emit(`${action}:released`, event);
        } else {
            const still = this._bindings.get(action) || [];
            for (const b of still) {
                const id = isStickBinding(b)
                    ? [...held].find((h) => String(h).startsWith(`${b.control}#`))
                    : b.control;
                if (id && held.has(id)) {
                    this._lastEvent.set(action, {
                        action,
                        control: b.control,
                        data: isStickBinding(b)
                            ? { ...(b.data || {}), sector: this._stickState.get(b.control)?.sector }
                            : b.data,
                        device: raw?.device,
                        raw
                    });
                    break;
                }
            }
        }
    }

    _onStickUpdate (control, raw) {
        const state = this._stickState.get(control);
        if (!state) return;

        const x = raw?.x ?? 0;
        const y = raw?.y ?? 0;
        const enabled = this._isEnabled();

        for (const { action, binding } of state.bindings) {
            const q = quantizeStick(x, y, {
                sectors: binding.sectors,
                deadzone: binding.deadzone,
                forward: /** @type {'-y'|'+y'|undefined} */ (binding.forward)
            });
            const nextSector = q ? q.sector : null;
            const prevKey = [...(this._heldByAction.get(action) || [])]
                .find((id) => String(id).startsWith(`${control}#${action}`));
            const prevSector = prevKey
                ? Number(String(prevKey).includes('@')
                    ? String(prevKey).split('@').pop()
                    : String(prevKey).split('*').pop())
                : null;

            const matchesFilter = typeof binding.sector === 'number'
                ? nextSector === binding.sector
                : nextSector !== null;

            if (!enabled) {
                if (prevKey) {
                    this._releaseControl(action, prevKey, {
                        ...(binding.data || {}),
                        sector: prevSector
                    }, raw);
                }
                continue;
            }

            if (matchesFilter) {
                const holdId = stickHoldId(binding, action, nextSector);
                const data = { ...(binding.data || {}), sector: nextSector };
                if (prevKey && prevKey !== holdId) {
                    this._releaseControl(action, prevKey, {
                        ...(binding.data || {}),
                        sector: prevSector
                    }, raw);
                }
                if (!prevKey || prevKey !== holdId) {
                    this._holdControl(action, holdId, data, raw);
                } else {
                    // Same sector: refresh last event for :held
                    this._lastEvent.set(action, {
                        action,
                        control: holdId,
                        data,
                        device: raw?.device,
                        raw
                    });
                    this.emit(action, this._lastEvent.get(action));
                }
            } else if (prevKey) {
                this._releaseControl(action, prevKey, {
                    ...(binding.data || {}),
                    sector: prevSector
                }, raw);
            }
        }

        // Track last quantized sector for the physical stick (first binding's sectors).
        const sample = state.bindings[0]?.binding;
        state.sector = sample
            ? (quantizeStick(x, y, {
                sectors: sample.sectors,
                deadzone: sample.deadzone,
                forward: /** @type {'-y'|'+y'|undefined} */ (sample.forward)
            })?.sector ?? null)
            : null;
    }

    _emitHeld () {
        if (!this._isEnabled()) return;
        for (const [action, held] of this._heldByAction) {
            if (held.size === 0) continue;
            const event = this._lastEvent.get(action);
            if (!event) continue;
            this.emit(`${action}:held`, event);
        }
    }

    /**
     * Emit `:held` for currently held actions. Call from the engine tick when `autoTick` is false.
     */
    tick () {
        if (this._disposed) return;
        this._emitHeld();
    }

    /**
     * @param {string} action
     * @returns {boolean}
     */
    held (action) {
        const set = this._heldByAction.get(action);
        return Boolean(set && set.size > 0);
    }

    /**
     * Last event payload for a held action (control + data), or null.
     * @param {string} action
     */
    heldEvent (action) {
        if (!this.held(action)) return null;
        return this._lastEvent.get(action) || null;
    }

    /** Release all logical actions (emits :released once per previously held action). */
    clearHeld () {
        for (const [action, held] of this._heldByAction) {
            if (held.size === 0) continue;
            const last = this._lastEvent.get(action);
            held.clear();
            this._lastEvent.delete(action);
            this.emit(`${action}:released`, last || { action, control: null, data: undefined });
        }
        for (const state of this._stickState.values()) {
            state.sector = null;
        }
    }

    dispose () {
        if (this._disposed) return;
        this._disposed = true;
        cancelAnimationFrame(this._raf);
        this._clearBindingListeners();
        if (this._onKeyDownCapture) {
            window.removeEventListener('keydown', this._onKeyDownCapture, true);
        }
        if (this._disposeFocusLoss) {
            this._disposeFocusLoss();
            this._disposeFocusLoss = null;
        }
        this.removeAllListeners();
    }
}

export default ActionMap;
