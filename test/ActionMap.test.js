import { describe, expect, it, vi } from 'vitest';
import Controller from '../src/Controller.js';
import ActionMap from '../src/ActionMap.js';
import { createFakeDevice, emitUpdated } from './helpers.js';

function press (device, control) {
    emitUpdated(device, {
        control,
        device: 'Test',
        type: 'Button',
        value: 1
    });
}

function release (device, control) {
    emitUpdated(device, {
        control,
        device: 'Test',
        type: 'Button',
        value: 0
    });
}

describe('ActionMap', () => {
    it('aggregates many physical controls onto one logical action', () => {
        const device = createFakeDevice();
        const controller = new Controller([device]);
        const actions = new ActionMap(controller, {
            take: ['Space', 'AButton']
        }, { autoTick: false });

        const pressed = vi.fn();
        const released = vi.fn();
        actions.on('take:pressed', pressed);
        actions.on('take:released', released);

        press(device, 'Space');
        expect(pressed).toHaveBeenCalledTimes(1);
        expect(actions.held('take')).toBe(true);

        // Second binding while already held should not re-fire :pressed
        press(device, 'AButton');
        expect(pressed).toHaveBeenCalledTimes(1);

        release(device, 'Space');
        expect(released).not.toHaveBeenCalled();
        expect(actions.held('take')).toBe(true);

        release(device, 'AButton');
        expect(released).toHaveBeenCalledTimes(1);
        expect(actions.held('take')).toBe(false);

        actions.dispose();
    });

    it('passes binding data through on events', () => {
        const device = createFakeDevice();
        const controller = new Controller([device]);
        const actions = new ActionMap(controller, {
            move: [{ control: 'KeyW', data: { offset: 0 } }]
        }, { autoTick: false });

        const pressed = vi.fn();
        actions.on('move:pressed', pressed);
        press(device, 'KeyW');

        expect(pressed.mock.calls[0][0].data).toEqual({ offset: 0 });
        expect(actions.heldEvent('move').data).toEqual({ offset: 0 });

        actions.dispose();
    });

    it('ignores presses while enabled() is false and clears held on disable', () => {
        let enabled = true;
        const device = createFakeDevice();
        const controller = new Controller([device]);
        const actions = new ActionMap(controller, {
            take: ['Space']
        }, {
            autoTick: false,
            enabled: () => enabled
        });

        const pressed = vi.fn();
        const released = vi.fn();
        actions.on('take:pressed', pressed);
        actions.on('take:released', released);

        press(device, 'Space');
        expect(pressed).toHaveBeenCalledTimes(1);

        enabled = false;
        // Tick observes enabled→false and clears held (a second press would not
        // re-emit Button while value stays 1).
        actions._tick();
        expect(released).toHaveBeenCalled();
        expect(actions.held('take')).toBe(false);

        release(device, 'Space');
        press(device, 'Space');
        expect(pressed).toHaveBeenCalledTimes(1);

        actions.dispose();
    });

    it('emits :held from tick while held', () => {
        const device = createFakeDevice();
        const controller = new Controller([device]);
        const actions = new ActionMap(controller, {
            move: ['KeyW']
        }, { autoTick: false });

        const held = vi.fn();
        actions.on('move:held', held);
        press(device, 'KeyW');
        actions._tick();
        expect(held).toHaveBeenCalledTimes(1);

        actions.dispose();
    });

    it('clearHeld releases all actions', () => {
        const device = createFakeDevice();
        const controller = new Controller([device]);
        const actions = new ActionMap(controller, {
            take: ['Space'],
            drop: ['KeyF']
        }, { autoTick: false });

        const released = vi.fn();
        actions.on('take:released', released);
        actions.on('drop:released', released);

        press(device, 'Space');
        press(device, 'KeyF');
        actions.clearHeld();

        expect(released).toHaveBeenCalledTimes(2);
        expect(actions.held('take')).toBe(false);
        expect(actions.held('drop')).toBe(false);

        actions.dispose();
    });

    it('clears held on contextmenu and visibility hidden', () => {
        const device = createFakeDevice();
        const controller = new Controller([device]);
        const actions = new ActionMap(controller, {
            take: ['Space']
        }, { autoTick: false });

        const released = vi.fn();
        actions.on('take:released', released);

        press(device, 'Space');
        expect(actions.held('take')).toBe(true);

        document.dispatchEvent(new Event('contextmenu'));
        expect(released).toHaveBeenCalledTimes(1);
        expect(actions.held('take')).toBe(false);

        // Physical Button still reads 1 after ActionMap-only clearHeld; release
        // first so a new press can re-arm the logical action.
        release(device, 'Space');
        press(device, 'Space');
        expect(actions.held('take')).toBe(true);

        Object.defineProperty(document, 'visibilityState', {
            configurable: true,
            get: () => 'hidden'
        });
        document.dispatchEvent(new Event('visibilitychange'));
        expect(released).toHaveBeenCalledTimes(2);
        expect(actions.held('take')).toBe(false);

        Object.defineProperty(document, 'visibilityState', {
            configurable: true,
            get: () => 'visible'
        });
        actions.dispose();
    });

    it('dispose removes listeners and stops ticking', () => {
        const device = createFakeDevice();
        const controller = new Controller([device]);
        const actions = new ActionMap(controller, {
            take: ['Space']
        }, { autoTick: false });

        const pressed = vi.fn();
        actions.on('take:pressed', pressed);
        actions.dispose();

        press(device, 'Space');
        expect(pressed).not.toHaveBeenCalled();
    });
});
