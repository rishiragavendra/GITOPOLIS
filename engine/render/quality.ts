import type { Quality } from '@/stores/app';

export interface Preset { name: Exclude<Quality, 'auto'>; dpr: number; shadow: number; ao: boolean; bloom: boolean; smaa: boolean; detail: number; density: number; particles: number; traffic: number; dof: boolean }
export const PRESETS: Record<Exclude<Quality, 'auto'>, Preset> = {
  low: { name: 'low', dpr: 1, shadow: 0, ao: false, bloom: false, smaa: false, detail: 0, density: 0.35, particles: 160, traffic: 0.5, dof: false },
  medium: { name: 'medium', dpr: 1.25, shadow: 2048, ao: false, bloom: true, smaa: true, detail: 1, density: 0.7, particles: 420, traffic: 0.8, dof: false },
  high: { name: 'high', dpr: 1.5, shadow: 4096, ao: true, bloom: true, smaa: true, detail: 2, density: 1, particles: 900, traffic: 1, dof: false },
  ultra: { name: 'ultra', dpr: 2, shadow: 4096, ao: true, bloom: true, smaa: true, detail: 2, density: 1.35, particles: 1500, traffic: 1.3, dof: true },
};

export function gpuName(): string | null {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return null;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch { return null; }
}
/** A starting point. The frame-rate governor in the stage then lowers resolution if it has to. */
export function autoPreset(): Exclude<Quality, 'auto'> {
  const gpu = gpuName() ?? '', touch = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4;
  if (/swiftshader|llvmpipe|basic render|software/i.test(gpu)) return 'low';
  if (touch) return cores >= 8 ? 'medium' : 'low';
  if (/rtx|radeon rx|apple m\d|geforce gtx 1[06]/i.test(gpu)) return 'high';
  return cores >= 8 && screen.width * devicePixelRatio <= 2600 ? 'medium' : 'low';
}
