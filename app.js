/* ═══════════════════════════════════════════════════════════════
   Binaural Sequencer — app.js  v3.0 (Hybrid)
   ═══════════════════════════════════════════════════════════════ */
'use strict';

// ─── STARFIELD ──────────────────────────────────────────────────
(function buildStars() {
  const sf = document.getElementById('starfield');
  for (let i = 0; i < 90; i++) {
    const s = document.createElement('div'); s.className = 'star';
    const sz = Math.random() * 2 + 0.5;
    s.style.cssText = `width:${sz}px;height:${sz}px;top:${Math.random()*100}%;left:${Math.random()*100}%;animation-delay:${Math.random()*3}s;animation-duration:${2+Math.random()*3}s`;
    sf.appendChild(s);
  }
})();

// ─── 1. BUILT-IN PRESETS ────────────────────────────────────────
const BUILTIN_PRESETS = [
  { id:'focus10', name:'Focus 10', color:'#7c5cfc',
    channels:[
      { on:true,  carrier:200, beat:7.0,  vol:55 },
      { on:true,  carrier:200, beat:10.0, vol:45 },
      { on:false, carrier:250, beat:5.0,  vol:40 }
    ], noiseType:'pink', noiseVol:55 },
  { id:'focus12', name:'Focus 12', color:'#5b8af5',
    channels:[
      { on:true,  carrier:180, beat:6.0,  vol:55 },
      { on:true,  carrier:250, beat:5.0,  vol:45 },
      { on:false, carrier:300, beat:4.0,  vol:40 }
    ], noiseType:'pink', noiseVol:50 },
  { id:'focus15', name:'Focus 15', color:'#c084fc',
    channels:[
      { on:true,  carrier:160, beat:4.0,  vol:55 },
      { on:true,  carrier:130, beat:2.0,  vol:45 },
      { on:false, carrier:200, beat:3.0,  vol:40 }
    ], noiseType:'brown', noiseVol:58 },
  { id:'delta',   name:'Δ Sanación', color:'#8b5cf6',
    channels:[
      { on:true,  carrier:136.1, beat:2.0, vol:55 },
      { on:true,  carrier:200,   beat:1.0, vol:45 },
      { on:false, carrier:150,   beat:2.5, vol:40 }
    ], noiseType:'brown', noiseVol:63 },
  { id:'gamma',   name:'Γ Claridad', color:'#f59e0b',
    channels:[
      { on:true,  carrier:250, beat:40.0, vol:50 },
      { on:true,  carrier:300, beat:40.0, vol:40 },
      { on:false, carrier:350, beat:40.0, vol:35 }
    ], noiseType:'pink', noiseVol:40 },
  { id:'schumann', name:'OM / Tierra', color:'#00ffd0',
    channels:[
      { on:true,  carrier:136.1, beat:7.83, vol:55 },
      { on:false, carrier:250,   beat:7.83, vol:40 },
      { on:false, carrier:200,   beat:7.83, vol:40 }
    ], noiseType:'brown', noiseVol:48 }
];

const SESSION_TEMPLATES = [
  { name:'Focus 10 (15 min)',
    duration:900,
    blocks:[
      { type:'preset', presetId:'focus10', start:0,   end:900, fade:5 },
      { type:'noise',  noiseType:'pink',   start:0,   end:900, fade:3, noiseVol:55 }
    ],
    guides:[
      { start:0, end:300, label:'Introducción y Relajación' },
      { start:300, end:900, label:'Estado Focus 10' }
    ]
  },
  { name:'Sesión Completa (45 min)',
    duration:2700,
    blocks:[
      { type:'preset', presetId:'focus10', start:0,    end:600,  fade:5 },
      { type:'preset', presetId:'focus12', start:600,  end:1800, fade:5 },
      { type:'preset', presetId:'focus10', start:1800, end:2600, fade:5 },
      { type:'noise',  noiseType:'pink',   start:0,    end:2700, fade:5, noiseVol:55 },
      { type:'preset', presetId:'delta',   start:2600, end:2700, fade:10 }
    ],
    guides:[
      { start:0, end:600, label:'Fase 1: Inducción (F-10)' },
      { start:600, end:1800, label:'Fase 2: Profundización (F-12)' },
      { start:1800, end:2600, label:'Fase 3: Consolidación (F-10)' },
      { start:2600, end:2700, label:'Retorno Suave' }
    ]
  }
];

// ─── 2. STATE ───────────────────────────────────────────────────
let customPresets = [];  // user-created
let session = { duration:1800, blocks:[], guides:[] };
let carrierLinkMode = 'free';

// Builder synth channel state
const BUILD_CHANNELS = [
  { on:true,  carrier:200, beat:7.0,  vol:55 },
  { on:false, carrier:250, beat:5.0,  vol:45 },
  { on:false, carrier:300, beat:4.0,  vol:40 }
];

let pixPerSec = 2;         // zoom: pixels per second
let currentTime = 0;
let isPlaying = false;
let selectedBlockId = null;
let raf = null;
let lastTs = 0;

// Web Audio
let audioCtx = null, masterGain = null, analyser = null;
const noiseBuffers = {};
const liveNodes = new Map(); // Tracks concurrent live blocks

// ─── 3. AUDIO INIT ──────────────────────────────────────────────
function ensureAudio() {
  if (audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate:48000 });
  masterGain = audioCtx.createGain(); masterGain.gain.value = 0.85;
  analyser   = audioCtx.createAnalyser(); analyser.fftSize = 2048;
  masterGain.connect(analyser); analyser.connect(audioCtx.destination);
  buildNoiseBuffers();
}

