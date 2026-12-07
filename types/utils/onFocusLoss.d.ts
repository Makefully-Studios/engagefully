/**
 * Register handlers for window/document focus-loss signals that often
 * swallow keyup/pointerup (tab hide, iframe blur, context menu).
 *
 * Each call installs its own listeners; dispose only tears down that registration.
 *
 * @param {() => void} handler
 * @param {{ contextmenu?: boolean }} [options] `contextmenu` defaults to true
 * @returns {() => void} dispose
 */
export function onFocusLoss(handler: () => void, options?: {
    contextmenu?: boolean;
}): () => void;
export default onFocusLoss;
//# sourceMappingURL=onFocusLoss.d.ts.map