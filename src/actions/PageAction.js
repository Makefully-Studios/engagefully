/**
 * Mirrors device `updated` events onto a BroadcastChannel for cross-page input.
 */
class PageAction {
    /**
     * @param {{ devices?: import('events').EventEmitter[] } | import('events').EventEmitter[]} controllerOrDeviceList
     * @param {string} [id='PageDevice']
     */
    constructor (controllerOrDeviceList, id = 'PageDevice') {
        const devices = Array.isArray(controllerOrDeviceList)
            ? controllerOrDeviceList
            : (controllerOrDeviceList.devices || []);

        if (typeof BroadcastChannel === 'undefined') {
            throw new Error('BroadcastChannel is not available in this environment');
        }

        this.channel = new BroadcastChannel(id);

        devices.forEach((device) => {
            device.on('updated', (event) => {
                const newEvent = {
                    ...event
                };

                newEvent.device = `${id}-${event.device}`;
                newEvent.control = `Page${event.control}`;

                delete newEvent.target;
                delete newEvent.event;

                this.channel.postMessage(newEvent);
            });
        });
    }

    destroy () {
        if (this.channel) {
            this.channel.close();
            this.channel = null;
        }
    }
}

export default PageAction;
