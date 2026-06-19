<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useFluidStore } from '../store/fluid'

const store = useFluidStore()
const canvas = ref<HTMLCanvasElement | null>(null)

const W = 800
const H = 500

function velocityToColor(speed: number): string {
  const maxSpeed = 200
  const t = Math.min(speed / maxSpeed, 1)
  const hue = (1 - t) * 240
  const sat = 80
  const light = 40 + t * 20
  return `hsl(${hue}, ${sat}%, ${light}%)`
}

function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function draw() {
  const ctx = canvas.value?.getContext('2d')
  if (!ctx) return

  ctx.fillStyle = '#0c1222'
  ctx.fillRect(0, 0, W, H)

  ctx.strokeStyle = '#475569'
  ctx.lineWidth = 3
  ctx.strokeRect(2, 2, W - 4, H - 4)

  ctx.strokeStyle = '#1e293b'
  ctx.lineWidth = 0.3
  for (let x = 0; x < W; x += 50) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, H)
    ctx.stroke()
  }
  for (let y = 0; y < H; y += 50) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(W, y)
    ctx.stroke()
  }

  if (!store.engine) return

  const twoFluid = store.params.twoFluidMode

  if (twoFluid) {
    const gridSize = 20
    const gw = Math.ceil(W / gridSize)
    const gh = Math.ceil(H / gridSize)
    const densityGridA = new Float32Array(gw * gh)
    const densityGridB = new Float32Array(gw * gh)

    for (const p of store.engine.particles) {
      const gx = Math.floor(p.x / gridSize)
      const gy = Math.floor(p.y / gridSize)
      if (gx >= 0 && gx < gw && gy >= 0 && gy < gh) {
        if (p.fluidType === 0) {
          densityGridA[gy * gw + gx] += p.density
        } else {
          densityGridB[gy * gw + gx] += p.density
        }
      }
    }

    const maxDensA = Math.max(...densityGridA, 1)
    const maxDensB = Math.max(...densityGridB, 1)
    const colorA = store.params.fluidA.color
    const colorB = store.params.fluidB.color

    for (let gy = 0; gy < gh; gy++) {
      for (let gx = 0; gx < gw; gx++) {
        const idx = gy * gw + gx
        const dA = densityGridA[idx]
        const dB = densityGridB[idx]

        if (dA > 0) {
          const alpha = Math.min(dA / maxDensA * 0.15, 0.15)
          ctx.fillStyle = hexToRgba(colorA, alpha)
          ctx.fillRect(gx * gridSize, gy * gridSize, gridSize, gridSize)
        }
        if (dB > 0) {
          const alpha = Math.min(dB / maxDensB * 0.15, 0.15)
          ctx.fillStyle = hexToRgba(colorB, alpha)
          ctx.fillRect(gx * gridSize, gy * gridSize, gridSize, gridSize)
        }
      }
    }
  } else {
    const gridSize = 20
    const gw = Math.ceil(W / gridSize)
    const gh = Math.ceil(H / gridSize)
    const densityGrid = new Float32Array(gw * gh)
    for (const p of store.engine.particles) {
      const gx = Math.floor(p.x / gridSize)
      const gy = Math.floor(p.y / gridSize)
      if (gx >= 0 && gx < gw && gy >= 0 && gy < gh) {
        densityGrid[gy * gw + gx] += p.density
      }
    }
    const maxDens = Math.max(...densityGrid, 1)
    for (let gy = 0; gy < gh; gy++) {
      for (let gx = 0; gx < gw; gx++) {
        const d = densityGrid[gy * gw + gx]
        if (d > 0) {
          const alpha = Math.min(d / maxDens * 0.15, 0.15)
          ctx.fillStyle = `rgba(59, 130, 246, ${alpha})`
          ctx.fillRect(gx * gridSize, gy * gridSize, gridSize, gridSize)
        }
      }
    }
  }

  const particles = store.engine.particles
  for (const p of particles) {
    let color: string
    if (twoFluid) {
      const fluidColor = p.fluidType === 0 ? store.params.fluidA.color : store.params.fluidB.color
      const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy)
      const brightness = Math.min(0.7 + speed / 400, 1)
      ctx.globalAlpha = brightness
      color = fluidColor
    } else {
      const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy)
      color = velocityToColor(speed)
    }
    const radius = 4

    ctx.beginPath()
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
    ctx.globalAlpha = 1
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'
  ctx.fillRect(W - 80, 5, 75, 22)
  ctx.fillStyle = '#22c55e'
  ctx.font = 'bold 12px monospace'
  ctx.fillText(`FPS: ${store.fps}`, W - 74, 20)

  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'
  ctx.fillRect(W - 120, 30, 115, 22)
  ctx.fillStyle = '#94a3b8'
  ctx.font = '11px monospace'
  ctx.fillText(`Frame: ${store.frameCount}`, W - 114, 44)

  if (twoFluid) {
    const legendY = 5
    const legendX = 10
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'
    ctx.fillRect(legendX, legendY, 140, 48)

    ctx.fillStyle = store.params.fluidA.color
    ctx.beginPath()
    ctx.arc(legendX + 12, legendY + 12, 5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#e2e8f0'
    ctx.font = '11px sans-serif'
    ctx.fillText(`${store.params.fluidA.label}: ${store.fluidACount}个`, legendX + 24, legendY + 15)

    ctx.fillStyle = store.params.fluidB.color
    ctx.beginPath()
    ctx.arc(legendX + 12, legendY + 32, 5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#e2e8f0'
    ctx.fillText(`${store.params.fluidB.label}: ${store.fluidBCount}个`, legendX + 24, legendY + 35)
  }
}

let raf: number | null = null
function animate() {
  draw()
  raf = requestAnimationFrame(animate)
}

function onClick(e: MouseEvent) {
  if (!store.engine || !canvas.value) return
  const rect = canvas.value.getBoundingClientRect()
  const scaleX = W / rect.width
  const scaleY = H / rect.height
  const x = (e.clientX - rect.left) * scaleX
  const y = (e.clientY - rect.top) * scaleY
  store.engine.applyImpulse(x, y, 300)
}

onMounted(() => {
  animate()
})

onUnmounted(() => {
  if (raf) cancelAnimationFrame(raf)
})
</script>

<template>
  <div class="relative">
    <canvas
      ref="canvas"
      :width="W"
      :height="H"
      class="rounded-lg border border-gray-700 cursor-crosshair w-full max-w-[800px]"
      @click="onClick"
    />
  </div>
</template>
