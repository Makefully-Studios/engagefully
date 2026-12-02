import EventEmitter from 'events';

/**
 * Fabric-like EventEmitter target → Pointer / Drop / Dial updates.
 */
class FabricDevice extends EventEmitter {
    /**
     * @param {{ on: Function, off?: Function, angle?: number }} target
     * @param {string} [device='FabricDevice']
     */
    constructor (target, device = 'FabricDevice') {
        super();

        /** @type {string} */
        this.inputMethod = 'pointer';
        this.pressed = 0;
        this.target = target;

        this._onMouseDown = (event) => {
            this.pressed = 1;
            this.emit('updated', {
                control: 'FabricPointer',
                device,
                event,
                target,
                type: 'Pointer',
                value: this.pressed,
                x: event.pointer.x,
                y: event.pointer.y
            });
        };
        this._onMouseMove = (event) => {
            this.emit('updated', {
                control: 'FabricPointer',
                device,
                event,
                target,
                type: 'Pointer',
                value: this.pressed,
                x: event.pointer.x,
                y: event.pointer.y
            });
        };
        this._onMouseUp = (event) => {
            this.pressed = 0;
            this.emit('updated', {
                control: 'FabricPointer',
                device,
                event,
                target,
                type: 'Pointer',
                value: this.pressed,
                x: event.pointer.x,
                y: event.pointer.y
            });
        };
        this._onDropped = (event) => {
            this.emit('updated', {
                control: 'FabricDrop',
                device,
                event,
                target,
                type: 'Drop',
                value: event.dropZone ? event.dropZone.dropZone : '',
                x: event.dropZone ? event.dropZoneX : event.x,
                y: event.dropZone ? event.dropZoneY : event.y
            });
            event.stopPropagation();
        };
        this._onDragOver = (event) => {
            this.emit('updated', {
                control: 'FabricDrag',
                device,
                event,
                target,
                type: 'Drop',
                value: event.dropZone ? event.dropZone.dropZone : '',
                x: event.dropZone ? event.dropZoneX : event.x,
                y: event.dropZone ? event.dropZoneY : event.y
            });
            event.stopPropagation();
        };
        this._onRotating = (event) => {
            this.emit('updated', {
                control: 'FabricDial',
                device,
                event,
                target,
                type: 'Dial',
                value: target.angle / 360
            });
        };

        target.on('mousedown', this._onMouseDown);
        target.on('mousemove', this._onMouseMove);
        target.on('mouseup', this._onMouseUp);
        target.on('dropped', this._onDropped);
        target.on('dragover', this._onDragOver);
        target.on('rotating', this._onRotating);
    }

    destroy () {
        if (this.target?.off) {
            this.target.off('mousedown', this._onMouseDown);
            this.target.off('mousemove', this._onMouseMove);
            this.target.off('mouseup', this._onMouseUp);
            this.target.off('dropped', this._onDropped);
            this.target.off('dragover', this._onDragOver);
            this.target.off('rotating', this._onRotating);
        }
        this.removeAllListeners();
    }
}

export default FabricDevice;