/**
 * @namespace devices
 * @memberof engagefully
 */
import BLEDevice from './BLEDevice.js';
import FabricDevice from './FabricDevice.js';
import GamepadDevice, {padControl} from './GamepadDevice.js';
import KeyboardDevice from './KeyboardDevice.js';
import PageDevice from './PageDevice.js';
import PixiDevice from './PixiDevice.js';
import PointerDevice from './PointerDevice.js';
import SpeechDevice, { languageModelSupported } from './SpeechDevice.js';
import VirtualDevice from './VirtualDevice.js';
import WheelDevice from './WheelDevice.js';

export { padControl, languageModelSupported };

export default {
    BLEDevice,
    FabricDevice,
    GamepadDevice,
    KeyboardDevice,
    PageDevice,
    PixiDevice,
    PointerDevice,
    SpeechDevice,
    VirtualDevice,
    WheelDevice,
    padControl,
    languageModelSupported
};
