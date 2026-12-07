export default ActionMap;
/**
 * Map many physical controls onto named logical actions.
 *
 * @param {import('./Controller.js').default} controller
 * @param {Record<string, Array<string|{ control: string, data?: * }>>} bindings
 * @param {{
 *   enabled?: () => boolean,
 *   preventDefault?: boolean,
 *   autoTick?: boolean,
 * }} [options]
 */
declare class ActionMap extends EventEmitter<any> {
    constructor(controller: any, bindings?: {}, options?: {});
    controller: any;
    enabled: any;
    preventDefault: boolean;
    autoTick: boolean;
    /** @type {Map<string, Array<{ control: string, data?: * }>>} */
    _bindings: Map<string, Array<{
        control: string;
        data?: any;
    }>>;
    /** control → [{ action, data }] */
    _controlIndex: Map<any, any>;
    /** action → Set of currently held control ids */
    _heldByAction: Map<any, any>;
    /** action → last event payload while held (for :held ticks) */
    _lastEvent: Map<any, any>;
    _listeners: any[];
    _disposed: boolean;
    _wasEnabled: boolean;
    _raf: number;
    _onKeyDownCapture: (event: any) => void;
    _disposeFocusLoss: () => void;
    _applyBindings(bindings: any): void;
    _keyboardCodes: Set<any>;
    _isEnabled(): any;
    _onPhysicalPressed(control: any, raw: any): void;
    _onPhysicalReleased(control: any, raw: any): void;
    _tick(): void;
    /**
     * @param {string} action
     * @returns {boolean}
     */
    held(action: string): boolean;
    /**
     * Last event payload for a held action (control + data), or null.
     * @param {string} action
     */
    heldEvent(action: string): any;
    /** Release all logical actions (emits :released once per previously held action). */
    clearHeld(): void;
    dispose(): void;
}
import EventEmitter from 'events';
//# sourceMappingURL=ActionMap.d.ts.map