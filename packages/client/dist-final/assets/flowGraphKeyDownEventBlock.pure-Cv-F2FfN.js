import { G as RegisterClass } from "./babylon-ovio-Tqh.js";
import { b as RichTypeBoolean } from "./flowGraphRichTypes-De1RQLw8.js";
import { F as FlowGraphKeyboardEventBlock } from "./flowGraphKeyboardEventBlock-kSd-Jzba.js";
import "./flowGraphDelayRegistry-BNlf6Nch.js";
class FlowGraphKeyDownEventBlock extends FlowGraphKeyboardEventBlock {
  /**
   * Creates a new FlowGraphKeyDownEventBlock.
   * @param config optional configuration
   */
  constructor(config) {
    super(config);
    this.type = "KeyDown";
    this.isRepeat = this.registerDataOutput("isRepeat", RichTypeBoolean);
  }
  /** @internal */
  _executeEvent(context, keyboardInfo) {
    const repeat = keyboardInfo.event.repeat ?? false;
    if (repeat && this.config?.ignoreRepeat) {
      return true;
    }
    this.isRepeat.setValue(repeat, context);
    return super._executeEvent(context, keyboardInfo);
  }
  /**
   * @returns class name of the block.
   */
  getClassName() {
    return "FlowGraphKeyDownEventBlock";
  }
}
let _Registered = false;
function RegisterFlowGraphKeyDownEventBlock() {
  if (_Registered) {
    return;
  }
  _Registered = true;
  RegisterClass("FlowGraphKeyDownEventBlock", FlowGraphKeyDownEventBlock);
}
export {
  FlowGraphKeyDownEventBlock,
  RegisterFlowGraphKeyDownEventBlock
};
