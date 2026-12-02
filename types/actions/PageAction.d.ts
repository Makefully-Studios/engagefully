export default PageAction;
/**
 * Mirrors device `updated` events onto a BroadcastChannel for cross-page input.
 */
declare class PageAction {
    /**
     * @param {{ devices?: import('events').EventEmitter[] } | import('events').EventEmitter[]} controllerOrDeviceList
     * @param {string} [id='PageDevice']
     */
    constructor(controllerOrDeviceList: {
        devices?: import("events").EventEmitter[];
    } | import("events").EventEmitter[], id?: string);
    channel: BroadcastChannel;
    destroy(): void;
}
//# sourceMappingURL=PageAction.d.ts.map