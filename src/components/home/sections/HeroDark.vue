<!--
  HeroDark —— 首页头图（深色主题）：地形观测面

  和浅色那套（纸面 + 体素小屋）刻意用两种语言：浅色是「模型」，深色是「仪表」。
  底下是一张 64×64 的线框高度场：两组正交细线按正弦叠加起伏，指针处顶起一个高斯包，
  一条扫描线沿 X 轴扫过，远端由雾把线溶进黑里 —— 只画线不画面，所以黑底上不会糊成一块。

  标题用 VariableProximity：中文逐字按指针距离连续变重（480→820）。
  底部一排读数（TPS / 在线 / 版本 / 运行天数）用 CountUp。

  没有任何照片、径向光晕或渐变蒙版；「高级」来自网格密度、刻度与读数。
-->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import * as THREE from 'three'
import VariableProximity from '@/components/bits/VariableProximity.vue'
import CountUp from '@/components/bits/CountUp.vue'
import { createStage, type Stage } from '../hero/three-stage'
import { SERVER_ADDRESS } from '@/config/home-content'

const HOST_REF = ref<HTMLElement | null>(null)
const hostRef = ref<HTMLElement | null>(null)

const LINE_1 = '与朋友一起，建造'
const LINE_2 = '属于我们的世界'

const READOUTS: { k: string; to: number | null; v: string; s: string }[] = [
  { k: 'TPS', to: 20, v: '20.0', s: '/ 20.0' },
  { k: 'ONLINE', to: 12, v: '12', s: 'players' },
  { k: 'VERSION', to: null, v: '1.21.x', s: 'java' },
  { k: 'UPTIME', to: 186, v: '186', s: 'days' },
]

/** 网格分段数与场地尺寸（世界单位） */
const DIV = 64
const SPAN = 56

let stage: Stage | null = null

