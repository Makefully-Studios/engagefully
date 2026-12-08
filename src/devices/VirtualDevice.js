import EventEmitter from 'events';

/**
 * Programmatic injector for synthetic Button / Throttle / Joystick controls.
 * Used by engines (e.g. Platypus HUD / virtual sticks) and tests — not Pixi-aware.
 */
class VirtualDevice extends EventEmitter {
    /**
     * @param {string} [device='Virtual']
     */
    constructor (device = 'Virtual') {
        super();

        /** @type {string} */
        this.inputMethod = 'virtual';
        this._device = device;
        /** @type {Set<string>} */
        this._pressed = new Set();
        /** @type {Map<string, number>} */
        this._throttles = new Map();
        /** @type {Map<string, { x: number, y: number }>} */
        this._sticks = new Map();
    }

    /**
     * Press a Button control (value 1). No-op if already pressed.
     * @param {string} control
     */
    press (control) {
        if (!control || this._pressed.has(control)) {
            return;
        }
        this._pressed.add(control);
        this.emit('updated', {
            control,
            device: this._device,
            type: 'Button',
            value: 1
        });
    }

    /**
     * Release a Button control (value 0). No-op if not pressed.
     * @param {string} control
     */
    release (control) {
        if (!control || !this._pressed.has(control)) {
            return;
        }
        this._pressed.delete(control);
        this.emit('updated', {
            control,
            device: this._device,
            type: 'Button',
            value: 0
        });
    }

    /**
     * Set a Throttle control to a 0..1 intensity. Emits when the value changes.
     * Same path as gamepad triggers (`LeftTrigger` / `RightTrigger`).
     * @param {string} control
     * @param {number} value
     */
    setThrottle (control, value) {
        if (!control) {
            return;
        }
        const n = Number(value);
        const next = !Number.isFinite(n)
            ? 0
            : n <= 0
                ? 0
                : n >= 1
                    ? 1
                    : n;
        const prev = this._throttles.get(control);
        if (prev === next) {
            return;
        }
        this._throttles.set(control, next);
        this.emit('updated', {
            control,
            device: this._device,
            type: 'Throttle',
            value: next
        });
    }

    /**
     * Set a Joystick control to (x, y). Emits when the vector changes.
     * @param {string} control
     * @param {number} x
     * @param {number} y
     */
    setJoystick (control, x, y) {
        if (!control) {
            return;
        }
        const nx = Number(x) || 0;
        const ny = Number(y) || 0;
        const prev = this._sticks.get(control);
        if (prev && prev.x === nx && prev.y === ny) {
            return;
        }
        this._sticks.set(control, { x: nx, y: ny });
        this.emit('updated', {
            control,
            device: this._device,
            type: 'Joystick',
            x: nx,
            y: ny
        });
    }

    /**
     * Release all pressed buttons and zero all throttles / sticks.
     */
    clear () {
        const codes = [...this._pressed];
        this._pressed.clear();
        for (const control of codes) {
            this.emit('updated', {
                control,
                device: this._device,
                type: 'Button',
                value: 0
            });
        }
        for (const [control, value] of this._throttles) {
            if (value === 0) {
                continue;
            }
            this._throttles.set(control, 0);
            this.emit('updated', {
                control,
                device: this._device,
                type: 'Throttle',
                value: 0
            });
        }
        for (const [control, stick] of this._sticks) {
            if (stick.x === 0 && stick.y === 0) {
                continue;
            }
            this._sticks.set(control, { x: 0, y: 0 });
            this.emit('updated', {
                control,
                device: this._device,
                type: 'Joystick',
                x: 0,
                y: 0
            });
        }
    }

    destroy () {
        this.clear();
        this._throttles.clear();
        this._sticks.clear();
        this.removeAllListeners();
    }
}

export default VirtualDevice;
