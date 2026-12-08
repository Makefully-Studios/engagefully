import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Controller from '../src/Controller.js';
import GamepadDevice, {
    getGamepadPollingRetainCount,
    padControl,
    releaseGamepadPolling
} from '../src/devices/GamepadDevice.js';
import ActionMap from '../src/ActionMap.js';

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
    /** @type {GamepadDevice[]} */
    let devices;

    beforeEach(() => {
        pads = [];
        devices = [];
        Object.defineProperty(window.navigator, 'getGamepads', {
            configurable: true,
            writable: true,
            value: () => pads
        });
    });

    afterEach(() => {
        for (const device of devices) {
            device.destroy();
        }
        devices = [];
        pads = [];
        // Drain any leaked retains from failed tests
        while (getGamepadPollingRetainCount() > 0) {
            releaseGamepadPolling();
        }
    });

    it('re-emits stick and button updates with standard control ids', async () => {
        pads = [makePad()];
        const device = new GamepadDevice();
        devices.push(device);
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
        devices.push(device);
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
        controller.dispose();
    });

    it('maps L2/R2 as Throttle with analog values and idle edges', async () => {
        pads = [makePad()];
        const device = new GamepadDevice();
        devices.push(device);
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
        controller.dispose();
    });

    it('seeds already-connected pads and releases polling on destroy', async () => {
        pads = [makePad()];
        const before = getGamepadPollingRetainCount();
        const device = new GamepadDevice();
        devices.push(device);
        expect(getGamepadPollingRetainCount()).toBe(before + 1);

        const updates = [];
        device.on('updated', (e) => updates.push(e));

        const buttonValues = Array(16).fill(0);
        buttonValues[0] = 1;
        pads = [makePad({ buttonValues })];
        await nextFrame();

        expect(updates.some((e) => e.control === 'AButton')).toBe(true);
        expect(updates.some((e) => e.control === padControl(0, 'AButton'))).toBe(true);

        device.destroy();
        devices.pop();
        expect(getGamepadPollingRetainCount()).toBe(before);
    });

    it('emits Pad{N}.* seat ids and keeps unprefixed aliases for single-player', async () => {
        pads = [makePad({ index: 0 }), makePad({ index: 1, id: 'Test Pad B' })];
        const device = new GamepadDevice();
        devices.push(device);
        const controller = new Controller([device]);
        const p0 = vi.fn();
        const p1 = vi.fn();
        const any = vi.fn();
        controller.on('Pad0.AButton:pressed', p0);
        controller.on('Pad1.AButton:pressed', p1);
        controller.on('AButton:pressed', any);

        window.dispatchEvent(new Event('gamepadconnected'));
        await nextFrame();

        const b0 = Array(16).fill(0);
        b0[0] = 1;
        const b1 = Array(16).fill(0);
        pads = [makePad({ index: 0, buttonValues: b0 }), makePad({ index: 1, id: 'Test Pad B', buttonValues: b1 })];
        await nextFrame();

        expect(p0).toHaveBeenCalledTimes(1);
        expect(p1).not.toHaveBeenCalled();
        expect(any).toHaveBeenCalledTimes(1);
        expect(controller.poll('Pad0.AButton')).toBe(1);
        expect(controller.poll('Pad1.AButton') ?? 0).toBe(0);
        expect(controller.poll('AButton')).toBe(1);

        // Release pad0, press pad1 — seats stay independent; alias follows last pad activity
        const b0off = Array(16).fill(0);
        const b1on = Array(16).fill(0);
        b1on[0] = 1;
        pads = [
            makePad({ index: 0, buttonValues: b0off }),
            makePad({ index: 1, id: 'Test Pad B', buttonValues: b1on })
        ];
        await nextFrame();

        expect(p1).toHaveBeenCalledTimes(1);
        expect(controller.poll('Pad0.AButton')).toBe(0);
        expect(controller.poll('Pad1.AButton')).toBe(1);
        expect(controller.poll('AButton')).toBe(1);

        controller.dispose();
    });

    it('ActionMap can bind local multiplayer to Pad0 / Pad1 only', async () => {
        pads = [makePad({ index: 0 }), makePad({ index: 1, id: 'Test Pad B' })];
        const device = new GamepadDevice();
        devices.push(device);
        const controller = new Controller([device]);
        const actions = new ActionMap(controller, {
            'p1-jump': [padControl(0, 'AButton')],
            'p2-jump': [padControl(1, 'AButton')]
        }, { autoTick: false });

        const p1 = vi.fn();
        const p2 = vi.fn();
        actions.on('p1-jump:pressed', p1);
        actions.on('p2-jump:pressed', p2);

        window.dispatchEvent(new Event('gamepadconnected'));
        await nextFrame();

        const b1 = Array(16).fill(0);
        b1[0] = 1;
        pads = [
            makePad({ index: 0, buttonValues: Array(16).fill(0) }),
            makePad({ index: 1, id: 'Test Pad B', buttonValues: b1 })
        ];
        await nextFrame();

        expect(p1).not.toHaveBeenCalled();
        expect(p2).toHaveBeenCalledTimes(1);

        actions.dispose();
        controller.dispose();
    });
});
