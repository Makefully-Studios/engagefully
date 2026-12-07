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
export function onFocusLoss (handler, options = {}) {
    const includeContextMenu = options.contextmenu !== false;

    if (typeof window === 'undefined' || typeof document === 'undefined') {
        return () => {};
    }

    const onBlur = () => {
        handler();
    };
    const onPageHide = () => {
        handler();
    };
    const onVisibility = () => {
        if (document.visibilityState === 'hidden') {
            handler();
        }
    };
    const onContextMenu = () => {
        handler();
    };

    window.addEventListener('blur', onBlur);
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibility);
    if (includeContextMenu) {
        document.addEventListener('contextmenu', onContextMenu);
    }

    return () => {
        window.removeEventListener('blur', onBlur);
        window.removeEventListener('pagehide', onPageHide);
        document.removeEventListener('visibilitychange', onVisibility);
        if (includeContextMenu) {
            document.removeEventListener('contextmenu', onContextMenu);
        }
    };
}

export default onFocusLoss;