onMounted(() => {
  const host = HOST_REF.value
  if (!host) return

  stage = createStage(host, {
    fov: 38,
    position: [0, 9, 24],
    near: 0.1,
    far: 220,
    background: '#08070d',
  })
  const { scene, camera } = stage

  // 远端溶进底色：只靠雾，不做任何渐变叠层
  scene.fog = new THREE.Fog('#08070d', 9, 30)
  camera.lookAt(0, 0, 0)

  /* ---------- 线框高度场 ---------- */
  const N1 = DIV + 1
  const step = SPAN / DIV
  const half = SPAN / 2

  // 格点坐标（只算一次）
  const gx = new Float32Array(N1 * N1)
  const gz = new Float32Array(N1 * N1)
  for (let r = 0; r < N1; r++) {
    for (let c = 0; c < N1; c++) {
      const i = r * N1 + c
      gx[i] = -half + c * step
      gz[i] = -half + r * step
    }
  }

  // 线段索引：横竖两组，每段两个格点
  const segPairs: number[] = []
  for (let r = 0; r < N1; r++) {
    for (let c = 0; c < DIV; c++) {
      segPairs.push(r * N1 + c, r * N1 + c + 1)
    }
  }
  for (let c = 0; c < N1; c++) {
    for (let r = 0; r < DIV; r++) {
      segPairs.push(r * N1 + c, (r + 1) * N1 + c)
    }
  }

  const segCount = segPairs.length / 2
  const positions = new Float32Array(segCount * 2 * 3)
  const colors = new Float32Array(segCount * 2 * 3)

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))

  const mat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  scene.add(new THREE.LineSegments(geo, mat))

  const deepColor = new THREE.Color('#3b2f74')
  const lowColor = new THREE.Color('#6a55bf')
  const highColor = new THREE.Color('#cbbaff')
  // 每帧要给 8000 多个顶点分配颜色，clone() 会直接压出 GC；只用两个临时色轮换
  const mixA = new THREE.Color()
  const mixB = new THREE.Color()

  const heights = new Float32Array(N1 * N1)
  const pointer = { x: 0, z: 0, active: false }

  const ray = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const hitPoint = new THREE.Vector3()
  let clock = 0

  const heightAt = (x: number, z: number) => {
    const wave =
      Math.sin(x * 0.2 + clock * 0.5) * 0.75 +
      Math.cos(z * 0.17 - clock * 0.36) * 0.6 +
      Math.sin((x + z) * 0.1 + clock * 0.22) * 0.35
    let bump = 0
    if (pointer.active) {
      const dx = x - pointer.x
      const dz = z - pointer.z
      bump = Math.exp(-(dx * dx + dz * dz) / 10) * 1.8
    }
    // 边缘压平：远端的线必须落回地平，否则会翘出画面
    const edge = Math.max(0, 1 - (Math.hypot(x, z) / half) ** 3)
    return (wave + bump) * edge
  }

  const update = () => {
    for (let i = 0; i < N1 * N1; i++) {
      heights[i] = heightAt(gx[i] ?? 0, gz[i] ?? 0)
    }
    let p = 0
    for (let s = 0; s < segCount; s++) {
      const a = segPairs[s * 2] ?? 0
      const b = segPairs[s * 2 + 1] ?? 0
      for (const gi of [a, b]) {
        const x = gx[gi] ?? 0
        const z = gz[gi] ?? 0
        const y = heights[gi] ?? 0
        positions[p] = x
        positions[p + 1] = y
        positions[p + 2] = z

        const t = Math.min(1, Math.max(0, (y + 1.2) / 3))
        const c =
          t < 0.55
            ? mixA.copy(deepColor).lerp(lowColor, t / 0.55)
            : mixB.copy(lowColor).lerp(highColor, (t - 0.55) / 0.45)
        colors[p] = c.r
        colors[p + 1] = c.g
        colors[p + 2] = c.b
        p += 3
      }
    }
    geo.attributes.position!.needsUpdate = true
    geo.attributes.color!.needsUpdate = true
  }

  /* ---------- 建造体：几座立在网格上的塔，给纯网格一个「被扫描的对象」 ---------- */
  const towers: { x: number; z: number; h: number; w: number }[] = [
    { x: 3.1, z: 4.2, h: 2.6, w: 0.9 },
    { x: 4.6, z: 2.4, h: 3.6, w: 0.8 },
    { x: 2.0, z: 1.4, h: 1.8, w: 1.1 },
    { x: 5.8, z: 5.2, h: 2.2, w: 0.85 },
  ]
  const towerMat = new THREE.MeshStandardMaterial({
    color: 0x372c60,
    roughness: 0.4,
    metalness: 0.3,
    emissive: 0x1d1540,
  })
  const edgeMat = new THREE.LineBasicMaterial({ color: 0xb49bff, transparent: true, opacity: 0.8 })

  const towerGroup = new THREE.Group()
  for (const t of towers) {
    const geoBox = new THREE.BoxGeometry(t.w, t.h, t.w)
    const tower = new THREE.Mesh(geoBox, towerMat)
    tower.position.set(t.x, t.h / 2, t.z)
    towerGroup.add(tower)
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geoBox), edgeMat)
    edges.position.copy(tower.position)
    towerGroup.add(edges)
  }
  scene.add(towerGroup)

  /* ---------- 扫描：一片竖直的薄光幕沿 X 推进（线太细，1px 在黑底上根本看不见） ---------- */
  const scanMat2 = new THREE.MeshBasicMaterial({
    color: 0x9f7bff,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const scanPlane = new THREE.Mesh(new THREE.PlaneGeometry(SPAN * 0.82, 1.9), scanMat2)
  scanPlane.rotation.y = Math.PI / 2
  scanPlane.position.y = 0.55
  scene.add(scanPlane)

  // 光幕底部的一条亮线：给扫描定「面」的边界
  const scanGeo = new THREE.BufferGeometry()
  scanGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3))
  const scanMat = new THREE.LineBasicMaterial({ color: 0xf2ecff, transparent: true, opacity: 0.9 })
  const scan = new THREE.Line(scanGeo, scanMat)
  scene.add(scan)

  const pointerToField = () => {
    const s = stage?.pointer
    if (!s || !s.inside) {
      pointer.active = false
      return
    }
    ndc.set(s.x, s.y)
    ray.setFromCamera(ndc, camera)
    if (!ray.ray.intersectPlane(plane, hitPoint)) {
      pointer.active = false
      return
    }
    pointer.x = hitPoint.x
    pointer.z = hitPoint.z
    pointer.active = true
  }

  stage.onFrame((dt) => {
    clock += dt
    pointerToField()
    update()

    const phase = ((clock % 4.2) / 4.2) * 2 - 1
    // 只扫过镜头看得见的那一段：整块场 56 宽，屏幕里只露出中间 ~18
    const sx = phase * 9.5
    const pos = scanGeo.getAttribute('position') as THREE.BufferAttribute
    pos.setXYZ(0, sx, heightAt(sx, -half * 0.85) + 0.08, -half * 0.85)
    pos.setXYZ(1, sx, heightAt(sx, half * 0.85) + 0.08, half * 0.85)
    pos.needsUpdate = true
    scanGeo.computeBoundingSphere()
    // 两端淡出，避免光幕突然出现/消失
    const fade = 1 - phase * phase
    scanMat.opacity = 0.1 + 0.9 * fade
    scanMat2.opacity = 0.04 + 0.16 * fade
    scanPlane.position.x = sx

    // 相机极轻地跟着指针偏一点，像整台仪器在脚架上微微转动
    const s = stage?.pointer
    const px = s?.inside ? s.x : 0
    camera.position.x += (px * 2.4 - camera.position.x) * Math.min(1, dt * 1.6)
    camera.lookAt(px * 0.8, 0, 0)
  })

  update()
})

