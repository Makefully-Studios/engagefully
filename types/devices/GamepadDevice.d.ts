export default GamepadDevice;
declare class GamepadDevice extends EventEmitter<any> {
    constructor();
    /** @type {string} */
    inputMethod: string;
    eventHandlers: any[];
    _onConnected: () => void;
    updateGamepads(): void;
    /**
     * Unhooks this instance. Module-level gamepad rAF polling remains process-global.
     */
    destroy(): void;
}
import EventEmitter from 'events';
//# sourceMappingURL=GamepadDevice.d.ts.map