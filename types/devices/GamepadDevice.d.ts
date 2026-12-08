/**
 * Seat-scoped control id for a gamepad index (`Pad0.AButton`, `Pad1.LeftStick`, …).
 * @param {number} index
 * @param {string} face Unprefixed face name (`AButton`, `LeftStick`, …)
 * @returns {string}
 */
export function padControl(index: number, face: string): string;
/**
 * Start module-level gamepad polling (refcounted). Seeds already-connected pads.
 */
export function retainGamepadPolling(): void;
/**
 * Release a polling retain. Stops rAF when the count hits 0.
 */
export function releaseGamepadPolling(): void;
/** @returns {number} Test helper */
export function getGamepadPollingRetainCount(): number;
export default GamepadDevice;
declare class GamepadDevice extends EventEmitter<any> {
    constructor();
    /** @type {string} */
    inputMethod: string;
    eventHandlers: any[];
    _retained: boolean;
    _onConnected: () => void;
    wireStandardPads(): void;
    /** @deprecated Use wireStandardPads — kept for existing tests */
    updateGamepads(): void;
    /**
     * Unhooks this instance and releases polling retain.
     */
    destroy(): void;
}
import EventEmitter from 'events';
//# sourceMappingURL=GamepadDevice.d.ts.map