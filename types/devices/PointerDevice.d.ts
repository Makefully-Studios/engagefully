export default PointerDevice;
/**
 * DOM pointer events → Pointer control updates.
 */
declare class PointerDevice extends EventEmitter<any> {
    /**
     * @param {EventTarget} target
     * @param {string} [device='PointerDevice']
     */
    constructor(target: EventTarget, device?: string);
    /** @type {string} */
    inputMethod: string;
    pressed: number;
    target: EventTarget;
    _device: string;
    _emitPointer: (event: any, value: any) => void;
    _onDown: (event: any) => void;
    _onMove: (event: any) => void;
    _onUp: (event: any) => void;
    _onCancelOrLost: (event: any) => void;
    _disposeFocusLoss: () => void;
    destroy(): void;
}
import EventEmitter from 'events';
//# sourceMappingURL=PointerDevice.d.ts.map