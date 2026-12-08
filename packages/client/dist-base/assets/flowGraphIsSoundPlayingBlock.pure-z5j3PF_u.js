import { b as RichTypeBoolean, R as RichTypeAny } from "./flowGraphRichTypes-De1RQLw8.js";
import { F as FlowGraphCachedOperationBlock } from "./flowGraphCachedOperationBlock-D247OHnG.js";
import { G as RegisterClass } from "./babylon-ovio-Tqh.js";
import "./flowGraphDelayRegistry-BNlf6Nch.js";
class FlowGraphIsSoundPlayingBlock extends FlowGraphCachedOperationBlock {
  /**
   * Constructs a new FlowGraphIsSoundPlayingBlock.
   * @param config - optional configuration for the block
   */
  constructor(config) {
    super(RichTypeBoolean, config);
    this.sound = this.registerDataInput("sound", RichTypeAny);
  }
  /**
   * @internal
   */
  _doOperation(context) {
    const soundValue = this.sound.getValue(context);
    if (!soundValue) {
      return void 0;
    }
    return soundValue.state === 3 || soundValue.state === 2;
  }
  /**
   * @returns class name of the block.
   */
  getClassName() {
    return "FlowGraphIsSoundPlayingBlock";
  }
}
let _Registered = false;
function RegisterFlowGraphIsSoundPlayingBlock() {
  if (_Registered) {
    return;
  }
  _Registered = true;
  RegisterClass("FlowGraphIsSoundPlayingBlock", FlowGraphIsSoundPlayingBlock);
}
export {
  FlowGraphIsSoundPlayingBlock,
  RegisterFlowGraphIsSoundPlayingBlock
};
