export default Throttle;
/**
 * Intensity axis clamped to 0..1 (gamepad triggers, throttle levers, …).
 * Emits like Amount on value change, plus Button-style `:pressed` / `:released`
 * when leaving or returning to idle (0).
 */
declare class Throttle {
    constructor(control: any);
    control: any;
    value: number;
    update(event: any, controller: any): void;
    poll(): number;
    toJSON(): {
        control: any;
        type: string;
        value: number;
    };
}
//# sourceMappingURL=Throttle.d.ts.map