import EventEmitter from 'events';

/**
 * Pixi-like EventEmitter target → Pointer control updates.
 */
class PixiDevice extends EventEmitter {
    /**
     * @param {{ on: Function, off?: Function }} target
     * @param {string} [device='PixiDevice']
     */
    constructor (target, device = 'PixiDevice') {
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
                x: event.x,
                y: event.y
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
                x: event.x,
                y: event.y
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
                x: event.x,
                y: event.y
            });
        };

        target.on('pointerdown', this._onDown);
        target.on('pointermove', this._onMove);
        target.on('pointerup', this._onUp);
    }

    destroy () {
        if (this.target?.off) {
            this.target.off('pointerdown', this._onDown);
            this.target.off('pointermove', this._onMove);
            this.target.off('pointerup', this._onUp);
        }
        this.removeAllListeners();
    }
}

export default PixiDevice;
