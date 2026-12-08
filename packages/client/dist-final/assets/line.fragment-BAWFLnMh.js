import { U as ShaderStore } from "./babylon-ovio-Tqh.js";
import { c as clipPlaneFragmentDeclarationWGSL, a as clipPlaneFragmentWGSL } from "./clipPlaneFragment-BwL9rJ_t.js";
import { logDepthDeclarationWGSL } from "./logDepthDeclaration-D5ilq2jk.js";
import { l as logDepthFragmentWGSL } from "./logDepthFragment-DHdmXmSr.js";
const name = "linePixelShader";
const shader = `#include<clipPlaneFragmentDeclaration>
uniform color: vec4f;
#include<logDepthDeclaration>
#define CUSTOM_FRAGMENT_DEFINITIONS
@fragment
fn main(input: FragmentInputs)->FragmentOutputs {
#define CUSTOM_FRAGMENT_MAIN_BEGIN
#include<logDepthFragment>
#include<clipPlaneFragment>
fragmentOutputs.color=uniforms.color;
#define CUSTOM_FRAGMENT_MAIN_END
}`;
if (!ShaderStore.ShadersStoreWGSL[name]) {
  ShaderStore.ShadersStoreWGSL[name] = shader;
}
const includes = [clipPlaneFragmentDeclarationWGSL, logDepthDeclarationWGSL, logDepthFragmentWGSL, clipPlaneFragmentWGSL];
for (const inc of includes) {
  if (!ShaderStore.IncludesShadersStoreWGSL[inc.name]) {
    ShaderStore.IncludesShadersStoreWGSL[inc.name] = inc.shader;
  }
}
const linePixelShaderWGSL = { name, shader };
export {
  linePixelShaderWGSL
};
