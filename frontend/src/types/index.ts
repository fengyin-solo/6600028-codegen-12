export type FluidType = 0 | 1;

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  density: number;
  pressure: number;
  fx: number;
  fy: number;
  fluidType: FluidType;
}

export interface FluidParams {
  restDensity: number;
  viscosity: number;
  particleMass: number;
  color: string;
  label: string;
}

export interface SimParams {
  gravity: number;
  viscosity: number;
  restDensity: number;
  gasConstant: number;
  smoothingRadius: number;
  particleMass: number;
  dt: number;
  damping: number;
  boundaryStiffness: number;
  twoFluidMode: boolean;
  fluidA: FluidParams;
  fluidB: FluidParams;
  surfaceTension: number;
}

export interface Preset {
  name: string;
  label: string;
  description: string;
  params: Partial<SimParams>;
  particleCount: number;
  initialConfig: 'dam' | 'drop' | 'fountain' | 'wave' | 'stratified' | 'twolayer';
}
