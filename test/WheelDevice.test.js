import { afterEach, describe, expect, it, vi } from 'vitest';
import Controller from '../src/Controller.js';
import WheelDevice from '../src/devices/WheelDevice.js';

function dispatchWheel (target, init) {
    const event = new Event('wheel', { bubbles: true, cancelable: true });
    Object.assign(event, {
        deltaX: 0,
        deltaY: 0,
        deltaZ: 0,
        deltaMode: 0,
        clientX: 0,
        clientY: 0,
        ...init
    });
    target.dispatchEvent(event);
    return event;
}

describe('WheelDevice', () => {
    let target;
    let device;

    afterEach(() => {
        device?.destroy();
        target?.remove();
        target = null;
        device = null;
    });

    it('emits Wheel updated events from DOM wheel', () => {
        target = document.createElement('div');
        document.body.appendChild(target);
        device = new WheelDevice(target, 'Wheel');
        const updates = [];
        device.on('updated', (e) => updates.push(e));

        dispatchWheel(target, { deltaY: 120, clientX: 5, clientY: 6 });

        expect(updates).toHaveLength(1);
        expect(updates[0]).toMatchObject({
            control: 'Wheel',
            device: 'Wheel',
            type: 'Wheel',
            deltaX: 0,
            deltaY: 120,
            deltaZ: 0,
            x: 5,
            y: 6
        });
        expect(device.inputMethod).toBe('mouse');
    });

    it('routes into Controller and bumps mouse preference', () => {
        target = document.createElement('div');
        document.body.appendChild(target);
        device = new WheelDevice(target);
        const controller = new Controller([device]);
        const onWheel = vi.fn();
        controller.on('Wheel', onWheel);

        dispatchWheel(target, { deltaX: -10, deltaY: 40 });

        expect(onWheel).toHaveBeenCalled();
        expect(controller.getControl('Wheel').deltaY).toBe(40);
        expect(controller.getControl('Wheel').deltaX).toBe(-10);
        expect(controller.preferredInput).toBe('mouse');
    });

    it('preventDefault option calls preventDefault on wheel', () => {
        target = document.createElement('div');
        document.body.appendChild(target);
        device = new WheelDevice(target, 'Wheel', { preventDefault: true });
        const event = dispatchWheel(target, { deltaY: 1 });
        expect(event.defaultPrevented).toBe(true);
    });

    it('destroy removes the wheel listener', () => {
        target = document.createElement('div');
        document.body.appendChild(target);
        device = new WheelDevice(target);
        const updates = [];
        device.on('updated', (e) => updates.push(e));
        device.destroy();
        dispatchWheel(target, { deltaY: 50 });
        expect(updates).toHaveLength(0);
        device = null;
    });
});
