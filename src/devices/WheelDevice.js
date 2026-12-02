import EventEmitter from 'events';

/**
 * DOM `wheel` events → Engagefully `Wheel` control updates.
 * Trackpads typically surface scroll as wheel events as well.
 *
 * @param {EventTarget} [target=window]
 * @param {string} [device='Wheel']
 * @param {{ preventDefault?: boolean }} [options]
 */
class WheelDevice extends EventEmitter {
    constructor (
        target = typeof window !== 'undefined' ? window : null,
        device = 'Wheel',
        options = {}
    ) {
        super();

        this.inputMethod = 'mouse';
        this.preventDefault = options.preventDefault === true;
        this.target = target;
        this._onWheel = null;

        if (!target?.addEventListener) {
            return;
        }

        this._onWheel = (event) => {
            if (this.preventDefault) {
                event.preventDefault();
            }

            this.emit('updated', {
                control: 'Wheel',
                device,
                event,
                target,
                type: 'Wheel',
                deltaX: event.deltaX ?? 0,
                deltaY: event.deltaY ?? 0,
                deltaZ: event.deltaZ ?? 0,
                deltaMode: event.deltaMode ?? 0,
                x: event.x ?? event.clientX ?? 0,
                y: event.y ?? event.clientY ?? 0
            });
        };

        target.addEventListener(
            'wheel',
            this._onWheel,
            this.preventDefault ? { passive: false } : { passive: true }
        );
    }

    destroy () {
        if (this.target && this._onWheel) {
            this.target.removeEventListener('wheel', this._onWheel);
            this._onWheel = null;
        }
        this.removeAllListeners();
    }
}

export default WheelDevice;