function buildNoiseBuffers() {
  const sr = audioCtx.sampleRate, len = sr * 6;

  // Pink
  const pink = audioCtx.createBuffer(2, len, sr);
  for (let c=0;c<2;c++){const d=pink.getChannelData(c);let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;for(let i=0;i<len;i++){const w=Math.random()*2-1;b0=0.99886*b0+w*0.0555179;b1=0.99332*b1+w*0.0750759;b2=0.969*b2+w*0.153852;b3=0.8665*b3+w*0.3104856;b4=0.55*b4+w*0.5329522;b5=-0.7616*b5-w*0.016898;d[i]=(b0+b1+b2+b3+b4+b5+b6+w*0.5362)*0.11;b6=w*0.115926;}}
  noiseBuffers.pink = pink;

  // Brown
  const brown = audioCtx.createBuffer(2, len, sr);
  for (let c=0;c<2;c++){const d=brown.getChannelData(c);let l=0;for(let i=0;i<len;i++){l=(l+(0.02*(Math.random()*2-1)))/1.02;d[i]=l*3.5;}}
  noiseBuffers.brown = brown;

  // White
  const white = audioCtx.createBuffer(2, len, sr);
  for (let c=0;c<2;c++){const d=white.getChannelData(c);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;}
  noiseBuffers.white = white;
}

// ─── 4. PRESET BUILDER UI ───────────────────────────────────────
const BAND_NAMES = {
  delta:  { name:'Delta δ', badge:'badge-delta', range:[0.5, 4]   },
  theta:  { name:'Theta θ', badge:'badge-theta', range:[4,   8]   },
  alpha:  { name:'Alpha α', badge:'badge-alpha', range:[8,   13]  },
  beta:   { name:'Beta β',  badge:'badge-beta',  range:[13,  30]  },
  gamma:  { name:'Gamma γ', badge:'badge-gamma', range:[30, 100]  },
};

function getBand(hz) {
  for (const [k,v] of Object.entries(BAND_NAMES)) if (hz >= v.range[0] && hz <= v.range[1]) return v;
  return null;
}

function applyCarrierLink() {
  if (carrierLinkMode === 'free') return;
  const base = BUILD_CHANNELS[0].carrier;
  if (carrierLinkMode === 'identical') {
    BUILD_CHANNELS[1].carrier = base;
    BUILD_CHANNELS[2].carrier = base;
  } else if (carrierLinkMode === 'harmonic') {
    BUILD_CHANNELS[1].carrier = parseFloat((base * 1.5).toFixed(1)); // 5ta
    BUILD_CHANNELS[2].carrier = parseFloat((base * 2.0).toFixed(1)); // 8va
  }
  
  [1, 2].forEach(i => {
    const el = document.getElementById(`ch-carrier-${i}`);
    if (el) {
      el.value = BUILD_CHANNELS[i].carrier;
      document.getElementById(`ch-carrier-val-${i}`).textContent = BUILD_CHANNELS[i].carrier + ' Hz';
      updateEQ(i, BUILD_CHANNELS[i]);
    }
  });
}

function updateLinkUI() {
  const isLinked = carrierLinkMode !== 'free';
  [1, 2].forEach(i => {
    const el = document.getElementById(`ch-carrier-${i}`);
    if (el) {
      el.disabled = isLinked;
      el.style.opacity = isLinked ? '0.5' : '1';
      el.style.cursor = isLinked ? 'not-allowed' : 'ew-resize';
    }
  });
}

function buildChannelHTML(i, ch) {
  const band = getBand(ch.beat);
  const fL = (ch.carrier - ch.beat/2).toFixed(2);
  const fR = (ch.carrier + ch.beat/2).toFixed(2);
  return `
  <div class="channel-card ${ch.on ? '' : 'off'}" id="ch-card-${i}">
    <div class="channel-header">
      <span class="ch-name">Canal ${['A','B','C'][i]}</span>
      <label class="toggle">
        <input type="checkbox" id="ch-on-${i}" ${ch.on ? 'checked' : ''}/>
        <span class="toggle-slider"></span>
      </label>
    </div>
    <div class="slider-group">
      <div class="slider-header">
        <span class="field-label">Portadora</span>
        <span class="slider-val" id="ch-carrier-val-${i}">${ch.carrier} Hz</span>
      </div>
      <input type="range" id="ch-carrier-${i}" min="80" max="600" step="0.1" value="${ch.carrier}"/>
    </div>
    <div class="slider-group">
      <div class="slider-header">
        <span class="field-label">Beat Binaural</span>
        <span class="slider-val" id="ch-beat-val-${i}">${ch.beat} Hz
          ${band ? `<span class="band-badge ${band.badge}">${band.name}</span>` : ''}
        </span>
      </div>
      <input type="range" id="ch-beat-${i}" min="0.5" max="40" step="0.01" value="${ch.beat}"/>
      <div class="eq-display" id="ch-eq-${i}">L: ${fL} Hz &nbsp;|&nbsp; R: ${fR} Hz</div>
    </div>
    <div class="slider-group">
      <div class="slider-header">
        <span class="field-label">Volumen</span>
        <span class="slider-val" id="ch-vol-val-${i}">${ch.vol}%</span>
      </div>
      <input type="range" id="ch-vol-${i}" min="0" max="100" step="1" value="${ch.vol}"/>
    </div>
  </div>`;
}

