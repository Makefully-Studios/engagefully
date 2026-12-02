export default WheelDevice;
/**
 * DOM `wheel` events → Engagefully `Wheel` control updates.
 * Trackpads typically surface scroll as wheel events as well.
 *
 * @param {EventTarget} [target=window]
 * @param {string} [device='Wheel']
 * @param {{ preventDefault?: boolean }} [options]
 */
declare class WheelDevice extends EventEmitter<any> {
    constructor(target?: Window & typeof globalThis, device?: string, options?: {});
    inputMethod: string;
    preventDefault: boolean;
    target: Window & typeof globalThis;
    _onWheel: (event: any) => void;
    destroy(): void;
}
import EventEmitter from 'events';
//# sourceMappingURL=WheelDevice.d.ts.map