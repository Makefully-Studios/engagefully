export default Wheel;
/**
 * Discrete scroll / wheel ticks (mouse wheel, trackpad scroll, mapped gestures).
 * Emits on every update — identical consecutive deltas still matter.
 */
declare class Wheel {
    constructor(control: any);
    control: any;
    deltaX: number;
    deltaY: number;
    deltaZ: number;
    deltaMode: number;
    x: number;
    y: number;
    update(event: any, controller: any): void;
    poll(): {
        deltaX: number;
        deltaY: number;
        deltaZ: number;
        deltaMode: number;
        x: number;
        y: number;
    };
    toJSON(): {
        deltaX: number;
        deltaY: number;
        deltaZ: number;
        deltaMode: number;
        x: number;
        y: number;
        control: any;
        type: string;
    };
}
//# sourceMappingURL=Wheel.d.ts.map