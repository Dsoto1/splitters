import { c as FlowGraphBlock, g as getNumericValue, G as GetFlowGraphAssetWithType } from "./flowGraphDelayRegistry-BNlf6Nch.js";
import { R as RichTypeAny } from "./flowGraphRichTypes-De1RQLw8.js";
import { G as RegisterClass, a0 as FlowGraphInteger } from "./babylon-ovio-Tqh.js";
class FlowGraphGetAssetBlock extends FlowGraphBlock {
  constructor(config) {
    super(config);
    this.config = config;
    this.type = this.registerDataInput("type", RichTypeAny, config.type);
    this.value = this.registerDataOutput("value", RichTypeAny);
    this.index = this.registerDataInput("index", RichTypeAny, new FlowGraphInteger(getNumericValue(config.index ?? -1)));
  }
  _updateOutputs(context) {
    const type = this.type.getValue(context);
    const index = this.index.getValue(context);
    const asset = GetFlowGraphAssetWithType(context.assetsContext, type, getNumericValue(index), this.config.useIndexAsUniqueId);
    this.value.setValue(asset, context);
  }
  /**
   * Gets the class name of this block
   * @returns the class name
   */
  getClassName() {
    return "FlowGraphGetAssetBlock";
  }
}
let _Registered = false;
function RegisterFlowGraphGetAssetBlock() {
  if (_Registered) {
    return;
  }
  _Registered = true;
  RegisterClass("FlowGraphGetAssetBlock", FlowGraphGetAssetBlock);
}
export {
  FlowGraphGetAssetBlock,
  RegisterFlowGraphGetAssetBlock
};
