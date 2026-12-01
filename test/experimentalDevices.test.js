import EventEmitter from 'events';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BroadcastChannel } from 'broadcast-channel';
import PageDevice from '../src/devices/PageDevice.js';
import FabricDevice from '../src/devices/FabricDevice.js';
import PixiDevice from '../src/devices/PixiDevice.js';
import BLEDevice from '../src/devices/BLEDevice.js';

describe('experimental devices (smoke)', () => {
    afterEach(async () => {
        // Allow BroadcastChannel instances to settle between tests.
        await new Promise((resolve) => setTimeout(resolve, 0));
    });

    it('PageDevice re-emits BroadcastChannel messages as updated', async () => {
        const channelName = `PageDeviceTest-${Math.random().toString(36).slice(2)}`;
        const device = new PageDevice(channelName);
        const updates = [];
        device.on('updated', (e) => updates.push(e));

        const peer = new BroadcastChannel(channelName);
        const payload = {
            control: 'RemoteButton',
            type: 'Button',
            value: 1
        };
        await peer.postMessage(payload);

        await vi.waitFor(() => {
            expect(updates.length).toBeGreaterThan(0);
        });

        // broadcast-channel may deliver the payload directly or as event.data
        const got = updates[0];
        expect(got === payload || got?.data === payload || got?.control === 'RemoteButton').toBe(true);

        await peer.close();
        await device.channel.close();
    });

    it('FabricDevice emits Pointer/Drop-shaped updates from a fabric-like target', () => {
        const target = new EventEmitter();
        const device = new FabricDevice(target, 'Fabric');
        const updates = [];
        device.on('updated', (e) => updates.push(e));

        target.emit('mousedown', { pointer: { x: 3, y: 4 } });
        expect(updates[0]).toMatchObject({
            control: 'FabricPointer',
            device: 'Fabric',
            type: 'Pointer',
            value: 1,
            x: 3,
            y: 4
        });

        target.emit('dropped', {
            x: 9,
            y: 8,
            stopPropagation () {}
        });
        expect(updates[1]).toMatchObject({
            control: 'FabricDrop',
            type: 'Drop',
            x: 9,
            y: 8
        });
    });

    it('PixiDevice emits Pointer updates from a pixi-like target', () => {
        const target = new EventEmitter();
        const device = new PixiDevice(target, 'Pixi');
        const updates = [];
        device.on('updated', (e) => updates.push(e));

        target.emit('pointerdown', { x: 1, y: 2 });
        target.emit('pointerup', { x: 1, y: 2 });

        expect(updates).toHaveLength(2);
        expect(updates[0]).toMatchObject({
            control: 'Pointer',
            device: 'Pixi',
            type: 'Pointer',
            value: 1,
            x: 1,
            y: 2
        });
        expect(updates[1]).toMatchObject({ value: 0 });
    });

    it('BLEDevice exports a constructible class without requiring hardware', () => {
        expect(typeof BLEDevice).toBe('function');
        const device = new BLEDevice({ acceptAllDevices: true }, 'TestBLE');
        expect(device).toBeInstanceOf(EventEmitter);
        expect(device.deviceName).toBe('TestBLE');
    });
});
