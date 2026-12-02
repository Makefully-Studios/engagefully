/**
 * Quantize a 2D stick vector into equal angular sectors.
 *
 * Screen convention: +x right, +y down. Sector 0 is screen-forward (-y)
 * when `forward` is `'-y'` (default).
 *
 * @param {number} x
 * @param {number} y
 * @param {{ sectors?: number, deadzone?: number, forward?: '-y' | '+y' }} [options]
 * @returns {{ sector: number } | null}
 */
export function quantizeStick(x: number, y: number, options?: {
    sectors?: number;
    deadzone?: number;
    forward?: "-y" | "+y";
}): {
    sector: number;
} | null;
export default quantizeStick;
//# sourceMappingURL=quantizeStick.d.ts.map