function renderBuilderChannels() {
  const container = document.getElementById('channels');
  container.innerHTML = BUILD_CHANNELS.map((ch,i) => buildChannelHTML(i,ch)).join('');

  BUILD_CHANNELS.forEach((ch,i) => {
    // Toggle
    document.getElementById(`ch-on-${i}`).addEventListener('change', function() {
      ch.on = this.checked;
      document.getElementById(`ch-card-${i}`).className = `channel-card ${ch.on ? '' : 'off'}`;
      livePreview();
    });
    // Carrier
    document.getElementById(`ch-carrier-${i}`).addEventListener('input', function() {
      ch.carrier = parseFloat(this.value);
      if (i === 0 && carrierLinkMode !== 'free') {
        applyCarrierLink();
        document.getElementById(`ch-carrier-val-0`).textContent = ch.carrier + ' Hz';
        updateEQ(0, ch);
      } else {
        document.getElementById(`ch-carrier-val-${i}`).textContent = ch.carrier + ' Hz';
        updateEQ(i, ch);
      }
      livePreview();
    });
    // Beat
    document.getElementById(`ch-beat-${i}`).addEventListener('input', function() {
      ch.beat = parseFloat(this.value);
      const band = getBand(ch.beat);
      document.getElementById(`ch-beat-val-${i}`).innerHTML =
        `${ch.beat.toFixed(2)} Hz ${band ? `<span class="band-badge ${band.badge}">${band.name}</span>` : ''}`;
      updateEQ(i, ch);
      livePreview();
    });
    // Vol
    document.getElementById(`ch-vol-${i}`).addEventListener('input', function() {
      ch.vol = parseFloat(this.value);
      document.getElementById(`ch-vol-val-${i}`).textContent = ch.vol + '%';
      livePreview();
    });
  });

  // Noise sliders
  document.getElementById('build-noise-vol').addEventListener('input', function() {
    document.getElementById('build-noise-vol-val').textContent = this.value;
    livePreview();
  });
  document.getElementById('build-noise-type').addEventListener('change', livePreview);

  updateLinkUI();
}

function updateEQ(i, ch) {
  const fL = (ch.carrier - ch.beat/2).toFixed(2);
  const fR = (ch.carrier + ch.beat/2).toFixed(2);
  document.getElementById(`ch-eq-${i}`).innerHTML = `L: ${fL} Hz &nbsp;|&nbsp; R: ${fR} Hz`;
}

// ─── 5. LIVE PREVIEW (sintetiza lo que está en el builder) ────────
let previewNodes = { oscs:[], noiseNode:null, gainNodes:[] };
let isPreviewing = false;

function livePreview() {
  if (!isPreviewing) return;
  stopPreview();
  startPreview();
}

function startPreview() {
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  ensureAudio();
  isPreviewing = true;

  BUILD_CHANNELS.forEach((ch) => {
    if (!ch.on) return;
    const g = audioCtx.createGain(); g.gain.value = (ch.vol/100) * 0.3;
    const pL = audioCtx.createStereoPanner(); pL.pan.value = -1;
    const pR = audioCtx.createStereoPanner(); pR.pan.value = 1;
    const oL = audioCtx.createOscillator(); oL.type='sine'; oL.frequency.value = ch.carrier - ch.beat/2;
    const oR = audioCtx.createOscillator(); oR.type='sine'; oR.frequency.value = ch.carrier + ch.beat/2;
    oL.connect(g).connect(pL).connect(masterGain);
    oR.connect(g).connect(pR).connect(masterGain);
    oL.start(); oR.start();
    previewNodes.oscs.push(oL, oR);
    previewNodes.gainNodes.push(g);
  });

  const nt = document.getElementById('build-noise-type').value;
  const nv = parseFloat(document.getElementById('build-noise-vol').value)/100;
  if (nt !== 'none' && noiseBuffers[nt]) {
    const ng = audioCtx.createGain(); ng.gain.value = nv * 0.65;
    const ns = audioCtx.createBufferSource(); ns.buffer = noiseBuffers[nt]; ns.loop = true;
    ns.connect(ng).connect(masterGain); ns.start();
    previewNodes.noiseNode = ns;
    previewNodes.gainNodes.push(ng);
  }
}

function stopPreview() {
  previewNodes.oscs.forEach(o => { try { o.stop(); } catch(e){} });
  if (previewNodes.noiseNode) { try { previewNodes.noiseNode.stop(); } catch(e){} }
  previewNodes = { oscs:[], noiseNode:null, gainNodes:[] };
}

// ─── 6. SAVE PRESET ─────────────────────────────────────────────
function saveBuilderAsPreset() {
  const name = document.getElementById('new-preset-name').value.trim() || 'Preset';
  const color = document.getElementById('new-preset-color').value;
  const noiseType = document.getElementById('build-noise-type').value;
  const noiseVol  = parseFloat(document.getElementById('build-noise-vol').value);

  const newPreset = {
    id: 'custom_' + Date.now(),
    name, color,
    channels: BUILD_CHANNELS.map(ch => ({ ...ch })),
    noiseType, noiseVol
  };
  customPresets.push(newPreset);
  renderLibrary();
}

// ─── 7. LIBRARY RENDERING ───────────────────────────────────────
function renderLibrary() {
  // Built-ins
  const bEl = document.getElementById('lib-builtins');
  bEl.innerHTML = BUILTIN_PRESETS.map(p => `
    <div class="lib-block" draggable="true"
      data-type="preset" data-id="${p.id}"
      style="border-left:3px solid ${p.color}"
    >
      <span>${p.name}</span>
      <span class="lb-beat">${p.channels[0].beat} Hz</span>
    </div>`).join('');

  // Custom
  const cEl = document.getElementById('lib-custom');
  if (customPresets.length === 0) {
    cEl.innerHTML = '<p class="lib-empty">Aún no has guardado ningún preset.</p>';
  } else {
    cEl.innerHTML = customPresets.map(p => `
      <div class="lib-block" draggable="true"
        data-type="preset" data-id="${p.id}"
        style="border-left:3px solid ${p.color}"
      >
        <span>${p.name}</span>
        <button class="lib-del-btn" data-del="${p.id}" title="Eliminar">✕</button>
      </div>`).join('');
    cEl.querySelectorAll('.lib-del-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        customPresets = customPresets.filter(p => p.id !== btn.dataset.del);
        renderLibrary();
      });
    });
  }

  // Templates
  const tEl = document.getElementById('lib-templates');
  tEl.innerHTML = SESSION_TEMPLATES.map((t,i) => `
    <div class="lib-block tpl-block" data-template="${i}" style="cursor:pointer">
      ${t.name}
    </div>`).join('');
  tEl.querySelectorAll('.lib-block').forEach(el => {
    el.addEventListener('click', () => loadTemplate(parseInt(el.dataset.template)));
  });

  // Re-attach drag events
  attachDragSources();
}

