export default Button;
declare class Button {
    constructor(control: any);
    control: any;
    value: number;
    update(event: any, controller: any): void;
    poll(): number;
    toJSON(): {
        control: any;
        type: string;
        value: number;
    };
}
//# sourceMappingURL=Button.d.ts.map