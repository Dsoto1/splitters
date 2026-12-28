import type { Scene } from '@babylonjs/core/scene';
import type { Material } from '@babylonjs/core/Materials/material';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { RegisterClass } from '@babylonjs/core/Misc/typeStore';
import { cloudReady } from './cloudShadows.ts';

/**
 * Plain parts of several colours and glows in one mesh, so in one draw (a flag's pole, tip, cloth and stand: flagVisuals.ts): each
 * corner carries its part's colour, and how strongly it glows in the fourth number.
 *
 * Babylon's own corner colours would nearly do, but it caps a pixel's light before it puts them on, and a material's colour after:
 * in the sun a grey pole came out darker. Here the shader takes both from the corner where it would take the material's own, so
 * every pixel is what the parts' own materials made. (The fourth number it drops on a mesh that isn't see-through: handed on here.)
 */
class PartColorPlugin extends MaterialPluginBase {
  constructor(material: Material) {
    super(material, 'PartColor', 180, { PARTCOLOR: false });
    this._enable(true);
  }

  override getClassName(): string {
    return 'PartColorPlugin';
  }

  override isCompatible(shaderLanguage: ShaderLanguage): boolean {
    return shaderLanguage === ShaderLanguage.GLSL || shaderLanguage === ShaderLanguage.WGSL;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines['PARTCOLOR'] = true;
  }

  override getCustomCode(shaderType: string, shaderLanguage: ShaderLanguage = ShaderLanguage.GLSL): { [pointName: string]: string } | null {
    const on = (code: string) => `#if defined(PARTCOLOR) && defined(VERTEXCOLOR)\n${code}\n#endif\n`;
    if (shaderType === 'vertex') return { CUSTOM_VERTEX_MAIN_END: on(shaderLanguage === ShaderLanguage.WGSL ? 'vertexOutputs.vColor = vec4f(vertexOutputs.vColor.rgb, vertexInputs.color.a);' : 'vColor.a = color.a;') };
    if (shaderType !== 'fragment') return null;
    if (shaderLanguage === ShaderLanguage.WGSL) {
      return {
        CUSTOM_FRAGMENT_BEFORE_LIGHTS: on('diffuseColor = fragmentInputs.vColor.rgb;\nbaseColor = vec4f(1.0, 1.0, 1.0, baseColor.a);'),
        '!var emissiveColor: vec3f=uniforms\\.vEmissiveColor;': `$0\n${on('emissiveColor = fragmentInputs.vColor.rgb * fragmentInputs.vColor.a;')}`,
      };
    }
    return {
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: on('diffuseColor = vColor.rgb;\nbaseColor.rgb = vec3(1.0);'),
      '!vec3 emissiveColor=vEmissiveColor;': `$0\n${on('emissiveColor = vColor.rgb * vColor.a;')}`,
    };
  }
}
RegisterClass('BABYLON.PartColorPlugin', PartColorPlugin);

const materials = new WeakMap<Scene, StandardMaterial>();

/** The one material of a scene's many-coloured parts. */
export function partsMaterial(scene: Scene): StandardMaterial {
  let m = materials.get(scene);
  if (!m) {
    m = new StandardMaterial('parts', scene);
    m.diffuseColor = Color3.White();
    // (As flagVisuals.ts `mat` has it.)
    m.specularColor = new Color3(0.15, 0.15, 0.15);
    new PartColorPlugin(m);
    cloudReady(m);
    materials.set(scene, m);
  }
  return m;
}

/** A part: its shape about its own middle, where that is in the mesh, its colour and its glow (a share of the colour). */
export interface Part {
  shape: VertexData;
  at: readonly [number, number, number];
  color: string;
  glow?: number;
}

/** The parts as one mesh. */
export function partsMesh(scene: Scene, name: string, parts: readonly Part[]): Mesh {
  const [first, ...rest] = parts.map(({ shape, at, color, glow = 0 }) => {
    const c = Color3.FromHexString(color);
    const n = shape.positions!.length / 3;
    const colors = new Float32Array(4 * n);
    for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b, glow], 4 * i);
    shape.colors = colors;
    shape.uvs = null;
    return shape.transform(Matrix.Translation(...at));
  });
  const mesh = new Mesh(name, scene);
  (rest.length ? first!.merge(rest, true) : first!).applyToMesh(mesh);
  // (The fourth number is a glow, not how see-through it is.)
  mesh.hasVertexAlpha = false;
  mesh.material = partsMaterial(scene);
  mesh.isPickable = false;
  return mesh;
}