function getPresetDef(id) {
  return BUILTIN_PRESETS.find(p => p.id === id) || customPresets.find(p => p.id === id);
}

// ─── 8. DRAG & DROP ────────────────────────────────────────────
function attachDragSources() {
  document.querySelectorAll('.lib-block[draggable="true"], .lib-grid [draggable="true"]').forEach(el => {
    el.removeEventListener('dragstart', onDragStart);
    el.addEventListener('dragstart', onDragStart);
  });
  // Noise blocks in sidebar
  document.querySelectorAll('.noise-tag').forEach(el => {
    el.removeEventListener('dragstart', onDragStart);
    el.addEventListener('dragstart', onDragStart);
  });
}

function onDragStart(e) {
  e.dataTransfer.setData('type', e.currentTarget.dataset.type);
  e.dataTransfer.setData('id',   e.currentTarget.dataset.id || '');
}

function initDropZones() {
  [document.getElementById('track-preset'), document.getElementById('track-noise')].forEach(track => {
    track.addEventListener('dragover', e => { e.preventDefault(); track.classList.add('drag-over'); });
    track.addEventListener('dragleave', ()=> track.classList.remove('drag-over'));
    track.addEventListener('drop', e => {
      e.preventDefault();
      track.classList.remove('drag-over');
      const bType = e.dataTransfer.getData('type');
      const bId   = e.dataTransfer.getData('id');
      const trackType = track.dataset.track;

      // Only allow preset on preset track, noise on noise track
      if (bType !== trackType) return;

      const rect = track.getBoundingClientRect();
      const scrollX = document.getElementById('timeline-scroll').scrollLeft;
      const dropX = e.clientX - rect.left + scrollX;
      const startT = Math.max(0, dropX / pixPerSec);
      const defDur = 300; // 5 min default

      const newBlock = {
        id: 'blk_' + Date.now(),
        type: bType,
        start: Math.round(startT),
        end:   Math.round(startT) + defDur,
        fade:  5
      };
      if (bType === 'preset') newBlock.presetId = bId;
      if (bType === 'noise')  { newBlock.noiseType = bId; newBlock.noiseVol = 55; }

      // Extend session if needed
      if (newBlock.end > session.duration) session.duration = newBlock.end + 60;

      session.blocks.push(newBlock);
      renderTimeline();
    });
  });
}

// ─── 9. TIMELINE RENDERING ──────────────────────────────────────
function renderTimeline() {
  renderRuler();
  renderBlocks();
  updateTotalDur();
  updatePlayheadPos();
}

function renderRuler() {
  const ruler = document.getElementById('ruler');
  const totalPx = session.duration * pixPerSec;
  ruler.style.width = totalPx + 'px';

  // Set track widths too
  document.getElementById('track-preset').style.width = totalPx + 'px';
  document.getElementById('track-noise').style.width  = totalPx + 'px';
  document.getElementById('track-guide').style.width  = totalPx + 'px';

  ruler.innerHTML = '';
  const minorStep = getMinorStep();
  const majorStep = getMajorStep();
  for (let t = 0; t <= session.duration; t += minorStep) {
    const px = t * pixPerSec;
    const isMajor = t % majorStep === 0;
    const tick = document.createElement('div');
    tick.className = 'tick ' + (isMajor ? 'major' : 'minor');
    tick.style.left = px + 'px';
    ruler.appendChild(tick);
    if (isMajor) {
      const lbl = document.createElement('div');
      lbl.className = 'tick-lbl'; lbl.style.left = px + 'px';
      lbl.textContent = formatMinSec(t);
      ruler.appendChild(lbl);
    }
  }
}

function getMinorStep() {
  if (pixPerSec >= 10) return 10;
  if (pixPerSec >= 4)  return 30;
  return 60;
}
function getMajorStep() {
  if (pixPerSec >= 10) return 60;
  if (pixPerSec >= 4)  return 120;
  return 300;
}

function formatMinSec(s) {
  const m = Math.floor(s/60), sec = s%60;
  return sec === 0 ? `${m}m` : `${m}:${String(sec).padStart(2,'0')}`;
}
function formatMMSS(s) {
  const m = Math.floor(s/60), sec = Math.floor(s%60);
  return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
}

