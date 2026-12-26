import type { Material } from '@babylonjs/core/Materials/material';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { RegisterClass } from '@babylonjs/core/Misc/typeStore';

/**
 * A light laid over a creature's own (a power-up's colour, the spawn shield's blue). A person's body takes these as its
 * material's glow colour, which is black otherwise; a creature's shines through a picture of its eyes, so there the
 * colour would light the eyes alone, and taking it off would put them out. This adds to what the material makes itself.
 */
class CreatureGlowPlugin extends MaterialPluginBase {
  /** Read at each draw: changing it costs nothing. */
  readonly glow = Color3.Black();

  constructor(material: Material) {
    super(material, 'CreatureGlow', 170, { CREATUREGLOW: false });
    this._enable(true);
  }

  override getClassName(): string {
    return 'CreatureGlowPlugin';
  }

  override isCompatible(shaderLanguage: ShaderLanguage): boolean {
    return shaderLanguage === ShaderLanguage.GLSL || shaderLanguage === ShaderLanguage.WGSL;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines['CREATUREGLOW'] = true;
  }

  override getUniforms(): { ubo: { name: string; size: number; type: string }[]; fragment: string } {
    return { ubo: [{ name: 'creatureGlow', size: 4, type: 'vec4' }], fragment: '#ifdef CREATUREGLOW\nuniform vec4 creatureGlow;\n#endif\n' };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    ubo.updateFloat4('creatureGlow', this.glow.r, this.glow.g, this.glow.b, 0);
  }

  /** (A see-through copy of the material begins with the glow it has: view.ts seeThrough.) */
  override copyTo(plugin: MaterialPluginBase): void {
    super.copyTo(plugin);
    if (plugin instanceof CreatureGlowPlugin) plugin.glow.copyFrom(this.glow);
  }

  override getCustomCode(shaderType: string, shaderLanguage: ShaderLanguage = ShaderLanguage.GLSL): { [pointName: string]: string } | null {
    if (shaderType !== 'fragment') return null;
    const own = shaderLanguage === ShaderLanguage.WGSL ? 'uniforms.creatureGlow' : 'creatureGlow';
    return { CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `#ifdef CREATUREGLOW\nfinalEmissive += ${own}.rgb;\n#endif\n` };
  }
}

RegisterClass('BABYLON.CreatureGlowPlugin', CreatureGlowPlugin);

const pluginOf = (mat: Material) => (mat.pluginManager?.getPlugin('CreatureGlow') as CreatureGlowPlugin | null | undefined) ?? null;

/** Let a creature's material (its body's own, never one that others of its kind share) take a glow. */
export function takesGlow(mat: Material): void {
  if (!pluginOf(mat)) new CreatureGlowPlugin(mat);
}

/** The glow laid over a creature's material (black: none); false for a material that takes none. */
export function setCreatureGlow(mat: Material, color: Color3): boolean {
  const plugin = pluginOf(mat);
  plugin?.glow.copyFrom(color);
  return !!plugin;
}

/** The glow laid over it now (tests). */
export function creatureGlowOf(mat: Material): Color3 | null {
  return pluginOf(mat)?.glow ?? null;
}
