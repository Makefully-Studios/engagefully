/**
 * Discrete scroll / wheel ticks (mouse wheel, trackpad scroll, mapped gestures).
 * Emits on every update — identical consecutive deltas still matter.
 */
class Wheel {
    constructor (control) {
        this.control = control;
        this.deltaX = 0;
        this.deltaY = 0;
        this.deltaZ = 0;
        this.deltaMode = 0;
        this.x = 0;
        this.y = 0;
    }

    update (event, controller) {
        this.deltaX = event.deltaX ?? 0;
        this.deltaY = event.deltaY ?? 0;
        this.deltaZ = event.deltaZ ?? 0;
        this.deltaMode = event.deltaMode ?? 0;
        this.x = event.x ?? this.x;
        this.y = event.y ?? this.y;
        controller.emit(this.control, event, this);
    }

    poll () {
        return {
            deltaX: this.deltaX,
            deltaY: this.deltaY,
            deltaZ: this.deltaZ,
            deltaMode: this.deltaMode,
            x: this.x,
            y: this.y
        };
    }

    toJSON () {
        return {
            control: this.control,
            type: 'Wheel',
            ...this.poll()
        };
    }
}

export default Wheel;
