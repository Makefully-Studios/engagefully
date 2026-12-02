import EventEmitter from 'events';
import controlMap from './actions/index.js';

const POINTER_TYPES = new Set(['mouse', 'touch', 'pen']);

/**
 * @param {{ inputMethod?: string }} device
 * @param {{ inputMethod?: string, event?: { pointerType?: string } }} [event]
 * @returns {string | null}
 */
function resolveInputMethod (device, event) {
    if (event?.inputMethod) {
        return event.inputMethod;
    }

    const deviceMethod = device?.inputMethod;

    if (deviceMethod === 'pointer') {
        const pointerType = event?.event?.pointerType;
        if (POINTER_TYPES.has(pointerType)) {
            return pointerType;
        }
        return 'pointer';
    }

    return deviceMethod || null;
}

/**
 * Aggregates devices into typed controls and tracks input precedence.
 */
class Controller extends EventEmitter {
    /**
     * @param {import('events').EventEmitter[]} [devices]
     * @param {Record<string, new (id: string) => { update: Function, poll?: Function }>} [controlClasses]
     */
    constructor (devices = [], controlClasses = {}) {
        super();

        /** @type {Array<import('events').EventEmitter & { destroy?: () => void, inputMethod?: string }>} */
        this.devices = [];
        /** @type {Record<string, { update: Function, poll?: Function }>} */
        this.controls = {};
        /** @type {string[]} Most recent input method at index 0. */
        this.inputPrecedence = [];
        this._disposed = false;

        this.controlMap = {
            ...controlMap,
            ...controlClasses
        };

        devices.forEach((device) => this.addDevice(device));
    }

    /** @returns {string | null} */
    get preferredInput () {
        return this.inputPrecedence[0] || null;
    }

    /**
     * Move an input method to the front of inputPrecedence.
     * Emits `input-precedence-updated` only when preferred (index 0) changes.
     * @param {string} method
     */
    noteInput (method) {
        if (!method || method === this.inputPrecedence[0]) {
            return;
        }

        const was = this.inputPrecedence.indexOf(method);
        if (was > 0) {
            this.inputPrecedence.splice(was, 1);
        }
        this.inputPrecedence.unshift(method);
        this.emit('input-precedence-updated', this.inputPrecedence);
    }

    /**
     * @param {string} id
     * @param {string} type
     */
    addControl (id, type) {
        const Control = this.controlMap[type];

        if (Control) {
            const control = this.controls[id] = new Control(id);
            return control;
        }

        const control = this.controls[id] = new this.controlMap.Data(id);
        console.warn(`${id}: "${type}" has no associated control class. Using 'Data'.`);
        return control;
    }

    /**
     * @param {import('events').EventEmitter & { destroy?: () => void, inputMethod?: string }} device
     */
    addDevice (device) {
        this.devices.push(device);

        device.on('input-activity', (method) => {
            this.noteInput(method);
        });

        device.on('updated', (event) => {
            const method = resolveInputMethod(device, event);
            if (method) {
                this.noteInput(method);
            }

            const key = event.control;
            let control = this.controls[key];

            if (!control) {
                control = this.addControl(key, event.type);
                if (!control) {
                    return;
                }
            }

            control.update(event, this);
        });
    }

    /**
     * @param {string} id
     * @param {string} [type]
     */
    getControl (id, type) {
        let control = this.controls[id];

        if (!control && type) {
            control = this.addControl(id, type);
        }

        return control;
    }

    /**
     * @param {string} id
     */
    poll (id) {
        return this.controls[id]?.poll?.();
    }

    /**
     * Destroy attached devices and clear listeners.
     */
    dispose () {
        if (this._disposed) {
            return;
        }
        this._disposed = true;

        for (const device of this.devices) {
            if (typeof device.destroy === 'function') {
                device.destroy();
            }
        }
        this.devices = [];
        this.controls = {};
        this.removeAllListeners();
    }
}

export default Controller;
