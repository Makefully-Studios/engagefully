import { describe, expect, it, vi } from 'vitest';
import Controller from '../src/Controller.js';
import ActionMap from '../src/ActionMap.js';
import VirtualDevice from '../src/devices/VirtualDevice.js';

describe('VirtualDevice', () => {
    it('press/release drive Button controls through Controller', () => {
        const virtual = new VirtualDevice();
        const controller = new Controller([virtual]);
        const pressed = vi.fn();
        const released = vi.fn();
        controller.on('Jump:pressed', pressed);
        controller.on('Jump:released', released);

        virtual.press('Jump');
        expect(pressed).toHaveBeenCalledTimes(1);
        expect(controller.poll('Jump')).toBe(1);

        virtual.press('Jump'); // idempotent
        expect(pressed).toHaveBeenCalledTimes(1);

        virtual.release('Jump');
        expect(released).toHaveBeenCalledTimes(1);
        expect(controller.poll('Jump')).toBe(0);

        virtual.destroy();
        controller.dispose();
    });

    it('setJoystick feeds ActionMap sector bindings', () => {
        const virtual = new VirtualDevice();
        const controller = new Controller([virtual]);
        const actions = new ActionMap(controller, {
            move: [{ control: 'VirtualStick', sectors: 4 }]
        }, { autoTick: false });

        const pressed = vi.fn();
        actions.on('move:pressed', pressed);

        virtual.setJoystick('VirtualStick', 0, -1);
        expect(pressed).toHaveBeenCalledTimes(1);
        expect(pressed.mock.calls[0][0].data.sector).toBe(0);

        virtual.setJoystick('VirtualStick', 0, 0);
        expect(actions.held('move')).toBe(false);

        actions.dispose();
        virtual.destroy();
        controller.dispose();
    });

    it('setThrottle drives Throttle controls through Controller', () => {
        const virtual = new VirtualDevice();
        const controller = new Controller([virtual]);
        const pressed = vi.fn();
        const released = vi.fn();
        const changed = vi.fn();
        controller.on('Boost:pressed', pressed);
        controller.on('Boost:released', released);
        controller.on('Boost', changed);

        virtual.setThrottle('Boost', 0.4);
        expect(pressed).toHaveBeenCalledTimes(1);
        expect(controller.poll('Boost')).toBe(0.4);

        virtual.setThrottle('Boost', 0.8);
        expect(pressed).toHaveBeenCalledTimes(1);
        expect(changed).toHaveBeenCalledTimes(2);
        expect(controller.poll('Boost')).toBe(0.8);

        virtual.setThrottle('Boost', 0);
        expect(released).toHaveBeenCalledTimes(1);
        expect(controller.poll('Boost')).toBe(0);

        virtual.destroy();
        controller.dispose();
    });

    it('clear releases buttons and zeroes throttles / sticks', () => {
        const virtual = new VirtualDevice();
        const controller = new Controller([virtual]);
        const released = vi.fn();
        const throttleReleased = vi.fn();
        controller.on('Jump:released', released);
        controller.on('Boost:released', throttleReleased);

        virtual.press('Jump');
        virtual.setThrottle('Boost', 0.5);
        virtual.setJoystick('VirtualStick', 0.5, 0);
        virtual.clear();

        expect(released).toHaveBeenCalledTimes(1);
        expect(throttleReleased).toHaveBeenCalledTimes(1);
        expect(controller.poll('Jump')).toBe(0);
        expect(controller.poll('Boost')).toBe(0);

        virtual.destroy();
        controller.dispose();
    });
});
