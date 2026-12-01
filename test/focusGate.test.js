import { afterEach, describe, expect, it } from 'vitest';
import { focusGate } from '../src/utils/focusGate.js';

describe('focusGate', () => {
    afterEach(() => {
        document.body.innerHTML = '';
        document.body.blur?.();
    });

    it('returns true when nothing editable is focused', () => {
        const gate = focusGate();
        expect(gate()).toBe(true);
    });

    it('returns false while an INPUT is focused', () => {
        const input = document.createElement('input');
        document.body.appendChild(input);
        input.focus();
        expect(focusGate()()).toBe(false);
    });

    it('returns false while a TEXTAREA is focused', () => {
        const el = document.createElement('textarea');
        document.body.appendChild(el);
        el.focus();
        expect(focusGate()()).toBe(false);
    });

    it('returns false for contentEditable focus', () => {
        const el = document.createElement('div');
        el.contentEditable = 'true';
        document.body.appendChild(el);
        el.focus();
        expect(focusGate()()).toBe(false);
    });

    it('returns false when extra() is true even if focus is fine', () => {
        expect(focusGate({ extra: () => true })()).toBe(false);
    });

    it('returns true when extra() is false and focus is fine', () => {
        expect(focusGate({ extra: () => false })()).toBe(true);
    });
});
