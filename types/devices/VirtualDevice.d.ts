export default VirtualDevice;
/**
 * Programmatic injector for synthetic Button / Throttle / Joystick controls.
 * Used by engines (e.g. Platypus HUD / virtual sticks) and tests — not Pixi-aware.
 */
declare class VirtualDevice extends EventEmitter<any> {
    /**
     * @param {string} [device='Virtual']
     */
    constructor(device?: string);
    /** @type {string} */
    inputMethod: string;
    _device: string;
    /** @type {Set<string>} */
    _pressed: Set<string>;
    /** @type {Map<string, number>} */
    _throttles: Map<string, number>;
    /** @type {Map<string, { x: number, y: number }>} */
    _sticks: Map<string, {
        x: number;
        y: number;
    }>;
    /**
     * Press a Button control (value 1). No-op if already pressed.
     * @param {string} control
     */
    press(control: string): void;
    /**
     * Release a Button control (value 0). No-op if not pressed.
     * @param {string} control
     */
    release(control: string): void;
    /**
     * Set a Throttle control to a 0..1 intensity. Emits when the value changes.
     * Same path as gamepad triggers (`LeftTrigger` / `RightTrigger`).
     * @param {string} control
     * @param {number} value
     */
    setThrottle(control: string, value: number): void;
    /**
     * Set a Joystick control to (x, y). Emits when the vector changes.
     * @param {string} control
     * @param {number} x
     * @param {number} y
     */
    setJoystick(control: string, x: number, y: number): void;
    /**
     * Release all pressed buttons and zero all throttles / sticks.
     */
    clear(): void;
    destroy(): void;
}
import EventEmitter from 'events';
//# sourceMappingURL=VirtualDevice.d.ts.map