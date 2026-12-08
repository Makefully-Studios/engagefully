import EventEmitter from 'events';

const
    clampVector = function (v, deadzone) {
        const
            x = v.x,
            y = v.y,
            m = Math.sqrt(x * x + y * y);

        if (m > 1) {
            v.x *= 1 / m;
            v.y *= 1 / m;
        } else if (m < deadzone) {
            v.x = 0;
            v.y = 0;
        } else {
            const
                span = 1 - deadzone;

            v.x = (x - deadzone) / span;
            v.y = (y - deadzone) / span;
        }

        return v;
    },
    playEffectOptions = {
        duration: 500,
        startDelay: 0,
        strongMagnitude: 1.0,
        weakMagnitude: 1.0
    },
    controllers = {
        a0: 'LeftStick',
        a1: 'RightStick',
        b0: 'AButton',
        b1: 'BButton',
        b2: 'XButton',
        b3: 'YButton',
        b4: 'LeftBumper',
        b5: 'RightBumper',
        b6: 'LeftTrigger',
        b7: 'RightTrigger',
        b8: 'BackButton',
        b9: 'StartButton',
        b10: 'LeftStickButton',
        b11: 'RightStickButton',
        b12: 'UpDPad',
        b13: 'DownDPad',
        b14: 'LeftDPad',
        b15: 'RightDPad'
    },
    /** Standard-mapping indices that are analog triggers (0..1), not digital buttons. */
    throttleButtons = {
        b6: true,
        b7: true
    },
    standardizedGamepads = [];

/**
 * Seat-scoped control id for a gamepad index (`Pad0.AButton`, `Pad1.LeftStick`, …).
 * @param {number} index
 * @param {string} face Unprefixed face name (`AButton`, `LeftStick`, …)
 * @returns {string}
 */
export function padControl (index, face) {
    return `Pad${index}.${face}`;
}

let pollerCount = 0;
let pollerRaf = 0;

function syncGamepadSnapshot () {
    if (typeof window === 'undefined' || !window.navigator?.getGamepads) {
        return;
    }
    const gamepads = [...window.navigator.getGamepads()];

    for (let i = 0; i < gamepads.length; i++) {
        const gamepad = gamepads[i];

        if (gamepad) {
            const standard = standardizedGamepads[gamepad.index];

            if (!standard) {
                standardizedGamepads[gamepad.index] = new Gamepad(gamepad);
            } else {
                standard.update(gamepad);
            }
        }
    }
}

function pollLoop () {
    syncGamepadSnapshot();
    if (pollerCount > 0) {
        pollerRaf = window.requestAnimationFrame(pollLoop);
    } else {
        pollerRaf = 0;
    }
}

/**
 * Start module-level gamepad polling (refcounted). Seeds already-connected pads.
 */
export function retainGamepadPolling () {
    if (typeof window === 'undefined') {
        return;
    }
    pollerCount += 1;
    if (pollerCount === 1) {
        syncGamepadSnapshot();
        pollerRaf = window.requestAnimationFrame(pollLoop);
    }
}

/**
 * Release a polling retain. Stops rAF when the count hits 0.
 */
export function releaseGamepadPolling () {
    if (pollerCount <= 0) {
        return;
    }
    pollerCount -= 1;
    if (pollerCount === 0 && pollerRaf) {
        window.cancelAnimationFrame(pollerRaf);
        pollerRaf = 0;
    }
}

/** @returns {number} Test helper */
export function getGamepadPollingRetainCount () {
    return pollerCount;
}

class Gamepad extends EventEmitter {
    constructor (gamepad, id = '', deadzone = 0.1) {
        super();

        this.source = gamepad;
        this.index = gamepad.index;
        this.deadzone = deadzone;
        this.axes = [];
        for (let i = 0; i < (gamepad.axes.length >> 1); i++) {
            this.axes.push(clampVector({
                x: gamepad.axes[i * 2],
                y: gamepad.axes[i * 2 + 1]
            }, deadzone));
        }
        this.buttons = [];
        for (let i = 0; i < gamepad.buttons.length; i++) {
            this.buttons.push(gamepad.buttons[i].value);
        }
        this.id = id || `${gamepad.id} - ${gamepad.index}`; // Adding index to make it unique.
    }

