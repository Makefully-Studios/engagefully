import { describe, expect, it, vi } from 'vitest';
import Controller from '../src/Controller.js';
import KeyboardDevice from '../src/devices/KeyboardDevice.js';

function dispatchKey (type, code) {
    window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
}

describe('KeyboardDevice', () => {
    it('emits Button updated events from keydown/keyup using event.code', () => {
        const device = new KeyboardDevice('Keyboard');
        const updates = [];
        device.on('updated', (e) => updates.push(e));

        dispatchKey('keydown', 'KeyW');
        dispatchKey('keyup', 'KeyW');

        expect(updates).toHaveLength(2);
        expect(updates[0]).toMatchObject({
            control: 'KeyW',
            device: 'Keyboard',
            type: 'Button',
            value: 1
        });
        expect(updates[1]).toMatchObject({
            control: 'KeyW',
            type: 'Button',
            value: 0
        });
        expect(updates[0].event).toBeInstanceOf(KeyboardEvent);
    });

    it('routes into Controller Button press/release', () => {
        const device = new KeyboardDevice();
        const controller = new Controller([device]);
        const pressed = vi.fn();
        const released = vi.fn();

        controller.on('Space:pressed', pressed);
        controller.on('Space:released', released);

        dispatchKey('keydown', 'Space');
        dispatchKey('keyup', 'Space');

        expect(pressed).toHaveBeenCalledTimes(1);
        expect(released).toHaveBeenCalledTimes(1);
        expect(controller.poll('Space')).toBe(0);
        controller.dispose();
    });

    it('destroy removes keyboard listeners', () => {
        const device = new KeyboardDevice();
        const updates = [];
        device.on('updated', (e) => updates.push(e));
        device.destroy();
        dispatchKey('keydown', 'KeyA');
        expect(updates).toHaveLength(0);
    });

    it('synthesizes releases on contextmenu so poll returns 0', () => {
        const device = new KeyboardDevice();
        const controller = new Controller([device]);
        const released = vi.fn();
        controller.on('KeyW:released', released);

        dispatchKey('keydown', 'KeyW');
        expect(controller.poll('KeyW')).toBe(1);

        document.dispatchEvent(new Event('contextmenu'));

        expect(released).toHaveBeenCalledTimes(1);
        expect(controller.poll('KeyW')).toBe(0);
        controller.dispose();
    });

    it('does not double-track key repeats in the pressed set', () => {
        const device = new KeyboardDevice('Keyboard');
        const updates = [];
        device.on('updated', (e) => updates.push(e));

        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA', bubbles: true }));
        window.dispatchEvent(new KeyboardEvent('keydown', {
            code: 'KeyA',
            bubbles: true,
            repeat: true
        }));

        expect(device._pressed.size).toBe(1);
        document.dispatchEvent(new Event('contextmenu'));
        expect(updates.filter((e) => e.value === 0)).toHaveLength(1);
        expect(device._pressed.size).toBe(0);
        device.destroy();
    });
});
