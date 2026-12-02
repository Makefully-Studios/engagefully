export default PageDevice;
/**
 * BroadcastChannel messages → Controller `updated` events.
 * Uses the platform `BroadcastChannel` (browsers and modern Node).
 */
declare class PageDevice extends EventEmitter<any> {
    /**
     * @param {string} [device='PageDevice']
     */
    constructor(device?: string);
    channel: BroadcastChannel;
    _onMessage: (event: any) => void;
    destroy(): void;
}
import EventEmitter from 'events';
//# sourceMappingURL=PageDevice.d.ts.map