import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Controller from '../src/Controller.js';
import SpeechDevice from '../src/devices/SpeechDevice.js';
import { installFakeSpeechRecognition } from './helpers.js';

async function flushMicrotasks () {
    await Promise.resolve();
    await Promise.resolve();
}

async function armAndReady (speech, fake) {
    // Skip getUserMedia warm-up races; start recognition synchronously for tests.
    speech._warmResult = true;
    speech._active = true;
    await speech._startRecognition();
    const rec = fake.latest();
    expect(rec).toBeTruthy();
    // FakeRecognition queues onstart on a microtask
    await flushMicrotasks();
    expect(speech._listening).toBe(true);
    return rec;
}

describe('SpeechDevice', () => {
    let fake;

    beforeEach(() => {
        fake = installFakeSpeechRecognition();
        vi.stubGlobal('navigator', {
            mediaDevices: undefined
        });
    });

    afterEach(() => {
        fake.uninstall();
        vi.unstubAllGlobals();
    });

    it('reports support from the Web Speech ctor', () => {
        expect(SpeechDevice.supported()).toBe(true);
        fake.uninstall();
        expect(SpeechDevice.supported()).toBe(false);
    });

    it('does not auto-start recognition', async () => {
        const speech = new SpeechDevice({ mappings: [] });
        await flushMicrotasks();
        expect(fake.instances).toHaveLength(0);
        speech.destroy();
    });

    it('start()/setActive schedules recognition', async () => {
        const speech = new SpeechDevice({ mappings: [] });
        speech._warmResult = true;
        speech.start();
        await new Promise((resolve) => setTimeout(resolve, 0));
        await flushMicrotasks();
        expect(fake.latest()).toBeTruthy();
        expect(speech._listening).toBe(true);
        speech.destroy();
    });

    it('mic arm emits input-activity so Controller prefers speech', () => {
        const speech = new SpeechDevice({ mappings: [] });
        const controller = new Controller([speech]);
        const onPref = vi.fn();
        controller.on('input-precedence-updated', onPref);

        speech.setActive(true);
        expect(controller.preferredInput).toBe('speech');
        expect(onPref).toHaveBeenCalledWith(['speech']);

        speech.setActive(false);
        expect(controller.preferredInput).toBe('speech');

        speech.destroy();
    });

    it('emits SpeechTranscript Data for finals and records matched controls', async () => {
        const speech = new SpeechDevice({
            cooldownMs: 0,
            mappings: [
                { control: 'SayTake', type: 'Button', phrases: ['take', 'grab'] }
            ]
        });
        const controller = new Controller([speech]);
        const transcripts = [];
        const pressed = vi.fn();

        controller.on('SpeechTranscript', (e) => transcripts.push(e.value));
        controller.on('SayTake:pressed', pressed);

        const rec = await armAndReady(speech, fake);
        rec.deliverFinal('  Take  ');
        await flushMicrotasks();

        expect(transcripts).toHaveLength(1);
        expect(transcripts[0]).toMatchObject({
            text: 'Take',
            isFinal: true,
            matchedControls: ['SayTake']
        });
        expect(pressed).toHaveBeenCalledTimes(1);
        expect(controller.poll('SayTake')).toBe(0); // momentary release

        speech.destroy();
    });

    it('ignores unmatched finals for mapping but still emits transcript', async () => {
        const speech = new SpeechDevice({
            mappings: [
                { control: 'SayTake', type: 'Button', phrases: ['take'] }
            ]
        });
        const controller = new Controller([speech]);
        const transcripts = [];
        const pressed = vi.fn();

        controller.on('SpeechTranscript', (e) => transcripts.push(e.value));
        controller.on('SayTake:pressed', pressed);

        const rec = await armAndReady(speech, fake);
        rec.deliverFinal('hello there');
        await flushMicrotasks();

        expect(transcripts[0].matchedControls).toEqual([]);
        expect(pressed).not.toHaveBeenCalled();

        speech.destroy();
    });

    it('does not match interim results as commands', async () => {
        const speech = new SpeechDevice({
            interimResults: true,
            mappings: [
                { control: 'SayTake', type: 'Button', phrases: ['take'] }
            ]
        });
        const controller = new Controller([speech]);
        const transcripts = [];
        const pressed = vi.fn();

        controller.on('SpeechTranscript', (e) => transcripts.push(e.value));
        controller.on('SayTake:pressed', pressed);

        const rec = await armAndReady(speech, fake);
        rec.deliverInterim('take');
        await flushMicrotasks();

        expect(transcripts).toEqual([
            expect.objectContaining({ text: 'take', isFinal: false, matchedControls: [] })
        ]);
        expect(pressed).not.toHaveBeenCalled();

        speech.destroy();
    });

    it('emits latched Amount and Joystick payloads', async () => {
        const speech = new SpeechDevice({
            cooldownMs: 0,
            mappings: [
                {
                    control: 'SayThrottle',
                    type: 'Amount',
                    phrases: ['slow down'],
                    value: 0.25
                },
                {
                    control: 'SayMoveStick',
                    type: 'Joystick',
                    phrases: ['go north'],
                    x: 0,
                    y: -1
                }
            ]
        });
        const controller = new Controller([speech]);
        const onThrottle = vi.fn();
        const onStick = vi.fn();

        controller.on('SayThrottle', onThrottle);
        controller.on('SayMoveStick', onStick);

        const rec = await armAndReady(speech, fake);
        rec.deliverFinal('slow down');
        await flushMicrotasks();
        expect(controller.getControl('SayThrottle').value).toBe(0.25);
        expect(onThrottle).toHaveBeenCalled();

        rec.deliverFinal('go north');
        await flushMicrotasks();
        expect(controller.getControl('SayMoveStick').y).toBe(-1);
        expect(onStick).toHaveBeenCalled();

        speech.destroy();
    });

    it('respects per-control cooldown', async () => {
        vi.useFakeTimers();
        const speech = new SpeechDevice({
            cooldownMs: 1000,
            mappings: [
                { control: 'SayTake', type: 'Button', phrases: ['take'] }
            ]
        });
        // Avoid real recognition timers interacting with fake timers awkwardly:
        // drive matching via private path after a ready recognition.
        speech._warmResult = true;
        const controller = new Controller([speech]);
        const pressed = vi.fn();
        controller.on('SayTake:pressed', pressed);

        const rec = await armAndReady(speech, fake);
        rec.deliverFinal('take');
        await flushMicrotasks();
        expect(pressed).toHaveBeenCalledTimes(1);

        rec.deliverFinal('take');
        await flushMicrotasks();
        expect(pressed).toHaveBeenCalledTimes(1);

        vi.advanceTimersByTime(1000);
        rec.deliverFinal('take');
        await flushMicrotasks();
        expect(pressed).toHaveBeenCalledTimes(2);

        speech.destroy();
        vi.useRealTimers();
    });

    it('setMappings replaces the phrase table at runtime', async () => {
        const speech = new SpeechDevice({
            cooldownMs: 0,
            mappings: [
                { control: 'SayTake', type: 'Button', phrases: ['take'] }
            ]
        });
        const controller = new Controller([speech]);
        const pressed = vi.fn();
        controller.on('SayDrop:pressed', pressed);

        const rec = await armAndReady(speech, fake);
        speech.setMappings([
            { control: 'SayDrop', type: 'Button', phrases: ['drop'] }
        ]);
        rec.deliverFinal('drop');
        await flushMicrotasks();
        expect(pressed).toHaveBeenCalledTimes(1);

        speech.destroy();
    });

    it('auto-neutralizes Amount/Joystick when releaseMs is set', async () => {
        vi.useFakeTimers();
        const speech = new SpeechDevice({
            cooldownMs: 0,
            mappings: [
                {
                    control: 'SayThrottle',
                    type: 'Amount',
                    phrases: ['boost'],
                    value: 1,
                    releaseMs: 50
                }
            ]
        });
        speech._warmResult = true;
        const controller = new Controller([speech]);

        const rec = await armAndReady(speech, fake);
        rec.deliverFinal('boost');
        await flushMicrotasks();
        expect(controller.getControl('SayThrottle').value).toBe(1);

        vi.advanceTimersByTime(50);
        expect(controller.getControl('SayThrottle').value).toBe(0);

        speech.destroy();
        vi.useRealTimers();
    });

    it('stop/setActive(false) tears down recognition', async () => {
        const speech = new SpeechDevice();
        speech._warmResult = true;
        const rec = await armAndReady(speech, fake);
        expect(rec._started).toBe(true);

        speech.stop();
        await flushMicrotasks();
        expect(speech._active).toBe(false);

        speech.destroy();
    });

    it('deactivates on blur/pagehide/visibility hidden but not contextmenu', async () => {
        const speech = new SpeechDevice();
        speech._warmResult = true;
        await armAndReady(speech, fake);
        expect(speech._active).toBe(true);

        document.dispatchEvent(new Event('contextmenu'));
        expect(speech._active).toBe(true);

        window.dispatchEvent(new Event('blur'));
        expect(speech._active).toBe(false);

        speech.setActive(true);
        await new Promise((resolve) => setTimeout(resolve, 0));
        await flushMicrotasks();
        expect(speech._active).toBe(true);

        Object.defineProperty(document, 'visibilityState', {
            configurable: true,
            get: () => 'hidden'
        });
        document.dispatchEvent(new Event('visibilitychange'));
        expect(speech._active).toBe(false);

        Object.defineProperty(document, 'visibilityState', {
            configurable: true,
            get: () => 'visible'
        });
        speech.destroy();
    });
});