function renderBlocks() {
  const tPreset = document.getElementById('track-preset');
  const tNoise  = document.getElementById('track-noise');
  const tGuide  = document.getElementById('track-guide');
  
  // Remove only existing blocks (not empty-hint)
  tPreset.querySelectorAll('.tl-block').forEach(b=>b.remove());
  tNoise.querySelectorAll('.tl-block').forEach(b=>b.remove());
  tGuide.querySelectorAll('.guide-block').forEach(b=>b.remove());

  // Render guides
  if (session.guides && session.guides.length > 0) {
    tGuide.querySelector('.empty-hint').style.display = 'none';
    session.guides.forEach(g => {
      const px = g.start * pixPerSec;
      const wpx = (g.end - g.start) * pixPerSec;
      const el = document.createElement('div');
      el.className = 'guide-block';
      el.style.left = px + 'px'; el.style.width = wpx + 'px';
      el.textContent = g.label;
      tGuide.appendChild(el);
    });
  } else {
    tGuide.querySelector('.empty-hint').style.display = 'block';
  }

  session.blocks.forEach(b => {
    const px    = b.start * pixPerSec;
    const wpx   = Math.max(30, (b.end - b.start) * pixPerSec);
    const el    = document.createElement('div');
    el.className = 'tl-block' + (selectedBlockId === b.id ? ' selected' : '');
    el.id = 'block-' + b.id;
    el.style.left  = px + 'px';
    el.style.width = wpx + 'px';

    let label = '', color = '#5b8af5';
    if (b.type === 'preset') {
      const pd = getPresetDef(b.presetId);
      label = pd ? pd.name : b.presetId;
      color = pd ? pd.color : '#7c5cfc';
      el.style.background = `linear-gradient(90deg, ${color}cc 0%, rgba(0,0,0,.5) 100%)`;
      el.style.borderColor = color + '55';
    } else {
      label = (b.noiseType || 'noise').toUpperCase();
      el.style.background = 'linear-gradient(90deg, rgba(91,138,245,.7) 0%, rgba(0,0,0,.4) 100%)';
      el.style.borderColor = 'rgba(91,138,245,.4)';
    }
    const dur = b.end - b.start;
    el.innerHTML = `
      <div class="rh rh-l"></div>
      <div class="tl-block-inner">
        <span class="tl-block-name">${label}</span>
        <span class="tl-block-dur">${formatMinSec(dur)}</span>
      </div>
      <div class="rh rh-r"></div>`;

    el.addEventListener('mousedown', (e) => {
      if (e.target.classList.contains('rh')) { startResize(e, b, e.target.classList.contains('rh-l')); return; }
      selectBlock(b.id);
      startDragBlock(e, b);
    });

    if (b.type === 'preset') tPreset.appendChild(el);
    else tNoise.appendChild(el);
  });
}

function updateTotalDur() {
  document.getElementById('total-dur').textContent = formatMinSec(session.duration);
}

// ─── 10. BLOCK SELECTION & INSPECTOR ────────────────────────────
function selectBlock(id) {
  selectedBlockId = id;
  renderBlocks();
  const b = session.blocks.find(x => x.id === id);
  const bar    = document.getElementById('inspector-bar');
  const fields = document.getElementById('insp-fields');
  const lbl    = bar.querySelector('.insp-label');

  if (!b) { fields.style.display='none'; lbl.style.display='block'; return; }
  lbl.style.display = 'none'; fields.style.display = 'flex';

  const volGroup = document.getElementById('insp-vol-group');
  volGroup.style.display = b.type === 'noise' ? 'flex' : 'none';

  document.getElementById('insp-start').value = b.start;
  document.getElementById('insp-end').value   = b.end;
  document.getElementById('insp-fade').value  = b.fade;
  if (b.type === 'noise') document.getElementById('insp-vol').value = b.noiseVol || 55;

  // Load preset config into Builder
  if (b.type === 'preset') {
    const pd = getPresetDef(b.presetId);
    if (pd && pd.channels) {
      pd.channels.forEach((ch, idx) => {
        if (BUILD_CHANNELS[idx]) {
          BUILD_CHANNELS[idx].on = ch.on;
          BUILD_CHANNELS[idx].carrier = ch.carrier;
          BUILD_CHANNELS[idx].beat = ch.beat;
          BUILD_CHANNELS[idx].vol = ch.vol;
        }
      });
      if (pd.noiseType) document.getElementById('build-noise-type').value = pd.noiseType;
      if (pd.noiseVol !== undefined) {
        document.getElementById('build-noise-vol').value = pd.noiseVol;
        document.getElementById('build-noise-vol-val').textContent = pd.noiseVol;
      }
      document.getElementById('new-preset-name').value = pd.name + ' (Edit)';
      document.getElementById('new-preset-color').value = pd.color || '#7c5cfc';
      document.getElementById('carrier-link-mode').value = 'free';
      carrierLinkMode = 'free';
      renderBuilderChannels();
    }
  }

  // Events (re-set)
  ['start','end','fade'].forEach(f => {
    const inp = document.getElementById('insp-' + f);
    inp.oninput = () => { b[f] = parseFloat(inp.value); renderTimeline(); };
  });
  document.getElementById('insp-vol').oninput = function() {
    b.noiseVol = parseFloat(this.value); renderTimeline();
  };
}

// ─── 11. DRAG BLOCK ON TIMELINE ─────────────────────────────────
function startDragBlock(e, block) {
  const scroll = document.getElementById('timeline-scroll');
  const startX = e.clientX + scroll.scrollLeft;
  const origStart = block.start;
  const origDur   = block.end - block.start;

  function onMove(mv) {
    const dx = (mv.clientX + scroll.scrollLeft - startX) / pixPerSec;
    block.start = Math.max(0, Math.round(origStart + dx));
    block.end   = block.start + origDur;
    if (block.end > session.duration) session.duration = block.end + 30;
    renderTimeline();
    selectBlock(block.id);
  }
  function onUp() { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); }
  document.addEventListener('mousemove', onMove);
  document.addEventListener('mouseup', onUp);
}

