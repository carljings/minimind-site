import * as THREE from 'three';
import './neural-scene.css';

const MODES = {
  pretrain: {
    id: 'pretrain',
    short: 'Pretrain',
    badge: '08 LAYERS · DENSE GQA',
    layers: 8,
    inputTag: 'INPUT SIGNAL',
    inputMain: '你<span>好</span>',
    inputSub: 'Token 1968 → 768d',
    outputTag: 'NEXT TOKEN',
    outputMain: '预测下一词',
    outputSub: 'Cross-Entropy · V=6400',
    kind: '教学 3D 示意 · 预训练前向传播（非实测权重）',
    stages: [
      { title: '输入映射', label: '01 / TOKEN → VECTOR', detail: '「你好」经词表映射为 768 维向量，进入第 1 层 Transformer。拖动可自由旋转。', spread: 0.72, yaw: -0.58, pitch: 0.18 },
      { title: '八层融合', label: '02 / 8× GQA + SwiGLU', detail: '信号穿过 8 层 RMSNorm + GQA + SwiGLU 残差流。移动鼠标可点亮附近节点。', spread: 1.14, yaw: -0.30, pitch: 0.25 },
      { title: '概率预测', label: '03 / NEXT TOKEN LOGITS', detail: '末层经共享权重 lm_head 投向 6,400 词表，输出下一词概率分布。', spread: 0.84, yaw: 0.46, pitch: -0.14 },
    ],
  },
  sft: {
    id: 'sft',
    short: 'SFT 掩码',
    badge: '08 LAYERS · LOSS MASK',
    layers: 8,
    inputTag: 'USER PROMPT',
    inputMain: 'mask<span>=-100</span>',
    inputSub: '前文仅前向 · 不算 Loss',
    outputTag: 'ASSISTANT',
    outputMain: '只训回答段',
    outputSub: '梯度仅从回答 Token 回传',
    kind: '教学 3D 示意 · SFT 助手区域掩码与反向梯度流',
    stages: [
      { title: '角色封装', label: '01 / CHAT TEMPLATE', detail: '对话被包入 <|im_start|>user / assistant 边界，灰暗层代表被 -100 屏蔽的提示区。', spread: 0.76, yaw: -0.55, pitch: 0.20 },
      { title: '回答聚焦', label: '02 / ASSISTANT MASK=1', detail: '高亮层仅对 assistant 回答段计算交叉熵，保护指令不被死记硬背。', spread: 1.16, yaw: -0.22, pitch: 0.22 },
      { title: '梯度回传', label: '03 / BACKPROP PULSE', detail: '暖色梯度脉冲从输出端沿残差流回传，微调权重（lr ≈ 1e-5）。', spread: 0.90, yaw: 0.42, pitch: -0.10 },
    ],
  },
  rlhf: {
    id: 'rlhf',
    short: 'RLHF · GRPO',
    badge: 'G=6 ROLLOUT · KL TETHER',
    layers: 8,
    inputTag: 'SAME PROMPT',
    inputMain: 'G=<span>6</span> 路',
    inputSub: '同题并行采样 6 份答案',
    outputTag: 'GROUP ADV',
    outputMain: 'Aᵢ = (r−μ)/σ',
    outputSub: '优胜拉升 · KL 环防跑偏',
    kind: '教学 3D 示意 · GRPO / CISPO 组采样与 KL 护栏（无需 Critic）',
    stages: [
      { title: '同题采样', label: '01 / G=6 ROLLOUT', detail: '同一个 Prompt 经策略模型分叉采出 6 条候选轨迹，无需训练 Critic 网络。', spread: 0.66, yaw: -0.46, pitch: 0.22 },
      { title: '组内打分', label: '02 / REWARD NORMALIZE', detail: '青柠光束为高于组均分的正优势路径（A>0）；暗淡回折束为负优势（A<0）。', spread: 1.02, yaw: -0.12, pitch: 0.24 },
      { title: 'KL 护栏更新', label: '03 / CISPO · GSPO', detail: '双环代表参考模型 π_ref 的 KL 约束，防止模型为骗分而遗忘正常语言。', spread: 0.80, yaw: 0.48, pitch: -0.16 },
    ],
  },
  qwen4: {
    id: 'qwen4',
    short: 'Qwen4 3:1',
    badge: '3:1 HYBRID · 256E TOP-8',
    layers: 12,
    inputTag: '1M CONTEXT',
    inputMain: '3<span>:</span>1 混合',
    inputSub: 'Engram 20.5B 表在 L2',
    outputTag: 'MOE + MTP',
    outputMain: '3.8B 激活',
    outputSub: '256 选 8 专家 + 多词预测',
    kind: '教学 3D 示意 · Qwen4-35B-A3B 12 层缩影（3 GatedDeltaNet : 1 QSA）',
    stages: [
      { title: 'Engram 查表', label: '01 / LAYER-2 N-GRAM', detail: '青色外环示意 Layer 2 的 ~20.5B Engram 静态记忆表，O(1) 查表可卸载至内存。', spread: 0.56, yaw: -0.60, pitch: 0.22 },
      { title: '3:1 混合栈', label: '02 / 3×DELTANET + 1×QSA', detail: '每 3 层青色 GatedDeltaNet（定长状态）配 1 层琥珀色 QSA 稀疏检索层，支撑 1M 上下文。', spread: 0.82, yaw: -0.24, pitch: 0.27 },
      { title: '稀疏专家路由', label: '03 / TOP-8 OF 256 + MTP', detail: '光束在 256 路由专家中稀疏跳点（仅激活 ~3.8B），末端 MTP 头原生加速解码。', spread: 0.68, yaw: 0.46, pitch: -0.12 },
    ],
  },
};
const MODE_LIST = [MODES.pretrain, MODES.sft, MODES.rlhf, MODES.qwen4];
const MAX_LAYERS = 12;

