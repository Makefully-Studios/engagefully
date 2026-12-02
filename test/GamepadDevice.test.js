import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Controller from '../src/Controller.js';
import GamepadDevice from '../src/devices/GamepadDevice.js';

function makeButtons (values) {
    return values.map((value) => ({
        value,
        pressed: value > 0,
        touched: value > 0
    }));
}

function makePad ({
    index = 0,
    id = 'Test Pad',
    axes = [0, 0, 0, 0],
    buttonValues = Array(16).fill(0)
} = {}) {
    return {
        index,
        id,
        axes: [...axes],
        buttons: makeButtons(buttonValues)
    };
}

function nextFrame () {
    return new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
    });
}

describe('GamepadDevice', () => {
    let pads;

    beforeEach(() => {
        pads = [];
        // Keep a stable stub: module-level rAF polling continues after tests.
        Object.defineProperty(window.navigator, 'getGamepads', {
            configurable: true,
            writable: true,
            value: () => pads
        });
    });

    afterEach(() => {
        pads = [];
    });

    it('re-emits stick and button updates with standard control ids', async () => {
        pads = [makePad()];
        const device = new GamepadDevice();
        const updates = [];
        device.on('updated', (e) => updates.push(e));

        window.dispatchEvent(new Event('gamepadconnected'));
        await nextFrame();

        const buttonValues = Array(16).fill(0);
        buttonValues[0] = 1;
        pads = [makePad({ axes: [0, -1, 0, 0], buttonValues })];
        await nextFrame();

        const stick = updates.find((e) => e.control === 'LeftStick');
        const button = updates.find((e) => e.control === 'AButton');

        expect(stick).toMatchObject({ type: 'Joystick' });
        // GamepadDevice deadzone remaps axes (not raw -1); forward deflection stays strongly negative.
        expect(stick.y).toBeLessThan(-1);
        expect(button).toMatchObject({
            type: 'Button',
            value: 1
        });
    });

    it('routes into Controller for ActionMap-friendly Button ids', async () => {
        pads = [makePad()];
        const device = new GamepadDevice();
        const controller = new Controller([device]);
        const pressed = vi.fn();
        controller.on('AButton:pressed', pressed);

        window.dispatchEvent(new Event('gamepadconnected'));
        await nextFrame();

        const buttonValues = Array(16).fill(0);
        buttonValues[0] = 1;
        pads = [makePad({ buttonValues })];
        await nextFrame();

        expect(pressed).toHaveBeenCalled();
        expect(controller.poll('AButton')).toBe(1);
    });

    it('maps L2/R2 as Throttle with analog values and idle edges', async () => {
        pads = [makePad()];
        const device = new GamepadDevice();
        const controller = new Controller([device]);
        const pressed = vi.fn();
        const onTrigger = vi.fn();
        controller.on('LeftTrigger:pressed', pressed);
        controller.on('LeftTrigger', onTrigger);

        window.dispatchEvent(new Event('gamepadconnected'));
        await nextFrame();

        const buttonValues = Array(16).fill(0);
        buttonValues[6] = 0.4;
        pads = [makePad({ buttonValues })];
        await nextFrame();

        expect(pressed).toHaveBeenCalled();
        expect(onTrigger).toHaveBeenCalled();
        expect(controller.poll('LeftTrigger')).toBe(0.4);
        expect(controller.getControl('LeftTrigger').toJSON().type).toBe('Throttle');
    });
});
