export default ActionMap;
/**
 * Map many physical controls onto named logical actions.
 *
 * @param {import('./Controller.js').default} controller
 * @param {Record<string, Array<string|{ control: string, data?: *, sectors?: number, sector?: number }>>} bindings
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
    /** @type {Map<string, Array<ReturnType<typeof normalizeBinding>>>} */
    _bindings: Map<string, Array<ReturnType<typeof normalizeBinding>>>;
    /** control → [{ action, data }] for Button/Throttle edges */
    _controlIndex: Map<any, any>;
    /** action → Set of currently held control ids */
    _heldByAction: Map<any, any>;
    /** action → last event payload while held (for :held ticks) */
    _lastEvent: Map<any, any>;
    _listeners: any[];
    /** @type {Map<string, { sector: number | null, bindings: Array<{ action: string, binding: ReturnType<typeof normalizeBinding> }> }>} */
    _stickState: Map<string, {
        sector: number | null;
        bindings: Array<{
            action: string;
            binding: ReturnType<typeof normalizeBinding>;
        }>;
    }>;
    _disposed: boolean;
    _wasEnabled: boolean;
    _raf: number;
    _keyboardCodes: Set<any>;
    _onKeyDownCapture: (event: any) => void;
    _disposeFocusLoss: () => void;
    _clearBindingListeners(): void;
    _applyBindings(bindings: any): void;
    /**
     * Snapshot of current bindings in the same JSON-serializable shape accepted by
     * the constructor / setBindings (strings or plain binding objects).
     * @returns {Record<string, Array<string|{ control: string, data?: *, sectors?: number, sector?: number, deadzone?: number, forward?: string }>>}
     */
    getBindings(): Record<string, Array<string | {
        control: string;
        data?: any;
        sectors?: number;
        sector?: number;
        deadzone?: number;
        forward?: string;
    }>>;
    /**
     * @returns {Record<string, Array<string|{ control: string, data?: *, sectors?: number, sector?: number, deadzone?: number, forward?: string }>>}
     */
    _exportBindings(): Record<string, Array<string | {
        control: string;
        data?: any;
        sectors?: number;
        sector?: number;
        deadzone?: number;
        forward?: string;
    }>>;
    /**
     * Replace all bindings. Clears held actions first.
     * @param {Record<string, Array<string|{ control: string, data?: *, sectors?: number, sector?: number }>>} bindings
     */
    setBindings(bindings?: Record<string, Array<string | {
        control: string;
        data?: any;
        sectors?: number;
        sector?: number;
    }>>): void;
    /**
     * Replace bindings for a single action. Clears held state for that action first.
     * @param {string} action
     * @param {Array<string|{ control: string, data?: *, sectors?: number, sector?: number }>} controls
     */
    rebind(action: string, controls?: Array<string | {
        control: string;
        data?: any;
        sectors?: number;
        sector?: number;
    }>): void;
    _isEnabled(): any;
    _onPhysicalPressed(control: any, raw: any): void;
    _onPhysicalReleased(control: any, raw: any): void;
    _holdControl(action: any, control: any, data: any, raw: any): void;
    _releaseControl(action: any, control: any, data: any, raw: any): void;
    _onStickUpdate(control: any, raw: any): void;
    _emitHeld(): void;
    /**
     * Emit `:held` for currently held actions. Call from the engine tick when `autoTick` is false.
     */
    tick(): void;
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
/**
 * Normalize a binding entry.
 * @param {string|{ control: string, data?: *, sectors?: number, sector?: number, deadzone?: number, forward?: string }} entry
 */
declare function normalizeBinding(entry: string | {
    control: string;
    data?: any;
    sectors?: number;
    sector?: number;
    deadzone?: number;
    forward?: string;
}): {
    control: string;
    data: any;
    sectors: number;
    sector: number;
    deadzone: number;
    forward: string;
};
//# sourceMappingURL=ActionMap.d.ts.map