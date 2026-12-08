import { c as FlowGraphBlock } from "./flowGraphDelayRegistry-BNlf6Nch.js";
import { R as RichTypeAny } from "./flowGraphRichTypes-De1RQLw8.js";
import "./babylon-ovio-Tqh.js";
class FlowGraphGLTFDataProvider extends FlowGraphBlock {
  constructor(config = {}) {
    super(config);
    const glTF = config.glTF;
    const animationGroups = glTF?.animations?.map((a) => a._babylonAnimationGroup) || [];
    this.animationGroups = this.registerDataOutput("animationGroups", RichTypeAny, animationGroups);
    const nodes = glTF?.nodes?.map((n) => n._babylonTransformNode) || [];
    this.nodes = this.registerDataOutput("nodes", RichTypeAny, nodes);
  }
  getClassName() {
    return "FlowGraphGLTFDataProvider";
  }
}
export {
  FlowGraphGLTFDataProvider
};
