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
