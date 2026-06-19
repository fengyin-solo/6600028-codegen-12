import type { Particle, SimParams, Preset, FluidType } from '../types'

export const DEFAULT_FLUID_A = {
  restDensity: 1000,
  viscosity: 1.0,
  particleMass: 2.5,
  color: '#3b82f6',
  label: '流体A',
}

export const DEFAULT_FLUID_B = {
  restDensity: 1500,
  viscosity: 1.5,
  particleMass: 3.5,
  color: '#f59e0b',
  label: '流体B',
}

export const DEFAULT_PARAMS: SimParams = {
  gravity: 9.8,
  viscosity: 1.0,
  restDensity: 1000,
  gasConstant: 2000,
  smoothingRadius: 16,
  particleMass: 2.5,
  dt: 0.004,
  damping: 0.5,
  boundaryStiffness: 10000,
  twoFluidMode: false,
  fluidA: { ...DEFAULT_FLUID_A },
  fluidB: { ...DEFAULT_FLUID_B },
  surfaceTension: 0.5,
}

export const PRESETS: Preset[] = [
  {
    name: 'dam',
    label: '溃坝模拟',
    description: '左侧水体突然释放，观察水流冲击和扩散',
    params: { gravity: 9.8, viscosity: 1.0, gasConstant: 2000, smoothingRadius: 16, twoFluidMode: false },
    particleCount: 800,
    initialConfig: 'dam',
  },
  {
    name: 'drop',
    label: '水滴下落',
    description: '圆形水滴从高处自由落体，撞击底部表面',
    params: { gravity: 12.0, viscosity: 0.8, gasConstant: 1500, smoothingRadius: 14, twoFluidMode: false },
    particleCount: 600,
    initialConfig: 'drop',
  },
  {
    name: 'fountain',
    label: '喷泉效果',
    description: '底部中心持续向上喷射粒子',
    params: { gravity: 8.0, viscosity: 1.2, gasConstant: 2500, smoothingRadius: 18, twoFluidMode: false },
    particleCount: 1000,
    initialConfig: 'fountain',
  },
  {
    name: 'wave',
    label: '波浪运动',
    description: '正弦波初始分布，观察波浪传播和干涉',
    params: { gravity: 6.0, viscosity: 0.5, gasConstant: 1800, smoothingRadius: 15, twoFluidMode: false },
    particleCount: 900,
    initialConfig: 'wave',
  },
  {
    name: 'stratified',
    label: '分层液体',
    description: '两种密度不同的液体上下分层，观察分层稳定性',
    params: {
      gravity: 9.8,
      gasConstant: 2000,
      smoothingRadius: 16,
      twoFluidMode: true,
      fluidA: { restDensity: 800, viscosity: 1.0, particleMass: 2.0, color: '#3b82f6', label: '轻流体' },
      fluidB: { restDensity: 1400, viscosity: 1.2, particleMass: 3.5, color: '#f59e0b', label: '重流体' },
      surfaceTension: 0.8,
    },
    particleCount: 1000,
    initialConfig: 'stratified',
  },
  {
    name: 'twolayer',
    label: '双层混合',
    description: '左右两侧不同流体，观察混合、扩散和挤压现象',
    params: {
      gravity: 9.8,
      gasConstant: 2000,
      smoothingRadius: 16,
      twoFluidMode: true,
      fluidA: { restDensity: 900, viscosity: 0.8, particleMass: 2.2, color: '#ec4899', label: '流体A' },
      fluidB: { restDensity: 1200, viscosity: 1.5, particleMass: 3.0, color: '#10b981', label: '流体B' },
      surfaceTension: 0.3,
    },
    particleCount: 1000,
    initialConfig: 'twolayer',
  },
]

// SPH Kernel constants
const PI = Math.PI

// Poly6 kernel for density computation
function poly6(r: number, h: number): number {
  if (r >= h) return 0
  const h2 = h * h
  const r2 = r * r
  const coeff = 315 / (64 * PI * Math.pow(h, 9))
  return coeff * Math.pow(h2 - r2, 3)
}

