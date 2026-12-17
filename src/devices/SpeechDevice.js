import EventEmitter from 'events';
import { onFocusLoss } from '../utils/onFocusLoss.js';
import {
    destroyLanguageModelSession,
    ensureLanguageModelSession,
    languageModelSupported,
    matchWithLanguageModel
} from './speech/languageModelIntent.js';

/** Delay before restarting after a natural session end (Chrome teardown race). */
const RESTART_DELAY_MS = 250;
/** Max wait for onend after an intentional stop before forcing cleanup. */
const STOP_WAIT_MS = 500;
/** Backoff between recoverable start/error retries. */
const RETRY_DELAYS_MS = [250, 500, 1000, 2000];
/** If onstart never arrives, treat the session as dead and retry. */
const START_WATCHDOG_MS = 3000;
const DEFAULT_COOLDOWN_MS = 800;
const DEFAULT_TRANSCRIPT_CONTROL = 'SpeechTranscript';
const DEFAULT_SEMANTIC_TIMEOUT_MS = 1500;

function getSpeechRecognitionCtor () {
    if (typeof window === 'undefined') {
        return null;
    }

    const w = /** @type {any} */ (window);
    return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/**
 * @param {any} Ctor
 * @returns {boolean}
 */
function ctorSupportsProcessLocally (Ctor) {
    if (!Ctor) {
        return false;
    }
    if (typeof Ctor.available === 'function' || typeof Ctor.install === 'function') {
        return true;
    }
    return Boolean(Ctor.prototype && 'processLocally' in Ctor.prototype);
}

/**
 * @param {object} [options]
 * @param {string[]} [options.langs]
 * @param {string} [options.lang]
 * @param {boolean} [options.processLocally]
 * @param {string} [options.quality]
 * @returns {{ langs: string[], processLocally: boolean, quality?: string }}
 */
function buildAvailabilityOptions (options = {}) {
    const langs = Array.isArray(options.langs) && options.langs.length > 0
        ? options.langs.map(String)
        : [String(options.lang || 'en-US')];
    // Default true: helpers are mainly used to preflight on-device packs.
    const processLocally = options.processLocally == null
        ? true
        : Boolean(options.processLocally);
    const out = { langs, processLocally };
    if (typeof options.quality === 'string' && options.quality) {
        out.quality = options.quality;
    }
    return out;
}

function normalizeUtterance (text) {
    return String(text ?? '')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
}

function normalizeMappings (mappings = []) {
    if (!Array.isArray(mappings)) {
        return [];
    }

    return mappings
        .filter((m) => m && typeof m.control === 'string' && m.type && Array.isArray(m.phrases))
        .map((m) => ({
            control: m.control,
            type: m.type,
            phrases: m.phrases
                .map(normalizeUtterance)
                .filter(Boolean),
            value: m.value,
            x: m.x,
            y: m.y,
            releaseMs: typeof m.releaseMs === 'number' ? m.releaseMs : null
        }))
        .filter((m) => m.phrases.length > 0);
}

/**
 * @param {string} normalized
 * @param {Array<object>} mappings
 * @param {Map<string, number>} cooldownUntil
 * @param {number} now
 * @returns {{ hits: object[], matchedControls: string[] }}
 */
function matchExact (normalized, mappings, cooldownUntil, now) {
    const hits = [];
    const matchedControls = [];
    const seenControls = new Set();

    for (const mapping of mappings) {
        if (!mapping.phrases.includes(normalized)) {
            continue;
        }

        const until = cooldownUntil.get(mapping.control) || 0;
        if (now < until) {
            continue;
        }

        hits.push(mapping);
        if (!seenControls.has(mapping.control)) {
            seenControls.add(mapping.control);
            matchedControls.push(mapping.control);
        }
    }

    return { hits, matchedControls };
}

/**
 * Web Speech Recognition → Engagefully device.
 * Transcripts emit as Data; phrase mappings emit Button / Amount / Joystick / Dial.
 * After exact phrase miss, optional LanguageModel (Prompt API) semantic match when available.
 *
 * Does not auto-start. Call setActive(true) / start() after a user gesture.
 * Mic UI stays app-owned.
 *
 * `processLocally` mirrors `SpeechRecognition.processLocally` (Chrome 139+ / Edge 139+):
 * when `true`, recognition must stay on-device (browser will not fall back to the cloud).
 */
class SpeechDevice extends EventEmitter {
    static supported () {
        return getSpeechRecognitionCtor() != null;
    }

    /** True when the browser exposes `LanguageModel` (Chrome / Edge Preview). */
    static semanticMatchSupported () {
        return languageModelSupported();
    }

    /**
     * True when the browser exposes on-device speech controls
     * (`processLocally` and/or `SpeechRecognition.available` / `install`).
     */
    static processLocallySupported () {
        return ctorSupportsProcessLocally(getSpeechRecognitionCtor());
    }

    /**
     * Query recognition availability. Wraps `SpeechRecognition.available()`.
     * Resolves `'unavailable'` when unsupported. Defaults `processLocally: true`
     * (on-device pack preflight); pass `processLocally: false` to query any engine.
     *
     * @param {object} [options]
     * @param {string[]} [options.langs]
     * @param {string} [options.lang]
     * @param {boolean} [options.processLocally=true]
     * @param {string} [options.quality] `'command'` | `'dictation'` | `'conversation'`
     * @returns {Promise<'available'|'downloadable'|'downloading'|'unavailable'>}
     */
    static async available (options = {}) {
        const Ctor = getSpeechRecognitionCtor();
        if (!Ctor || typeof Ctor.available !== 'function') {
            return 'unavailable';
        }
        try {
            const status = await Ctor.available(buildAvailabilityOptions(options));
            if (status === 'available'
                || status === 'downloadable'
                || status === 'downloading'
                || status === 'unavailable') {
                return status;
            }
            return 'unavailable';
        } catch (_) {
            return 'unavailable';
        }
    }

    /**
     * Install on-device language pack(s). Wraps `SpeechRecognition.install()`.
     * Requires a transient user gesture when a download would start.
     *
     * @param {object} [options]
     * @param {string[]} [options.langs]
     * @param {string} [options.lang]
     * @param {string} [options.quality] `'command'` | `'dictation'` | `'conversation'`
     * @returns {Promise<boolean>}
     */
    static async install (options = {}) {
        const Ctor = getSpeechRecognitionCtor();
        if (!Ctor || typeof Ctor.install !== 'function') {
            return false;
        }
        try {
            const { langs, quality } = buildAvailabilityOptions(options);
            const opts = quality ? { langs, quality } : { langs };
            return Boolean(await Ctor.install(opts));
        } catch (_) {
            return false;
        }
    }

    constructor (options = {}) {
        super();

        if (typeof options === 'string') {
            options = { device: options };
        }

        this.device = options.device || 'Speech';
        this.inputMethod = 'speech';
        this.transcriptControl = options.transcriptControl || DEFAULT_TRANSCRIPT_CONTROL;
        this.lang = options.lang || 'en-US';
        this.interimResults = Boolean(options.interimResults);
        /** Mirrors `SpeechRecognition.processLocally` (default `false`). */
        this.processLocally = Boolean(options.processLocally);
        this.speechQuality = typeof options.speechQuality === 'string' && options.speechQuality
            ? options.speechQuality
            : null;
        this.cooldownMs = typeof options.cooldownMs === 'number'
            ? options.cooldownMs
            : DEFAULT_COOLDOWN_MS;
        this.semanticMatch = options.semanticMatch !== false;
        this.matchIntent = typeof options.matchIntent === 'function'
            ? options.matchIntent
            : null;
        this.semanticTimeoutMs = typeof options.semanticTimeoutMs === 'number'
            ? options.semanticTimeoutMs
            : DEFAULT_SEMANTIC_TIMEOUT_MS;

        this._Ctor = getSpeechRecognitionCtor();
        this._mappings = normalizeMappings(options.mappings);
        this._cooldownUntil = new Map();
        this._releaseTimers = new Map();

        this._recognition = null;
        this._active = false;
        this._listening = false;
        this._starting = false;
        this._recovering = false;
        this._intentionalStop = false;
        this._failCount = 0;
        this._destroyed = false;

        this._restartTimer = null;
        this._stopWaitTimer = null;
        this._startWatchTimer = null;

        this._warmResult = null;
        this._warmPromise = null;

        /** @type {AbortController|null} */
        this._intentAbort = null;
        /** @type {any} */
        this._lmSession = null;
        /** @type {Promise<any>|null} */
        this._lmSessionPromise = null;

        this._disposeFocusLoss = onFocusLoss(() => {
            this.setActive(false);
        }, { contextmenu: false });
    }

    setMappings (mappings) {
        this._mappings = normalizeMappings(mappings);
    }

    setActive (next) {
        const active = Boolean(next);

        if (this._active === active) {
            return;
        }

        this._active = active;

        if (!active) {
            this._failCount = 0;
            this._abortIntent();
            this._disposeLanguageModelSession();
            this._stopRecognition();
            return;
        }

        // Mic arm counts as speech preference for UI/VO (before first utterance).
        this.emit('input-activity', 'speech');

        if (this._shouldListen()) {
            this._scheduleStart(0);
        }
    }

    start () {
        this.setActive(true);
    }

    stop () {
        this.setActive(false);
    }

    destroy () {
        this._destroyed = true;

        if (this._disposeFocusLoss) {
            this._disposeFocusLoss();
            this._disposeFocusLoss = null;
        }

        this._abortIntent();
        this._disposeLanguageModelSession();
        this._clearRestartTimer();
        this._clearStopWaitTimer();
        this._clearStartWatchTimer();
        this._clearAllReleaseTimers();
        this.setActive(false);
        this.removeAllListeners();
    }

    _shouldListen () {
        return this._active && !this._destroyed && this._Ctor != null;
    }

    _canSemanticMatch () {
        return this.semanticMatch
            && (this.matchIntent != null || languageModelSupported());
    }

    _abortIntent () {
        if (this._intentAbort) {
            try {
                this._intentAbort.abort();
            } catch (_) {
                /* ignore */
            }
            this._intentAbort = null;
        }
    }

    _disposeLanguageModelSession () {
        this._lmSessionPromise = null;
        destroyLanguageModelSession(this._lmSession);
        this._lmSession = null;
    }

    _clearRestartTimer () {
        if (this._restartTimer == null) {
            return;
        }
        clearTimeout(this._restartTimer);
        this._restartTimer = null;
    }

    _clearStopWaitTimer () {
        if (this._stopWaitTimer == null) {
            return;
        }
        clearTimeout(this._stopWaitTimer);
        this._stopWaitTimer = null;
    }

    _clearStartWatchTimer () {
        if (this._startWatchTimer == null) {
            return;
        }
        clearTimeout(this._startWatchTimer);
        this._startWatchTimer = null;
    }

    _clearAllReleaseTimers () {
        for (const timer of this._releaseTimers.values()) {
            clearTimeout(timer);
        }
        this._releaseTimers.clear();
    }

    _clearReleaseTimer (control) {
        const timer = this._releaseTimers.get(control);
        if (timer != null) {
            clearTimeout(timer);
            this._releaseTimers.delete(control);
        }
    }

    _detach (rec) {
        rec.onstart = null;
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
    }

    _scheduleStart (delayMs) {
        this._clearRestartTimer();
        if (!this._shouldListen()) {
            return;
        }
        this._restartTimer = setTimeout(() => {
            this._restartTimer = null;
            void this._startRecognition();
        }, delayMs);
    }

    _noteRecoverableFailure () {
        this._failCount += 1;
        this._starting = false;
        this._listening = false;

        if (!this._shouldListen()) {
            this._recovering = false;
            return;
        }

        if (this._failCount > RETRY_DELAYS_MS.length) {
            this._recovering = false;
            this.setActive(false);
            return;
        }

        this._recovering = true;
        const delay = RETRY_DELAYS_MS[this._failCount - 1] ?? RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1];
        this._scheduleStart(delay);
    }

    _warmCapture (force = false) {
        if (force) {
            this._warmResult = null;
        }
        if (this._warmResult != null) {
            return Promise.resolve(this._warmResult);
        }
        if (this._warmPromise) {
            return this._warmPromise;
        }

        const media = typeof navigator !== 'undefined' ? navigator.mediaDevices : null;
        if (!media?.getUserMedia) {
            this._warmResult = true;
            return Promise.resolve(true);
        }

        const attempt = media
            .getUserMedia({ audio: true })
            .then((stream) => {
                for (const track of stream.getTracks()) {
                    track.stop();
                }
                this._warmResult = true;
                return true;
            })
            .catch(() => {
                this._warmResult = false;
                return false;
            });

        const timed = Promise.race([
            attempt,
            new Promise((resolve) => {
                setTimeout(() => resolve(this._warmResult ?? false), 1500);
            })
        ]);

        this._warmPromise = timed.finally(() => {
            this._warmPromise = null;
        });

        return this._warmPromise;
    }

    _stopRecognition () {
        this._clearRestartTimer();
        this._clearStartWatchTimer();
        this._starting = false;
        this._recovering = false;

        const rec = this._recognition;
        if (!rec) {
            this._intentionalStop = false;
            this._clearStopWaitTimer();
            this._listening = false;
            return;
        }

        this._intentionalStop = true;
        try {
            rec.stop();
        } catch (_) {
            try {
                rec.abort();
            } catch (_) {
                /* ignore */
            }
        }

        this._clearStopWaitTimer();
        this._stopWaitTimer = setTimeout(() => {
            this._stopWaitTimer = null;
            if (this._recognition === rec) {
                this._recognition = null;
                this._detach(rec);
            }
            this._intentionalStop = false;
            this._listening = false;
            if (this._shouldListen()) {
                this._scheduleStart(RESTART_DELAY_MS);
            }
        }, STOP_WAIT_MS);
    }

    /**
     * @returns {Promise<'available'|'downloadable'|'downloading'|'unavailable'|null>}
     *   `null` when the browser does not expose `available()`.
     */
    async _queryOnDeviceAvailability () {
        const Ctor = this._Ctor;
        if (!Ctor || typeof Ctor.available !== 'function') {
            return null;
        }
        try {
            const opts = {
                langs: [this.lang],
                processLocally: true
            };
            if (this.speechQuality) {
                opts.quality = this.speechQuality;
            }
            const status = await Ctor.available(opts);
            if (status === 'available'
                || status === 'downloadable'
                || status === 'downloading'
                || status === 'unavailable') {
                return status;
            }
            return 'unavailable';
        } catch (_) {
            return 'unavailable';
        }
    }

    async _startRecognition () {
        if (!this._shouldListen() || this._listening || this._starting || this._recognition) {
            return;
        }

        this._clearRestartTimer();
        this._starting = true;

        if (this._warmResult == null || this._failCount > 0) {
            await this._warmCapture(this._failCount > 0);
            if (!this._shouldListen() || this._listening || this._recognition) {
                this._starting = false;
                return;
            }
        }

        if (this.processLocally) {
            const status = await this._queryOnDeviceAvailability();
            if (!this._shouldListen() || this._listening || this._recognition) {
                this._starting = false;
                return;
            }
            // Pack known missing / unsupported: disarm rather than start a doomed session.
            // No availability API: still set processLocally; browser errors if it can't.
            if (status != null && status !== 'available') {
                this._starting = false;
                this._recovering = false;
                this.setActive(false);
                return;
            }
        }

        const rec = new this._Ctor();
        this._recognition = rec;
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = this.lang;
        rec.processLocally = this.processLocally;

        rec.onstart = () => {
            if (this._recognition !== rec) {
                return;
            }
            this._clearStartWatchTimer();
            this._starting = false;
            this._failCount = 0;
            this._recovering = false;
            this._listening = true;
        };

        rec.onresult = (ev) => {
            if (this._recognition !== rec) {
                return;
            }
            this._handleResult(ev);
        };

        rec.onerror = (ev) => {
            if (this._recognition !== rec) {
                return;
            }
            const err = ev.error || '';

            if (err === 'aborted' || err === 'no-speech') {
                return;
            }

            this._clearStartWatchTimer();
            this._recognition = null;
            this._detach(rec);
            this._starting = false;
            this._listening = false;

            if (err === 'not-allowed' || err === 'service-not-allowed') {
                this._intentionalStop = false;
                this._clearStopWaitTimer();
                this._recovering = false;
                this.setActive(false);
                return;
            }

            if (this._intentionalStop) {
                return;
            }

            if (err === 'audio-capture') {
                this._warmResult = null;
            }

            this._noteRecoverableFailure();
        };

        rec.onend = () => {
            this._clearStartWatchTimer();
            if (this._recognition === rec) {
                this._recognition = null;
                this._detach(rec);
            }
            this._starting = false;
            this._listening = false;
            this._intentionalStop = false;
            this._clearStopWaitTimer();

            if (this._shouldListen()) {
                this._scheduleStart(RESTART_DELAY_MS);
            }
        };

        try {
            rec.start();
            this._clearStartWatchTimer();
            this._startWatchTimer = setTimeout(() => {
                this._startWatchTimer = null;
                if (this._recognition !== rec || this._listening) {
                    return;
                }
                try {
                    rec.abort();
                } catch (_) {
                    /* ignore */
                }
                if (this._recognition !== rec) {
                    return;
                }
                this._recognition = null;
                this._detach(rec);
                this._noteRecoverableFailure();
            }, START_WATCHDOG_MS);
        } catch (_) {
            this._clearStartWatchTimer();
            this._recognition = null;
            this._detach(rec);
            this._noteRecoverableFailure();
        }
    }

    _emitTranscript (text, isFinal, confidence, matchedControls, nativeEvent) {
        this.emit('updated', {
            control: this.transcriptControl,
            device: this.device,
            type: 'Data',
            value: {
                text,
                isFinal,
                confidence,
                matchedControls
            },
            event: nativeEvent
        });
    }

    _applyHits (hits, now, nativeEvent) {
        for (const mapping of hits) {
            this._cooldownUntil.set(mapping.control, now + this.cooldownMs);
            this._emitMapping(mapping, nativeEvent);
        }
    }

    /**
     * @returns {Promise<any>}
     */
    async _getLanguageModelSession (signal) {
        if (this._lmSession) {
            return this._lmSession;
        }
        if (this._lmSessionPromise) {
            return this._lmSessionPromise;
        }

        this._lmSessionPromise = ensureLanguageModelSession(this.lang, signal)
            .then((session) => {
                this._lmSession = session;
                return session;
            })
            .finally(() => {
                this._lmSessionPromise = null;
            });

        return this._lmSessionPromise;
    }

    /**
     * @param {string} text
     * @param {AbortSignal} signal
     * @returns {Promise<object|null>} mapping or null
     */
    async _resolveSemanticMapping (text, signal) {
        if (this.matchIntent) {
            try {
                const result = await this.matchIntent(text, this._mappings, signal);
                if (signal.aborted || this._destroyed) {
                    return null;
                }
                if (!result || typeof result !== 'object') {
                    return null;
                }
                // Allow returning a mapping object or { control }.
                if (result.type && Array.isArray(result.phrases)) {
                    return result;
                }
                if (typeof result.control === 'string') {
                    return this._mappings.find((m) => m.control === result.control) || null;
                }
                return null;
            } catch (_) {
                return null;
            }
        }

        const session = await this._getLanguageModelSession(signal);
        if (!session || signal.aborted || this._destroyed) {
            return null;
        }

        const matched = await matchWithLanguageModel(text, this._mappings, { session, signal });
        if (!matched || signal.aborted || this._destroyed) {
            return null;
        }

        const now = Date.now();
        const mapping = this._mappings.find((m) => m.control === matched.control);
        if (!mapping) {
            return null;
        }
        const until = this._cooldownUntil.get(mapping.control) || 0;
        if (now < until) {
            return null;
        }
        return mapping;
    }

    _handleResult (ev) {
        const now = Date.now();

        for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const result = ev.results[i];
            if (!result) {
                continue;
            }

            const alt = result[0];
            const raw = alt?.transcript ?? '';
            const text = String(raw).replace(/\s+/g, ' ').trim();
            if (!text) {
                continue;
            }

            const isFinal = Boolean(result.isFinal);
            const confidence = typeof alt?.confidence === 'number' ? alt.confidence : undefined;

            if (!isFinal) {
                if (this.interimResults) {
                    this._emitTranscript(text, false, confidence, [], ev);
                }
                continue;
            }

            const normalized = normalizeUtterance(text);
            const { hits, matchedControls } = matchExact(
                normalized,
                this._mappings,
                this._cooldownUntil,
                now
            );

            if (hits.length > 0) {
                this._abortIntent();
                this._emitTranscript(text, true, confidence, matchedControls, ev);
                this._applyHits(hits, now, ev);
                continue;
            }

            if (!this._canSemanticMatch() || this._mappings.length === 0) {
                this._abortIntent();
                this._emitTranscript(text, true, confidence, [], ev);
                continue;
            }

            void this._handleSemanticFinal(text, confidence, ev);
        }
    }

    async _handleSemanticFinal (text, confidence, nativeEvent) {
        this._abortIntent();
        const abort = new AbortController();
        this._intentAbort = abort;
        const { signal } = abort;

        const timeoutMs = this.semanticTimeoutMs;
        let timedOut = false;
        const timeoutId = setTimeout(() => {
            timedOut = true;
            try {
                abort.abort();
            } catch (_) {
                /* ignore */
            }
        }, timeoutMs);

        try {
            const mapping = await Promise.race([
                this._resolveSemanticMapping(text, signal),
                new Promise((resolve) => {
                    const wait = setTimeout(() => resolve(null), timeoutMs);
                    signal.addEventListener('abort', () => {
                        clearTimeout(wait);
                        resolve(null);
                    }, { once: true });
                })
            ]);

            if (this._destroyed || this._intentAbort !== abort) {
                return;
            }

            if (mapping && !timedOut) {
                const now = Date.now();
                this._emitTranscript(text, true, confidence, [mapping.control], nativeEvent);
                this._applyHits([mapping], now, nativeEvent);
                return;
            }

            this._emitTranscript(text, true, confidence, [], nativeEvent);
        } finally {
            clearTimeout(timeoutId);
            if (this._intentAbort === abort) {
                this._intentAbort = null;
            }
        }
    }

    _emitMapping (mapping, nativeEvent) {
        this._clearReleaseTimer(mapping.control);

        const type = mapping.type;

        if (type === 'Button') {
            this.emit('updated', {
                control: mapping.control,
                device: this.device,
                type: 'Button',
                value: 1,
                event: nativeEvent
            });
            queueMicrotask(() => {
                if (this._destroyed) {
                    return;
                }
                this.emit('updated', {
                    control: mapping.control,
                    device: this.device,
                    type: 'Button',
                    value: 0,
                    event: nativeEvent
                });
            });
            return;
        }

        if (type === 'Joystick') {
            const x = typeof mapping.x === 'number' ? mapping.x : 0;
            const y = typeof mapping.y === 'number' ? mapping.y : 0;
            this.emit('updated', {
                control: mapping.control,
                device: this.device,
                type: 'Joystick',
                x,
                y,
                event: nativeEvent
            });

            if (mapping.releaseMs != null) {
                this._releaseTimers.set(mapping.control, setTimeout(() => {
                    this._releaseTimers.delete(mapping.control);
                    if (this._destroyed) {
                        return;
                    }
                    this.emit('updated', {
                        control: mapping.control,
                        device: this.device,
                        type: 'Joystick',
                        x: 0,
                        y: 0,
                        event: nativeEvent
                    });
                }, mapping.releaseMs));
            }
            return;
        }

        // Amount, Dial, or any value-bearing type
        const value = mapping.value;
        this.emit('updated', {
            control: mapping.control,
            device: this.device,
            type,
            value,
            event: nativeEvent
        });

        if (mapping.releaseMs != null && (type === 'Amount' || type === 'Dial')) {
            this._releaseTimers.set(mapping.control, setTimeout(() => {
                this._releaseTimers.delete(mapping.control);
                if (this._destroyed) {
                    return;
                }
                this.emit('updated', {
                    control: mapping.control,
                    device: this.device,
                    type,
                    value: 0,
                    event: nativeEvent
                });
            }, mapping.releaseMs));
        }
    }
}

export default SpeechDevice;
export { languageModelSupported };
