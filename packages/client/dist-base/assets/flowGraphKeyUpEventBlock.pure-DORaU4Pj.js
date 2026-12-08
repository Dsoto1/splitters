import { G as RegisterClass } from "./babylon-ovio-Tqh.js";
import { F as FlowGraphKeyboardEventBlock } from "./flowGraphKeyboardEventBlock-kSd-Jzba.js";
import "./flowGraphDelayRegistry-BNlf6Nch.js";
import "./flowGraphRichTypes-De1RQLw8.js";
class FlowGraphKeyUpEventBlock extends FlowGraphKeyboardEventBlock {
  /**
   * Creates a new FlowGraphKeyUpEventBlock.
   * @param config optional configuration
   */
  constructor(config) {
    super(config);
    this.type = "KeyUp";
  }
  /**
   * @returns class name of the block.
   */
  getClassName() {
    return "FlowGraphKeyUpEventBlock";
  }
}
let _Registered = false;
function RegisterFlowGraphKeyUpEventBlock() {
  if (_Registered) {
    return;
  }
  _Registered = true;
  RegisterClass("FlowGraphKeyUpEventBlock", FlowGraphKeyUpEventBlock);
}
export {
  FlowGraphKeyUpEventBlock,
  RegisterFlowGraphKeyUpEventBlock
};