// Spiky kernel gradient for pressure force
function spikyGrad(r: number, h: number): number {
  if (r >= h || r < 1e-6) return 0
  const coeff = -45 / (PI * Math.pow(h, 6))
  return coeff * Math.pow(h - r, 2)
}

// Viscosity kernel Laplacian for viscosity force
function viscosityLaplacian(r: number, h: number): number {
  if (r >= h) return 0
  const coeff = 45 / (PI * Math.pow(h, 6))
  return coeff * (h - r)
}

export class SPHEngine {
  particles: Particle[] = []
  params: SimParams
  width: number
  height: number
  private grid: Map<number, number[]> = new Map()
  private cellSize: number = 0

  constructor(count: number, width: number, height: number, params?: Partial<SimParams>) {
    this.width = width
    this.height = height
    this.params = { ...DEFAULT_PARAMS, ...params }
    if (params?.fluidA) this.params.fluidA = { ...DEFAULT_FLUID_A, ...params.fluidA }
    if (params?.fluidB) this.params.fluidB = { ...DEFAULT_FLUID_B, ...params.fluidB }
    this.cellSize = this.params.smoothingRadius
  }

  initParticles(config: string, count?: number) {
    const n = count ?? (this.particles.length || 800)
    this.particles = []

    switch (config) {
      case 'dam': {
        const spacing = 8
        const cols = Math.floor(this.width / 3 / spacing)
        const rows = Math.floor(this.height / spacing) - 2
        let placed = 0
        for (let j = 0; j < rows && placed < n; j++) {
          for (let i = 0; i < cols && placed < n; i++) {
            this.particles.push(this.createParticle(
              20 + i * spacing + (Math.random() - 0.5) * 2,
              10 + j * spacing + (Math.random() - 0.5) * 2,
              0
            ))
            placed++
          }
        }
        break
      }
      case 'drop': {
        const cx = this.width / 2
        const cy = this.height * 0.25
        const radius = Math.sqrt(n) * 4
        let placed = 0
        for (let j = -radius; j < radius && placed < n; j += 6) {
          for (let i = -radius; i < radius && placed < n; i += 6) {
            if (i * i + j * j < radius * radius) {
              this.particles.push(this.createParticle(
                cx + i + (Math.random() - 0.5) * 2,
                cy + j + (Math.random() - 0.5) * 2,
                0
              ))
              placed++
            }
          }
        }
        while (this.particles.length < n) {
          const angle = Math.random() * 2 * PI
          const r = Math.sqrt(Math.random()) * radius
          this.particles.push(this.createParticle(
            cx + r * Math.cos(angle),
            cy + r * Math.sin(angle),
            0
          ))
        }
        break
      }
      case 'fountain': {
        const cx = this.width / 2
        for (let i = 0; i < n; i++) {
          const spread = 30
          const p = this.createParticle(
            cx + (Math.random() - 0.5) * spread,
            this.height - 20 - Math.random() * 30,
            0
          )
          p.vy = -80 - Math.random() * 60
          p.vx = (Math.random() - 0.5) * 40
          this.particles.push(p)
        }
        break
      }
      case 'wave': {
        const spacing = 7
        const cols = Math.floor(this.width * 0.8 / spacing)
        const rows = Math.floor(n / cols)
        let placed = 0
        for (let i = 0; i < cols && placed < n; i++) {
          const waveHeight = 40 * Math.sin((i / cols) * 2 * PI)
          for (let j = 0; j < rows + 5 && placed < n; j++) {
            const x = this.width * 0.1 + i * spacing
            const y = this.height * 0.5 + waveHeight + j * spacing
            if (y < this.height - 5) {
              this.particles.push(this.createParticle(x, y, 0))
              placed++
            }
          }
        }
        while (this.particles.length < n) {
          this.particles.push(this.createParticle(
            Math.random() * this.width * 0.8 + this.width * 0.1,
            Math.random() * this.height * 0.4 + this.height * 0.3,
            0
          ))
        }
        break
      }
      case 'stratified': {
        const half = Math.floor(n / 2)
        const spacing = 7
        const cols = Math.floor(this.width * 0.8 / spacing)
        const rowsTop = Math.floor(half / cols)
        const rowsBot = Math.floor((n - half) / cols)

        for (let j = 0; j < rowsTop; j++) {
          for (let i = 0; i < cols; i++) {
            const x = this.width * 0.1 + i * spacing + (Math.random() - 0.5) * 1.5
            const y = this.height * 0.1 + j * spacing + (Math.random() - 0.5) * 1.5
            this.particles.push(this.createParticle(x, y, 0))
          }
        }

        for (let j = 0; j < rowsBot; j++) {
          for (let i = 0; i < cols; i++) {
            const x = this.width * 0.1 + i * spacing + (Math.random() - 0.5) * 1.5
            const y = this.height * 0.55 + j * spacing + (Math.random() - 0.5) * 1.5
            this.particles.push(this.createParticle(x, y, 1))
          }
        }

        while (this.particles.length < n) {
          const type = this.particles.length < half ? 0 : 1
          const yRange = type === 0 ? [this.height * 0.1, this.height * 0.48] : [this.height * 0.55, this.height * 0.9]
          this.particles.push(this.createParticle(
            Math.random() * this.width * 0.8 + this.width * 0.1,
            Math.random() * (yRange[1] - yRange[0]) + yRange[0],
            type as FluidType
          ))
        }
        break
      }
      case 'twolayer': {
        const half = Math.floor(n / 2)
        const spacing = 7
        const rows = Math.floor(this.height * 0.75 / spacing)
        const colsLeft = Math.floor(half / rows)
        const colsRight = Math.floor((n - half) / rows)

        for (let j = 0; j < rows; j++) {
          for (let i = 0; i < colsLeft; i++) {
            const x = this.width * 0.08 + i * spacing + (Math.random() - 0.5) * 1.5
            const y = this.height * 0.15 + j * spacing + (Math.random() - 0.5) * 1.5
            this.particles.push(this.createParticle(x, y, 0))
          }
        }

        for (let j = 0; j < rows; j++) {
          for (let i = 0; i < colsRight; i++) {
            const x = this.width * 0.52 + i * spacing + (Math.random() - 0.5) * 1.5
            const y = this.height * 0.15 + j * spacing + (Math.random() - 0.5) * 1.5
            this.particles.push(this.createParticle(x, y, 1))
          }
        }

        while (this.particles.length < n) {
          const type = this.particles.length < half ? 0 : 1
          const xRange = type === 0 ? [this.width * 0.08, this.width * 0.45] : [this.width * 0.52, this.width * 0.92]
          this.particles.push(this.createParticle(
            Math.random() * (xRange[1] - xRange[0]) + xRange[0],
            Math.random() * this.height * 0.7 + this.height * 0.15,
            type as FluidType
          ))
        }
        break
      }
    }
  }

