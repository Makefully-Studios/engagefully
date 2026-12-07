import { afterEach, describe, expect, it, vi } from 'vitest';
import Controller from '../src/Controller.js';
import PointerDevice from '../src/devices/PointerDevice.js';

function pointerEvent (type, x, y) {
    return Object.assign(new Event(type, { bubbles: true }), { x, y });
}

describe('PointerDevice', () => {
    let target;

    afterEach(() => {
        target?.remove();
        target = null;
    });

    it('emits Pointer updates for down/move/up with pressed state', () => {
        target = document.createElement('div');
        document.body.appendChild(target);
        const device = new PointerDevice(target, 'Pointer');
        const updates = [];
        device.on('updated', (e) => updates.push(e));

        target.dispatchEvent(pointerEvent('pointerdown', 10, 20));
        target.dispatchEvent(pointerEvent('pointermove', 11, 21));
        target.dispatchEvent(pointerEvent('pointerup', 11, 21));

        expect(updates).toHaveLength(3);
        expect(updates[0]).toMatchObject({
            control: 'Pointer',
            device: 'Pointer',
            type: 'Pointer',
            value: 1,
            x: 10,
            y: 20
        });
        expect(updates[1]).toMatchObject({ value: 1, x: 11, y: 21 });
        expect(updates[2]).toMatchObject({ value: 0, x: 11, y: 21 });
        expect(device.pressed).toBe(0);
    });

    it('routes into Controller Pointer control', () => {
        target = document.createElement('div');
        document.body.appendChild(target);
        const device = new PointerDevice(target);
        const controller = new Controller([device]);
        const onPointer = vi.fn();

        controller.on('Pointer', onPointer);
        target.dispatchEvent(pointerEvent('pointerdown', 5, 6));

        expect(onPointer).toHaveBeenCalled();
        expect(controller.getControl('Pointer').value).toBe(1);
        expect(controller.getControl('Pointer').x).toBe(5);
        controller.dispose();
    });

    it('releases on pointercancel', () => {
        target = document.createElement('div');
        document.body.appendChild(target);
        const device = new PointerDevice(target);
        const updates = [];
        device.on('updated', (e) => updates.push(e));

        target.dispatchEvent(pointerEvent('pointerdown', 1, 2));
        expect(device.pressed).toBe(1);

        target.dispatchEvent(pointerEvent('pointercancel', 1, 2));
        expect(device.pressed).toBe(0);
        expect(updates.at(-1)).toMatchObject({ value: 0 });
        device.destroy();
    });

    it('releases on focus-loss / contextmenu while pressed', () => {
        target = document.createElement('div');
        document.body.appendChild(target);
        const device = new PointerDevice(target);
        target.dispatchEvent(pointerEvent('pointerdown', 3, 4));
        expect(device.pressed).toBe(1);

        document.dispatchEvent(new Event('contextmenu'));
        expect(device.pressed).toBe(0);
        device.destroy();
    });
});
