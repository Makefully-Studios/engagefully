import { describe, expect, it } from 'vitest';
import { quantizeStick } from '../src/utils/quantizeStick.js';

describe('quantizeStick', () => {
    it('returns null inside the deadzone', () => {
        expect(quantizeStick(0, 0)).toBeNull();
        expect(quantizeStick(0.1, 0.1, { deadzone: 0.35 })).toBeNull();
    });

    it('returns null when sectors < 1', () => {
        expect(quantizeStick(0, -1, { sectors: 0 })).toBeNull();
    });

    it('maps screen-forward (-y) to sector 0 by default', () => {
        expect(quantizeStick(0, -1, { sectors: 6, deadzone: 0.1 })).toEqual({ sector: 0 });
    });

    it('wraps sectors into 0..n-1', () => {
        const left = quantizeStick(-1, 0, { sectors: 4, deadzone: 0.1 });
        expect(left.sector).toBeGreaterThanOrEqual(0);
        expect(left.sector).toBeLessThan(4);
    });

    it('supports +y as forward', () => {
        expect(quantizeStick(0, 1, { sectors: 8, deadzone: 0.1, forward: '+y' }))
            .toEqual({ sector: 0 });
    });
});
