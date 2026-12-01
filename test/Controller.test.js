import { describe, expect, it, vi } from 'vitest';
import Controller from '../src/Controller.js';
import { createFakeDevice, emitUpdated } from './helpers.js';

describe('Controller', () => {
    it('creates typed controls from device updates and routes events', () => {
        const device = createFakeDevice();
        const controller = new Controller([device]);
        const pressed = vi.fn();

        controller.on('Space:pressed', pressed);
        emitUpdated(device, {
            control: 'Space',
            device: 'Keyboard',
            type: 'Button',
            value: 1
        });

        expect(controller.controls.Space).toBeTruthy();
        expect(controller.poll('Space')).toBe(1);
        expect(pressed).toHaveBeenCalledTimes(1);
    });

    it('falls back to Data for unknown types', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const device = createFakeDevice();
        const controller = new Controller([device]);
        const onData = vi.fn();

        controller.on('Weird', onData);
        emitUpdated(device, {
            control: 'Weird',
            device: 'Test',
            type: 'NotARealType',
            value: { ok: true }
        });

        expect(warn).toHaveBeenCalled();
        expect(onData).toHaveBeenCalled();
        expect(controller.controls.Weird.value).toEqual({ ok: true });
        warn.mockRestore();
    });

    it('addDevice works after construction', () => {
        const controller = new Controller();
        const device = createFakeDevice();
        const onStick = vi.fn();

        controller.addDevice(device);
        controller.on('LeftStick', onStick);
        emitUpdated(device, {
            control: 'LeftStick',
            device: 'Gamepad',
            type: 'Joystick',
            x: 0,
            y: -1
        });

        expect(onStick).toHaveBeenCalledTimes(1);
        expect(controller.getControl('LeftStick').y).toBe(-1);
    });

    it('getControl can eagerly create a typed control', () => {
        const controller = new Controller();
        const control = controller.getControl('AButton', 'Button');
        expect(control.poll()).toBe(0);
        expect(controller.getControl('AButton')).toBe(control);
    });
});
