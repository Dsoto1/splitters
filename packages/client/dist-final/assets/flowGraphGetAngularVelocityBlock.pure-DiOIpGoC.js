import { h as RichTypeVector3, R as RichTypeAny } from "./flowGraphRichTypes-De1RQLw8.js";
import { F as FlowGraphCachedOperationBlock } from "./flowGraphCachedOperationBlock-D247OHnG.js";
import { G as RegisterClass, V as Vector3 } from "./babylon-ovio-Tqh.js";
import "./flowGraphDelayRegistry-BNlf6Nch.js";
class FlowGraphGetAngularVelocityBlock extends FlowGraphCachedOperationBlock {
  /**
   * Constructs a new FlowGraphGetAngularVelocityBlock.
   * @param config - optional configuration for the block
   */
  constructor(config) {
    super(RichTypeVector3, config);
    this.body = this.registerDataInput("body", RichTypeAny);
  }
  /**
   * @internal
   */
  _doOperation(context) {
    const physicsBody = this.body.getValue(context);
    if (!physicsBody) {
      return void 0;
    }
    let result = context._getExecutionVariable(this, "_cachedVelocity", null);
    if (!result) {
      result = new Vector3();
      context._setExecutionVariable(this, "_cachedVelocity", result);
    }
    physicsBody.getAngularVelocityToRef(result);
    return result;
  }
  /**
   * @returns class name of the block.
   */
  getClassName() {
    return "FlowGraphGetAngularVelocityBlock";
  }
}
let _Registered = false;
function RegisterFlowGraphGetAngularVelocityBlock() {
  if (_Registered) {
    return;
  }
  _Registered = true;
  RegisterClass("FlowGraphGetAngularVelocityBlock", FlowGraphGetAngularVelocityBlock);
}
export {
  FlowGraphGetAngularVelocityBlock,
  RegisterFlowGraphGetAngularVelocityBlock
};
