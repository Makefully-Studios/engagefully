export default KeyboardDevice;
/**
 * Window keyboard events → Button controls (`event.code`).
 */
declare class KeyboardDevice extends EventEmitter<any> {
    /**
     * @param {string} [device='Keyboard']
     */
    constructor(device?: string);
    /** @type {string} */
    inputMethod: string;
    _onKeyDown: (event: any) => void;
    _onKeyUp: (event: any) => void;
    destroy(): void;
}
import EventEmitter from 'events';
//# sourceMappingURL=KeyboardDevice.d.ts.map