const PALETTES = {
  dark: {
    base: ['#55ecff', '#caff62', '#ffad6a'],
    muted: '#2a3d49',
    qsa: '#ffb65c',
    delta: '#39e5d6',
    engram: '#7df3ff',
    good: '#c8ff57',
    bad: '#ff6f61',
  },
  light: {
    base: ['#007a99', '#257d46', '#c2571d'],
    muted: '#94aab3',
    qsa: '#c95c14',
    delta: '#007d8f',
    engram: '#00627a',
    good: '#1c7c42',
    bad: '#c74636',
  },
};

const normalizeTheme = value => (value === 'dark' ? 'dark' : 'light');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, value) => {
  const t = clamp((value - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function neuralSceneMarkup() {
  const m = MODES.pretrain;
  return `<section class="neural-scene" aria-label="交互式模型信号示意" data-mode="pretrain" data-stage="0" data-progress="0" data-running="false" data-demo-running="false" data-expanded="false">
    <div class="neural-scene-top">
      <span class="neural-scene-caption"><i aria-hidden="true"></i>NEURAL ENGINE <span class="neural-caption-sub">/ ${m.badge}</span></span>
      <div class="neural-mode-pills" role="tablist" aria-label="切换架构与训练模式">
        ${MODE_LIST.map((item, i) => `<button type="button" role="tab" data-neural-mode="${item.id}" aria-selected="${i === 0}">${item.short}</button>`).join('')}
      </div>
      <button type="button" class="neural-motion" aria-label="暂停模型动画" aria-pressed="false"><span class="neural-motion-symbol" aria-hidden="true">Ⅱ</span><span class="neural-motion-text">暂停</span></button>
    </div>
    <div class="neural-scene-view" aria-label="拖动旋转模型；触屏可左右拖动">
      <div class="neural-aura" aria-hidden="true"></div>
      <canvas class="neural-canvas" aria-hidden="true"></canvas>
      <div class="neural-token neural-token-input"><span data-in-tag>${m.inputTag}</span><b data-in-main>${m.inputMain}</b><small data-in-sub>${m.inputSub}</small></div>
      <div class="neural-token neural-token-output"><span data-out-tag>${m.outputTag}</span><b data-out-main>${m.outputMain}</b><div class="neural-probabilities" aria-hidden="true"><i></i><i></i><i></i></div><small data-out-sub>${m.outputSub}</small></div>
      <div class="neural-view-tools"><span class="neural-drag-hint">↔ 拖动旋转 · 移动点亮</span><button type="button" class="neural-expand" data-neural-expand aria-pressed="false"><span aria-hidden="true">↗</span> 展开模型</button></div>
      <div class="neural-demo-status"><span class="neural-status-text">等待输入信号</span><span class="neural-progress-text">00%</span></div>
      <div class="neural-progress-track" aria-hidden="true"><i></i></div>
    </div>
    <div class="neural-scene-controls">
      <button type="button" class="neural-run" data-neural-run><span class="neural-run-icon" aria-hidden="true">▶</span><span>运行一次演示</span><small>6s 演示</small></button>
      <div class="neural-stages" role="group" aria-label="选择模型信号阶段">${m.stages.map((stage, index) => `<button type="button" data-neural-stage="${index}" aria-pressed="${index === 0}"><span>0${index + 1}</span><b>${stage.title}</b></button>`).join('')}</div>
      <div class="neural-stage-explanation" aria-live="polite"><span class="neural-stage-label">${m.stages[0].label}</span><p class="neural-stage-detail">${m.stages[0].detail}</p></div>
      <p class="neural-scene-kind">${m.kind}</p>
    </div>
  </section>`;
}

function createWebGL(canvas, initialTheme) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const world = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.z = 15;
  const model = new THREE.Group();
  world.add(model);

  const resources = [];
  const keep = r => { resources.push(r); return r; };

  const textureCanvas = document.createElement('canvas');
  textureCanvas.width = textureCanvas.height = 64;
  const tctx = textureCanvas.getContext('2d');
  const glow = tctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.16, '#ffffff');
  glow.addColorStop(0.35, '#ffffffb0');
  glow.addColorStop(1, '#ffffff00');
  tctx.fillStyle = glow;
  tctx.fillRect(0, 0, 64, 64);
  const texture = keep(new THREE.CanvasTexture(textureCanvas));

  const write = (arr, off, x, y, z) => { arr[off] = x; arr[off + 1] = y; arr[off + 2] = z; };
  function dynamicGeometry(count) {
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
    return g;
  }

  // Pre-allocate for up to 12 layers so switching modes never recreates GPU buffers
  const nodesGeo = dynamicGeometry(MAX_LAYERS * 63);
  const nodePos = nodesGeo.attributes.position.array;
  const nodeCol = nodesGeo.attributes.color.array;
  const nodeMat = keep(new THREE.PointsMaterial({ map: texture, size: 0.25, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const nodes = new THREE.Points(nodesGeo, nodeMat);
  nodes.frustumCulled = false;
  model.add(nodes);

  const layerEdges = [];
  for (let row = 0; row < 7; row += 1) layerEdges.push([-1.65, -1.35 + row * 0.45, 1.65, -1.35 + row * 0.45]);
  for (let col = 0; col < 9; col += 1) layerEdges.push([-1.65 + col * 0.4125, -1.35, -1.65 + col * 0.4125, 1.35]);
  const edgeGeo = dynamicGeometry(MAX_LAYERS * layerEdges.length * 2);
  const edgePos = edgeGeo.attributes.position.array;
  const edgeCol = edgeGeo.attributes.color.array;
  const edgeMat = keep(new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
  const edges = new THREE.LineSegments(edgeGeo, edgeMat);
  edges.frustumCulled = false;
  model.add(edges);

  const panelGeo = keep(new THREE.BoxGeometry(0.085, 2.7, 3.3));
  const panelMat = keep(new THREE.MeshBasicMaterial({ color: '#8cffff', transparent: true, opacity: 0.048, depthWrite: false, blending: THREE.AdditiveBlending }));
  const panels = new THREE.InstancedMesh(panelGeo, panelMat, MAX_LAYERS);
  panels.frustumCulled = false;
  model.add(panels);

  const frameGeo = keep(new THREE.EdgesGeometry(panelGeo));
  const frames = Array.from({ length: MAX_LAYERS }, () => {
    const mat = keep(new THREE.LineBasicMaterial({ color: '#91edff', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
    const f = new THREE.LineSegments(frameGeo, mat);
    model.add(f);
    return f;
  });

  const transform = new THREE.Object3D();
  const count = 180;
  const pGeo = dynamicGeometry(count);
  const tGeo = dynamicGeometry(count * 2);
  const pPos = pGeo.attributes.position.array;
  const pCol = pGeo.attributes.color.array;
  const tPos = tGeo.attributes.position.array;
  const tCol = tGeo.attributes.color.array;
  const pMat = keep(new THREE.PointsMaterial({ map: texture, size: 0.42, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const tMat = keep(new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  const particles = new THREE.Points(pGeo, pMat);
  const trails = new THREE.LineSegments(tGeo, tMat);
  particles.frustumCulled = trails.frustumCulled = false;
  model.add(particles, trails);

  const beamGeo = keep(new THREE.CylinderGeometry(0.022, 0.022, 1, 10));
  const beamMat = keep(new THREE.MeshBasicMaterial({ color: '#b6fff0', transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.rotation.z = Math.PI / 2;
  model.add(beam);

  const ringGeo = keep(new THREE.TorusGeometry(1.06, 0.019, 6, 64));
  const rings = [0, 1, 2].map(index => {
    const mat = keep(new THREE.MeshBasicMaterial({ color: index === 1 ? '#ffad6a' : '#58eaff', transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false }));
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.rotation.y = Math.PI / 2;
    model.add(ring);
    return ring;
  });

  // Engram / KL special outer halo ring
  const haloGeo = keep(new THREE.TorusGeometry(2.15, 0.024, 6, 80));
  const haloMat = keep(new THREE.MeshBasicMaterial({ color: '#55ecff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.rotation.y = Math.PI / 2;
  model.add(halo);

  // 6-branch GRPO rollout fan lines
  const branchSegs = 6 * 12;
  const bGeo = dynamicGeometry(branchSegs * 2);
  const bPos = bGeo.attributes.position.array;
  const bCol = bGeo.attributes.color.array;
  const bMat = keep(new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  const branches = new THREE.LineSegments(bGeo, bMat);
  branches.frustumCulled = false;
  model.add(branches);

  const projected = new THREE.Vector3();
  const color = new THREE.Color();
  const cBase = [new THREE.Color(), new THREE.Color(), new THREE.Color()];
  const cMuted = new THREE.Color();
  const cQsa = new THREE.Color();
  const cDelta = new THREE.Color();
  const cEngram = new THREE.Color();
  const cGood = new THREE.Color();
  const cBad = new THREE.Color();

  let aspect = 1;
  let light = false;

  function setTheme(value) {
    const theme = normalizeTheme(value);
    light = theme === 'light';
    const pal = PALETTES[theme];
    pal.base.forEach((hex, i) => cBase[i].set(hex));
    cMuted.set(pal.muted);
    cQsa.set(pal.qsa);
    cDelta.set(pal.delta);
    cEngram.set(pal.engram);
    cGood.set(pal.good);
    cBad.set(pal.bad);
    const blend = light ? THREE.NormalBlending : THREE.AdditiveBlending;
    for (const mat of [nodeMat, edgeMat, panelMat, pMat, tMat, beamMat, haloMat, bMat, ...frames.map(f => f.material), ...rings.map(r => r.material)]) {
      mat.blending = blend;
      mat.needsUpdate = true;
    }
    nodeMat.opacity = light ? 0.92 : 1;
    edgeMat.opacity = light ? 0.34 : 0.48;
    panelMat.color.set(pal.base[0]);
    panelMat.opacity = light ? 0.04 : 0.048;
    beamMat.color.set(pal.base[1]);
    rings[0].material.color.set(pal.base[0]);
    rings[1].material.color.set(pal.base[2]);
    rings[2].material.color.set(pal.base[1]);
    haloMat.color.set(pal.engram);
  }
  setTheme(initialTheme);

  const rollRewards = [1.4, 0.95, 0.25, -0.15, -0.75, -1.25];

  return {
    setTheme,
    resize(width, height) {
      aspect = width / height;
      renderer.setSize(width, height, false);
      camera.aspect = aspect;
      camera.position.z = aspect < 1 ? 19.6 : 14.8;
      camera.updateProjectionMatrix();
    },
    draw(state) {
      const { time, spread, yaw, pitch, pointerX, pointerY, progress, demo, mode } = state;
      const activeLayers = mode === 'qwen4' ? 12 : 8;
      const half = (activeLayers - 1) / 2;
      const offsetShift = mode === 'rlhf' ? -0.95 : 0;

      model.rotation.set(pitch + pointerY * 0.12, yaw + pointerX * 0.2, -0.13);
      model.scale.setScalar(aspect < 0.85 ? 0.88 : 1);
      model.updateMatrixWorld(true);
      camera.position.x = pointerX * 0.42;
      camera.position.y = -pointerY * 0.34;
      camera.lookAt(0, 0, 0);

      const front = demo ? clamp((progress - 0.1) / 0.68, 0, 1) * activeLayers : (time * 2.1) % activeLayers;

      for (let layer = 0; layer < MAX_LAYERS; layer += 1) {
        const visible = layer < activeLayers;
        if (!visible) {
          transform.position.set(0, 0, -999);
          transform.scale.setScalar(0.0001);
          transform.updateMatrix();
          panels.setMatrixAt(layer, transform.matrix);
          frames[layer].visible = false;
          for (let i = 0; i < 63; i += 1) write(nodePos, (layer * 63 + i) * 3, 0, 0, -999);
          for (let i = 0; i < layerEdges.length; i += 1) {
            const off = (layer * layerEdges.length + i) * 6;
            write(edgePos, off, 0, 0, -999);
            write(edgePos, off + 3, 0, 0, -999);
          }
          continue;
        }
        frames[layer].visible = true;
        const x = (layer - half) * spread + offsetShift;
        const isQsa = mode === 'qwen4' && (layer % 4 === 3);
        const isSftMuted = mode === 'sft' && layer < 3;
        const twist = Math.sin(time * 0.72 + layer * 0.58) * (isQsa ? 0.065 : 0.036);
        const lit = Math.exp(-((layer - front) ** 2) / 1.45);
        const scaleY = isQsa ? 1.07 : (mode === 'qwen4' && layer === 1 ? 1.04 : 1);

        let hue = cBase[layer < 2 ? 0 : layer >= activeLayers - 2 ? 2 : 1];
        if (mode === 'sft') hue = isSftMuted ? cMuted : (layer >= 6 ? cBase[2] : cBase[1]);
        else if (mode === 'qwen4') hue = isQsa ? cQsa : cDelta;
        else if (mode === 'rlhf') hue = layer >= 6 ? cGood : cBase[0];

        transform.position.set(x, 0, 0);
        transform.rotation.set(twist, 0, 0);
        transform.scale.set(isQsa ? 1.45 : 1, scaleY, scaleY);
        transform.updateMatrix();
        panels.setMatrixAt(layer, transform.matrix);
        frames[layer].position.set(x, 0, 0);
        frames[layer].rotation.x = twist;
        frames[layer].scale.set(isQsa ? 1.45 : 1, scaleY, scaleY);
        frames[layer].material.color.copy(hue);
        frames[layer].material.opacity = isSftMuted ? (light ? 0.22 : 0.20) : (isQsa ? 0.78 : (light ? 0.46 : 0.52));

        for (let idx = 0; idx < 63; idx += 1) {
          const y = (Math.floor(idx / 9) - 3) * 0.45 * scaleY;
          const z = (idx % 9 - 4) * 0.4125 * scaleY;
          const py = y * Math.cos(twist) - z * Math.sin(twist);
          const pz = y * Math.sin(twist) + z * Math.cos(twist);
          const off = (layer * 63 + idx) * 3;
          write(nodePos, off, x, py, pz);
          projected.set(x, py, pz).applyMatrix4(model.matrixWorld).project(camera);
          const d = Math.hypot(projected.x - pointerX, projected.y + pointerY);
          const hover = state.hover ? Math.max(0, 1 - d / 0.36) * 1.7 : 0;
          const moeActive = mode === 'qwen4' ? ((idx + layer * 7 + Math.floor(time * 2.5)) % 8 === 0 ? 0.65 : -0.22) : 0;
          const mult = isSftMuted
            ? (light ? 0.55 : 0.24)
            : (light ? clamp(0.92 - lit * 0.18 - hover * 0.08 + moeActive * 0.15, 0.35, 1.15) : clamp(0.55 + lit * 0.95 + hover + moeActive, 0.2, 2.0));
          color.copy(hue).multiplyScalar(mult);
          write(nodeCol, off, color.r, color.g, color.b);
        }

        layerEdges.forEach(([z1, y1, z2, y2], idx) => {
          const off = (layer * layerEdges.length + idx) * 6;
          const sy1 = y1 * scaleY, sz1 = z1 * scaleY, sy2 = y2 * scaleY, sz2 = z2 * scaleY;
          write(edgePos, off, x, sy1 * Math.cos(twist) - sz1 * Math.sin(twist), sy1 * Math.sin(twist) + sz1 * Math.cos(twist));
          write(edgePos, off + 3, x, sy2 * Math.cos(twist) - sz2 * Math.sin(twist), sy2 * Math.sin(twist) + sz2 * Math.cos(twist));
          const em = isSftMuted ? (light ? 0.45 : 0.18) : (light ? 0.95 - lit * 0.2 : 0.46 + lit * 0.75);
          color.copy(hue).multiplyScalar(em);
          write(edgeCol, off, color.r, color.g, color.b);
          write(edgeCol, off + 3, color.r, color.g, color.b);
        });
      }
      panels.instanceMatrix.needsUpdate = true;

      const length = spread * (activeLayers + 0.6);
      const intensity = demo ? 0.12 + smooth(0.06, 0.24, progress) * (1 - smooth(0.92, 1, progress)) : 0.88;
      pMat.opacity = light ? Math.min(intensity, 1) : 1;
      tMat.opacity = light ? Math.min(intensity, 1) * 0.66 : 0.88;

      for (let i = 0; i < count; i += 1) {
        const isBackward = mode === 'sft' && i % 3 === 0;
        const lane = ((i % 25) / 25) * Math.PI * 2;
        const rawPhase = (time * (isBackward ? 0.52 : 0.46) + i * 0.6180339) % 1;
        const phase = isBackward ? 1 - rawPhase * 0.64 : rawPhase;
        const radius = (0.24 + (i % 6) * 0.19) * Math.sin(phase * Math.PI);
        const hop = mode === 'qwen4' ? Math.sin(Math.floor(phase * 12) * 2.7 + i) * 0.55 : 0;
        const x = (phase - 0.5) * length + offsetShift;
        const y = Math.sin(lane + phase * 3.4) * radius + hop * 0.45;
        const z = Math.cos(lane + phase * 3.4) * radius + hop * 0.35;
        const off = i * 3;
        const near = state.hover ? Math.max(0, 1 - Math.abs(phase - (pointerX + 1) / 2) * 4) : 0;
        write(pPos, off, x, y - pointerY * near * 0.22, z + pointerX * near * 0.24);

        let pHue = cBase[phase < 0.28 ? 0 : phase > 0.77 ? 2 : 1];
        if (mode === 'sft') pHue = isBackward ? cBase[2] : (phase < 0.38 ? cMuted : cBase[1]);
        else if (mode === 'qwen4') pHue = (Math.floor(phase * 12) % 4 === 3) ? cQsa : cDelta;
        else if (mode === 'rlhf') pHue = i % 2 === 0 ? cGood : cBase[0];

        color.copy(pHue).multiplyScalar(light ? 0.84 : intensity * 1.55);
        write(pCol, off, color.r, color.g, color.b);
        const dir = isBackward ? 0.42 : -0.42;
        write(tPos, i * 6, x + dir - (i % 3) * (isBackward ? -0.1 : 0.1), y, z);
        write(tPos, i * 6 + 3, x, pPos[off + 1], pPos[off + 2]);
        const tail = light ? 0.85 : 0.04;
        write(tCol, i * 6, color.r * tail, color.g * tail, color.b * tail);
        write(tCol, i * 6 + 3, color.r, color.g, color.b);
      }

      // GRPO 6-branch rollout trajectories
      if (mode === 'rlhf') {
        bMat.opacity = light ? 0.82 : 0.92;
        const startX = (activeLayers - 1 - half) * spread + offsetShift + 0.15;
        let ptr = 0;
        for (let g = 0; g < 6; g += 1) {
          const adv = rollRewards[g];
          const good = adv > 0;
          const angle = (g / 6) * Math.PI * 2 + time * 0.25;
          const reach = good ? 2.6 + adv * 0.7 : 1.7 + adv * 0.25;
          const spreadR = 0.85 + Math.abs(adv) * 0.55;
          const bhue = good ? cGood : cBad;
          for (let s = 0; s < 12; s += 1) {
            const u0 = s / 12, u1 = (s + 1) / 12;
            const bend0 = good ? u0 * reach : Math.sin(u0 * Math.PI * 0.85) * reach;
            const bend1 = good ? u1 * reach : Math.sin(u1 * Math.PI * 0.85) * reach;
            const x0 = startX + bend0, x1 = startX + bend1;
            const r0 = Math.sin(u0 * Math.PI * 0.6) * spreadR;
            const r1 = Math.sin(u1 * Math.PI * 0.6) * spreadR;
            const y0 = Math.sin(angle + u0 * 0.9) * r0, z0 = Math.cos(angle + u0 * 0.9) * r0;
            const y1 = Math.sin(angle + u1 * 0.9) * r1, z1 = Math.cos(angle + u1 * 0.9) * r1;
            write(bPos, ptr, x0, y0, z0);
            write(bPos, ptr + 3, x1, y1, z1);
            const pulse = 0.55 + 0.45 * Math.sin(time * 4 - u0 * 6 + g);
            const bright = (good ? 1.15 : 0.55) * pulse * (light ? 0.88 : 1.3);
            color.copy(bhue).multiplyScalar(bright);
            write(bCol, ptr, color.r, color.g, color.b);
            write(bCol, ptr + 3, color.r, color.g, color.b);
            ptr += 6;
          }
        }
        bGeo.attributes.position.needsUpdate = true;
        bGeo.attributes.color.needsUpdate = true;
      } else {
        bMat.opacity = 0;
      }

      // Special Engram / KL halo ring
      if (mode === 'qwen4') {
        const l2x = (1 - half) * spread + offsetShift;
        halo.position.set(l2x, 0, 0);
        halo.rotation.x = time * 0.6;
        halo.scale.setScalar(1.0 + Math.sin(time * 2.2) * 0.03);
        haloMat.color.copy(cEngram);
        haloMat.opacity = light ? 0.62 : 0.72;
      } else if (mode === 'rlhf') {
        halo.position.set((activeLayers - 1 - half) * spread + offsetShift + 0.55, 0, 0);
        halo.rotation.x = -time * 0.8;
        halo.scale.setScalar(0.86 + Math.sin(time * 2.6) * 0.04);
        haloMat.color.copy(cBase[0]);
        haloMat.opacity = light ? 0.55 : 0.68;
      } else {
        haloMat.opacity = 0;
      }

      for (const g of [nodesGeo, edgeGeo, pGeo, tGeo]) {
        g.attributes.position.needsUpdate = true;
        g.attributes.color.needsUpdate = true;
      }
      beam.position.x = offsetShift;
      beam.scale.y = length;
      beamMat.opacity = (demo ? 0.14 + Math.sin(progress * Math.PI) * 0.72 : 0.40) * (light ? 0.75 : 1);

      rings[0].position.x = -length * 0.52 + offsetShift;
      rings[0].rotation.x = time * 0.7;
      rings[0].scale.setScalar(0.86 + Math.sin(time * 2) * 0.07);
      rings[1].position.x = length * 0.52 + offsetShift;
      rings[1].rotation.x = -time * 0.9;
      rings[1].scale.setScalar(0.86 + Math.sin(time * 2 + 1) * 0.07 + (progress > 0.8 ? 0.2 : 0));
      rings[2].visible = mode === 'rlhf';
      rings[2].position.x = length * 0.52 + offsetShift + 1.6;
      rings[2].rotation.x = time * 0.5;
      rings[2].scale.setScalar(1.32);

      renderer.render(world, camera);
    },
    dispose() {
      resources.forEach(r => r.dispose());
      renderer.dispose();
    },
  };
}

function createCanvasFallback(canvas, initialTheme) {
  const rep = canvas.cloneNode();
  canvas.replaceWith(rep);
  const ctx = rep.getContext('2d');
  let width = 600, height = 420, theme = normalizeTheme(initialTheme);
  function project(x, y, z, s) {
    const yaw = s.yaw + s.pointerX * 0.2;
    const px = x * Math.cos(yaw) + z * Math.sin(yaw);
    const pz = -x * Math.sin(yaw) + z * Math.cos(yaw);
    const py = y * Math.cos(s.pitch) - pz * Math.sin(s.pitch);
    const scale = Math.min(width / 11.6, height / 5.8) * 12 / (12 + pz);
    return [width / 2 + (px * 0.987 + py * 0.16) * scale, height * 0.48 + (py * 0.987 - px * 0.16) * scale];
  }
  return {
    setTheme(v) { theme = normalizeTheme(v); },
    resize(w, h) {
      width = w; height = h;
      const ratio = Math.min(devicePixelRatio || 1, 1.5);
      rep.width = w * ratio; rep.height = h * ratio;
      ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
    },
    draw(s) {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      const pal = PALETTES[theme];
      const n = s.mode === 'qwen4' ? 12 : 8;
      const half = (n - 1) / 2;
      for (let l = n - 1; l >= 0; l -= 1) {
        const x = (l - half) * s.spread;
        const hue = s.mode === 'qwen4' ? (l % 4 === 3 ? pal.qsa : pal.delta)
          : s.mode === 'sft' && l < 3 ? pal.muted
          : pal.base[l < 2 ? 0 : l >= n - 2 ? 2 : 1];
        const corners = [[-1.35, -1.65], [1.35, -1.65], [1.35, 1.65], [-1.35, 1.65]].map(([y, z]) => project(x, y, z, s));
        ctx.beginPath();
        corners.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.closePath();
        ctx.fillStyle = `${hue}10`;
        ctx.fill();
        ctx.strokeStyle = `${hue}cc`;
        ctx.lineWidth = s.mode === 'qwen4' && l % 4 === 3 ? 1.8 : 1.1;
        ctx.stroke();
      }
      for (let i = 0; i < 90; i += 1) {
        const phase = (s.time * 0.46 + i * 0.6180339) % 1;
        const ang = (i / 25) * Math.PI * 2 + phase * 3.5;
        const r = (0.3 + (i % 6) * 0.18) * Math.sin(phase * Math.PI);
        const x = (phase - 0.5) * s.spread * (n + 0.6);
        const p = project(x, Math.sin(ang) * r, Math.cos(ang) * r, s);
        const tail = project(x - 0.42, Math.sin(ang) * r, Math.cos(ang) * r, s);
        ctx.strokeStyle = pal.base[phase < 0.28 ? 0 : phase > 0.77 ? 2 : 1];
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(...tail); ctx.lineTo(...p); ctx.stroke();
      }
    },
    dispose() {},
  };
}

export function mountNeuralScene(container) {
  const scene = container?.matches?.('.neural-scene') ? container : container?.querySelector('.neural-scene');
  const canvas = scene?.querySelector('.neural-canvas');
  if (!canvas) return () => {};
  const theme = normalizeTheme(document.documentElement.dataset.theme);
  const view = scene.querySelector('.neural-scene-view');
  const webgl = createWebGL(canvas, theme);
  const engine = webgl || createCanvasFallback(canvas, theme);
  scene.dataset.renderer = webgl ? 'webgl' : 'canvas';
  scene.dataset.theme = theme;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const motion = scene.querySelector('.neural-motion');
  const run = scene.querySelector('.neural-run');
  const expand = scene.querySelector('.neural-expand');
  const modeButtons = [...scene.querySelectorAll('[data-neural-mode]')];
  const stageButtons = [...scene.querySelectorAll('[data-neural-stage]')];
  const progressText = scene.querySelector('.neural-progress-text');
  const progressTrack = scene.querySelector('.neural-progress-track i');
  const statusText = scene.querySelector('.neural-status-text');

  let disposed = false, visible = true, paused = reducedMotion.matches, expanded = false;
  let frame = 0, lastTime = 0, demo = !paused, progress = 0, stage = 0, mode = 'pretrain';
  let time = 0, spread = 0.72, yaw = -0.58, pitch = 0.18;
  let pointerX = 0, pointerY = 0, targetX = 0, targetY = 0, hover = false;
  let drag = null, dragYaw = 0, dragPitch = 0, statusKey = '', controlKey = '', lastPercentage = -1;

  const activeMode = () => MODES[mode] || MODES.pretrain;

  function applyModeCopy() {
    const m = activeMode();
    scene.dataset.mode = m.id;
    modeButtons.forEach(b => b.setAttribute('aria-selected', String(b.dataset.neuralMode === m.id)));
    scene.querySelector('.neural-caption-sub').textContent = `/ ${m.badge}`;
    scene.querySelector('[data-in-tag]').textContent = m.inputTag;
    scene.querySelector('[data-in-main]').innerHTML = m.inputMain;
    scene.querySelector('[data-in-sub]').textContent = m.inputSub;
    scene.querySelector('[data-out-tag]').textContent = m.outputTag;
    scene.querySelector('[data-out-main]').textContent = m.outputMain;
    scene.querySelector('[data-out-sub]').textContent = m.outputSub;
    scene.querySelector('.neural-scene-kind').textContent = m.kind;
    stageButtons.forEach((btn, i) => {
      const b = btn.querySelector('b');
      if (b) b.textContent = m.stages[i].title;
    });
    setStage(stage);
  }

  function setStage(value) {
    const m = activeMode();
    stage = clamp(value, 0, m.stages.length - 1);
    scene.dataset.stage = String(stage);
    stageButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === stage)));
    scene.querySelector('.neural-stage-label').textContent = m.stages[stage].label;
    scene.querySelector('.neural-stage-detail').textContent = m.stages[stage].detail;
  }

  function updateUI() {
    scene.dataset.running = String(!paused && visible && !document.hidden);
    scene.dataset.demoRunning = String(demo && !paused);
    scene.dataset.progress = progress.toFixed(3);
    scene.dataset.expanded = String(expanded);
    const nextKey = `${paused}/${demo}/${expanded}/${progress >= 0.82}`;
    if (nextKey !== controlKey) {
      controlKey = nextKey;
      scene.classList.toggle('neural-is-paused', paused);
      scene.classList.toggle('neural-is-demo', demo);
      scene.classList.toggle('neural-output-ready', progress >= 0.82);
      motion.setAttribute('aria-pressed', String(paused));
      motion.setAttribute('aria-label', paused ? '播放模型动画' : '暂停模型动画');
      motion.querySelector('.neural-motion-symbol').textContent = paused ? '▷' : 'Ⅱ';
      motion.querySelector('.neural-motion-text').textContent = paused ? '播放' : '暂停';
      expand.setAttribute('aria-pressed', String(expanded));
      expand.innerHTML = `<span aria-hidden="true">${expanded ? '↙' : '↗'}</span> ${expanded ? '收拢模型' : '展开模型'}`;
      run.querySelector('small').textContent = demo ? '点击重播' : '6s 演示';
    }
    const pct = Math.round(progress * 100);
    if (pct !== lastPercentage) {
      lastPercentage = pct;
      progressText.textContent = `${String(pct).padStart(2, '0')}%`;
      progressTrack.style.transform = `scaleX(${progress})`;
    }
    const sk = `${mode}:${demo ? (progress < 0.2 ? 'in' : progress < 0.8 ? 'flow' : 'out') : progress === 1 ? 'done' : 'idle'}`;
    if (sk !== statusKey) {
      statusKey = sk;
      const m = activeMode();
      statusText.textContent = demo
        ? (progress < 0.2 ? `${m.short} · ${m.stages[0].title}` : progress < 0.8 ? `${m.short} · ${m.stages[1].title}` : `${m.short} · ${m.stages[2].title}`)
        : (progress === 1 ? `${m.short} 演示完成 · 可切换模式` : `探索 ${m.short} · 点击运行演示`);
    }
  }

  function render() {
    engine.draw({ time, spread, yaw, pitch, pointerX, pointerY, hover, stage, progress, demo, mode });
    updateUI();
  }

  function draw(snap = false) {
    const m = activeMode();
    const active = m.stages[stage];
    const baseExpand = mode === 'qwen4' ? 0.96 : 1.36;
    const demoSpread = demo
      ? active.spread + smooth(0.08, 0.35, progress) * (mode === 'qwen4' ? 0.24 : 0.42) - smooth(0.8, 1, progress) * 0.12
      : active.spread;
    const f = snap ? 1 : 0.085;
    spread = mix(spread, expanded ? baseExpand : demoSpread, f);
    yaw = mix(yaw, active.yaw + dragYaw, f);
    pitch = mix(pitch, active.pitch + dragPitch, f);
    pointerX = mix(pointerX, targetX, f);
    pointerY = mix(pointerY, targetY, f);
    render();
  }

  function onThemeChange(event) {
    if (disposed) return;
    const nextTheme = normalizeTheme(event.detail?.theme ?? document.documentElement.dataset.theme);
    scene.dataset.theme = nextTheme;
    engine.setTheme(nextTheme);
    render();
  }
  const canRun = () => !disposed && !paused && visible && !document.hidden;
  function animate(ts) {
    frame = 0;
    if (!canRun()) return;
    const dt = lastTime ? Math.min((ts - lastTime) / 1000, 0.05) : 0;
    lastTime = ts;
    time += dt;
    if (demo) {
      progress = clamp(progress + dt / 6, 0, 1);
      const next = progress < 0.2 ? 0 : progress < 0.8 ? 1 : 2;
      if (next !== stage) setStage(next);
      if (progress >= 1) demo = false;
    }
    draw();
    frame = requestAnimationFrame(animate);
  }
  function sync() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0; lastTime = 0;
    draw(paused);
    if (canRun()) frame = requestAnimationFrame(animate);
  }
  function measure() {
    const { width, height } = view.getBoundingClientRect();
    engine.resize(Math.max(1, width), Math.max(1, height));
    draw(true);
  }

  const onRun = () => { paused = false; demo = true; progress = 0; expanded = false; dragYaw = dragPitch = 0; setStage(0); sync(); };
  const onMotion = () => { paused = !paused; sync(); };
  const onExpand = () => { expanded = !expanded; demo = false; sync(); };
  const onStage = e => {
    const btn = e.target.closest('[data-neural-stage]');
    if (!btn) return;
    demo = false; paused = true;
    progress = Number(btn.dataset.neuralStage) / 2;
    setStage(Number(btn.dataset.neuralStage));
    sync();
  };
  const onMode = e => {
    const btn = e.target.closest('[data-neural-mode]');
    if (!btn || !MODES[btn.dataset.neuralMode]) return;
    mode = btn.dataset.neuralMode;
    stage = 0;
    progress = paused ? 0.5 : 0;
    demo = !paused;
    expanded = false;
    dragYaw = dragPitch = 0;
    applyModeCopy();
    sync();
  };
  const onPointerDown = e => {
    if (e.target.closest('button')) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, startYaw: dragYaw, startPitch: dragPitch, active: e.pointerType !== 'touch' };
    if (drag.active) view.setPointerCapture(e.pointerId);
  };
  const onPointerMove = e => {
    const rect = view.getBoundingClientRect();
    hover = e.pointerType !== 'touch';
    targetX = clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    targetY = clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
    if (drag && drag.id === e.pointerId) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.active && Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        drag.active = true; view.setPointerCapture(e.pointerId);
      }
      if (drag.active) {
        dragYaw = clamp(drag.startYaw + dx * 0.009, -1.8, 1.8);
        dragPitch = clamp(drag.startPitch + dy * 0.004, -0.7, 0.7);
        scene.dataset.dragged = 'true';
      }
    }
    if (paused) draw(true);
  };
  const onPointerEnd = e => {
    if (drag?.id === e.pointerId) {
      if (view.hasPointerCapture(e.pointerId)) view.releasePointerCapture(e.pointerId);
      drag = null;
    }
  };
  const onPointerLeave = () => { hover = false; targetX = targetY = 0; if (paused) draw(true); };
  const onPreference = () => { paused = reducedMotion.matches; if (paused) demo = false; sync(); };

  const ro = new ResizeObserver(measure); ro.observe(view);
  const io = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; sync(); }, { threshold: 0.05 }); io.observe(scene);
  const modeBar = scene.querySelector('.neural-mode-pills');
  const stageBar = scene.querySelector('.neural-stages');
  motion.addEventListener('click', onMotion);
  run.addEventListener('click', onRun);
  expand.addEventListener('click', onExpand);
  modeBar.addEventListener('click', onMode);
  stageBar.addEventListener('click', onStage);
  view.addEventListener('pointerdown', onPointerDown);
  view.addEventListener('pointermove', onPointerMove, { passive: true });
  view.addEventListener('pointerup', onPointerEnd);
  view.addEventListener('pointercancel', onPointerEnd);
  view.addEventListener('pointerleave', onPointerLeave);
  document.addEventListener('visibilitychange', sync);
  reducedMotion.addEventListener('change', onPreference);
  window.addEventListener('minimind:themechange', onThemeChange);
  measure();
  sync();

  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    ro.disconnect();
    io.disconnect();
    motion.removeEventListener('click', onMotion);
    run.removeEventListener('click', onRun);
    expand.removeEventListener('click', onExpand);
    modeBar.removeEventListener('click', onMode);
    stageBar.removeEventListener('click', onStage);
    view.removeEventListener('pointerdown', onPointerDown);
    view.removeEventListener('pointermove', onPointerMove);
    view.removeEventListener('pointerup', onPointerEnd);
    view.removeEventListener('pointercancel', onPointerEnd);
    view.removeEventListener('pointerleave', onPointerLeave);
    document.removeEventListener('visibilitychange', sync);
    reducedMotion.removeEventListener('change', onPreference);
    window.removeEventListener('minimind:themechange', onThemeChange);
    engine.dispose();
  };
}