function startResize(e, block, isLeft) {
  e.stopPropagation();
  const scroll = document.getElementById('timeline-scroll');
  const startX = e.clientX + scroll.scrollLeft;
  const origStart = block.start, origEnd = block.end;

  function onMove(mv) {
    const dx = Math.round((mv.clientX + scroll.scrollLeft - startX) / pixPerSec);
    if (isLeft) {
      block.start = Math.max(0, origStart + dx);
      if (block.start >= block.end - 5) block.start = block.end - 5;
    } else {
      block.end = Math.max(origStart + 5, origEnd + dx);
      if (block.end > session.duration) session.duration = block.end + 30;
    }
    renderTimeline(); selectBlock(block.id);
  }
  function onUp() { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); }
  document.addEventListener('mousemove', onMove);
  document.addEventListener('mouseup', onUp);
}

// ─── 12. PLAYBACK ENGINE ────────────────────────────────────────
function togglePlay() {
  ensureAudio();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  stopPreview(); // stop builder preview if playing
  isPreviewing = false;

  if (isPlaying) { pauseSession(); } else { playSession(); }
}

function playSession() {
  isPlaying = true;
  document.getElementById('btn-play').textContent = '⏸';
  lastTs = performance.now();
  evaluateTimeline(currentTime);
  raf = requestAnimationFrame(tickSession);
}

function pauseSession() {
  isPlaying = false;
  document.getElementById('btn-play').textContent = '▶';
  cancelAnimationFrame(raf);
  stopLiveNodes();
}

function stopSession() {
  pauseSession(); currentTime = 0; updatePlayheadPos();
  document.getElementById('time-display').textContent = '00:00';
  stopLiveNodes();
  updateReadout(null, null);
}

function tickSession() {
  const now = performance.now();
  currentTime += (now - lastTs) / 1000;
  lastTs = now;
  if (currentTime >= session.duration) { currentTime = session.duration; stopSession(); return; }
  evaluateTimeline(currentTime);
  updatePlayheadPos();
  document.getElementById('time-display').textContent = formatMMSS(currentTime);
  raf = requestAnimationFrame(tickSession);
}

function updatePlayheadPos() {
  const ph = document.getElementById('playhead');
  ph.style.left = (currentTime * pixPerSec) + 'px';
}

// ─── 13. TIMELINE EVALUATOR (LIVE AUTO-CROSSFADE) ────────────────
function evaluateTimeline(t) {
  const activeBlocks = session.blocks.filter(b => t >= b.start && t < b.end);

  // 1. Stop blocks no longer active
  for (const [id, nd] of liveNodes.entries()) {
    if (!activeBlocks.find(b => b.id === id)) {
      fadeOutAndStopBlock(nd);
      liveNodes.delete(id);
    }
  }

  // 2. Start new blocks and update volumes continuously (crossfades)
  activeBlocks.forEach(b => {
    let nd = liveNodes.get(b.id);
    if (!nd) {
      nd = startLiveBlock(b);
      if (nd) liveNodes.set(b.id, nd);
    }
    if (nd) updateBlockGain(b, nd, t);
  });

  const ap = activeBlocks.find(b => b.type === 'preset');
  const an = activeBlocks.find(b => b.type === 'noise');
  updateReadout(ap, an);
}

function startLiveBlock(b) {
  if (b.type === 'preset') {
    const pd = getPresetDef(b.presetId); if (!pd) return null;
    const nodes = [];
    pd.channels.forEach(ch => {
      if (!ch.on) return;
      const g  = audioCtx.createGain(); g.gain.value = 0;
      const pL = audioCtx.createStereoPanner(); pL.pan.value = -1;
      const pR = audioCtx.createStereoPanner(); pR.pan.value = 1;
      const oL = audioCtx.createOscillator(); oL.type='sine'; oL.frequency.value = ch.carrier - ch.beat/2;
      const oR = audioCtx.createOscillator(); oR.type='sine'; oR.frequency.value = ch.carrier + ch.beat/2;
      oL.connect(g).connect(pL).connect(masterGain);
      oR.connect(g).connect(pR).connect(masterGain);
      oL.start(); oR.start();
      nodes.push({ oL, oR, g, maxVol: (ch.vol/100)*0.3 });
    });
    return { type: 'preset', nodes };
  } else {
    const buf = noiseBuffers[b.noiseType]; if (!buf) return null;
    const g = audioCtx.createGain(); g.gain.value = 0;
    const src = audioCtx.createBufferSource(); src.buffer = buf; src.loop = true;
    src.connect(g).connect(masterGain); src.start();
    return { type: 'noise', src, g, maxVol: ((b.noiseVol||55)/100)*0.6 };
  }
}

function getFadeMultiplier(b, t) {
  const fade = b.fade || 5;
  if (fade <= 0) return 1.0;
  if (t < b.start + fade) return (t - b.start) / fade;
  if (t > b.end - fade) return Math.max(0, (b.end - t) / fade);
  return 1.0;
}

function updateBlockGain(b, nd, t) {
  const mult = getFadeMultiplier(b, t);
  if (nd.type === 'preset') {
    nd.nodes.forEach(n => n.g.gain.setTargetAtTime(n.maxVol * mult, audioCtx.currentTime, 0.1));
  } else {
    nd.g.gain.setTargetAtTime(nd.maxVol * mult, audioCtx.currentTime, 0.1);
  }
}

function fadeOutAndStopBlock(nd) {
  if (nd.type === 'preset') {
    nd.nodes.forEach(n => n.g.gain.setTargetAtTime(0, audioCtx.currentTime, 0.2));
    setTimeout(() => {
      nd.nodes.forEach(n => { try{n.oL.stop();n.oR.stop();}catch(e){} });
    }, 500);
  } else {
    nd.g.gain.setTargetAtTime(0, audioCtx.currentTime, 0.2);
    setTimeout(() => { try{nd.src.stop();}catch(e){} }, 500);
  }
}

function stopLiveNodes() {
  for (const [id, nd] of liveNodes.entries()) fadeOutAndStopBlock(nd);
  liveNodes.clear();
}

