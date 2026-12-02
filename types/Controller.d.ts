export default Controller;
/**
 * Aggregates devices into typed controls and tracks input precedence.
 */
declare class Controller extends EventEmitter<any> {
    /**
     * @param {import('events').EventEmitter[]} [devices]
     * @param {Record<string, new (id: string) => { update: Function, poll?: Function }>} [controlClasses]
     */
    constructor(devices?: import("events").EventEmitter[], controlClasses?: Record<string, new (id: string) => {
        update: Function;
        poll?: Function;
    }>);
    /** @type {Array<import('events').EventEmitter & { destroy?: () => void, inputMethod?: string }>} */
    devices: Array<import("events").EventEmitter & {
        destroy?: () => void;
        inputMethod?: string;
    }>;
    /** @type {Record<string, { update: Function, poll?: Function }>} */
    controls: Record<string, {
        update: Function;
        poll?: Function;
    }>;
    /** @type {string[]} Most recent input method at index 0. */
    inputPrecedence: string[];
    _disposed: boolean;
    controlMap: {
        Amount: typeof import("./actions/Amount.js").default;
        Button: typeof import("./actions/Button.js").default;
        Data: typeof import("./actions/Data.js").default;
        Dial: typeof import("./actions/Dial.js").default;
        Drop: typeof import("./actions/Drop.js").default;
        PageAction: typeof import("./actions/PageAction.js").default;
        Pointer: typeof import("./actions/Pointer.js").default;
        Joystick: typeof import("./actions/Joystick.js").default;
        Throttle: typeof import("./actions/Throttle.js").default;
        Wheel: typeof import("./actions/Wheel.js").default;
    };
    /** @returns {string | null} */
    get preferredInput(): string | null;
    /**
     * Move an input method to the front of inputPrecedence.
     * Emits `input-precedence-updated` only when preferred (index 0) changes.
     * @param {string} method
     */
    noteInput(method: string): void;
    /**
     * @param {string} id
     * @param {string} type
     */
    addControl(id: string, type: string): any;
    /**
     * @param {import('events').EventEmitter & { destroy?: () => void, inputMethod?: string }} device
     */
    addDevice(device: import("events").EventEmitter & {
        destroy?: () => void;
        inputMethod?: string;
    }): void;
    /**
     * @param {string} id
     * @param {string} [type]
     */
    getControl(id: string, type?: string): {
        update: Function;
        poll?: Function;
    };
    /**
     * @param {string} id
     */
    poll(id: string): any;
    /**
     * Destroy attached devices and clear listeners.
     */
    dispose(): void;
}
import EventEmitter from 'events';
//# sourceMappingURL=Controller.d.ts.map