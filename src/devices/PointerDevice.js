import EventEmitter from 'events';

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

        this._onDown = (event) => {
            this.pressed = 1;
            this.emit('updated', {
                control: 'Pointer',
                device,
                event,
                target,
                type: 'Pointer',
                value: this.pressed,
                x: event.x ?? event.pointer?.x,
                y: event.y ?? event.pointer?.y
            });
        };
        this._onMove = (event) => {
            this.emit('updated', {
                control: 'Pointer',
                device,
                event,
                target,
                type: 'Pointer',
                value: this.pressed,
                x: event.x ?? event.pointer?.x,
                y: event.y ?? event.pointer?.y
            });
        };
        this._onUp = (event) => {
            this.pressed = 0;
            this.emit('updated', {
                control: 'Pointer',
                device,
                event,
                target,
                type: 'Pointer',
                value: this.pressed,
                x: event.x ?? event.pointer?.x,
                y: event.y ?? event.pointer?.y
            });
        };

        target.addEventListener('pointerdown', this._onDown);
        target.addEventListener('pointermove', this._onMove);
        target.addEventListener('pointerup', this._onUp);
    }

    destroy () {
        if (this.target) {
            this.target.removeEventListener('pointerdown', this._onDown);
            this.target.removeEventListener('pointermove', this._onMove);
            this.target.removeEventListener('pointerup', this._onUp);
        }
        this.removeAllListeners();
    }
}

export default PointerDevice;