function updateReadout(pb, nb) {
  const pd = pb ? getPresetDef(pb.presetId) : null;
  document.getElementById('ro-estado').textContent = pd ? pd.name : '—';
  document.getElementById('ro-beat').textContent   = pd ? pd.channels[0].beat + ' Hz' : '—';
  document.getElementById('ro-noise').textContent  = nb ? nb.noiseType.toUpperCase() : 'Off';
}

// ─── 14. PLAYHEAD SCRUBBING ─────────────────────────────────────
function initPlayheadScrub() {
  const scroll = document.getElementById('timeline-scroll');
  scroll.addEventListener('mousedown', e => {
    const tgt = e.target;
    // Only when clicking the ruler or empty track area (not blocks)
    if (!tgt.classList.contains('ruler') && !tgt.classList.contains('track') && !tgt.closest('.ruler') && !tgt.classList.contains('empty-hint')) return;
    setPlayheadFromClick(e);
    function onMove(mv) { setPlayheadFromClick(mv); }
    function onUp()     { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); }
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  });
}

function setPlayheadFromClick(e) {
  const scroll = document.getElementById('timeline-scroll');
  const rect = scroll.getBoundingClientRect();
  const x = e.clientX - rect.left + scroll.scrollLeft;
  currentTime = Math.max(0, Math.min(session.duration, x / pixPerSec));
  updatePlayheadPos();
  document.getElementById('time-display').textContent = formatMMSS(currentTime);
  if (!isPlaying) {
    ensureAudio();
    evaluateTimeline(currentTime);
  }
}

// ─── 15. TEMPLATE LOADING ───────────────────────────────────────
function loadTemplate(i) {
  const tpl = JSON.parse(JSON.stringify(SESSION_TEMPLATES[i]));
  session.duration = tpl.duration;
  session.blocks = tpl.blocks.map(b => ({ ...b, id:'blk_'+Date.now()+Math.random() }));
  session.guides = tpl.guides || [];
  currentTime = 0; stopSession();
  renderTimeline(); selectBlock(null);
}

// ─── 16. SPECTROGRAM ────────────────────────────────────────────
function startSpectrogram() {
  const canvas = document.getElementById('spectrogram');
  function draw() {
    requestAnimationFrame(draw);
    const w = canvas.offsetWidth, h = canvas.offsetHeight;
    if (w !== canvas.width) canvas.width = w;
    if (h !== canvas.height) canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0,0,w,h);
    if (!analyser) return;
    const d = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(d);
    const bw = w / d.length * 2.5;
    let x=0;
    for (let i=0;i<d.length;i++) {
      const v=d[i]/255;
      const hue = 230 + (i/d.length)*120;
      ctx.fillStyle = `hsla(${hue},80%,55%,${v*0.9})`;
      ctx.fillRect(x, h-v*h, bw, v*h);
      x+=bw+0.5;
    }
  }
  draw();
}

// ─── 17. WAV EXPORT (OfflineAudioContext) ───────────────────────
async function renderWAV() {
  ensureAudio();
  const btn = document.getElementById('btn-render');
  btn.textContent = '⏳ Renderizando…'; btn.disabled = true;
  try {
    const dur = session.duration, sr = audioCtx.sampleRate;
    const offCtx = new OfflineAudioContext(2, sr*dur, sr);
    const master = offCtx.createGain(); master.gain.value = 0.85; master.connect(offCtx.destination);

    // Generate noise buffers for offline ctx
    const offNoise = {};
    ['pink','brown','white'].forEach(t => {
      if (noiseBuffers[t]) {
        // Transfer buffer data
        const buf = offCtx.createBuffer(2, noiseBuffers[t].length, sr);
        [0,1].forEach(c => buf.getChannelData(c).set(noiseBuffers[t].getChannelData(c)));
        offNoise[t] = buf;
      }
    });

    session.blocks.forEach(b => {
      if (b.type === 'preset') {
        const pd = getPresetDef(b.presetId); if (!pd) return;
        pd.channels.forEach(ch => {
          if (!ch.on) return;
          const g = offCtx.createGain();
          const pL = offCtx.createStereoPanner(); pL.pan.value = -1;
          const pR = offCtx.createStereoPanner(); pR.pan.value = 1;
          const oL = offCtx.createOscillator(); oL.type='sine'; oL.frequency.value = ch.carrier-ch.beat/2;
          const oR = offCtx.createOscillator(); oR.type='sine'; oR.frequency.value = ch.carrier+ch.beat/2;
          oL.connect(g).connect(pL).connect(master);
          oR.connect(g).connect(pR).connect(master);
          const mv = (ch.vol/100)*0.3;
          g.gain.setValueAtTime(0, b.start);
          g.gain.linearRampToValueAtTime(mv, b.start + (b.fade||5));
          g.gain.setValueAtTime(mv, b.end - (b.fade||5));
          g.gain.linearRampToValueAtTime(0, b.end);
          oL.start(b.start); oL.stop(b.end);
          oR.start(b.start); oR.stop(b.end);
        });
      } else {
        const buf = offNoise[b.noiseType]; if (!buf) return;
        const maxV = ((b.noiseVol||55)/100)*0.6;
        const g = offCtx.createGain();
        const src = offCtx.createBufferSource(); src.buffer = buf; src.loop = true;
        src.connect(g).connect(master);
        g.gain.setValueAtTime(0, b.start);
        g.gain.linearRampToValueAtTime(maxV, b.start+(b.fade||5));
        g.gain.setValueAtTime(maxV, b.end-(b.fade||5));
        g.gain.linearRampToValueAtTime(0, b.end);
        src.start(b.start); src.stop(b.end);
      }
    });

    const rendered = await offCtx.startRendering();
    const wav = toWAV(rendered);
    const blob = new Blob([wav], { type:'audio/wav' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `Sesion_Binaural_${new Date().toISOString().slice(0,10)}.wav`;
    a.click(); URL.revokeObjectURL(url);
  } catch(err) { console.error(err); alert('Error: '+err.message); }
  finally { btn.textContent = '⏺ Renderizar WAV'; btn.disabled = false; }
}

function toWAV(buf) {
  const nc=buf.numberOfChannels, sr=buf.sampleRate;
  const interleaved = nc===2
    ? (() => {
        const L=buf.getChannelData(0), R=buf.getChannelData(1);
        const out=new Float32Array(L.length*2);
        for(let i=0;i<L.length;i++){out[i*2]=L[i];out[i*2+1]=R[i];}
        return out;
      })()
    : buf.getChannelData(0);
  const bps=2, blockAlign=nc*bps;
  const ab=new ArrayBuffer(44+interleaved.length*bps);
  const dv=new DataView(ab);
  const ws=(o,s)=>{for(let i=0;i<s.length;i++)dv.setUint8(o+i,s.charCodeAt(i));};
  ws(0,'RIFF'); dv.setUint32(4,36+interleaved.length*bps,true); ws(8,'WAVE');
  ws(12,'fmt '); dv.setUint32(16,16,true); dv.setUint16(20,1,true);
  dv.setUint16(22,nc,true); dv.setUint32(24,sr,true);
  dv.setUint32(28,sr*blockAlign,true); dv.setUint16(32,blockAlign,true);
  dv.setUint16(34,16,true); ws(36,'data');
  dv.setUint32(40,interleaved.length*bps,true);
  let o=44;
  for(let i=0;i<interleaved.length;i++,o+=2){
    const s=Math.max(-1,Math.min(1,interleaved[i]));
    dv.setInt16(o,s<0?s*0x8000:s*0x7FFF,true);
  }
  return ab;
}

// ─── 18. SAVE / LOAD SESSION ────────────────────────────────────
function saveSession() {
  const data = { session, customPresets };
  const url = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(data,null,2));
  const a = document.createElement('a');
  a.href = url; a.download = `Sesion_Binaural_${new Date().toISOString().slice(0,10)}.json`;
  a.click();
}

function loadSessionFromFile(file) {
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result);
      if (data.session) { session = data.session; renderTimeline(); }
      if (data.customPresets) { customPresets = data.customPresets; renderLibrary(); }
      currentTime = 0; stopSession();
      selectBlock(null);
    } catch(err) { alert('Error leyendo el archivo.'); }
  };
  reader.readAsText(file);
}

