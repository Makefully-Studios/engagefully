import EventEmitter from 'events';

/**
 * BroadcastChannel messages → Controller `updated` events.
 * Uses the platform `BroadcastChannel` (browsers and modern Node).
 */
class PageDevice extends EventEmitter {
    /**
     * @param {string} [device='PageDevice']
     */
    constructor (device = 'PageDevice') {
        super();
        if (typeof BroadcastChannel === 'undefined') {
            throw new Error('BroadcastChannel is not available in this environment');
        }
        this.channel = new BroadcastChannel(device);
        this._onMessage = (event) => {
            this.emit('updated', event.data ?? event);
        };
        this.channel.addEventListener('message', this._onMessage);
    }

    destroy () {
        if (this.channel) {
            this.channel.removeEventListener('message', this._onMessage);
            this.channel.close();
            this.channel = null;
        }
        this.removeAllListeners();
    }
}

export default PageDevice;
