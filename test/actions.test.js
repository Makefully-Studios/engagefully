import { describe, expect, it, vi } from 'vitest';
import EventEmitter from 'events';
import Button from '../src/actions/Button.js';
import Data from '../src/actions/Data.js';
import Amount from '../src/actions/Amount.js';
import Joystick from '../src/actions/Joystick.js';
import Throttle from '../src/actions/Throttle.js';
import Wheel from '../src/actions/Wheel.js';

function createControllerSpy () {
    const controller = new EventEmitter();
    vi.spyOn(controller, 'emit');
    return controller;
}

describe('Button', () => {
    it('emits pressed/released only on edge changes', () => {
        const button = new Button('Space');
        const controller = createControllerSpy();

        button.update({ value: 1 }, controller);
        expect(controller.emit).toHaveBeenCalledWith('Space:pressed', { value: 1 }, button);
        expect(controller.emit).toHaveBeenCalledWith('Space', { value: 1 }, button);

        controller.emit.mockClear();
        button.update({ value: 1 }, controller);
        expect(controller.emit).not.toHaveBeenCalled();

        button.update({ value: 0 }, controller);
        expect(controller.emit).toHaveBeenCalledWith('Space:released', { value: 0 }, button);
        expect(button.poll()).toBe(0);
    });

    it('uses strict 0/1 identity for edges', () => {
        const button = new Button('A');
        const controller = createControllerSpy();
        button.update({ value: 1 }, controller);
        controller.emit.mockClear();
        // truthy but not === 1 should still count as a change away from 1
        button.update({ value: true }, controller);
        expect(controller.emit).toHaveBeenCalled();
    });
});

describe('Data', () => {
    it('stores value and emits the control id', () => {
        const data = new Data('SpeechTranscript');
        const controller = createControllerSpy();
        const payload = { text: 'hi', isFinal: true };

        data.update({ value: payload }, controller);
        expect(data.value).toEqual(payload);
        expect(controller.emit).toHaveBeenCalledWith(
            'SpeechTranscript',
            { value: payload },
            data
        );
    });
});

describe('Amount', () => {
    it('emits only when value changes', () => {
        const amount = new Amount('Throttle');
        const controller = createControllerSpy();

        amount.update({ value: 0.5 }, controller);
        expect(controller.emit).toHaveBeenCalledTimes(1);

        controller.emit.mockClear();
        amount.update({ value: 0.5 }, controller);
        expect(controller.emit).not.toHaveBeenCalled();

        amount.update({ value: 1 }, controller);
        expect(amount.value).toBe(1);
        expect(controller.emit).toHaveBeenCalledTimes(1);
    });
});

describe('Joystick', () => {
    it('emits when x or y changes', () => {
        const stick = new Joystick('LeftStick');
        const controller = createControllerSpy();

        stick.update({ x: 0.2, y: -1 }, controller);
        expect(stick.x).toBe(0.2);
        expect(stick.y).toBe(-1);
        expect(controller.emit).toHaveBeenCalledWith(
            'LeftStick',
            { x: 0.2, y: -1 },
            stick
        );

        controller.emit.mockClear();
        stick.update({ x: 0.2, y: -1 }, controller);
        expect(controller.emit).not.toHaveBeenCalled();
    });
});

describe('Throttle', () => {
    it('clamps to 0..1 and emits pressed/released at idle edges', () => {
        const throttle = new Throttle('LeftTrigger');
        const controller = createControllerSpy();

        throttle.update({ value: -0.5 }, controller);
        expect(throttle.value).toBe(0);
        expect(controller.emit).not.toHaveBeenCalled();

        throttle.update({ value: 0.25 }, controller);
        expect(throttle.value).toBe(0.25);
        expect(controller.emit).toHaveBeenCalledWith(
            'LeftTrigger:pressed',
            { value: 0.25 },
            throttle
        );
        expect(controller.emit).toHaveBeenCalledWith(
            'LeftTrigger',
            { value: 0.25 },
            throttle
        );

        controller.emit.mockClear();
        throttle.update({ value: 2 }, controller);
        expect(throttle.value).toBe(1);
        expect(controller.emit).toHaveBeenCalledWith('LeftTrigger', { value: 2 }, throttle);
        expect(controller.emit).not.toHaveBeenCalledWith(
            'LeftTrigger:pressed',
            expect.anything(),
            expect.anything()
        );

        controller.emit.mockClear();
        throttle.update({ value: 0 }, controller);
        expect(controller.emit).toHaveBeenCalledWith(
            'LeftTrigger:released',
            { value: 0 },
            throttle
        );
    });

    it('does not re-emit when clamped value is unchanged', () => {
        const throttle = new Throttle('RightTrigger');
        const controller = createControllerSpy();
        throttle.update({ value: 1.5 }, controller);
        controller.emit.mockClear();
        throttle.update({ value: 2 }, controller);
        expect(controller.emit).not.toHaveBeenCalled();
    });
});

describe('Wheel', () => {
    it('emits on every update including identical deltas', () => {
        const wheel = new Wheel('Wheel');
        const controller = createControllerSpy();
        const tick = { deltaX: 0, deltaY: 100, deltaZ: 0, deltaMode: 0, x: 10, y: 20 };

        wheel.update(tick, controller);
        expect(wheel.deltaY).toBe(100);
        expect(wheel.x).toBe(10);
        expect(controller.emit).toHaveBeenCalledTimes(1);

        controller.emit.mockClear();
        wheel.update(tick, controller);
        expect(controller.emit).toHaveBeenCalledTimes(1);
        expect(wheel.poll()).toMatchObject({ deltaY: 100, x: 10, y: 20 });
    });
});
