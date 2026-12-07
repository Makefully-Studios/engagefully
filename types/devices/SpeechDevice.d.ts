export default SpeechDevice;
/**
 * Web Speech Recognition → Engagefully device.
 * Transcripts emit as Data; phrase mappings emit Button / Amount / Joystick / Dial.
 *
 * Does not auto-start. Call setActive(true) / start() after a user gesture.
 * Mic UI stays app-owned.
 */
declare class SpeechDevice extends EventEmitter<any> {
    static supported(): boolean;
    constructor(options?: {});
    device: any;
    inputMethod: string;
    transcriptControl: any;
    lang: any;
    interimResults: boolean;
    cooldownMs: any;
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
    _disposeFocusLoss: () => void;
    setMappings(mappings: any): void;
    setActive(next: any): void;
    start(): void;
    stop(): void;
    destroy(): void;
    _shouldListen(): boolean;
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
    _handleResult(ev: any): void;
    _emitMapping(mapping: any, nativeEvent: any): void;
}
import EventEmitter from 'events';
//# sourceMappingURL=SpeechDevice.d.ts.map