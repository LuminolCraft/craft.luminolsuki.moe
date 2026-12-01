<!--
  浅色头图 · 3D 方案 E「体素球」

  Three.js 实例化方块铺在球壳上（斐波那契均匀分布，约 1300 块，一次 draw call）：
  像一颗由方块组成的小星球，缓慢自转。指针扫过时那一侧的方块向外鼓起并提亮；
  点击从落点扩散一圈冲击波，方块被顶起来再落回；拖拽可以带着惯性转，松手继续自转。
  浅色纸底 + 单盏主光，方块只有薄荷 / 淡紫 / 纸白三档 —— 抽象，但一眼能认出是「世界」。
-->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import * as THREE from 'three'
import { createStage, type Stage } from './three-stage'

const HOST_REF = ref<HTMLElement | null>(null)

const TITLE = '与朋友一起，建造属于我们的世界'
const HINT = '拖拽转动星球 · 指针鼓起方块 · 点击冲击波'

const COUNT = 1360
const RADIUS = 6.2
const CUBE = 0.36

let stage: Stage | null = null

onMounted(() => {
  const host = HOST_REF.value
  if (!host) return

  stage = createStage(host, {
    fov: 34,
    position: [4.6, 4.4, 26],
    background: '#f7f5fb',
    shadowMap: 1024,
    far: 120,
  })
  const { scene, camera } = stage

  scene.add(new THREE.HemisphereLight(0xffffff, 0xcfc4ea, 0.95))
  const key = new THREE.DirectionalLight(0xffffff, 1.8)
  key.position.set(6, 9, 7)
  scene.add(key)
  const fill = new THREE.DirectionalLight(0xa98cff, 0.6)
  fill.position.set(-8, -4, -6)
  scene.add(fill)

  const group = new THREE.Group()
  group.position.set(4.8, 0, 0)
  group.scale.setScalar(0.78)
  scene.add(group)

  const geometry = new THREE.BoxGeometry(CUBE, CUBE, CUBE)
  const material = new THREE.MeshStandardMaterial({
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  })

  const mesh = new THREE.InstancedMesh(geometry, material, COUNT)
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.castShadow = true
  group.add(mesh)

  /* ---- 斐波那契球：position 是单位方向，用来算朝向与起伏 ---- */
  const dirs: THREE.Vector3[] = []
  const base: THREE.Vector3[] = []
  const outward = new Float32Array(COUNT)

  const grass = new THREE.Color('#7ed7b8')
  const crest = new THREE.Color('#cdc0f5')
  const paper = new THREE.Color('#f4f0fd')
  const accent = new THREE.Color('#8f74f0')

  const golden = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < COUNT; i++) {
    const y = 1 - (i / (COUNT - 1)) * 2
    const r = Math.sqrt(Math.max(0, 1 - y * y))
    const theta = golden * i
    const dir = new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r)
    dirs.push(dir)
    base.push(dir.clone().multiplyScalar(RADIUS))

    const lat = Math.abs(y)
    const c = lat > 0.82 ? crest : lat > 0.45 ? paper : (i * 2654435761) % 23 === 0 ? accent : grass
    mesh.setColorAt(i, c)
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true

  const dummy = new THREE.Object3D()
  const write = () => {
    for (let i = 0; i < COUNT; i++) {
      const dir = dirs[i]
      const pos = base[i]
      if (!dir || !pos) continue
      const out = outward[i] ?? 0
      dummy.position.copy(dir).multiplyScalar(RADIUS + out)
      // 方块朝向球心外侧：看起来像一块一块贴上去的
      dummy.lookAt(dir.clone().multiplyScalar(RADIUS + out + 10))
      dummy.scale.setScalar(1 + out * 0.34)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }

  /* ---- 指针：把屏幕点投到球心方向的射线上，离得近的方块鼓起来 ---- */
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const sphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), RADIUS)
  const hit = new THREE.Vector3()
  let pointerDir: THREE.Vector3 | null = null

  const updatePointerDir = () => {
    const p = stage?.pointer
    if (!p || !p.inside) {
      pointerDir = null
      return
    }
    ndc.set(p.x, p.y)
    raycaster.setFromCamera(ndc, camera)
    const point = raycaster.ray.intersectSphere(sphere, hit)
    pointerDir = point ? point.clone().normalize() : null
  }

  /* ---- 点击：一圈沿球面扩散的冲击 ---- */
  interface Shock {
    dir: THREE.Vector3
    born: number
  }
  const shocks: Shock[] = []
  let clock = 0

  stage.onClick((point) => {
    ndc.set(point.x, point.y)
    raycaster.setFromCamera(ndc, camera)
    const hitPoint = raycaster.ray.intersectSphere(sphere, hit)
    if (!hitPoint) return
    shocks.push({ dir: hitPoint.clone().normalize(), born: clock })
    if (shocks.length > 3) shocks.shift()
  })

  /* ---- 拖拽：带惯性 + 闲置自转 ---- */
  const spin = { y: 0, x: 0 }
  const rot = { y: 0, x: 0 }

  stage.onFrame((dt) => {
    clock += dt
    const p = stage?.pointer
    updatePointerDir()

    if (p?.down && p.inside) {
      rot.y += p.dx * 0.006
      rot.x = THREE.MathUtils.clamp(rot.x + p.dy * 0.004, -0.7, 0.7)
      spin.y = p.dx * 0.006
      spin.x = p.dy * 0.004
    } else {
      rot.y += spin.y + dt * 0.16
      rot.x = THREE.MathUtils.clamp(rot.x + spin.x, -0.7, 0.7)
      spin.y *= 0.94
      spin.x *= 0.92
      rot.x *= 0.99
    }
    group.rotation.set(rot.x, rot.y, 0)

    // 指针方向转到组的本地坐标里比较：星球在转，隔着旋转也能正确鼓起
    const dirInGroup = pointerDir
      ? pointerDir.clone().applyQuaternion(group.quaternion.clone().invert())
      : null

    for (let i = 0; i < COUNT; i++) {
      const dir = dirs[i]
      if (!dir) continue
      let want = 0

      if (dirInGroup) {
        const dot = dir.dot(dirInGroup)
        if (dot > 0.9) want = ((dot - 0.9) / 0.1) ** 1.3 * 1.7
      }
      for (const shock of shocks) {
        const age = clock - shock.born
        if (age > 2.2) continue
        const angle = Math.acos(THREE.MathUtils.clamp(dir.dot(shock.dir), -1, 1))
        const front = age * 2.6
        const band = 1 - Math.min(1, Math.abs(angle - front) / 0.42)
        if (band > 0) want = Math.max(want, band * 0.9 * (1 - age / 2.2))
      }

      const current = outward[i] ?? 0
      outward[i] = current + (want - current) * Math.min(1, dt * 9)
    }

    for (let i = shocks.length - 1; i >= 0; i--) {
      const shock = shocks[i]
      if (shock && clock - shock.born > 2.2) shocks.splice(i, 1)
    }

    write()

    const portrait = stage ? stage.width / stage.height < 0.95 : false
    const baseX = portrait ? 0 : 4.8
    group.position.x = baseX
    group.scale.setScalar(portrait ? 0.4 : 0.78)

    const px = p?.inside ? p.x : 0
    const py = p?.inside ? p.y : 0
    camera.position.x +=
      (baseX + (p?.inside ? px * 1.2 : 0) - 0.2 - camera.position.x) * Math.min(1, dt * 2)
    camera.position.y +=
      ((portrait ? 3.4 : 4.4) + (p?.inside ? py * 1.2 : 0) - camera.position.y) *
      Math.min(1, dt * 2)
    camera.position.z += ((portrait ? 27 : 26) - camera.position.z) * Math.min(1, dt * 2)
    camera.lookAt(baseX, portrait ? 2.2 : 0.4, 0)
  })

  // 入场：从很小放大到 1
  group.scale.setScalar(0.01)
  const grow = (dt: number) => {
    const s = group.scale.x
    if (s < 0.779) group.scale.setScalar(s + (0.78 - s) * Math.min(1, dt * 3.2))
  }
  stage.onFrame(grow)
})

