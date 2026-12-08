import { d as RichTypeNumber } from "./flowGraphRichTypes-De1RQLw8.js";
import { F as FlowGraphExecutionBlockWithOutSignal } from "./flowGraphDelayRegistry-BNlf6Nch.js";
import { G as RegisterClass } from "./babylon-ovio-Tqh.js";
class FlowGraphCallCounterBlock extends FlowGraphExecutionBlockWithOutSignal {
  constructor(config) {
    super(config);
    this.count = this.registerDataOutput("count", RichTypeNumber);
    this.reset = this._registerSignalInput("reset");
  }
  _execute(context, callingSignal) {
    if (callingSignal === this.reset) {
      context._setExecutionVariable(this, "count", 0);
      this.count.setValue(0, context);
      return;
    }
    const countValue = context._getExecutionVariable(this, "count", 0) + 1;
    context._setExecutionVariable(this, "count", countValue);
    this.count.setValue(countValue, context);
    this.out._activateSignal(context);
  }
  /**
   * @returns class name of the block.
   */
  getClassName() {
    return "FlowGraphCallCounterBlock";
  }
}
let _Registered = false;
function RegisterFlowGraphCounterBlock() {
  if (_Registered) {
    return;
  }
  _Registered = true;
  RegisterClass("FlowGraphCallCounterBlock", FlowGraphCallCounterBlock);
}
export {
  FlowGraphCallCounterBlock,
  RegisterFlowGraphCounterBlock
};