onBeforeUnmount(() => {
  stage?.dispose()
  stage = null
})
</script>

<template>
  <section ref="hostRef" class="hd">
    <div ref="HOST_REF" class="hd__stage" aria-hidden="true">
      <span class="hd__corner hd__corner--tl" />
      <span class="hd__corner hd__corner--tr" />
      <span class="hd__corner hd__corner--bl" />
      <span class="hd__corner hd__corner--br" />
      <span class="hd__ruler" />
    </div>

    <header class="hd__top">
      <span class="hd__brand">LUMINOLCRAFT</span>
      <span class="hd__edition">JAVA EDITION · PURE / SURVIVAL · {{ SERVER_ADDRESS }}</span>
    </header>

    <div class="hd__copy">
      <p class="hd__kicker"><i></i>公益服务器 · 无需正版账号</p>

      <h1 class="hd__title">
        <span class="hd__line">{{ LINE_1 }}</span>
        <span class="hd__line">
          <VariableProximity
            :label="LINE_2"
            :container-ref="hostRef"
            :radius="300"
            falloff="gaussian"
            :smoothing="0.18"
            from-font-variation-settings="'wght' 480"
            to-font-variation-settings="'wght' 820"
            :scale="1.01"
            :lift="0.015"
          />
        </span>
      </h1>

      <p class="hd__lead">
        一张地图，两套玩法。纯净与综合共用一个存档 —— 地表所有方块都在同一个世界里生长。
      </p>
    </div>

    <div class="hd__rail">
      <div v-for="r in READOUTS" :key="r.k" class="hd__readout">
        <span class="hd__readout-k">{{ r.k }}</span>
        <span class="hd__readout-v">
          <CountUp v-if="r.to !== null" :to="r.to" :duration="1.2" />
          <template v-else>{{ r.v }}</template>
        </span>
        <span class="hd__readout-s">{{ r.s }}</span>
      </div>

      <span class="hd__hint">指针压过地形抬一个包 · 扫描线 4.2s 一轮</span>
    </div>
  </section>
</template>

<style scoped>
.hd {
  position: relative;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  padding: 26px 0 34px;
  overflow: hidden;
  background: #08070d;
  color: #ece9f8;
}
@supports (min-height: 100svh) {
  .hd {
    min-height: 100svh;
  }
}

.hd__stage {
  position: absolute;
  inset: 0;
  cursor: crosshair;
}

.hd__corner {
  position: absolute;
  width: 14px;
  height: 14px;
  border: 1px solid rgba(167, 139, 250, 0.4);
  pointer-events: none;
}
.hd__corner--tl {
  top: 16px;
  left: 16px;
  border-right: 0;
  border-bottom: 0;
}
.hd__corner--tr {
  top: 16px;
  right: 16px;
  border-left: 0;
  border-bottom: 0;
}
.hd__corner--bl {
  bottom: 16px;
  left: 16px;
  border-right: 0;
  border-top: 0;
}
.hd__corner--br {
  bottom: 16px;
  right: 16px;
  border-left: 0;
  border-top: 0;
}

