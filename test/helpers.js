import EventEmitter from 'events';

/** Minimal device that pushes Controller `updated` events on demand. */
export function createFakeDevice () {
    return new EventEmitter();
}

export function emitUpdated (device, partial) {
    device.emit('updated', partial);
}

/**
 * Fake Web SpeechRecognition for SpeechDevice tests.
 * Call `deliverFinal(text)` / `deliverInterim(text)` after start.
 */
export function installFakeSpeechRecognition () {
    const instances = [];

    class FakeSpeechRecognition {
        constructor () {
            this.continuous = false;
            this.interimResults = false;
            this.lang = '';
            this.onstart = null;
            this.onresult = null;
            this.onerror = null;
            this.onend = null;
            this._started = false;
            instances.push(this);
        }

        start () {
            if (this._started) {
                throw new Error('already started');
            }
            this._started = true;
            queueMicrotask(() => {
                this.onstart?.();
            });
        }

        stop () {
            this._started = false;
            queueMicrotask(() => {
                this.onend?.();
            });
        }

        abort () {
            this._started = false;
            this.onend?.();
        }

        deliverFinal (text, confidence = 0.9) {
            this.onresult?.({
                resultIndex: 0,
                results: [
                    Object.assign(
                        [{ transcript: text, confidence }],
                        { isFinal: true }
                    )
                ]
            });
        }

        deliverInterim (text, confidence = 0.5) {
            this.onresult?.({
                resultIndex: 0,
                results: [
                    Object.assign(
                        [{ transcript: text, confidence }],
                        { isFinal: false }
                    )
                ]
            });
        }

        fail (error) {
            this.onerror?.({ error });
        }
    }

    window.SpeechRecognition = FakeSpeechRecognition;
    window.webkitSpeechRecognition = undefined;

    return {
        instances,
        latest: () => instances[instances.length - 1] || null,
        uninstall () {
            delete window.SpeechRecognition;
            delete window.webkitSpeechRecognition;
        }
    };
}

/**
 * Fake browser Prompt API (`LanguageModel`) for SpeechDevice semantic matching tests.
 * @param {{ availability?: string, promptResult?: unknown|((prompt: string) => unknown) }} [options]
 */
export function installFakeLanguageModel (options = {}) {
    const availability = options.availability ?? 'available';
    const promptCalls = [];
    const createCalls = [];
    const sessions = [];

    class FakeSession {
        constructor () {
            this.destroyed = false;
            sessions.push(this);
        }

        async prompt (input, opts = {}) {
            if (this.destroyed) {
                throw new Error('session destroyed');
            }
            if (opts.signal?.aborted) {
                const err = new Error('aborted');
                err.name = 'AbortError';
                throw err;
            }
            promptCalls.push({ input, opts });
            const result = await (typeof options.promptResult === 'function'
                ? options.promptResult(input, opts)
                : (options.promptResult ?? { control: '__none__' }));
            return typeof result === 'string' ? result : JSON.stringify(result);
        }

        destroy () {
            this.destroyed = true;
        }
    }

    const LanguageModel = {
        async availability () {
            return availability;
        },
        async create (opts = {}) {
            createCalls.push(opts);
            if (opts.signal?.aborted) {
                const err = new Error('aborted');
                err.name = 'AbortError';
                throw err;
            }
            return new FakeSession();
        }
    };

    const previous = globalThis.LanguageModel;
    globalThis.LanguageModel = LanguageModel;

    return {
        promptCalls,
        createCalls,
        sessions,
        LanguageModel,
        uninstall () {
            if (previous === undefined) {
                delete globalThis.LanguageModel;
            } else {
                globalThis.LanguageModel = previous;
            }
        }
    };
}