  private createParticle(x: number, y: number, fluidType: FluidType): Particle {
    return { x, y, vx: 0, vy: 0, density: 0, pressure: 0, fx: 0, fy: 0, fluidType }
  }

  private getFluidParams(type: FluidType) {
    return type === 0 ? this.params.fluidA : this.params.fluidB
  }

  private buildGrid() {
    this.grid.clear()
    this.cellSize = this.params.smoothingRadius
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i]
      const cx = Math.floor(p.x / this.cellSize)
      const cy = Math.floor(p.y / this.cellSize)
      const key = cx * 10000 + cy
      const cell = this.grid.get(key)
      if (cell) {
        cell.push(i)
      } else {
        this.grid.set(key, [i])
      }
    }
  }

  private getNeighbors(px: number, py: number): number[] {
    const result: number[] = []
    const cx = Math.floor(px / this.cellSize)
    const cy = Math.floor(py / this.cellSize)
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const key = (cx + dx) * 10000 + (cy + dy)
        const cell = this.grid.get(key)
        if (cell) {
          for (const idx of cell) {
            result.push(idx)
          }
        }
      }
    }
    return result
  }

  step() {
    const { gravity, gasConstant, smoothingRadius, dt, damping, twoFluidMode, surfaceTension } = this.params
    const h = smoothingRadius
    const n = this.particles.length

    this.buildGrid()

    for (let i = 0; i < n; i++) {
      const pi = this.particles[i]
      let density = 0
      const neighbors = this.getNeighbors(pi.x, pi.y)
      for (const j of neighbors) {
        const pj = this.particles[j]
        const dx = pi.x - pj.x
        const dy = pi.y - pj.y
        const r = Math.sqrt(dx * dx + dy * dy)
        const massPj = twoFluidMode ? this.getFluidParams(pj.fluidType).particleMass : this.params.particleMass
        density += massPj * poly6(r, h)
      }

      const restDens = twoFluidMode ? this.getFluidParams(pi.fluidType).restDensity : this.params.restDensity
      pi.density = Math.max(density, restDens * 0.1)
      pi.pressure = gasConstant * (pi.density - restDens)
    }

    for (let i = 0; i < n; i++) {
      const pi = this.particles[i]
      let fpx = 0, fpy = 0
      let fvx = 0, fvy = 0
      let fstx = 0, fsty = 0

      const neighbors = this.getNeighbors(pi.x, pi.y)
      const piParams = twoFluidMode ? this.getFluidParams(pi.fluidType) : null

      for (const j of neighbors) {
        if (i === j) continue
        const pj = this.particles[j]
        const dx = pi.x - pj.x
        const dy = pi.y - pj.y
        const r = Math.sqrt(dx * dx + dy * dy)
        if (r < 1e-6 || r >= h) continue

        const nx = dx / r
        const ny = dy / r

        const massPj = twoFluidMode ? this.getFluidParams(pj.fluidType).particleMass : this.params.particleMass

        const pressureForce = -massPj * (pi.pressure + pj.pressure) / (2 * pj.density) * spikyGrad(r, h)
        fpx += pressureForce * nx
        fpy += pressureForce * ny

        const visc = twoFluidMode
          ? (piParams!.viscosity + this.getFluidParams(pj.fluidType).viscosity) / 2
          : this.params.viscosity
        const viscForce = visc * massPj / pj.density * viscosityLaplacian(r, h)
        fvx += viscForce * (pj.vx - pi.vx)
        fvy += viscForce * (pj.vy - pi.vy)

        if (twoFluidMode && surfaceTension > 0 && pi.fluidType !== pj.fluidType) {
          const tensionForce = surfaceTension * poly6(r, h) * massPj
          fstx += tensionForce * nx
          fsty += tensionForce * ny
        }
      }

      pi.fx = fpx + fvx + fstx
      pi.fy = fpy + fvy + fsty + pi.density * gravity * 10
    }

    for (let i = 0; i < n; i++) {
      const p = this.particles[i]
      const ax = p.fx / p.density
      const ay = p.fy / p.density
      p.vx += ax * dt
      p.vy += ay * dt
      p.x += p.vx * dt
      p.y += p.vy * dt

      const margin = 5
      if (p.x < margin) {
        p.x = margin
        p.vx = Math.abs(p.vx) * damping
      }
      if (p.x > this.width - margin) {
        p.x = this.width - margin
        p.vx = -Math.abs(p.vx) * damping
      }
      if (p.y < margin) {
        p.y = margin
        p.vy = Math.abs(p.vy) * damping
      }
      if (p.y > this.height - margin) {
        p.y = this.height - margin
        p.vy = -Math.abs(p.vy) * damping
      }
    }
  }

  applyImpulse(x: number, y: number, strength: number) {
    const radius = 80
    for (const p of this.particles) {
      const dx = p.x - x
      const dy = p.y - y
      const dist = Math.sqrt(dx * dx + dy * dy)
      if (dist < radius && dist > 0.1) {
        const factor = strength * (1 - dist / radius)
        p.vx += (dx / dist) * factor
        p.vy += (dy / dist) * factor
      }
    }
  }
}
