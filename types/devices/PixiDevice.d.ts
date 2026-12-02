export default PixiDevice;
/**
 * Pixi-like EventEmitter target → Pointer control updates.
 */
declare class PixiDevice extends EventEmitter<any> {
    /**
     * @param {{ on: Function, off?: Function }} target
     * @param {string} [device='PixiDevice']
     */
    constructor(target: {
        on: Function;
        off?: Function;
    }, device?: string);
    /** @type {string} */
    inputMethod: string;
    pressed: number;
    target: {
        on: Function;
        off?: Function;
    };
    _onDown: (event: any) => void;
    _onMove: (event: any) => void;
    _onUp: (event: any) => void;
    destroy(): void;
}
import EventEmitter from 'events';
//# sourceMappingURL=PixiDevice.d.ts.map