/* 左侧刻度：每 10px 一格 */
.hd__ruler {
  position: absolute;
  left: 26px;
  top: 50%;
  width: 8px;
  height: 200px;
  transform: translateY(-50%);
  pointer-events: none;
  background-image: repeating-linear-gradient(
    to bottom,
    rgba(167, 139, 250, 0.38) 0 1px,
    transparent 1px 10px
  );
  mask-image: linear-gradient(to bottom, transparent, #000 16%, #000 84%, transparent);
}

/* 和浅色一致：内容限宽居中，宽屏下不把文字甩到最左边 */
.hd__top {
  position: relative;
  z-index: 2;
  width: min(1360px, 100% - 96px);
  margin: 0 auto;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 24px;
  padding-bottom: 14px;
  border-bottom: 1px solid rgba(167, 139, 250, 0.16);
  font-size: 10px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: #6f6890;
}
.hd__brand {
  font-weight: 600;
  letter-spacing: 0.26em;
  color: #d8d2ee;
}

.hd__copy {
  position: relative;
  z-index: 2;
  width: min(1360px, 100% - 96px);
  margin: 84px auto 0;
  max-width: 900px;
  pointer-events: none;
}

.hd__kicker {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 22px;
  font-size: 10.5px;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: #a78bfa;
}
.hd__kicker i {
  width: 24px;
  height: 1px;
  background: currentColor;
  opacity: 0.7;
}

.hd__title {
  margin: 0;
  font-size: clamp(2.4rem, 5.6vw, 5.1rem);
  font-weight: 480;
  line-height: 1.1;
  letter-spacing: -0.035em;
  color: #f4f1ff;
}
.hd__line {
  display: block;
  padding-right: 0.04em;
}

.hd__lead {
  margin: 22px 0 0;
  max-width: 620px;
  font-size: 14.5px;
  line-height: 1.75;
  color: #8f88ab;
}

/* 底部读数：一条 1px 线 + 四组等宽数字把画面钉住 */
.hd__rail {
  position: relative;
  z-index: 2;
  width: min(1360px, 100% - 96px);
  margin: auto auto 0;
  display: flex;
  align-items: flex-end;
  gap: 48px;
  padding: 18px 0 6px;
  border-top: 1px solid rgba(167, 139, 250, 0.16);
  /* 读数压在一块实色上：网格线穿过去会让数字掉进线里 */
  background: #08070d;
}
.hd__readout {
  display: grid;
  grid-template-columns: auto auto;
  align-items: baseline;
  gap: 2px 10px;
  font-variant-numeric: tabular-nums;
}
.hd__readout-k {
  grid-column: 1 / -1;
  font-size: 9.5px;
  letter-spacing: 0.2em;
  color: #6f6890;
}
.hd__readout-v {
  font-size: 26px;
  font-weight: 500;
  line-height: 1;
  color: #ece9f8;
}
.hd__readout-s {
  font-size: 10px;
  letter-spacing: 0.12em;
  color: #6f6890;
}
.hd__hint {
  margin-left: auto;
  font-size: 10px;
  letter-spacing: 0.14em;
  color: #6f6890;
}

@media (max-width: 1200px) {
  .hd__top,
  .hd__copy,
  .hd__rail {
    width: calc(100% - 80px);
  }
}

@media (max-width: 1100px) {
  .hd {
    padding: 22px 0 28px;
  }
  .hd__copy {
    margin-top: 60px;
  }
  .hd__rail {
    gap: 28px;
  }
}

@media (max-width: 900px) {
  .hd {
    /* 固定导航在窄屏是覆盖在页面上的，顶部要留出它的高度 */
    padding: 78px 0 22px;
  }
  .hd__top,
  .hd__copy,
  .hd__rail {
    width: calc(100% - 40px);
  }
  .hd__copy {
    margin-top: 36px;
  }
  .hd__title {
    font-size: clamp(1.9rem, 8.4vw, 2.5rem);
  }
  .hd__edition,
  .hd__hint,
  .hd__ruler {
    display: none;
  }
  .hd__rail {
    flex-wrap: wrap;
    gap: 18px 26px;
  }
  .hd__readout-v {
    font-size: 20px;
  }
}
</style>
