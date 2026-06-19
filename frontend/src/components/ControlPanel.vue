<script setup lang="ts">
import { useFluidStore } from '../store/fluid'
import { PRESETS } from '../utils/sph-engine'
import type { Preset } from '../types'

const store = useFluidStore()

function selectPreset(preset: Preset) {
  store.initSimulation(preset)
}

function toggleRun() {
  if (store.isRunning) {
    store.stop()
  } else {
    store.start()
  }
}

function reset() {
  store.reset()
}

function stepOnce() {
  store.stepOnce()
}

function onGravity(e: Event) {
  store.updateParam('gravity', parseFloat((e.target as HTMLInputElement).value))
}
function onViscosity(e: Event) {
  store.updateParam('viscosity', parseFloat((e.target as HTMLInputElement).value))
}
function onSmoothingRadius(e: Event) {
  store.updateParam('smoothingRadius', parseFloat((e.target as HTMLInputElement).value))
}
function onParticleCount(e: Event) {
  store.particleCount = parseInt((e.target as HTMLInputElement).value)
}
function onDt(e: Event) {
  store.updateParam('dt', parseFloat((e.target as HTMLInputElement).value))
}
function onSurfaceTension(e: Event) {
  store.updateParam('surfaceTension', parseFloat((e.target as HTMLInputElement).value))
}

function onFluidADensity(e: Event) {
  store.updateFluidParam(0, 'restDensity', parseFloat((e.target as HTMLInputElement).value))
}
function onFluidAViscosity(e: Event) {
  store.updateFluidParam(0, 'viscosity', parseFloat((e.target as HTMLInputElement).value))
}
function onFluidBDensity(e: Event) {
  store.updateFluidParam(1, 'restDensity', parseFloat((e.target as HTMLInputElement).value))
}
function onFluidBViscosity(e: Event) {
  store.updateFluidParam(1, 'viscosity', parseFloat((e.target as HTMLInputElement).value))
}

function toggleTwoFluid() {
  store.toggleTwoFluidMode()
}
</script>

