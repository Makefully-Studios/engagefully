import EventEmitter from 'events';
import { onFocusLoss } from '../utils/onFocusLoss.js';

/**
 * DOM pointer events → Pointer control updates.
 */
class PointerDevice extends EventEmitter {
    /**
     * @param {EventTarget} target
     * @param {string} [device='PointerDevice']
     */
    constructor (target, device = 'PointerDevice') {
        super();

        /** @type {string} */
        this.inputMethod = 'pointer';
        this.pressed = 0;
        this.target = target;
        this._device = device;

        this._emitPointer = (event, value) => {
            this.emit('updated', {
                control: 'Pointer',
                device,
                event,
                target,
                type: 'Pointer',
                value,
                x: event?.x ?? event?.pointer?.x,
                y: event?.y ?? event?.pointer?.y
            });
        };

        this._onDown = (event) => {
            this.pressed = 1;
            this._emitPointer(event, this.pressed);
        };
        this._onMove = (event) => {
            this._emitPointer(event, this.pressed);
        };
        this._onUp = (event) => {
            this.pressed = 0;
            this._emitPointer(event, this.pressed);
        };
        this._onCancelOrLost = (event) => {
            if (this.pressed === 0) {
                return;
            }
            this.pressed = 0;
            this._emitPointer(event, this.pressed);
        };

        target.addEventListener('pointerdown', this._onDown);
        target.addEventListener('pointermove', this._onMove);
        target.addEventListener('pointerup', this._onUp);
        target.addEventListener('pointercancel', this._onCancelOrLost);
        target.addEventListener('lostpointercapture', this._onCancelOrLost);

        this._disposeFocusLoss = onFocusLoss(() => {
            if (this.pressed === 0) {
                return;
            }
            this.pressed = 0;
            this._emitPointer(undefined, 0);
        }, { contextmenu: true });
    }

    destroy () {
        if (this.target) {
            this.target.removeEventListener('pointerdown', this._onDown);
            this.target.removeEventListener('pointermove', this._onMove);
            this.target.removeEventListener('pointerup', this._onUp);
            this.target.removeEventListener('pointercancel', this._onCancelOrLost);
            this.target.removeEventListener('lostpointercapture', this._onCancelOrLost);
        }
        if (this._disposeFocusLoss) {
            this._disposeFocusLoss();
            this._disposeFocusLoss = null;
        }
        this.removeAllListeners();
    }
}

export default PointerDevice;