// ─── 19. INIT ───────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  renderBuilderChannels();
  renderLibrary();
  initDropZones();
  initPlayheadScrub();
  startSpectrogram();
  renderTimeline();

  const clink = document.getElementById('carrier-link-mode');
  if (clink) {
    clink.addEventListener('change', function() {
      carrierLinkMode = this.value;
      if (carrierLinkMode !== 'free') applyCarrierLink();
      updateLinkUI();
      livePreview();
    });
  }

  // Transport
  document.getElementById('btn-play').addEventListener('click', togglePlay);
  document.getElementById('btn-stop').addEventListener('click', stopSession);
  document.getElementById('btn-rewind').addEventListener('click', () => {
    currentTime = 0; updatePlayheadPos();
    document.getElementById('time-display').textContent = '00:00';
    evaluateTimeline(0);
  });

  // Zoom
  document.getElementById('zoom-slider').addEventListener('input', function() {
    pixPerSec = parseFloat(this.value) / 10;
    renderTimeline();
    updatePlayheadPos();
  });

  // Add time
  document.getElementById('btn-add-time').addEventListener('click', () => {
    session.duration += 300; renderTimeline();
  });

  // Builder preview toggle
  document.getElementById('btn-preview-preset').addEventListener('click', () => {
    ensureAudio();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    if (isPreviewing) {
      stopPreview(); isPreviewing = false;
      document.getElementById('btn-preview-preset').textContent = '▶ Preview';
    } else {
      startPreview();
      document.getElementById('btn-preview-preset').textContent = '⏹ Detener';
    }
  });

  // Save preset
  document.getElementById('btn-save-preset').addEventListener('click', () => {
    stopPreview(); isPreviewing = false;
    document.getElementById('btn-preview-preset').textContent = '▶ Preview';
    saveBuilderAsPreset();
  });

  // Session I/O
  document.getElementById('btn-save').addEventListener('click', saveSession);
  document.getElementById('btn-load').addEventListener('click', () => document.getElementById('file-load').click());
  document.getElementById('file-load').addEventListener('change', e => {
    const f = e.target.files[0]; if (f) loadSessionFromFile(f);
  });

  // Render
  document.getElementById('btn-render').addEventListener('click', renderWAV);

  // Delete selected block
  document.getElementById('btn-del-block').addEventListener('click', () => {
    if (!selectedBlockId) return;
    session.blocks = session.blocks.filter(b => b.id !== selectedBlockId);
    selectedBlockId = null; renderTimeline(); selectBlock(null);
  });

  // Inspector fields changes
  ['insp-start','insp-end','insp-fade'].forEach(id => {
    document.getElementById(id).addEventListener('change', () => {
      if (selectedBlockId) selectBlock(selectedBlockId);
    });
  });

  // Freq reference
  document.getElementById('btn-ref').addEventListener('click', () => {
    document.getElementById('freq-ref').classList.toggle('open');
  });

  // Deselect block on background click
  document.getElementById('timeline-scroll').addEventListener('mousedown', (e) => {
    if (!e.target.closest('.tl-block')) { selectedBlockId = null; renderBlocks(); selectBlock(null); }
  });
});
