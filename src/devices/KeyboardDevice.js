import EventEmitter from 'events';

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

        this._onKeyDown = (event) => {
            this.emit('updated', {
                control: event.code,
                device,
                event,
                type: 'Button',
                value: 1
            });
        };
        this._onKeyUp = (event) => {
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
    }

    destroy () {
        window.removeEventListener('keydown', this._onKeyDown);
        window.removeEventListener('keyup', this._onKeyUp);
        this.removeAllListeners();
    }
}

export default KeyboardDevice;
