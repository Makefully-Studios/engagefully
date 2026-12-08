/**
 * @namespace engagefully
 */
import Controller from './Controller.js';
import ActionMap from './ActionMap.js';
import actions from './actions/index.js';
import devices, { padControl } from './devices/index.js';
import { quantizeStick } from './utils/quantizeStick.js';
import { focusGate } from './utils/focusGate.js';
import { onFocusLoss } from './utils/onFocusLoss.js';

if (typeof window !== 'undefined') {
    /** @type {any} */ (window).engagefully = {
        Controller,
        ActionMap,
        actions,
        devices,
        padControl,
        quantizeStick,
        focusGate,
        onFocusLoss
    };
}

export {
    Controller,
    ActionMap,
    actions,
    devices,
    padControl,
    quantizeStick,
    focusGate,
    onFocusLoss
};
