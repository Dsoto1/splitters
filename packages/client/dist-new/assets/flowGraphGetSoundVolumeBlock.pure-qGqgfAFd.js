import { d as RichTypeNumber, R as RichTypeAny } from "./flowGraphRichTypes-De1RQLw8.js";
import { F as FlowGraphCachedOperationBlock } from "./flowGraphCachedOperationBlock-D247OHnG.js";
import { G as RegisterClass } from "./babylon-ovio-Tqh.js";
import "./flowGraphDelayRegistry-BNlf6Nch.js";
class FlowGraphGetSoundVolumeBlock extends FlowGraphCachedOperationBlock {
  /**
   * Constructs a new FlowGraphGetSoundVolumeBlock.
   * @param config - optional configuration for the block
   */
  constructor(config) {
    super(RichTypeNumber, config);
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
    return soundValue.volume;
  }
  /**
   * @returns class name of the block.
   */
  getClassName() {
    return "FlowGraphGetSoundVolumeBlock";
  }
}
let _Registered = false;
function RegisterFlowGraphGetSoundVolumeBlock() {
  if (_Registered) {
    return;
  }
  _Registered = true;
  RegisterClass("FlowGraphGetSoundVolumeBlock", FlowGraphGetSoundVolumeBlock);
}
export {
  FlowGraphGetSoundVolumeBlock,
  RegisterFlowGraphGetSoundVolumeBlock
};
