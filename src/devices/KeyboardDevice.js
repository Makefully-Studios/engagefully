import EventEmitter from 'events';
import { onFocusLoss } from '../utils/onFocusLoss.js';

/**
 * Window keyboard events → Button controls (`event.code`).
 */
class KeyboardDevice extends EventEmitter {
    /**
     * @param {string} [device='Keyboard']
     */
    constructor (device = 'Keyboard') {
        super();

        /** @type {string} */
        this.inputMethod = 'keyboard';
        this._device = device;
        /** @type {Set<string>} */
        this._pressed = new Set();

        this._onKeyDown = (event) => {
            if (!event.repeat) {
                this._pressed.add(event.code);
            }
            this.emit('updated', {
                control: event.code,
                device,
                event,
                type: 'Button',
                value: 1
            });
        };
        this._onKeyUp = (event) => {
            this._pressed.delete(event.code);
            this.emit('updated', {
                control: event.code,
                device,
                event,
                type: 'Button',
                value: 0
            });
        };

        window.addEventListener('keydown', this._onKeyDown);
        window.addEventListener('keyup', this._onKeyUp);

        this._disposeFocusLoss = onFocusLoss(() => {
            this._releaseAllPressed();
        }, { contextmenu: true });
    }

    _releaseAllPressed () {
        if (this._pressed.size === 0) {
            return;
        }
        const codes = [...this._pressed];
        this._pressed.clear();
        for (const code of codes) {
            this.emit('updated', {
                control: code,
                device: this._device,
                type: 'Button',
                value: 0
            });
        }
    }

    destroy () {
        window.removeEventListener('keydown', this._onKeyDown);
        window.removeEventListener('keyup', this._onKeyUp);
        if (this._disposeFocusLoss) {
            this._disposeFocusLoss();
            this._disposeFocusLoss = null;
        }
        this._pressed.clear();
        this.removeAllListeners();
    }
}

export default KeyboardDevice;