<template>
  <div class="w-72 bg-gray-800 rounded-lg border border-gray-700 p-4 flex flex-col gap-4 overflow-auto h-full">
    <div>
      <h3 class="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">预设场景</h3>
      <div class="grid grid-cols-2 gap-2">
        <button
          v-for="preset in PRESETS"
          :key="preset.name"
          @click="selectPreset(preset)"
          class="text-xs px-2 py-2 rounded transition text-left"
          :class="store.currentPreset.name === preset.name
            ? 'bg-blue-600 text-white'
            : 'bg-gray-700 text-gray-300 hover:bg-gray-600'"
        >
          {{ preset.label }}
        </button>
      </div>
      <p class="text-xs text-gray-500 mt-1">{{ store.currentPreset.description }}</p>
    </div>

    <div class="flex gap-2">
      <button
        @click="toggleRun"
        class="flex-1 py-2 rounded text-sm font-medium transition"
        :class="store.isRunning
          ? 'bg-red-600 hover:bg-red-700 text-white'
          : 'bg-green-600 hover:bg-green-700 text-white'"
      >
        {{ store.isRunning ? '暂停' : '开始' }}
      </button>
      <button
        @click="reset"
        class="flex-1 bg-gray-700 hover:bg-gray-600 text-gray-200 py-2 rounded text-sm transition"
      >
        重置
      </button>
      <button
        @click="stepOnce"
        :disabled="store.isRunning"
        class="flex-1 bg-gray-700 hover:bg-gray-600 disabled:opacity-40 text-gray-200 py-2 rounded text-sm transition"
      >
        单步
      </button>
    </div>

    <div class="space-y-3">
      <h3 class="text-xs font-semibold text-gray-400 uppercase tracking-wider">全局参数</h3>

      <div>
        <label class="flex justify-between text-xs text-gray-400 mb-1">
          <span>重力</span>
          <span class="text-gray-300">{{ store.params.gravity.toFixed(1) }}</span>
        </label>
        <input
          type="range" min="0" max="20" step="0.1"
          :value="store.params.gravity"
          @input="onGravity"
          class="w-full accent-blue-500 h-1.5"
        />
      </div>

      <div>
        <label class="flex justify-between text-xs text-gray-400 mb-1">
          <span>光滑半径</span>
          <span class="text-gray-300">{{ store.params.smoothingRadius.toFixed(0) }}</span>
        </label>
        <input
          type="range" min="10" max="50" step="1"
          :value="store.params.smoothingRadius"
          @input="onSmoothingRadius"
          class="w-full accent-blue-500 h-1.5"
        />
      </div>

      <div>
        <label class="flex justify-between text-xs text-gray-400 mb-1">
          <span>粒子数量</span>
          <span class="text-gray-300">{{ store.particleCount }}</span>
        </label>
        <input
          type="range" min="200" max="2000" step="50"
          :value="store.particleCount"
          @input="onParticleCount"
          class="w-full accent-blue-500 h-1.5"
        />
        <p class="text-xs text-gray-600 mt-0.5">重置后生效</p>
      </div>

      <div>
        <label class="flex justify-between text-xs text-gray-400 mb-1">
          <span>时间步长</span>
          <span class="text-gray-300">{{ store.params.dt.toFixed(4) }}</span>
        </label>
        <input
          type="range" min="0.001" max="0.02" step="0.001"
          :value="store.params.dt"
          @input="onDt"
          class="w-full accent-blue-500 h-1.5"
        />
      </div>
    </div>

    <div class="space-y-3 pt-3 border-t border-gray-700">
      <div class="flex items-center justify-between">
        <h3 class="text-xs font-semibold text-gray-400 uppercase tracking-wider">双流体模式</h3>
        <button
          @click="toggleTwoFluid"
          class="relative inline-flex h-5 w-9 items-center rounded-full transition"
          :class="store.params.twoFluidMode ? 'bg-blue-600' : 'bg-gray-600'"
        >
          <span
            class="inline-block h-4 w-4 transform rounded-full bg-white transition"
            :class="store.params.twoFluidMode ? 'translate-x-4' : 'translate-x-0.5'"
          />
        </button>
      </div>

      <div v-if="store.params.twoFluidMode" class="space-y-3">
        <div>
          <label class="flex justify-between text-xs text-gray-400 mb-1">
            <span>表面张力</span>
            <span class="text-gray-300">{{ store.params.surfaceTension.toFixed(2) }}</span>
          </label>
          <input
            type="range" min="0" max="2" step="0.05"
            :value="store.params.surfaceTension"
            @input="onSurfaceTension"
            class="w-full accent-purple-500 h-1.5"
          />
          <p class="text-xs text-gray-600 mt-0.5">不同流体间的排斥力</p>
        </div>

        <div class="p-2 rounded bg-gray-900 space-y-2">
          <div class="flex items-center gap-2">
            <div class="w-3 h-3 rounded-full" :style="{ backgroundColor: store.params.fluidA.color }" />
            <span class="text-xs font-medium text-gray-300">{{ store.params.fluidA.label }}</span>
          </div>
          <div>
            <label class="flex justify-between text-xs text-gray-500 mb-1">
              <span>密度</span>
              <span class="text-gray-400">{{ store.params.fluidA.restDensity.toFixed(0) }}</span>
            </label>
            <input
              type="range" min="500" max="2000" step="50"
              :value="store.params.fluidA.restDensity"
              @input="onFluidADensity"
              class="w-full accent-blue-500 h-1"
            />
          </div>
          <div>
            <label class="flex justify-between text-xs text-gray-500 mb-1">
              <span>粘性</span>
              <span class="text-gray-400">{{ store.params.fluidA.viscosity.toFixed(1) }}</span>
            </label>
            <input
              type="range" min="0.1" max="5" step="0.1"
              :value="store.params.fluidA.viscosity"
              @input="onFluidAViscosity"
              class="w-full accent-blue-500 h-1"
            />
          </div>
        </div>

        <div class="p-2 rounded bg-gray-900 space-y-2">
          <div class="flex items-center gap-2">
            <div class="w-3 h-3 rounded-full" :style="{ backgroundColor: store.params.fluidB.color }" />
            <span class="text-xs font-medium text-gray-300">{{ store.params.fluidB.label }}</span>
          </div>
          <div>
            <label class="flex justify-between text-xs text-gray-500 mb-1">
              <span>密度</span>
              <span class="text-gray-400">{{ store.params.fluidB.restDensity.toFixed(0) }}</span>
            </label>
            <input
              type="range" min="500" max="2000" step="50"
              :value="store.params.fluidB.restDensity"
              @input="onFluidBDensity"
              class="w-full accent-amber-500 h-1"
            />
          </div>
          <div>
            <label class="flex justify-between text-xs text-gray-500 mb-1">
              <span>粘性</span>
              <span class="text-gray-400">{{ store.params.fluidB.viscosity.toFixed(1) }}</span>
            </label>
            <input
              type="range" min="0.1" max="5" step="0.1"
              :value="store.params.fluidB.viscosity"
              @input="onFluidBViscosity"
              class="w-full accent-amber-500 h-1"
            />
          </div>
        </div>
      </div>

      <div v-else class="space-y-3">
        <div>
          <label class="flex justify-between text-xs text-gray-400 mb-1">
            <span>粘性</span>
            <span class="text-gray-300">{{ store.params.viscosity.toFixed(1) }}</span>
          </label>
          <input
            type="range" min="0" max="5" step="0.1"
            :value="store.params.viscosity"
            @input="onViscosity"
            class="w-full accent-blue-500 h-1.5"
          />
        </div>
      </div>
    </div>

    <div class="mt-auto pt-3 border-t border-gray-700">
      <h3 class="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">运行状态</h3>
      <div class="grid grid-cols-2 gap-2 text-xs">
        <div class="bg-gray-900 rounded px-2 py-1.5">
          <span class="text-gray-500">FPS</span>
          <p class="text-green-400 font-mono text-sm">{{ store.fps }}</p>
        </div>
        <div class="bg-gray-900 rounded px-2 py-1.5">
          <span class="text-gray-500">粒子数</span>
          <p class="text-blue-400 font-mono text-sm">{{ store.particleArray.length }}</p>
        </div>
        <div class="bg-gray-900 rounded px-2 py-1.5">
          <span class="text-gray-500">平均密度</span>
          <p class="text-yellow-400 font-mono text-sm">{{ store.avgDensity.toFixed(0) }}</p>
        </div>
        <div class="bg-gray-900 rounded px-2 py-1.5">
          <span class="text-gray-500">最大速度</span>
          <p class="text-red-400 font-mono text-sm">{{ store.maxVelocity.toFixed(1) }}</p>
        </div>
        <div v-if="store.params.twoFluidMode" class="bg-gray-900 rounded px-2 py-1.5">
          <span class="text-gray-500">流体A</span>
          <p class="font-mono text-sm" :style="{ color: store.params.fluidA.color }">{{ store.fluidACount }}</p>
        </div>
        <div v-if="store.params.twoFluidMode" class="bg-gray-900 rounded px-2 py-1.5">
          <span class="text-gray-500">流体B</span>
          <p class="font-mono text-sm" :style="{ color: store.params.fluidB.color }">{{ store.fluidBCount }}</p>
        </div>
      </div>
    </div>
  </div>
</template>
