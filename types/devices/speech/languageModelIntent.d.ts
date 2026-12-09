/**
 * @returns {boolean}
 */
export function languageModelSupported(): boolean;
/**
 * Primary language subtag from a BCP-47 tag (e.g. `en-US` → `en`).
 * @param {string} [lang]
 * @returns {string}
 */
export function primaryLanguage(lang?: string): string;
/**
 * @param {string} [lang]
 * @param {AbortSignal} [signal]
 * @returns {Promise<object|null>}
 */
export function ensureLanguageModelSession(lang?: string, signal?: AbortSignal): Promise<object | null>;
/**
 * Match spoken text to one mapping via LanguageModel structured output.
 * @param {string} text
 * @param {Array<{ control: string, phrases: string[] }>} mappings
 * @param {{ session: any, signal?: AbortSignal }} options
 * @returns {Promise<{ control: string }|null>}
 */
export function matchWithLanguageModel(text: string, mappings: Array<{
    control: string;
    phrases: string[];
}>, { session, signal }: {
    session: any;
    signal?: AbortSignal;
}): Promise<{
    control: string;
} | null>;
/**
 * @param {any} session
 */
export function destroyLanguageModelSession(session: any): void;
//# sourceMappingURL=languageModelIntent.d.ts.map