    dualRumble (duration = 500, delay = 0, strong = 1.0, weak = 1.0) {
        playEffectOptions.duration = duration;
        playEffectOptions.startDelay = delay;
        playEffectOptions.strongMagnitude = strong;
        playEffectOptions.weakMagnitude = weak;
        this.source.vibrationActuator.playEffect('dual-rumble', playEffectOptions);
    }

    /**
     * Emit seat-prefixed control plus unprefixed alias (single-player “any pad”).
     * @param {object} payload Event fields without `control`
     * @param {string} face
     */
    _emitFace (payload, face) {
        this.emit('updated', {
            ...payload,
            control: padControl(this.index, face),
            padIndex: this.index,
            face
        });
        this.emit('updated', {
            ...payload,
            control: face,
            padIndex: this.index,
            face
        });
    }

    update (gamepad) {
        const
            axes = this.axes,
            buttons = this.buttons;

        this.index = gamepad.index;
        this.source = gamepad;

        for (let i = 0; i < axes.length; i++) {
            const
                oldVector = axes[i],
                newVector = clampVector({
                    x: gamepad.axes[i * 2],
                    y: gamepad.axes[i * 2 + 1]
                }, this.deadzone);

            if (oldVector.x !== newVector.x || oldVector.y !== newVector.y) {
                const
                    x = newVector.x,
                    y = newVector.y;

                oldVector.x = x;
                oldVector.y = y;

                const face = controllers[`a${i}`];
                if (!face) {
                    continue;
                }
                this._emitFace({
                    device: this.id,
                    target: this,
                    type: 'Joystick',
                    x,
                    y
                }, face);
            }
        }

        for (let i = 0; i < gamepad.buttons.length; i++) {
            const
                newButton = gamepad.buttons[i],
                newValue = newButton.value,
                oldButton = buttons[i];

            if (newValue !== oldButton) {
                buttons[i] = newValue;
                const key = `b${i}`;
                const face = controllers[key];
                if (!face) {
                    continue;
                }
                this._emitFace({
                    device: this.id,
                    target: this,
                    type: throttleButtons[key] ? 'Throttle' : 'Button',
                    value: newValue
                }, face);
            }
        }
    }
}

class GamepadDevice extends EventEmitter {
    constructor () {
        super();

        /** @type {string} */
        this.inputMethod = 'gamepad';
        this.eventHandlers = [];
        this._retained = false;

        this._onConnected = () => {
            this.emit('input-activity', 'gamepad');
            syncGamepadSnapshot();
            this.wireStandardPads();
        };

        window.addEventListener('gamepadconnected', this._onConnected);
        retainGamepadPolling();
        this._retained = true;
        this.wireStandardPads();
    }

    wireStandardPads () {
        for (let i = 0; i < this.eventHandlers.length; i++) {
            this.eventHandlers[i].gamepad.off('updated', this.eventHandlers[i].handler);
        }
        this.eventHandlers.length = 0;

        for (let i = 0; i < standardizedGamepads.length; i++) {
            if (!standardizedGamepads[i]) {
                continue;
            }
            const handler = (event) => {
                this.emit('updated', event);
            };

            standardizedGamepads[i].on('updated', handler);

            this.eventHandlers.push({
                gamepad: standardizedGamepads[i],
                handler
            });
        }
    }

    /** @deprecated Use wireStandardPads — kept for existing tests */
    updateGamepads () {
        this.wireStandardPads();
    }

    /**
     * Unhooks this instance and releases polling retain.
     */
    destroy () {
        window.removeEventListener('gamepadconnected', this._onConnected);
        for (let i = 0; i < this.eventHandlers.length; i++) {
            this.eventHandlers[i].gamepad.off('updated', this.eventHandlers[i].handler);
        }
        this.eventHandlers.length = 0;
        if (this._retained) {
            releaseGamepadPolling();
            this._retained = false;
        }
        this.removeAllListeners();
    }
}

export default GamepadDevice;