onBeforeUnmount(() => {
  stage?.dispose()
  stage = null
})
</script>

<template>
  <section class="le3">
    <div ref="HOST_REF" class="le3__stage" />

    <header class="le3__top">
      <span class="le3__brand">LUMINOLCRAFT · HERO STUDY E</span>
      <span class="le3__idx">3D / 02</span>
    </header>

    <div class="le3__copy">
      <p class="le3__kicker"><i></i>JAVA EDITION · 公益服务器</p>
      <h1 class="le3__title">{{ TITLE }}</h1>
      <p class="le3__lead">一张地图，两套玩法。无需正版账号，进服即玩。</p>
    </div>

    <p class="le3__hint">{{ HINT }}</p>
  </section>
</template>

<style scoped>
.le3 {
  position: relative;
  min-height: 100vh;
  overflow: hidden;
  background: #f7f5fb;
  color: #191423;
}
@supports (min-height: 100svh) {
  .le3 {
    min-height: 100svh;
  }
}

.le3__stage {
  position: absolute;
  inset: 0;
  touch-action: pan-y;
  cursor: grab;
}
.le3__stage:active {
  cursor: grabbing;
}

.le3__top {
  position: absolute;
  top: 26px;
  left: 44px;
  right: 44px;
  display: flex;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #8b8598;
  pointer-events: none;
}

.le3__copy {
  position: absolute;
  left: 44px;
  top: 50%;
  transform: translateY(-50%);
  max-width: 400px;
  pointer-events: none;
}

.le3__kicker {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 16px;
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: #6d4fd0;
}
.le3__kicker i {
  width: 24px;
  height: 1px;
  background: currentColor;
  opacity: 0.6;
}

.le3__title {
  margin: 0;
  font-size: clamp(1.9rem, 3vw, 2.7rem);
  font-weight: 600;
  line-height: 1.18;
  letter-spacing: -0.03em;
  text-wrap: balance;
}

.le3__lead {
  margin: 16px 0 0;
  font-size: 14px;
  line-height: 1.7;
  color: #5d5770;
}

.le3__hint {
  position: absolute;
  right: 44px;
  bottom: 34px;
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.14em;
  color: #8b8598;
  pointer-events: none;
}

@media (max-width: 900px) {
  .le3__top {
    top: 18px;
    left: 20px;
    right: 20px;
  }
  .le3__copy {
    left: 20px;
    right: 20px;
    top: auto;
    bottom: 64px;
    transform: none;
    max-width: none;
  }
  .le3__title {
    font-size: clamp(1.5rem, 6.4vw, 2rem);
  }
  .le3__hint {
    left: 20px;
    right: auto;
    bottom: 26px;
  }
}
</style>
