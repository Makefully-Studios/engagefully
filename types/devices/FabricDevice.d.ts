export default FabricDevice;
/**
 * Fabric-like EventEmitter target → Pointer / Drop / Dial updates.
 */
declare class FabricDevice extends EventEmitter<any> {
    /**
     * @param {{ on: Function, off?: Function, angle?: number }} target
     * @param {string} [device='FabricDevice']
     */
    constructor(target: {
        on: Function;
        off?: Function;
        angle?: number;
    }, device?: string);
    /** @type {string} */
    inputMethod: string;
    pressed: number;
    target: {
        on: Function;
        off?: Function;
        angle?: number;
    };
    _onMouseDown: (event: any) => void;
    _onMouseMove: (event: any) => void;
    _onMouseUp: (event: any) => void;
    _onDropped: (event: any) => void;
    _onDragOver: (event: any) => void;
    _onRotating: (event: any) => void;
    destroy(): void;
}
import EventEmitter from 'events';
//# sourceMappingURL=FabricDevice.d.ts.map