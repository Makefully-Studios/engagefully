/**
 * @namespace engagefully
 */
import Controller from './Controller.js';
import ActionMap from './ActionMap.js';
import actions from './actions/index.js';
import devices from './devices/index.js';
import { quantizeStick } from './utils/quantizeStick.js';
import { focusGate } from './utils/focusGate.js';

if (typeof window !== 'undefined') {
    /** @type {any} */ (window).engagefully = {
        Controller,
        ActionMap,
        actions,
        devices,
        quantizeStick,
        focusGate
    };
}

export {
    Controller,
    ActionMap,
    actions,
    devices,
    quantizeStick,
    focusGate
};
