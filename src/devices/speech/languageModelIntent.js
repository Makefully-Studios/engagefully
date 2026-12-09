/**
 * Browser Prompt API (`LanguageModel`) helpers for speech → control matching.
 * Feature-detect and availability-gate; never assumes Baseline support.
 */

const NONE = '__none__';

/**
 * @returns {boolean}
 */
export function languageModelSupported () {
    return typeof globalThis !== 'undefined' && typeof globalThis.LanguageModel !== 'undefined';
}

/**
 * Primary language subtag from a BCP-47 tag (e.g. `en-US` → `en`).
 * @param {string} [lang]
 * @returns {string}
 */
export function primaryLanguage (lang) {
    const raw = String(lang ?? 'en').trim();
    const primary = raw.split(/[-_]/)[0];
    return primary || 'en';
}

/**
 * @param {string} [lang]
 */
function sessionOptions (lang) {
    const languages = [primaryLanguage(lang)];
    /** @type {Record<string, unknown>} */
    const opts = {
        expectedInputs: [{ type: 'text', languages }],
        expectedOutputs: [{ type: 'text', languages }],
        initialPrompts: [
            {
                role: 'system',
                content:
                    'You map spoken commands to a single control id from a candidate list. ' +
                    'Use each control\'s phrases as meaning hints. ' +
                    `If the utterance is not a command or matches nothing, respond with {"control":"${NONE}"}.`
            }
        ]
    };
    opts.samplingMode = 'most-predictable';
    return opts;
}

/**
 * @param {string} [lang]
 * @param {AbortSignal} [signal]
 * @returns {Promise<object|null>}
 */
export async function ensureLanguageModelSession (lang, signal) {
    if (!languageModelSupported()) {
        return null;
    }

    const LM = /** @type {any} */ (globalThis.LanguageModel);
    const opts = sessionOptions(lang);

    try {
        const availability = await LM.availability({
            expectedInputs: opts.expectedInputs,
            expectedOutputs: opts.expectedOutputs
        });
        if (availability === 'unavailable') {
            return null;
        }

        if (signal?.aborted) {
            return null;
        }

        /** @type {Record<string, unknown>} */
        const createOpts = { ...opts };
        if (signal) {
            createOpts.signal = signal;
        }

        const session = await LM.create(createOpts);
        return session || null;
    } catch (_) {
        return null;
    }
}

/**
 * @param {Array<{ control: string, phrases: string[] }>} mappings
 * @returns {string[]}
 */
function uniqueControls (mappings) {
    const seen = new Set();
    const controls = [];
    for (const m of mappings) {
        if (!seen.has(m.control)) {
            seen.add(m.control);
            controls.push(m.control);
        }
    }
    return controls;
}

/**
 * Match spoken text to one mapping via LanguageModel structured output.
 * @param {string} text
 * @param {Array<{ control: string, phrases: string[] }>} mappings
 * @param {{ session: any, signal?: AbortSignal }} options
 * @returns {Promise<{ control: string }|null>}
 */
export async function matchWithLanguageModel (text, mappings, { session, signal }) {
    if (!session || !mappings?.length) {
        return null;
    }
    if (signal?.aborted) {
        return null;
    }

    const controls = uniqueControls(mappings);
    if (!controls.length) {
        return null;
    }

    const candidates = mappings.map((m) => ({
        control: m.control,
        phrases: m.phrases
    }));

    const enumValues = [...controls, NONE];
    const schema = {
        type: 'object',
        properties: {
            control: {
                type: 'string',
                enum: enumValues
            }
        },
        required: ['control'],
        additionalProperties: false
    };

    const userPrompt = [
        'Utterance:',
        JSON.stringify(text),
        'Candidates:',
        JSON.stringify(candidates),
        `Respond with JSON {"control":"<id>"} where <id> is one candidate control, or "${NONE}" if none match.`
    ].join('\n');

    /** @type {Record<string, unknown>} */
    const promptOpts = { responseConstraint: schema };
    if (signal) {
        promptOpts.signal = signal;
    }

    try {
        const result = await session.prompt(userPrompt, promptOpts);
        if (signal?.aborted) {
            return null;
        }
        return parseControlResult(result, controls);
    } catch (_) {
        try {
            if (signal?.aborted) {
                return null;
            }
            const raw = await session.prompt(
                userPrompt,
                signal ? { signal } : undefined
            );
            if (signal?.aborted) {
                return null;
            }
            return parseControlResult(raw, controls);
        } catch (_) {
            return null;
        }
    }
}

/**
 * @param {unknown} result
 * @param {string[]} controls
 * @returns {{ control: string }|null}
 */
function parseControlResult (result, controls) {
    if (result == null) {
        return null;
    }

    let obj = result;
    if (typeof result === 'string') {
        const trimmed = result.trim();
        try {
            obj = JSON.parse(trimmed);
        } catch (_) {
            const id = trimmed.replace(/^"+|"+$/g, '').replace(/["}\s].*$/, '');
            if (id === NONE || !controls.includes(id)) {
                return null;
            }
            return { control: id };
        }
    }

    if (!obj || typeof obj !== 'object') {
        return null;
    }

    const control = /** @type {{ control?: unknown }} */ (obj).control;
    if (typeof control !== 'string' || control === NONE || !controls.includes(control)) {
        return null;
    }

    return { control };
}

/**
 * @param {any} session
 */
export function destroyLanguageModelSession (session) {
    if (!session) {
        return;
    }
    try {
        session.destroy?.();
    } catch (_) {
        /* ignore */
    }
}
