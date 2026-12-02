/**
 * Build an `enabled` predicate for ActionMap that returns false while the
 * user is typing in an editable field (or when `extra()` is true).
 *
 * @param {{ extra?: () => boolean }} [options]
 * @returns {() => boolean}
 */
export function focusGate(options?: {
    extra?: () => boolean;
}): () => boolean;
export default focusGate;
//# sourceMappingURL=focusGate.d.ts.map