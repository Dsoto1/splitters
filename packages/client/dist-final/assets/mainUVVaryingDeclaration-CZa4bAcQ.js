import { U as ShaderStore } from "./babylon-ovio-Tqh.js";
const name = "mainUVVaryingDeclaration";
const shader = `#ifdef MAINUV{X}
varying vMainUV{X}: vec2f;
#endif
`;
if (!ShaderStore.IncludesShadersStoreWGSL[name]) {
  ShaderStore.IncludesShadersStoreWGSL[name] = shader;
}
const mainUVVaryingDeclarationWGSL = { name, shader };
export {
  mainUVVaryingDeclarationWGSL as m
};
