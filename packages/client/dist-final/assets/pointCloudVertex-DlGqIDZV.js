import { U as ShaderStore } from "./babylon-ovio-Tqh.js";
const name = "pointCloudVertex";
const shader = `#if defined(POINTSIZE) && !defined(WEBGPU)
gl_PointSize=pointSize;
#endif
`;
if (!ShaderStore.IncludesShadersStore[name]) {
  ShaderStore.IncludesShadersStore[name] = shader;
}
const pointCloudVertex = { name, shader };
export {
  pointCloudVertex as p
};
