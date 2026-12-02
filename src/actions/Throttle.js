function clamp01 (value) {
    const n = Number(value);
    if (!Number.isFinite(n)) {
        return 0;
    }
    if (n <= 0) {
        return 0;
    }
    if (n >= 1) {
        return 1;
    }
    return n;
}

/**
 * Intensity axis clamped to 0..1 (gamepad triggers, throttle levers, …).
 * Emits like Amount on value change, plus Button-style `:pressed` / `:released`
 * when leaving or returning to idle (0).
 */
class Throttle {
    constructor (control) {
        this.control = control;
        this.value = 0;
    }

    update (event, controller) {
        const next = clamp01(event.value);
        if (next === this.value) {
            return;
        }

        const prev = this.value;
        this.value = next;

        if (prev === 0 && next > 0) {
            controller.emit(`${this.control}:pressed`, event, this);
        }
        if (prev > 0 && next === 0) {
            controller.emit(`${this.control}:released`, event, this);
        }
        controller.emit(this.control, event, this);
    }

    poll () {
        return this.value;
    }

    toJSON () {
        return {
            control: this.control,
            type: 'Throttle',
            value: this.value
        };
    }
}

export default Throttle;
