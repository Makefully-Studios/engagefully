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

    describe('input precedence', () => {
        it('noteInput moves method to front and emits only when preferred changes', () => {
            const controller = new Controller();
            const onPref = vi.fn();
            controller.on('input-precedence-updated', onPref);

            controller.noteInput('keyboard');
            expect(controller.preferredInput).toBe('keyboard');
            expect(controller.inputPrecedence).toEqual(['keyboard']);
            expect(onPref).toHaveBeenCalledTimes(1);

            controller.noteInput('keyboard');
            expect(onPref).toHaveBeenCalledTimes(1);

            controller.noteInput('gamepad');
            expect(controller.preferredInput).toBe('gamepad');
            expect(controller.inputPrecedence).toEqual(['gamepad', 'keyboard']);
            expect(onPref).toHaveBeenCalledTimes(2);
            expect(onPref).toHaveBeenLastCalledWith(controller.inputPrecedence);

            controller.noteInput('keyboard');
            expect(controller.inputPrecedence).toEqual(['keyboard', 'gamepad']);
            expect(onPref).toHaveBeenCalledTimes(3);
        });

        it('updated events bump preference from device.inputMethod', () => {
            const device = createFakeDevice();
            device.inputMethod = 'keyboard';
            const controller = new Controller([device]);
            const onPref = vi.fn();
            controller.on('input-precedence-updated', onPref);

            emitUpdated(device, {
                control: 'Space',
                device: 'Keyboard',
                type: 'Button',
                value: 1
            });

            expect(controller.preferredInput).toBe('keyboard');
            expect(onPref).toHaveBeenCalledTimes(1);
        });

        it('refines pointer inputMethod via event.pointerType', () => {
            const device = createFakeDevice();
            device.inputMethod = 'pointer';
            const controller = new Controller([device]);

            emitUpdated(device, {
                control: 'Pointer',
                device: 'Pointer',
                type: 'Pointer',
                value: 1,
                x: 0,
                y: 0,
                event: { pointerType: 'touch' }
            });

            expect(controller.preferredInput).toBe('touch');
        });

        it('input-activity from a device notes preference', () => {
            const device = createFakeDevice();
            const controller = new Controller([device]);

            device.emit('input-activity', 'gamepad');
            expect(controller.preferredInput).toBe('gamepad');
        });
    });

    it('dispose destroys devices and clears listeners', () => {
        const device = createFakeDevice();
        device.destroy = vi.fn();
        const controller = new Controller([device]);
        const pressed = vi.fn();
        controller.on('Space:pressed', pressed);

        controller.dispose();
        expect(device.destroy).toHaveBeenCalled();
        expect(controller.devices).toHaveLength(0);

        emitUpdated(device, {
            control: 'Space',
            device: 'Keyboard',
            type: 'Button',
            value: 1
        });
        expect(pressed).not.toHaveBeenCalled();
    });
});
