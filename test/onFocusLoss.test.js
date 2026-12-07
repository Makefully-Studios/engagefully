import { afterEach, describe, expect, it, vi } from 'vitest';
import { onFocusLoss } from '../src/utils/onFocusLoss.js';

function setVisibility (state) {
    Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => state
    });
}

describe('onFocusLoss', () => {
    afterEach(() => {
        setVisibility('visible');
    });

    it('invokes handler on blur, pagehide, visibility hidden, and contextmenu', () => {
        const handler = vi.fn();
        const dispose = onFocusLoss(handler);

        window.dispatchEvent(new Event('blur'));
        window.dispatchEvent(new Event('pagehide'));
        setVisibility('hidden');
        document.dispatchEvent(new Event('visibilitychange'));
        document.dispatchEvent(new Event('contextmenu'));

        expect(handler).toHaveBeenCalledTimes(4);
        dispose();
    });

    it('does not invoke on visibilitychange when still visible', () => {
        const handler = vi.fn();
        const dispose = onFocusLoss(handler);

        setVisibility('visible');
        document.dispatchEvent(new Event('visibilitychange'));

        expect(handler).not.toHaveBeenCalled();
        dispose();
    });

    it('skips contextmenu when options.contextmenu is false', () => {
        const handler = vi.fn();
        const dispose = onFocusLoss(handler, { contextmenu: false });

        document.dispatchEvent(new Event('contextmenu'));
        expect(handler).not.toHaveBeenCalled();

        window.dispatchEvent(new Event('blur'));
        expect(handler).toHaveBeenCalledTimes(1);
        dispose();
    });

    it('dispose removes listeners for that registration only', () => {
        const a = vi.fn();
        const b = vi.fn();
        const disposeA = onFocusLoss(a);
        const disposeB = onFocusLoss(b);

        disposeA();
        window.dispatchEvent(new Event('blur'));

        expect(a).not.toHaveBeenCalled();
        expect(b).toHaveBeenCalledTimes(1);
        disposeB();
    });
});
