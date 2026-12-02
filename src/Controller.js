import EventEmitter from 'events';
import controlMap from "./actions/index";

const POINTER_TYPES = new Set(['mouse', 'touch', 'pen']);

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

class Controller extends EventEmitter {
    constructor (devices = [], controlClasses = {}) {
        super();

        this.devices = [];
        this.controls = {};
        /** @type {string[]} Most recent input method at index 0. */
        this.inputPrecedence = [];

        // Set up control map with type to class conversions
        this.controlMap = {
            ...controlMap,
            ...controlClasses
        };

        devices.forEach((device) => this.addDevice(device));
    }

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
    
    addControl (id, type) {
        const
            Control = this.controlMap[type];
    
        if (Control) {
            const
                control = this.controls[id] = new Control(id);

            return control;
        } else {
            const
                control = this.controls[id] = new this.controlMap.Data(id);

            console.warn(`${id}: "${type}" has no associated control class. Using 'Data'.`);

            return control;
        }
    }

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

            const
                key = event.control;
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

    getControl (id, type) {
        let control = this.controls[id];
            
        if (!control && type) {
            control = this.addControl(id, type);
        }

        return control;
    }

    poll (id) {
        return this.controls[id]?.poll?.();
    }
};

export default Controller;
