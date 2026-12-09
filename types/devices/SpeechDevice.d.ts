export default SpeechDevice;
export { languageModelSupported };
/**
 * Web Speech Recognition → Engagefully device.
 * Transcripts emit as Data; phrase mappings emit Button / Amount / Joystick / Dial.
 * After exact phrase miss, optional LanguageModel (Prompt API) semantic match when available.
 *
 * Does not auto-start. Call setActive(true) / start() after a user gesture.
 * Mic UI stays app-owned.
 */
declare class SpeechDevice extends EventEmitter<any> {
    static supported(): boolean;
    /** True when the browser exposes `LanguageModel` (Chrome / Edge Preview). */
    static semanticMatchSupported(): boolean;
    constructor(options?: {});
    device: any;
    inputMethod: string;
    transcriptControl: any;
    lang: any;
    interimResults: boolean;
    cooldownMs: any;
    semanticMatch: boolean;
    matchIntent: any;
    semanticTimeoutMs: any;
    _Ctor: any;
    _mappings: {
        control: any;
        type: any;
        phrases: any;
        value: any;
        x: any;
        y: any;
        releaseMs: any;
    }[];
    _cooldownUntil: Map<any, any>;
    _releaseTimers: Map<any, any>;
    _recognition: any;
    _active: boolean;
    _listening: boolean;
    _starting: boolean;
    _recovering: boolean;
    _intentionalStop: boolean;
    _failCount: number;
    _destroyed: boolean;
    _restartTimer: any;
    _stopWaitTimer: any;
    _startWatchTimer: any;
    _warmResult: boolean;
    _warmPromise: any;
    /** @type {AbortController|null} */
    _intentAbort: AbortController | null;
    /** @type {any} */
    _lmSession: any;
    /** @type {Promise<any>|null} */
    _lmSessionPromise: Promise<any> | null;
    _disposeFocusLoss: () => void;
    setMappings(mappings: any): void;
    setActive(next: any): void;
    start(): void;
    stop(): void;
    destroy(): void;
    _shouldListen(): boolean;
    _canSemanticMatch(): boolean;
    _abortIntent(): void;
    _disposeLanguageModelSession(): void;
    _clearRestartTimer(): void;
    _clearStopWaitTimer(): void;
    _clearStartWatchTimer(): void;
    _clearAllReleaseTimers(): void;
    _clearReleaseTimer(control: any): void;
    _detach(rec: any): void;
    _scheduleStart(delayMs: any): void;
    _noteRecoverableFailure(): void;
    _warmCapture(force?: boolean): any;
    _stopRecognition(): void;
    _startRecognition(): Promise<void>;
    _emitTranscript(text: any, isFinal: any, confidence: any, matchedControls: any, nativeEvent: any): void;
    _applyHits(hits: any, now: any, nativeEvent: any): void;
    /**
     * @returns {Promise<any>}
     */
    _getLanguageModelSession(signal: any): Promise<any>;
    /**
     * @param {string} text
     * @param {AbortSignal} signal
     * @returns {Promise<object|null>} mapping or null
     */
    _resolveSemanticMapping(text: string, signal: AbortSignal): Promise<object | null>;
    _handleResult(ev: any): void;
    _handleSemanticFinal(text: any, confidence: any, nativeEvent: any): Promise<void>;
    _emitMapping(mapping: any, nativeEvent: any): void;
}
import { languageModelSupported } from './speech/languageModelIntent.js';
import EventEmitter from 'events';
//# sourceMappingURL=SpeechDevice.d.ts.map