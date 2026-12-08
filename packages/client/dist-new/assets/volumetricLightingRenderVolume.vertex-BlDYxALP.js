import { U as ShaderStore } from "./babylon-ovio-Tqh.js";
import { s as sceneVertexDeclaration } from "./sceneVertexDeclaration-C4hdx6xS.js";
import { s as sceneUboDeclaration } from "./sceneUboDeclaration-DkYmjf9y.js";
import { m as meshVertexDeclaration } from "./shadowMap.vertex-CDPDWAUB.js";
import { m as meshUboDeclaration } from "./meshUboDeclaration-DjEL0Tpc.js";
import "./bakedVertexAnimation-BOPBLkFc.js";
import "./morphTargetsVertex-CUn9wSC-.js";
import "./helperFunctions-D8yl5-hh.js";
import "./clipPlaneVertex-CYNw6lH9.js";
const name = "volumetricLightingRenderVolumeVertexShader";
const shader = `#include<__decl__sceneVertex>
#include<__decl__meshVertex>
attribute vec3 position;varying vec4 vWorldPos;void main(void) {vec4 worldPos=world*vec4(position,1.0);vWorldPos=worldPos;gl_Position=viewProjection*worldPos;}
`;
if (!ShaderStore.ShadersStore[name]) {
  ShaderStore.ShadersStore[name] = shader;
}
const includes = [sceneVertexDeclaration, sceneUboDeclaration, meshVertexDeclaration, meshUboDeclaration];
for (const inc of includes) {
  if (!ShaderStore.IncludesShadersStore[inc.name]) {
    ShaderStore.IncludesShadersStore[inc.name] = inc.shader;
  }
}
const volumetricLightingRenderVolumeVertexShader = { name, shader };
export {
  volumetricLightingRenderVolumeVertexShader
};
