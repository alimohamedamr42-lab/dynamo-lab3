import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Camera,
  Volume2,
  VolumeX,
  HelpCircle,
  X,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Navigation,
} from 'lucide-react';

// Camera presets for smooth Lerp transitions inside the 3D lab
const CAMERA_PRESETS = {
  overview: {
    id: 'overview',
    label: 'نظرة عامة للمعمل',
    pos: { x: 0, y: 5.5, z: 12.5 },
    target: { x: 0, y: 1.6, z: 0 },
  },
  commutator: {
    id: 'commutator',
    label: 'زوم على الحلقتين والفرش',
    pos: { x: -3.2, y: 2.3, z: 5.8 },
    target: { x: -0.6, y: 1.45, z: 2.0 },
  },
  coil: {
    id: 'coil',
    label: 'زوم على الملف والمجال',
    pos: { x: 4.5, y: 3.4, z: 4.2 },
    target: { x: -0.6, y: 1.6, z: -0.2 },
  },
  galvanometer: {
    id: 'galvanometer',
    label: 'زوم على الجلفانومتر',
    pos: { x: 3.6, y: 2.4, z: 5.2 },
    target: { x: 3.6, y: 1.5, z: 0.4 },
  },
  chalkboard: {
    id: 'chalkboard',
    label: 'زوم على السبورة',
    pos: { x: 0, y: 4.2, z: 2.9 },
    target: { x: 0, y: 4.2, z: -5.55 },
  },
};

// Famous angles aligned with 3rd Secondary Physics curriculum
const FAMOUS_ANGLES = [0, 30, 45, 60, 90, 180, 270, 360];
const SNAP_THRESHOLD_DEG = 4;

// Returns the closest famous angle if within +/- 4 degrees, otherwise null
const getSnappedAngle = (rawDeg) => {
  const normalized = ((rawDeg % 360) + 360) % 360;
  for (const target of FAMOUS_ANGLES) {
    const diff = Math.abs(normalized - target);
    const wrapDiff = Math.abs(360 - diff);
    if (diff <= SNAP_THRESHOLD_DEG || wrapDiff <= SNAP_THRESHOLD_DEG) {
      return target;
    }
  }
  return null;
};

// Normalize any angle in degrees to [0, 360)
const normalizeDeg = (deg) => ((deg % 360) + 360) % 360;

// Convert displayed angle to effective normal angle theta (for sin(theta))
const toEffectiveTheta = (displayDeg, angleRefMode) => {
  if (angleRefMode === 'coil') {
    // alpha increases forward from 0° to 360°:
    // effectiveTheta = (alpha + 90°) % 360 so sin(effectiveTheta) === cos(alpha)
    return normalizeDeg(displayDeg + 90);
  }
  return normalizeDeg(displayDeg);
};

// Convert effective normal angle theta back to displayed angle
const fromEffectiveTheta = (effThetaDeg, angleRefMode) => {
  if (angleRefMode === 'coil') {
    // Ensures alpha advances forward 0° -> 90° -> 180° -> 270° -> 360° -> 0°
    return normalizeDeg(effThetaDeg - 90);
  }
  return normalizeDeg(effThetaDeg);
};

// Returns physical annotation text for famous angles on the chalkboard
const getAngleAnnotation = (displayDeg, angleRefMode) => {
  const rounded = Math.round(normalizeDeg(displayDeg));
  if (angleRefMode === 'coil') {
    // Coil angle mode (alpha): EMF = NBAω cos(α)
    if (rounded === 90 || rounded === 270) {
      return 'الملف عمودي – انعدام EMF (α = 90°)';
    }
    if (rounded === 60 || rounded === 300) {
      return 'نصف القيمة العظمى 0.5 EMF_max';
    }
    if (rounded === 45 || rounded === 315) {
      return 'القيمة الفعالة EMF_eff = 0.707 EMF_max';
    }
    if (rounded === 30 || rounded === 330) {
      return '≈ 0.866 EMF_max';
    }
    if (rounded === 0 || rounded === 360) {
      return 'الملف موازي - نهاية عظمى موجبة +EMF_max';
    }
    if (rounded === 180) {
      return 'الملف موازي - نهاية عظمى سالبة -EMF_max';
    }
    return null;
  }

  // Normal angle mode (theta): EMF = NBAω sin(θ)
  if (rounded === 0 || rounded === 180 || rounded === 360) {
    return 'الملف عمودي – انعدام EMF (θ = 0°)';
  }
  if (rounded === 30) {
    return 'نصف القيمة العظمى 0.5 EMF_max';
  }
  if (rounded === 45) {
    return 'القيمة الفعالة EMF_eff = 0.707 EMF_max';
  }
  if (rounded === 60) {
    return '≈ 0.866 EMF_max';
  }
  if (rounded === 90) {
    return 'الملف موازي - نهاية عظمى موجبة +EMF_max';
  }
  if (rounded === 270) {
    return 'الملف موازي - نهاية عظمى سالبة -EMF_max';
  }
  return null;
};

// Multiple-choice questions aligned with Egyptian 3rd Secondary Physics curriculum
const QUIZ_QUESTIONS = [
  {
    q: 'متى تكون القوة الدافعة الكهربائية المستحثة (EMF) في الدينامو مساوية للنهاية العظمى؟',
    options: [
      'عندما يكون مستوى الملف عمودياً على خطوط الفيض',
      'عندما يكون مستوى الملف موازياً لخطوط الفيض (θ = 90°)',
      'عندما يمر الملف بوضع الصفر',
    ],
    correct: 1,
    hint: 'تذكر أن θ هي الزاوية بين العمودي على مستوى الملف والمجال المغناطيسي.',
    explanation:
      'عندما يكون مستوى الملف موازياً للمجال تكون الزاوية بين العمودي على الملف والمجال 90°، فتصل EMF إلى النهاية العظمى لأن sin(90°) = 1.',
  },
  {
    q: 'ما وظيفة الحلقتين المعدنيتين المنزلقين (S₁ و S₂) في دينامو التيار المتردد؟',
    options: [
      'توحيد اتجاه التيار في الدائرة الخارجية',
      'نقل التيار المتردد من الملف الدوار إلى الفرشتين الخارجيتين',
      'تقليل كثافة الفيض المغناطيسي',
    ],
    correct: 1,
    hint: 'تتصل كل حلقة بطرف ثابت من طرفي الملف وتدور معه.',
    explanation:
      'تنقل الحلقتان المنزلقتان التيار المستحث المتردد من طرفي الملف الدوار إلى الفرشتين الثابتتين (B₁ و B₂) ومنهما إلى الدائرة الخارجية.',
  },
  {
    q: 'ما العلاقة بين القيمة الفعالة للتيار المتردد (I_eff) وقيمته العظمى (I_max)؟',
    options: [
      'I_eff = I_max × 2',
      'I_eff = I_max / √2 ≈ 0.707 I_max',
      'I_eff = I_max / 2',
    ],
    correct: 1,
    hint: 'تحسب القيمة الفعالة بناءً على القدرة الحرارية المكافئة للتيار المستمر.',
    explanation:
      'القيمة الفعالة للتيار المتردد أو EMF تساوي القيمة العظمى مقسومة على √2 (أي 0.707 من القيمة العظمى).',
  },
];

// Helper for rounded rectangles on Canvas 2D contexts
const drawRoundedRect = (ctx, x, y, w, h, r) => {
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
};

// Dynamically load external scripts without duplicating tags
const loadScript = (src) =>
  new Promise((resolve, reject) => {
    try {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        if (existing.getAttribute('data-loaded') === 'true') {
          resolve();
          return;
        }
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', reject, { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => {
        script.setAttribute('data-loaded', 'true');
        resolve();
      };
      script.onerror = reject;
      document.head.appendChild(script);
    } catch (err) {
      reject(err);
    }
  });

// Web Audio synthesizer for gentle electromagnetic hum and UI clicks
class DynamoAudioEngine {
  constructor() {
    this.ctx = null;
    this.osc = null;
    this.gain = null;
    this.isReady = false;
  }

  init() {
    if (this.isReady) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.osc = this.ctx.createOscillator();
      this.gain = this.ctx.createGain();
      this.osc.type = 'sine';
      this.osc.frequency.value = 110;
      this.gain.gain.value = 0;
      this.osc.connect(this.gain);
      this.gain.connect(this.ctx.destination);
      this.osc.start();
      this.isReady = true;
    } catch {
      // Ignore audio initialization failures in restricted environments
    }
  }

  update(enabled, isPlaying, freq, absRatio, emfMax) {
    try {
      if (!enabled || !isPlaying) {
        if (this.gain && this.ctx) {
          this.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
        }
        return;
      }
      if (!this.isReady) {
        this.init();
      }
      if (!this.ctx || !this.osc || !this.gain) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      const targetFreq = 75 + freq * 185;
      const normalizedEmf = Math.min(emfMax / 60, 1);
      const targetGain = Math.min(absRatio * normalizedEmf * 0.065, 0.065);
      this.osc.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.05);
      this.gain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.05);
    } catch {
      // Ignore runtime audio errors
    }
  }

  dispose() {
    try {
      if (this.osc) this.osc.stop();
      if (this.ctx) this.ctx.close();
    } catch {
      // Ignore cleanup errors on unmount
    }
    this.isReady = false;
  }

  playClick(enabled) {
    if (!enabled) return;
    try {
      if (!this.isReady) this.init();
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      const now = this.ctx.currentTime;
      const clickOsc = this.ctx.createOscillator();
      const clickGain = this.ctx.createGain();
      clickOsc.type = 'triangle';
      clickOsc.frequency.setValueAtTime(920, now);
      clickOsc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
      clickGain.gain.setValueAtTime(0.001, now);
      clickGain.gain.linearRampToValueAtTime(0.11, now + 0.006);
      clickGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);
      clickOsc.connect(clickGain);
      clickGain.connect(this.ctx.destination);
      clickOsc.start(now);
      clickOsc.stop(now + 0.06);
    } catch {
      // Ignore click audio failures
    }
  }
}

// Error Boundary to protect the simulation UI from unexpected rendering errors
class SimulationErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'حدث خطأ غير متوقع أثناء تشغيل المحاكاة.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="w-full h-screen flex items-center justify-center bg-slate-950 text-slate-100 p-6"
        >
          <div className="max-w-md w-full bg-slate-900 border border-rose-700/80 rounded-2xl p-6 text-center shadow-2xl">
            <AlertCircle className="w-10 h-10 text-rose-400 mx-auto mb-3" />
            <h2 className="text-lg font-bold text-rose-300 mb-2">
              تعذر تشغيل المحاكاة
            </h2>
            <p className="text-sm text-slate-300 mb-4">{this.state.message}</p>
            <button
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              إعادة المحاولة
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function DynamoSimulationApp() {
  const mountRef = useRef(null);
  const audioRef = useRef(null);

  const [isLoaded, setIsLoaded] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [activePreset, setActivePreset] = useState('overview');

  // Physics & circuit parameters
  const [freq, setFreq] = useState(0.5); // 0.2 to 2.0 Hz
  const [turns, setTurns] = useState(100); // 50 to 300 turns
  const [coilArea, setCoilArea] = useState(0.05); // 0.01 to 0.10 m^2
  const [fieldB, setFieldB] = useState(0.4); // 0.10 to 1.00 Tesla
  const [angleDeg, setAngleDeg] = useState(0); // Displayed angle (0 to 360 deg)
  // 'normal' => زاوية العمودي على الملف (θ) | 'coil' => زاوية الملف (α)
  const [angleRefMode, setAngleRefMode] = useState('normal');

  // Audio & UI overlays
  const [isMuted, setIsMuted] = useState(true);
  // 0: hidden, 1: coil arrows only, 2: coil arrows + Fleming's Right-Hand Rule
  const [coilMode, setCoilMode] = useState(0);
  const [showExtArrows, setShowExtArrows] = useState(false);
  const [showQuiz, setShowQuiz] = useState(false);
  const [answers, setAnswers] = useState({});
  const [isolatedPart, setIsolatedPart] = useState(null); // null | 'magnets' | 'coil' | 'rings' | 'brushes'

  // Shared state ref for Three.js loop
  const stateRef = useRef({
    isPlaying: true,
    freq: 0.5,
    turns: 100,
    coilArea: 0.05,
    fieldB: 0.4,
    angleRefMode: 'normal',
    isMuted: true,
    showCoilArrows: false,
    showFlemingRule: false,
    showExtArrows: false,
    targetCamPos: null,
    targetLookAt: null,
    isTransitioning: false,
    syncThetaToUi: null,
    forceBoardRedraw: null,
    isolatedPart: null,
    enterIsolation: null,
    exitIsolation: null,
  });

  useEffect(() => {
    stateRef.current.showCoilArrows = coilMode >= 1;
    stateRef.current.showFlemingRule = coilMode === 2;
  }, [coilMode]);

  useEffect(() => {
    stateRef.current.showExtArrows = showExtArrows;
  }, [showExtArrows]);

  useEffect(() => {
    stateRef.current.isolatedPart = isolatedPart;
  }, [isolatedPart]);

  useEffect(() => {
    stateRef.current.isPlaying = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    stateRef.current.freq = freq;
    stateRef.current.forceBoardRedraw?.();
  }, [freq]);

  useEffect(() => {
    stateRef.current.turns = turns;
    stateRef.current.forceBoardRedraw?.();
  }, [turns]);

  useEffect(() => {
    stateRef.current.coilArea = coilArea;
    stateRef.current.forceBoardRedraw?.();
  }, [coilArea]);

  useEffect(() => {
    stateRef.current.fieldB = fieldB;
    stateRef.current.forceBoardRedraw?.();
  }, [fieldB]);

  useEffect(() => {
    stateRef.current.angleRefMode = angleRefMode;
    stateRef.current.forceBoardRedraw?.();
  }, [angleRefMode]);

  useEffect(() => {
    stateRef.current.isMuted = isMuted;
  }, [isMuted]);

  const handleExitIsolation = () => {
    setIsolatedPart(null);
    stateRef.current.exitIsolation?.();
    audioRef.current?.playClick(!isMuted);
  };

  const handlePresetClick = (presetKey) => {
    const preset = CAMERA_PRESETS[presetKey];
    if (!preset) return;
    if (isolatedPart) {
      setIsolatedPart(null);
      stateRef.current.exitIsolation?.();
    }
    setActivePreset(presetKey);
    stateRef.current.targetCamPos = { ...preset.pos };
    stateRef.current.targetLookAt = { ...preset.target };
    stateRef.current.isTransitioning = true;
    audioRef.current?.playClick(!isMuted);
  };

  const handleAngleRefModeChange = (nextMode) => {
    if (nextMode === angleRefMode) return;
    const currentEffectiveTheta = toEffectiveTheta(angleDeg, angleRefMode);
    const nextDisplayDeg = Math.round(
      fromEffectiveTheta(currentEffectiveTheta, nextMode)
    );
    setAngleRefMode(nextMode);
    stateRef.current.angleRefMode = nextMode;
    setAngleDeg(nextDisplayDeg);
    stateRef.current.forceBoardRedraw?.();
    audioRef.current?.playClick(!isMuted);
  };

  const handleResetSimulation = () => {
    setIsPlaying(true);
    setFreq(0.5);
    setTurns(100);
    setCoilArea(0.05);
    setFieldB(0.4);
    setAngleRefMode('normal');
    stateRef.current.angleRefMode = 'normal';
    setAngleDeg(0);
    setCoilMode(0);
    setShowExtArrows(false);
    stateRef.current.syncThetaToUi?.(0);
    stateRef.current.forceBoardRedraw?.();
    audioRef.current?.playClick(!isMuted);
    handlePresetClick('overview');
  };

  const applyAngleJump = (targetDisplayDeg) => {
    const clamped = Math.max(0, Math.min(360, Number(targetDisplayDeg)));
    setIsPlaying(false);
    setAngleDeg(clamped);
    const effTheta = toEffectiveTheta(clamped, angleRefMode);
    stateRef.current.syncThetaToUi?.(effTheta);
    stateRef.current.forceBoardRedraw?.();
    audioRef.current?.playClick(!isMuted);
  };

  useEffect(() => {
    let animationFrameId;
    let renderer;
    let scene;
    let camera;
    let controls;
    let removeResizeListener = null;
    let isDisposed = false;

    const audioEngine = new DynamoAudioEngine();
    audioRef.current = audioEngine;

    const initScene = async () => {
      try {
        if (!window.THREE) {
          await loadScript(
            'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'
          );
        }
        if (!window.THREE?.OrbitControls) {
          await loadScript(
            'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js'
          );
        }
        if (isDisposed || !mountRef.current) return;

        const THREE = window.THREE;

        // Scene & Renderer
        scene = new THREE.Scene();
        scene.background = new THREE.Color('#0f172a');
        scene.fog = new THREE.Fog('#0f172a', 18, 42);

        const width = mountRef.current.clientWidth || window.innerWidth;
        const height = mountRef.current.clientHeight || window.innerHeight;

        camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
        camera.position.set(0, 5.5, 12.5);

        renderer = new THREE.WebGLRenderer({
          antialias: true,
          powerPreference: 'high-performance',
        });
        renderer.setSize(width, height);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;

        mountRef.current.innerHTML = '';
        mountRef.current.appendChild(renderer.domElement);

        controls = new THREE.OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.06;
        controls.target.set(0, 1.6, 0);
        controls.minDistance = 2.5;
        controls.maxDistance = 22;
        controls.maxPolarAngle = Math.PI / 2 - 0.05;

        const onControlStart = () => {
          stateRef.current.isTransitioning = false;
        };
        controls.addEventListener('start', onControlStart);

        // Lab Lighting
        scene.add(new THREE.AmbientLight('#cbd5e1', 0.58));
        scene.add(new THREE.HemisphereLight('#f8fafc', '#1e293b', 0.68));

        const spotLight = new THREE.SpotLight('#fff7ed', 2.2);
        spotLight.position.set(4, 14, 8);
        spotLight.angle = Math.PI / 4;
        spotLight.penumbra = 0.45;
        spotLight.castShadow = true;
        spotLight.shadow.mapSize.width = 2048;
        spotLight.shadow.mapSize.height = 2048;
        spotLight.shadow.bias = -0.0005;
        scene.add(spotLight);

        const rimLight = new THREE.DirectionalLight('#38bdf8', 0.55);
        rimLight.position.set(-10, 6, -6);
        scene.add(rimLight);

        // Floor, Wall & Lab Table
        const floor = new THREE.Mesh(
          new THREE.PlaneGeometry(60, 60),
          new THREE.MeshStandardMaterial({
            color: '#1e293b',
            roughness: 0.85,
            metalness: 0.1,
          })
        );
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -2.6;
        floor.receiveShadow = true;
        scene.add(floor);

        const labEnvGroup = new THREE.Group();
        scene.add(labEnvGroup);

        const backWall = new THREE.Mesh(
          new THREE.PlaneGeometry(45, 22),
          new THREE.MeshStandardMaterial({ color: '#273449', roughness: 0.9 })
        );
        backWall.position.set(0, 5.5, -5.8);
        backWall.receiveShadow = true;
        labEnvGroup.add(backWall);

        const tableTop = new THREE.Mesh(
          new THREE.BoxGeometry(13.5, 0.42, 6.8),
          new THREE.MeshStandardMaterial({
            color: '#452c1e',
            roughness: 0.55,
            metalness: 0.08,
          })
        );
        tableTop.position.set(0, -0.21, 0);
        tableTop.receiveShadow = true;
        tableTop.castShadow = true;
        labEnvGroup.add(tableTop);

        const tableTrim = new THREE.Mesh(
          new THREE.BoxGeometry(13.62, 0.14, 6.92),
          new THREE.MeshStandardMaterial({
            color: '#94a3b8',
            roughness: 0.35,
            metalness: 0.85,
          })
        );
        tableTrim.position.set(0, -0.35, 0);
        labEnvGroup.add(tableTrim);

        const legMat = new THREE.MeshStandardMaterial({
          color: '#334155',
          roughness: 0.4,
          metalness: 0.8,
        });
        [
          [-6.2, -1.5, -2.9],
          [6.2, -1.5, -2.9],
          [-6.2, -1.5, 2.9],
          [6.2, -1.5, 2.9],
        ].forEach(([lx, ly, lz]) => {
          const leg = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 2.2, 0.28),
            legMat
          );
          leg.position.set(lx, ly, lz);
          leg.castShadow = true;
          labEnvGroup.add(leg);
        });

        // Live Chalkboard Canvas Texture
        const boardCanvas = document.createElement('canvas');
        boardCanvas.width = 1280;
        boardCanvas.height = 512;
        const bCtx = boardCanvas.getContext('2d');
        const boardTexture = new THREE.CanvasTexture(boardCanvas);

        const boardMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(11.6, 4.6),
          new THREE.MeshStandardMaterial({
            map: boardTexture,
            roughness: 0.88,
            metalness: 0.02,
          })
        );
        boardMesh.position.set(0, 4.2, -5.55);
        labEnvGroup.add(boardMesh);

        const frameMat = new THREE.MeshStandardMaterial({
          color: '#5c3a21',
          roughness: 0.65,
        });
        const topF = new THREE.Mesh(
          new THREE.BoxGeometry(12.0, 0.22, 0.2),
          frameMat
        );
        topF.position.set(0, 6.55, -5.5);
        labEnvGroup.add(topF);

        const botF = topF.clone();
        botF.position.y = 1.85;
        labEnvGroup.add(botF);

        const leftF = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 4.9, 0.2),
          frameMat
        );
        leftF.position.set(-5.9, 4.2, -5.5);
        labEnvGroup.add(leftF);

        const rightF = leftF.clone();
        rightF.position.x = 5.9;
        labEnvGroup.add(rightF);

        let thetaDeg = 0; // Effective normal angle theta (0° to 360°)
        let lastUiSyncTime = 0;
        let boardDirty = true;
        let lastVisualTurns = -1;
        let lastVisualArea = -1;
        let coilFlowPhase = 0;
        let extFlowPhase = 0;
        let lastFrameTime = performance.now();

        // Dynamo Assembly
        const dynamoGroup = new THREE.Group();
        dynamoGroup.position.set(-0.6, 0, 0);
        scene.add(dynamoGroup);

        const baseMesh = new THREE.Mesh(
          new THREE.BoxGeometry(6.8, 0.34, 5.4),
          new THREE.MeshStandardMaterial({
            color: '#6b3e26',
            roughness: 0.38,
            metalness: 0.1,
          })
        );
        baseMesh.position.set(0, 0.17, 0.2);
        baseMesh.castShadow = true;
        baseMesh.receiveShadow = true;
        dynamoGroup.add(baseMesh);

        const screwMat = new THREE.MeshStandardMaterial({
          color: '#e2e8f0',
          roughness: 0.2,
          metalness: 0.95,
        });
        const baseScrews = [];
        [
          [-3.1, 0.35, -2.2],
          [3.1, 0.35, -2.2],
          [-3.1, 0.35, 2.6],
          [3.1, 0.35, 2.6],
        ].forEach(([sx, sy, sz]) => {
          const screw = new THREE.Mesh(
            new THREE.CylinderGeometry(0.1, 0.1, 0.08, 16),
            screwMat
          );
          screw.position.set(sx, sy, sz);
          dynamoGroup.add(screw);
          baseScrews.push(screw);
        });

        const axisY = 1.65;
        const magnetsGroup = new THREE.Group();
        dynamoGroup.add(magnetsGroup);

        const bearingsGroup = new THREE.Group();
        dynamoGroup.add(bearingsGroup);

        // Slim vertical curved arc pole shoes (N & S)
        const POLE_OUTER_RADIUS = 1.66;
        const POLE_INNER_RADIUS = 1.32;
        const POLE_ARC_SPAN = Math.PI * 0.56;

        const createSlimCurvedPoleGeometry = (isLeft) => {
          const startAngle = isLeft
            ? Math.PI - POLE_ARC_SPAN / 2
            : -POLE_ARC_SPAN / 2;
          const endAngle = isLeft
            ? Math.PI + POLE_ARC_SPAN / 2
            : POLE_ARC_SPAN / 2;
          const arcSegments = 32;
          const shape = new THREE.Shape();
          for (let i = 0; i <= arcSegments; i++) {
            const a = startAngle + (i / arcSegments) * (endAngle - startAngle);
            const x = Math.cos(a) * POLE_OUTER_RADIUS;
            const y = Math.sin(a) * POLE_OUTER_RADIUS;
            if (i === 0) shape.moveTo(x, y);
            else shape.lineTo(x, y);
          }
          for (let i = arcSegments; i >= 0; i--) {
            const a = startAngle + (i / arcSegments) * (endAngle - startAngle);
            const x = Math.cos(a) * POLE_INNER_RADIUS;
            const y = Math.sin(a) * POLE_INNER_RADIUS;
            shape.lineTo(x, y);
          }
          shape.closePath();

          const geo = new THREE.ExtrudeGeometry(shape, {
            depth: 1.56,
            bevelEnabled: true,
            bevelThickness: 0.045,
            bevelSize: 0.03,
            bevelSegments: 3,
            curveSegments: 24,
          });
          geo.translate(0, 0, -0.78);
          return geo;
        };

        const createMagnet = (colorHex, standX, labelText, isLeft) => {
          const magGroup = new THREE.Group();
          const poleOffsetX = isLeft ? -0.55 : 0.55;
          magGroup.position.set(standX + poleOffsetX, axisY, -0.05);

          const magMat = new THREE.MeshStandardMaterial({
            color: colorHex,
            roughness: 0.22,
            metalness: 0.72,
            emissive: new THREE.Color(colorHex),
            emissiveIntensity: 0.14,
          });

          const poleGeo = createSlimCurvedPoleGeometry(isLeft);
          const mesh = new THREE.Mesh(poleGeo, magMat);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          magGroup.add(mesh);

          const lCanvas = document.createElement('canvas');
          lCanvas.width = 256;
          lCanvas.height = 256;
          const lCtx = lCanvas.getContext('2d');
          lCtx.clearRect(0, 0, 256, 256);
          lCtx.fillStyle = '#ffffff';
          lCtx.shadowColor = 'rgba(15, 23, 42, 0.7)';
          lCtx.shadowBlur = 12;
          lCtx.font = '900 168px Arial, sans-serif';
          lCtx.textAlign = 'center';
          lCtx.textBaseline = 'middle';
          lCtx.fillText(labelText, 128, 136);

          const lTex = new THREE.CanvasTexture(lCanvas);
          const labelPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(0.92, 0.92),
            new THREE.MeshBasicMaterial({
              map: lTex,
              transparent: true,
              depthWrite: false,
            })
          );
          const outerMidX = (isLeft ? -1 : 1) * (POLE_OUTER_RADIUS + 0.048);
          labelPlane.position.set(outerMidX, 0, 0);
          labelPlane.rotation.y = isLeft ? -Math.PI / 2 : Math.PI / 2;
          magGroup.add(labelPlane);

          const midArcAngle = isLeft ? Math.PI : 0;
          const midRadius = (POLE_OUTER_RADIUS + POLE_INNER_RADIUS) / 2;
          const faceLabelX = Math.cos(midArcAngle) * midRadius;
          const faceLabelY = Math.sin(midArcAngle) * midRadius;
          const faceDepthOffset = 0.845;

          const frontLabelPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(0.62, 0.62),
            new THREE.MeshBasicMaterial({
              map: lTex,
              transparent: true,
              depthWrite: false,
            })
          );
          frontLabelPlane.position.set(faceLabelX, faceLabelY, faceDepthOffset);
          magGroup.add(frontLabelPlane);

          const backLabelPlane = frontLabelPlane.clone();
          backLabelPlane.position.set(faceLabelX, faceLabelY, -faceDepthOffset);
          backLabelPlane.rotation.y = Math.PI;
          magGroup.add(backLabelPlane);

          magnetsGroup.add(magGroup);

          const stand = new THREE.Mesh(
            new THREE.BoxGeometry(0.96, 0.34, 1.38),
            new THREE.MeshStandardMaterial({
              color: '#334155',
              roughness: 0.38,
              metalness: 0.82,
            })
          );
          stand.position.set(standX, 0.48, -0.05);
          stand.castShadow = true;
          stand.receiveShadow = true;
          magnetsGroup.add(stand);

          return magMat;
        };

        const magMatN = createMagnet('#dc2626', -0.82, 'N', true);
        const magMatS = createMagnet('#2563eb', 0.82, 'S', false);

        // Parallel glowing green laser flux lines spanning from N to S
        const fieldGroup = new THREE.Group();
        dynamoGroup.add(fieldGroup);
        const fieldLines = [];
        const zLevels = [-0.52, -0.26, 0, 0.26, 0.52];
        const yLevels = [-0.46, -0.23, 0, 0.23, 0.46];
        zLevels.forEach((fz) => {
          yLevels.forEach((fy) => {
            const isCore = Math.abs(fz) <= 0.26 && Math.abs(fy) <= 0.23;
            const lineMat = new THREE.MeshBasicMaterial({
              color: isCore ? '#4ade80' : '#22c55e',
              transparent: true,
              opacity: 0.65,
            });
            const line = new THREE.Mesh(
              new THREE.CylinderGeometry(0.014, 0.014, 4.35, 8),
              lineMat
            );
            line.rotation.z = Math.PI / 2;
            line.position.set(0, axisY + fy, fz - 0.05);
            fieldGroup.add(line);
            fieldLines.push({ mesh: line, mat: lineMat, isCore });
          });
        });

        const updateMagneticFieldVisuals = (bVal) => {
          const bNorm = Math.max(0, Math.min(1, (bVal - 0.1) / 0.9));
          magMatN.emissiveIntensity = 0.1 + bNorm * 0.48;
          magMatS.emissiveIntensity = 0.1 + bNorm * 0.48;
          fieldLines.forEach(({ mesh, mat, isCore }) => {
            const visibleByB =
              isCore ||
              bNorm >= 0.22 ||
              (bNorm >= 0.12 && mesh.position.y === axisY);
            mesh.visible = visibleByB;
            const thickness = 0.72 + bNorm * 1.25;
            mesh.scale.set(thickness, 1, thickness);
            mat.opacity = Math.min(0.95, (isCore ? 0.52 : 0.34) + bNorm * 0.42);
          });
        };
        updateMagneticFieldVisuals(stateRef.current.fieldB);

        const bearingMat = new THREE.MeshStandardMaterial({
          color: '#475569',
          roughness: 0.35,
          metalness: 0.85,
        });
        const createBearingPedestal = (zPos) => {
          const pedestalGroup = new THREE.Group();
          const baseBlock = new THREE.Mesh(
            new THREE.BoxGeometry(0.46, 0.2, 0.36),
            bearingMat
          );
          baseBlock.position.set(0, 0.44, zPos);
          baseBlock.castShadow = true;
          pedestalGroup.add(baseBlock);

          const pillar = new THREE.Mesh(
            new THREE.BoxGeometry(0.24, axisY - 0.44, 0.2),
            bearingMat
          );
          pillar.position.set(0, (axisY + 0.44) / 2, zPos);
          pillar.castShadow = true;
          pedestalGroup.add(pillar);

          const housing = new THREE.Mesh(
            new THREE.CylinderGeometry(0.22, 0.22, 0.24, 20),
            new THREE.MeshStandardMaterial({
              color: '#94a3b8',
              roughness: 0.22,
              metalness: 0.92,
            })
          );
          housing.rotation.x = Math.PI / 2;
          housing.position.set(0, axisY, zPos);
          pedestalGroup.add(housing);

          bearingsGroup.add(pedestalGroup);
        };
        createBearingPedestal(-1.55);
        createBearingPedestal(1.22);

        const rotorGroup = new THREE.Group();
        rotorGroup.position.set(0, axisY, 0);
        dynamoGroup.add(rotorGroup);

        stateRef.current.syncThetaToUi = (effDeg) => {
          thetaDeg = normalizeDeg(Number(effDeg));
          rotorGroup.rotation.z = (thetaDeg * Math.PI) / 180 + Math.PI / 2;
          boardDirty = true;
        };
        stateRef.current.forceBoardRedraw = () => {
          boardDirty = true;
        };

        const steelMat = new THREE.MeshStandardMaterial({
          color: '#cbd5e1',
          roughness: 0.18,
          metalness: 0.96,
        });
        const shaft = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 3.45, 24),
          steelMat
        );
        shaft.rotation.x = Math.PI / 2;
        shaft.position.z = -0.88;
        rotorGroup.add(shaft);

        const copperMat = new THREE.MeshStandardMaterial({
          color: '#e07a16',
          roughness: 0.18,
          metalness: 0.95,
        });
        const insulMat = new THREE.MeshStandardMaterial({
          color: '#1e293b',
          roughness: 0.65,
          metalness: 0.1,
        });

        const coilBundleGroup = new THREE.Group();
        coilBundleGroup.position.z = -0.05;
        rotorGroup.add(coilBundleGroup);

        const createLabelSprite = (
          text,
          colorHex = '#ffffff',
          bgHex = 'rgba(15, 23, 42, 0.78)',
          scale = 0.42
        ) => {
          const canvas = document.createElement('canvas');
          canvas.width = 160;
          canvas.height = 128;
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, 160, 128);
          drawRoundedRect(ctx, 12, 12, 136, 104, 24);
          ctx.fillStyle = bgHex;
          ctx.fill();
          ctx.lineWidth = 5;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
          ctx.stroke();
          ctx.fillStyle = colorHex;
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 7;
          ctx.lineJoin = 'round';
          ctx.font = '900 62px Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.strokeText(text, 80, 68);
          ctx.fillText(text, 80, 68);

          const tex = new THREE.CanvasTexture(canvas);
          tex.anisotropy = 4;
          const mat = new THREE.SpriteMaterial({
            map: tex,
            transparent: true,
            depthWrite: false,
          });
          const sprite = new THREE.Sprite(mat);
          sprite.scale.set(scale * 1.25, scale, 1);
          return sprite;
        };

        const createCoilCornerDecal = (text, xPos, zPos) => {
          const canvas = document.createElement('canvas');
          canvas.width = 256;
          canvas.height = 256;
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, 256, 256);
          drawRoundedRect(ctx, 18, 18, 220, 220, 44);
          ctx.fillStyle = '#1e293b';
          ctx.fill();
          ctx.lineWidth = 10;
          ctx.strokeStyle = '#f59e0b';
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 14;
          ctx.lineJoin = 'round';
          ctx.font = '900 144px Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.strokeText(text, 128, 136);
          ctx.fillText(text, 128, 136);

          const tex = new THREE.CanvasTexture(canvas);
          tex.anisotropy = 4;
          const cornerGroup = new THREE.Group();
          cornerGroup.position.set(xPos, 0, zPos);

          const topFace = new THREE.Mesh(
            new THREE.PlaneGeometry(0.48, 0.48),
            new THREE.MeshBasicMaterial({
              map: tex,
              transparent: true,
              depthWrite: false,
              side: THREE.DoubleSide,
              polygonOffset: true,
              polygonOffsetFactor: -4,
            })
          );
          topFace.rotation.x = -Math.PI / 2;
          topFace.position.y = 0.28;
          cornerGroup.add(topFace);

          const bottomFace = new THREE.Mesh(
            new THREE.PlaneGeometry(0.48, 0.48),
            new THREE.MeshBasicMaterial({
              map: tex,
              transparent: true,
              depthWrite: false,
              side: THREE.DoubleSide,
              polygonOffset: true,
              polygonOffsetFactor: -4,
            })
          );
          bottomFace.rotation.order = 'XYZ';
          bottomFace.rotation.x = Math.PI / 2;
          bottomFace.rotation.z = Math.PI;
          bottomFace.position.y = -0.28;
          cornerGroup.add(bottomFace);

          coilBundleGroup.add(cornerGroup);
          return cornerGroup;
        };

        const coilCornerDecals = [
          createCoilCornerDecal('A', -0.92, 0.93),
          createCoilCornerDecal('B', -0.92, -0.93),
          createCoilCornerDecal('C', 0.92, -0.93),
          createCoilCornerDecal('D', 0.92, 0.93),
        ];
        coilCornerDecals.forEach((decal) => {
          decal.visible = false;
        });

        const coilStrands = [];
        const baseRadius = 0.032;
        const ringOffsets = [-0.075, -0.045, -0.015, 0.015, 0.045, 0.075];
        ringOffsets.forEach((off, idx) => {
          const strandGroup = new THREE.Group();
          const armL = new THREE.Mesh(
            new THREE.CylinderGeometry(baseRadius, baseRadius, 1.9, 10),
            copperMat
          );
          armL.rotation.x = Math.PI / 2;
          armL.position.set(-0.92, off, 0);
          strandGroup.add(armL);

          const armR = armL.clone();
          armR.position.x = 0.92;
          strandGroup.add(armR);

          const endB = new THREE.Mesh(
            new THREE.CylinderGeometry(baseRadius, baseRadius, 1.85, 10),
            copperMat
          );
          endB.rotation.z = Math.PI / 2;
          endB.position.set(0, off, -0.93);
          strandGroup.add(endB);

          const endF = endB.clone();
          endF.position.z = 0.93;
          strandGroup.add(endF);

          const isExtraLayer = idx >= 4;
          strandGroup.visible = !isExtraLayer;
          coilBundleGroup.add(strandGroup);
          coilStrands.push({ group: strandGroup, baseOff: off, isExtraLayer });
        });

        const updateCoilGeometry = (nVal, areaVal) => {
          if (nVal !== lastVisualTurns) {
            lastVisualTurns = nVal;
            const ratio = Math.max(0, Math.min(1, (nVal - 50) / 250));
            const thicknessScale = 0.72 + ratio * 1.45;
            const spreadScale = 0.65 + ratio * 1.35;
            coilStrands.forEach(({ group, isExtraLayer }, i) => {
              if (isExtraLayer) {
                group.visible = nVal >= 175 || (i === 4 && nVal >= 125);
              } else {
                group.visible = true;
              }
              group.position.y = (ringOffsets[i] || 0) * (spreadScale - 1);
              group.children.forEach((wire) => {
                wire.scale.set(thicknessScale, 1, thicknessScale);
              });
            });
          }
          if (areaVal !== lastVisualArea) {
            lastVisualArea = areaVal;
            const areaRatio = Math.max(0, Math.min(1, (areaVal - 0.01) / 0.09));
            const xyScale = 0.72 + areaRatio * 0.44;
            coilBundleGroup.scale.set(xyScale, xyScale, 1);
          }
        };
        updateCoilGeometry(stateRef.current.turns, stateRef.current.coilArea);

        const crankArm = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, 0.72, 0.1),
          steelMat
        );
        crankArm.position.set(0, 0.32, -2.55);
        rotorGroup.add(crankArm);

        const crankGrip = new THREE.Mesh(
          new THREE.CylinderGeometry(0.09, 0.09, 0.45, 16),
          new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.6 })
        );
        crankGrip.rotation.x = Math.PI / 2;
        crankGrip.position.set(0, 0.62, -2.75);
        rotorGroup.add(crankGrip);

        // Slip Rings (AC only)
        const slipRingsGroup = new THREE.Group();
        const sleeve = new THREE.Mesh(
          new THREE.CylinderGeometry(0.15, 0.15, 0.72, 20),
          insulMat
        );
        sleeve.rotation.x = Math.PI / 2;
        sleeve.position.z = 2.05;
        slipRingsGroup.add(sleeve);

        const ring1 = new THREE.Mesh(
          new THREE.TorusGeometry(0.32, 0.052, 16, 40),
          copperMat
        );
        ring1.position.z = 1.82;
        slipRingsGroup.add(ring1);

        const ring2 = new THREE.Mesh(
          new THREE.TorusGeometry(0.32, 0.052, 16, 40),
          copperMat
        );
        ring2.position.z = 2.28;
        slipRingsGroup.add(ring2);

        const createSlipRingDecal = (text, zPos) => {
          const canvas = document.createElement('canvas');
          canvas.width = 160;
          canvas.height = 160;
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, 160, 160);
          drawRoundedRect(ctx, 16, 16, 128, 128, 32);
          ctx.fillStyle = '#1e293b';
          ctx.fill();
          ctx.lineWidth = 8;
          ctx.strokeStyle = '#fdba74';
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 10;
          ctx.lineJoin = 'round';
          ctx.font = '900 76px Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.strokeText(text, 80, 86);
          ctx.fillText(text, 80, 86);

          const tex = new THREE.CanvasTexture(canvas);
          tex.anisotropy = 4;
          const mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(0.28, 0.28),
            new THREE.MeshStandardMaterial({
              map: tex,
              transparent: true,
              roughness: 0.35,
              metalness: 0.65,
              depthWrite: false,
              polygonOffset: true,
              polygonOffsetFactor: -2,
            })
          );
          mesh.position.set(0.375, 0, zPos);
          mesh.rotation.y = Math.PI / 2;
          return mesh;
        };

        slipRingsGroup.add(createSlipRingDecal('S₁', 1.82));
        slipRingsGroup.add(createSlipRingDecal('S₂', 2.28));

        const leadRedMat = new THREE.MeshStandardMaterial({
          color: '#dc2626',
          emissive: new THREE.Color('#7f1d1d'),
          emissiveIntensity: 0.25,
          roughness: 0.25,
          metalness: 0.35,
        });
        const leadBlueMat = new THREE.MeshStandardMaterial({
          color: '#2563eb',
          emissive: new THREE.Color('#1d4ed8'),
          emissiveIntensity: 0.25,
          roughness: 0.25,
          metalness: 0.35,
        });
        const whiteInsulatorMat = new THREE.MeshStandardMaterial({
          color: '#f8fafc',
          roughness: 0.4,
          metalness: 0.05,
        });
        const solderMat = new THREE.MeshStandardMaterial({
          color: '#e2e8f0',
          roughness: 0.15,
          metalness: 0.98,
        });

        const lead1Curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.92, 0, 0.88),
          new THREE.Vector3(-0.72, -0.02, 1.18),
          new THREE.Vector3(-0.36, -0.06, 1.54),
          new THREE.Vector3(-0.27, -0.1, 1.82),
        ]);
        slipRingsGroup.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(lead1Curve, 28, 0.032, 12, false),
            leadRedMat
          )
        );

        const solderS1 = new THREE.Mesh(
          new THREE.SphereGeometry(0.058, 16, 16),
          solderMat
        );
        solderS1.position.set(-0.27, -0.1, 1.82);
        slipRingsGroup.add(solderS1);

        const lead2Curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.92, 0, 0.88),
          new THREE.Vector3(0.7, 0.02, 1.18),
          new THREE.Vector3(0.24, 0.06, 1.52),
          new THREE.Vector3(0.14, 0.08, 1.82),
          new THREE.Vector3(0.18, 0.1, 2.08),
          new THREE.Vector3(0.27, 0.1, 2.28),
        ]);
        slipRingsGroup.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(lead2Curve, 34, 0.032, 12, false),
            leadBlueMat
          )
        );

        const whiteInsulator = new THREE.Mesh(
          new THREE.CylinderGeometry(0.058, 0.058, 0.24, 16),
          whiteInsulatorMat
        );
        whiteInsulator.rotation.x = Math.PI / 2;
        whiteInsulator.position.set(0.14, 0.08, 1.82);
        slipRingsGroup.add(whiteInsulator);

        const solderS2 = new THREE.Mesh(
          new THREE.SphereGeometry(0.058, 16, 16),
          solderMat
        );
        solderS2.position.set(0.27, 0.1, 2.28);
        slipRingsGroup.add(solderS2);

        const createLaserArrowTexture = (coreHex, glowHex) => {
          const canvas = document.createElement('canvas');
          canvas.width = 160;
          canvas.height = 160;
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, 160, 160);
          const grad = ctx.createRadialGradient(80, 80, 8, 80, 80, 68);
          grad.addColorStop(0, glowHex);
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 160, 160);
          ctx.beginPath();
          ctx.moveTo(80, 22);
          ctx.lineTo(126, 96);
          ctx.lineTo(98, 96);
          ctx.lineTo(98, 136);
          ctx.lineTo(62, 136);
          ctx.lineTo(62, 96);
          ctx.lineTo(34, 96);
          ctx.closePath();
          ctx.fillStyle = coreHex;
          ctx.shadowColor = glowHex;
          ctx.shadowBlur = 18;
          ctx.fill();
          const tex = new THREE.CanvasTexture(canvas);
          tex.needsUpdate = true;
          return tex;
        };

        const coilLaserTex = createLaserArrowTexture(
          '#ffedd5',
          'rgba(249, 115, 22, 0.85)'
        );

        const leadArrowsGroup = new THREE.Group();
        slipRingsGroup.add(leadArrowsGroup);
        const leadArrowCount = 2;
        const leadArrows = [];
        for (let i = 0; i < leadArrowCount; i++) {
          const mat1 = new THREE.SpriteMaterial({
            map: coilLaserTex,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          });
          const s1 = new THREE.Sprite(mat1);
          s1.scale.set(0.22, 0.22, 1);
          leadArrowsGroup.add(s1);
          leadArrows.push({
            sprite: s1,
            mat: mat1,
            curve: lead1Curve,
            leadIdx: 0,
            phase: i / leadArrowCount,
          });

          const mat2 = new THREE.SpriteMaterial({
            map: coilLaserTex,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          });
          const s2 = new THREE.Sprite(mat2);
          s2.scale.set(0.22, 0.22, 1);
          leadArrowsGroup.add(s2);
          leadArrows.push({
            sprite: s2,
            mat: mat2,
            curve: lead2Curve,
            leadIdx: 1,
            phase: i / leadArrowCount,
          });
        }
        rotorGroup.add(slipRingsGroup);

        // Carbon Brushes in Copper Holders
        const createBrush = (side, zPos) => {
          const g = new THREE.Group();
          const carbon = new THREE.Mesh(
            new THREE.BoxGeometry(0.26, 0.15, 0.15),
            new THREE.MeshStandardMaterial({
              color: '#18181b',
              roughness: 0.78,
              metalness: 0.2,
            })
          );
          carbon.position.set(side * 0.44, axisY, zPos);
          g.add(carbon);

          const holder = new THREE.Mesh(
            new THREE.BoxGeometry(0.24, 0.22, 0.22),
            new THREE.MeshStandardMaterial({
              color: '#d97706',
              roughness: 0.24,
              metalness: 0.92,
            })
          );
          holder.position.set(side * 0.66, axisY, zPos);
          g.add(holder);

          const terminalPost = new THREE.Mesh(
            new THREE.CylinderGeometry(0.06, 0.06, 0.18, 12),
            new THREE.MeshStandardMaterial({
              color: '#eab308',
              roughness: 0.25,
              metalness: 0.92,
            })
          );
          terminalPost.position.set(side * 0.82, axisY + 0.08, zPos);
          g.add(terminalPost);

          return g;
        };

        const brushLeft = createBrush(-1, 1.82);
        const brushRight = createBrush(1, 2.28);
        dynamoGroup.add(brushLeft);
        dynamoGroup.add(brushRight);

        const createPolaritySprite = (sign, colorHex) => {
          const canvas = document.createElement('canvas');
          canvas.width = 128;
          canvas.height = 128;
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, 128, 128);
          ctx.beginPath();
          ctx.arc(64, 64, 48, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.fill();
          ctx.lineWidth = 6;
          ctx.strokeStyle = colorHex;
          ctx.stroke();
          ctx.fillStyle = colorHex;
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 6;
          ctx.font = '900 74px Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.strokeText(sign, 64, 68);
          ctx.fillText(sign, 64, 68);

          const tex = new THREE.CanvasTexture(canvas);
          const mat = new THREE.SpriteMaterial({
            map: tex,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          });
          const sprite = new THREE.Sprite(mat);
          sprite.scale.set(0.32, 0.32, 1);
          return sprite;
        };

        const plusSpriteLeft = createPolaritySprite('+', '#4ade80');
        plusSpriteLeft.position.set(-0.56, axisY + 0.34, 1.82);
        dynamoGroup.add(plusSpriteLeft);

        const minusSpriteLeft = createPolaritySprite('-', '#fb7185');
        minusSpriteLeft.position.set(-0.56, axisY + 0.34, 1.82);
        dynamoGroup.add(minusSpriteLeft);

        const labelB1 = createLabelSprite(
          'B₁',
          '#e2e8f0',
          'rgba(15, 23, 42, 0.86)',
          0.27
        );
        labelB1.position.set(-0.92, axisY + 0.34, 1.82);
        dynamoGroup.add(labelB1);

        const plusSpriteRight = createPolaritySprite('+', '#4ade80');
        plusSpriteRight.position.set(0.56, axisY + 0.34, 2.28);
        dynamoGroup.add(plusSpriteRight);

        const minusSpriteRight = createPolaritySprite('-', '#fb7185');
        minusSpriteRight.position.set(0.56, axisY + 0.34, 2.28);
        dynamoGroup.add(minusSpriteRight);

        const labelB2 = createLabelSprite(
          'B₂',
          '#e2e8f0',
          'rgba(15, 23, 42, 0.86)',
          0.27
        );
        labelB2.position.set(0.92, axisY + 0.34, 2.28);
        dynamoGroup.add(labelB2);

        const coilLoopPoints = [
          new THREE.Vector3(-0.92, 0.22, 0.92),
          new THREE.Vector3(-0.92, 0.22, -0.92),
          new THREE.Vector3(0.92, 0.22, -0.92),
          new THREE.Vector3(0.92, 0.22, 0.92),
        ];
        const coilLoopCurve = new THREE.CatmullRomCurve3(
          coilLoopPoints,
          true,
          'catmullrom',
          0.05
        );
        const coilArrowsGroup = new THREE.Group();
        coilBundleGroup.add(coilArrowsGroup);

        // 3D Fleming's Right-Hand Rule Visualizer
        const flemingGroup = new THREE.Group();
        flemingGroup.visible = false;
        flemingGroup.renderOrder = 25;
        scene.add(flemingGroup);

        const flemingPalm = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 20, 20),
          new THREE.MeshStandardMaterial({
            color: '#f1c27d',
            roughness: 0.45,
            metalness: 0.08,
            depthTest: false,
            transparent: true,
            opacity: 0.96,
          })
        );
        flemingPalm.renderOrder = 26;
        flemingGroup.add(flemingPalm);

        const createFlemingAxis = (colorHex, labelText, bgHex) => {
          const axisGroup = new THREE.Group();
          axisGroup.renderOrder = 26;
          const mat = new THREE.MeshStandardMaterial({
            color: colorHex,
            emissive: new THREE.Color(colorHex),
            emissiveIntensity: 0.45,
            roughness: 0.25,
            metalness: 0.3,
            depthTest: false,
            transparent: true,
            opacity: 0.95,
          });
          const shaftMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.038, 0.046, 0.78, 16),
            mat
          );
          shaftMesh.position.y = 0.39;
          shaftMesh.renderOrder = 26;
          axisGroup.add(shaftMesh);

          const tipMesh = new THREE.Mesh(
            new THREE.ConeGeometry(0.095, 0.24, 16),
            mat
          );
          tipMesh.position.y = 0.84;
          tipMesh.renderOrder = 26;
          axisGroup.add(tipMesh);

          const badge = createLabelSprite(labelText, '#ffffff', bgHex, 0.28);
          badge.position.set(0, 1.12, 0);
          badge.material.depthTest = false;
          badge.renderOrder = 27;
          axisGroup.add(badge);

          flemingGroup.add(axisGroup);
          return axisGroup;
        };

        const flemingFieldB = createFlemingAxis(
          '#22c55e',
          'B',
          'rgba(20, 83, 45, 0.92)'
        );
        const flemingMotionV = createFlemingAxis(
          '#38bdf8',
          'v',
          'rgba(12, 74, 110, 0.92)'
        );
        const flemingCurrentI = createFlemingAxis(
          '#f97316',
          'I',
          'rgba(124, 45, 18, 0.92)'
        );

        let flemingReveal = 0;
        const flemingUpAxis = new THREE.Vector3(0, 1, 0);
        const flemingArmPos = new THREE.Vector3();
        const flemingBDir = new THREE.Vector3(1, 0, 0);
        const flemingVDir = new THREE.Vector3();
        const flemingIDir = new THREE.Vector3();
        const flemingQuat = new THREE.Quaternion();

        const coilArrows = [];
        const coilArrowCount = 4;
        const coilArrowLayers = [
          { yOffset: 0.22, sign: 1 },
          { yOffset: -0.22, sign: -1 },
        ];
        coilArrowLayers.forEach((layer, layerIdx) => {
          for (let i = 0; i < coilArrowCount; i++) {
            const mat = new THREE.SpriteMaterial({
              map: coilLaserTex,
              transparent: true,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
            });
            const sprite = new THREE.Sprite(mat);
            sprite.scale.set(0.24, 0.24, 1);
            coilArrowsGroup.add(sprite);
            coilArrows.push({
              sprite,
              mat,
              phase: i / coilArrowCount,
              yOffset: layer.yOffset,
              layerSign: layer.sign,
              layerIdx,
            });
          }
        });

        // Galvanometer
        const galvGroup = new THREE.Group();
        galvGroup.position.set(4.1, 0, 0.4);
        scene.add(galvGroup);

        const galvBody = new THREE.Mesh(
          new THREE.BoxGeometry(1.78, 2.12, 1.02),
          new THREE.MeshStandardMaterial({
            color: '#475569',
            roughness: 0.26,
            metalness: 0.86,
          })
        );
        galvBody.position.y = 1.06;
        galvBody.castShadow = true;
        galvGroup.add(galvBody);

        const bezelMat = new THREE.MeshStandardMaterial({
          color: '#cbd5e1',
          roughness: 0.2,
          metalness: 0.95,
        });
        const bezelTop = new THREE.Mesh(
          new THREE.BoxGeometry(1.56, 0.08, 0.08),
          bezelMat
        );
        bezelTop.position.set(0, 1.98, 0.53);
        galvGroup.add(bezelTop);

        const bezelBot = bezelTop.clone();
        bezelBot.position.y = 0.62;
        galvGroup.add(bezelBot);

        const bezelL = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 1.44, 0.08),
          bezelMat
        );
        bezelL.position.set(-0.74, 1.3, 0.53);
        galvGroup.add(bezelL);

        const bezelR = bezelL.clone();
        bezelR.position.x = 0.74;
        galvGroup.add(bezelR);

        const dialCanvas = document.createElement('canvas');
        dialCanvas.width = 256;
        dialCanvas.height = 256;
        const dCtx = dialCanvas.getContext('2d');
        dCtx.fillStyle = '#f8fafc';
        dCtx.fillRect(0, 0, 256, 256);
        dCtx.strokeStyle = '#0f172a';
        dCtx.lineWidth = 3;
        dCtx.beginPath();
        dCtx.arc(128, 195, 110, Math.PI * 1.15, Math.PI * 1.85);
        dCtx.stroke();
        dCtx.fillStyle = '#0f172a';
        dCtx.font = 'bold 20px Arial';
        dCtx.textAlign = 'center';
        dCtx.fillText('-30', 48, 130);
        dCtx.fillText('0', 128, 95);
        dCtx.fillText('+30', 208, 130);
        dCtx.font = 'bold 26px Arial';
        dCtx.fillText('G', 128, 165);

        const dialPlane = new THREE.Mesh(
          new THREE.PlaneGeometry(1.42, 1.3),
          new THREE.MeshBasicMaterial({
            map: new THREE.CanvasTexture(dialCanvas),
          })
        );
        dialPlane.position.set(0, 1.3, 0.515);
        galvGroup.add(dialPlane);

        const needlePivot = new THREE.Group();
        needlePivot.position.set(0, 0.96, 0.535);
        const needleMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 0.72, 0.02),
          new THREE.MeshBasicMaterial({ color: '#dc2626' })
        );
        needleMesh.position.y = 0.36;
        needlePivot.add(needleMesh);
        galvGroup.add(needlePivot);

        const glassCover = new THREE.Mesh(
          new THREE.PlaneGeometry(1.46, 1.34),
          new THREE.MeshStandardMaterial({
            color: '#e0f2fe',
            transparent: true,
            opacity: 0.16,
            roughness: 0.06,
            metalness: 0.15,
          })
        );
        glassCover.position.set(0, 1.3, 0.56);
        galvGroup.add(glassCover);

        const postRed = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 0.2, 14),
          new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.35 })
        );
        postRed.position.set(-0.42, 0.26, 0.55);
        galvGroup.add(postRed);

        const postBlack = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 0.2, 14),
          new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.35 })
        );
        postBlack.position.set(0.42, 0.26, 0.55);
        galvGroup.add(postBlack);

        // Light Bulb
        const bulbGroup = new THREE.Group();
        bulbGroup.position.set(4.1, 0, 2.1);
        scene.add(bulbGroup);

        const bulbBase = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.32, 0.42, 20),
          new THREE.MeshStandardMaterial({
            color: '#ca8a04',
            roughness: 0.25,
            metalness: 0.9,
          })
        );
        bulbBase.position.y = 0.21;
        bulbGroup.add(bulbBase);

        const bulbGlass = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 24, 24),
          new THREE.MeshStandardMaterial({
            color: '#fef9c3',
            transparent: true,
            opacity: 0.35,
            roughness: 0.1,
            metalness: 0.1,
          })
        );
        bulbGlass.position.y = 0.78;
        bulbGroup.add(bulbGlass);

        const filamentMat = new THREE.MeshBasicMaterial({ color: '#78350f' });
        const filament = new THREE.Mesh(
          new THREE.TorusGeometry(0.14, 0.03, 8, 16),
          filamentMat
        );
        filament.position.y = 0.75;
        bulbGroup.add(filament);

        const bulbLight = new THREE.PointLight('#fde047', 0, 7);
        bulbLight.position.set(0, 0.85, 0);
        bulbGroup.add(bulbLight);

        // Connecting Wires
        const wireMatPink = new THREE.MeshStandardMaterial({
          color: '#dc2626',
          roughness: 0.42,
        });
        const wireMatBlue = new THREE.MeshStandardMaterial({
          color: '#2563eb',
          roughness: 0.48,
        });

        const leftBrushX = -0.6 - 0.82;
        const rightBrushX = -0.6 + 0.82;

        const c1 = new THREE.CatmullRomCurve3([
          new THREE.Vector3(leftBrushX, axisY + 0.15, 1.82),
          new THREE.Vector3(leftBrushX - 0.18, 0.48, 2.95),
          new THREE.Vector3(0.95, 0.36, 2.98),
          new THREE.Vector3(2.95, 0.3, 2.55),
          new THREE.Vector3(3.68, 0.26, 0.95),
        ]);
        const c2 = new THREE.CatmullRomCurve3([
          new THREE.Vector3(rightBrushX, axisY + 0.15, 2.28),
          new THREE.Vector3(rightBrushX + 0.85, 0.62, 1.48),
          new THREE.Vector3(2.45, 0.5, 1.32),
          new THREE.Vector3(4.18, 0.36, 1.3),
          new THREE.Vector3(4.52, 0.26, 0.95),
        ]);
        const cBulbA = new THREE.CatmullRomCurve3([
          new THREE.Vector3(3.68, 0.26, 0.95),
          new THREE.Vector3(3.52, 0.22, 1.55),
          new THREE.Vector3(3.85, 0.22, 2.05),
        ]);
        const cBulbB = new THREE.CatmullRomCurve3([
          new THREE.Vector3(4.52, 0.26, 0.95),
          new THREE.Vector3(4.68, 0.22, 1.55),
          new THREE.Vector3(4.35, 0.22, 2.05),
        ]);

        const wireMesh1 = new THREE.Mesh(
          new THREE.TubeGeometry(c1, 48, 0.036, 8, false),
          wireMatPink
        );
        const wireMesh2 = new THREE.Mesh(
          new THREE.TubeGeometry(c2, 48, 0.036, 8, false),
          wireMatBlue
        );
        const wireMeshBulbA = new THREE.Mesh(
          new THREE.TubeGeometry(cBulbA, 24, 0.032, 8, false),
          wireMatPink
        );
        const wireMeshBulbB = new THREE.Mesh(
          new THREE.TubeGeometry(cBulbB, 24, 0.032, 8, false),
          wireMatBlue
        );
        scene.add(wireMesh1, wireMesh2, wireMeshBulbA, wireMeshBulbB);

        const bootPink = new THREE.Mesh(
          new THREE.CylinderGeometry(0.075, 0.06, 0.22, 12),
          wireMatPink
        );
        bootPink.rotation.x = Math.PI / 2;
        bootPink.position.set(3.68, 0.26, 0.96);
        scene.add(bootPink);

        const bootBlue = new THREE.Mesh(
          new THREE.CylinderGeometry(0.075, 0.06, 0.22, 12),
          wireMatBlue
        );
        bootBlue.rotation.x = Math.PI / 2;
        bootBlue.position.set(4.52, 0.26, 0.96);
        scene.add(bootBlue);

        const extCircuitCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(rightBrushX, axisY + 0.17, 2.28),
          new THREE.Vector3(rightBrushX + 0.85, 0.66, 1.48),
          new THREE.Vector3(2.45, 0.54, 1.32),
          new THREE.Vector3(4.18, 0.4, 1.3),
          new THREE.Vector3(4.52, 0.34, 0.95),
          new THREE.Vector3(4.35, 0.3, 2.05),
          new THREE.Vector3(3.85, 0.3, 2.05),
          new THREE.Vector3(3.68, 0.34, 0.95),
          new THREE.Vector3(2.95, 0.36, 2.55),
          new THREE.Vector3(0.95, 0.42, 2.98),
          new THREE.Vector3(leftBrushX - 0.18, 0.54, 2.95),
          new THREE.Vector3(leftBrushX, axisY + 0.17, 1.82),
        ]);

        const extArrowsGroup = new THREE.Group();
        scene.add(extArrowsGroup);

        // Raycasting isolation tagging
        const tagPart = (obj, partName) => {
          if (!obj) return;
          obj.traverse((child) => {
            child.userData.inspectPart = partName;
          });
        };
        tagPart(magnetsGroup, 'magnets');
        tagPart(coilBundleGroup, 'coil');
        tagPart(slipRingsGroup, 'rings');
        tagPart(brushLeft, 'brushes');
        tagPart(brushRight, 'brushes');

        const applyIsolationVisibility = (part) => {
          const isolating = Boolean(part);
          floor.visible = !isolating;
          labEnvGroup.visible = !isolating;
          baseMesh.visible = !isolating;
          baseScrews.forEach((s) => {
            s.visible = !isolating;
          });
          bearingsGroup.visible = !isolating;
          galvGroup.visible = !isolating;
          bulbGroup.visible = !isolating;
          wireMesh1.visible = !isolating;
          wireMesh2.visible = !isolating;
          wireMeshBulbA.visible = !isolating;
          wireMeshBulbB.visible = !isolating;
          bootPink.visible = !isolating;
          bootBlue.visible = !isolating;
          extArrowsGroup.visible = !isolating && stateRef.current.showExtArrows;
          shaft.visible = !isolating;
          crankArm.visible = !isolating;
          crankGrip.visible = !isolating;
          magnetsGroup.visible = !isolating || part === 'magnets';
          fieldGroup.visible = !isolating || part === 'magnets';
          coilBundleGroup.visible = !isolating || part === 'coil';
          slipRingsGroup.visible = !isolating || part === 'rings';
          brushLeft.visible = !isolating || part === 'brushes';
          brushRight.visible = !isolating || part === 'brushes';
          labelB1.visible = !isolating || part === 'brushes';
          labelB2.visible = !isolating || part === 'brushes';

          if (isolating && part !== 'brushes') {
            plusSpriteLeft.visible = false;
            minusSpriteLeft.visible = false;
            plusSpriteRight.visible = false;
            minusSpriteRight.visible = false;
          }
        };

        const enterIsolation = (part) => {
          setIsolatedPart(part);
          stateRef.current.isolatedPart = part;
          applyIsolationVisibility(part);
          audioRef.current?.playClick(!stateRef.current.isMuted);

          const presetMap = {
            magnets: {
              pos: { x: -0.6, y: 2.3, z: 4.8 },
              target: { x: -0.6, y: axisY, z: -0.05 },
            },
            coil: {
              pos: { x: -0.6, y: 3.1, z: 3.6 },
              target: { x: -0.6, y: axisY, z: -0.05 },
            },
            rings: {
              pos: { x: 1.5, y: 2.1, z: 3.9 },
              target: { x: -0.6, y: axisY, z: 2.05 },
            },
            brushes: {
              pos: { x: -0.6, y: 2.2, z: 4.2 },
              target: { x: -0.6, y: axisY, z: 2.05 },
            },
          };

          const targetPreset = presetMap[part];
          if (targetPreset) {
            stateRef.current.targetCamPos = { ...targetPreset.pos };
            stateRef.current.targetLookAt = { ...targetPreset.target };
            stateRef.current.isTransitioning = true;
          }
        };

        const exitIsolation = () => {
          stateRef.current.isolatedPart = null;
          applyIsolationVisibility(null);
          stateRef.current.targetCamPos = { ...CAMERA_PRESETS.overview.pos };
          stateRef.current.targetLookAt = { ...CAMERA_PRESETS.overview.target };
          stateRef.current.isTransitioning = true;
          setActivePreset('overview');
        };

        stateRef.current.enterIsolation = enterIsolation;
        stateRef.current.exitIsolation = exitIsolation;

        const raycaster = new THREE.Raycaster();
        const pointerNdc = new THREE.Vector2();
        const handleDoubleSelect = (clientX, clientY) => {
          if (!renderer?.domElement || !camera) return;
          const rect = renderer.domElement.getBoundingClientRect();
          pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
          pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointerNdc, camera);
          const targets = [
            magnetsGroup,
            coilBundleGroup,
            slipRingsGroup,
            brushLeft,
            brushRight,
          ];
          const hits = raycaster.intersectObjects(targets, true);
          if (hits.length > 0) {
            const hitPart = hits[0].object?.userData?.inspectPart;
            if (hitPart) {
              enterIsolation(hitPart);
            }
          }
        };

        const onDblClick = (e) => {
          handleDoubleSelect(e.clientX, e.clientY);
        };

        let lastTapTime = 0;
        let lastTapX = 0;
        let lastTapY = 0;
        const onTouchEnd = (e) => {
          if (e.changedTouches.length !== 1) return;
          const touch = e.changedTouches[0];
          const now = performance.now();
          const dist = Math.hypot(
            touch.clientX - lastTapX,
            touch.clientY - lastTapY
          );
          if (now - lastTapTime < 340 && dist < 36) {
            handleDoubleSelect(touch.clientX, touch.clientY);
            lastTapTime = 0;
          } else {
            lastTapTime = now;
            lastTapX = touch.clientX;
            lastTapY = touch.clientY;
          }
        };

        renderer.domElement.addEventListener('dblclick', onDblClick);
        renderer.domElement.addEventListener('touchend', onTouchEnd, {
          passive: true,
        });

        const createDarkRedArrowTexture = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 160;
          canvas.height = 160;
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, 160, 160);
          const grad = ctx.createRadialGradient(80, 80, 10, 80, 80, 74);
          grad.addColorStop(0, 'rgba(153, 27, 27, 0.88)');
          grad.addColorStop(0.55, 'rgba(127, 29, 29, 0.42)');
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 160, 160);

          ctx.beginPath();
          ctx.moveTo(62, 140);
          ctx.lineTo(98, 140);
          ctx.lineTo(98, 86);
          ctx.lineTo(62, 86);
          ctx.closePath();
          ctx.fillStyle = '#7f1d1d';
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(80, 12);
          ctx.lineTo(138, 94);
          ctx.lineTo(100, 94);
          ctx.lineTo(100, 108);
          ctx.lineTo(60, 108);
          ctx.lineTo(60, 94);
          ctx.lineTo(22, 94);
          ctx.closePath();
          ctx.fillStyle = '#991b1b';
          ctx.strokeStyle = '#450a0a';
          ctx.lineWidth = 8;
          ctx.lineJoin = 'round';
          ctx.stroke();
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(80, 22);
          ctx.lineTo(122, 84);
          ctx.lineTo(80, 72);
          ctx.lineTo(38, 84);
          ctx.closePath();
          ctx.fillStyle = '#dc2626';
          ctx.fill();

          const tex = new THREE.CanvasTexture(canvas);
          tex.needsUpdate = true;
          return tex;
        };

        const extLaserTex = createDarkRedArrowTexture();
        const extSparks = [];
        const extSparkCount = 10;
        for (let i = 0; i < extSparkCount; i++) {
          const mat = new THREE.SpriteMaterial({
            map: extLaserTex,
            transparent: true,
            depthWrite: false,
            blending: THREE.NormalBlending,
          });
          const sprite = new THREE.Sprite(mat);
          sprite.scale.set(0.28, 0.28, 1);
          extArrowsGroup.add(sprite);
          extSparks.push({ sprite, mat, phase: i / extSparkCount });
        }

        const updateChalkboard = (
          effThetaDeg,
          emfOut,
          emfMax,
          emfEff,
          fVal,
          nVal,
          aVal,
          bVal,
          curAngleRefMode
        ) => {
          const isCoilMode = curAngleRefMode === 'coil';
          const displayDeg = fromEffectiveTheta(effThetaDeg, curAngleRefMode);

          bCtx.fillStyle = '#153328';
          bCtx.fillRect(0, 0, 1280, 512);
          bCtx.strokeStyle = 'rgba(255,255,255,0.18)';
          bCtx.lineWidth = 4;
          bCtx.strokeRect(18, 18, 1244, 476);

          bCtx.beginPath();
          bCtx.moveTo(640, 32);
          bCtx.lineTo(640, 445);
          bCtx.strokeStyle = 'rgba(255,255,255,0.22)';
          bCtx.lineWidth = 2;
          bCtx.stroke();

          bCtx.textAlign = 'right';
          bCtx.fillStyle = '#fde68a';
          bCtx.font = 'bold 34px "Segoe UI", Tahoma, sans-serif';
          bCtx.fillText('المولد الكهربائي (الدينامو)', 1235, 68);

          bCtx.fillStyle = '#e2e8f0';
          bCtx.font = 'bold 26px monospace';
          bCtx.fillText(
            isCoilMode ? 'EMF = NBAω cos(α)' : 'EMF = NBAω sin(θ)',
            1235,
            114
          );

          bCtx.fillStyle = '#ffffff';
          bCtx.font = 'bold 38px "Segoe UI", Tahoma, sans-serif';
          bCtx.fillText(`EMF اللحظية = ${emfOut.toFixed(1)} V`, 1235, 182);

          bCtx.fillStyle = '#7dd3fc';
          bCtx.font = 'bold 30px "Segoe UI", Tahoma, sans-serif';
          bCtx.fillText(
            `Max: ${emfMax.toFixed(1)} V | Eff: ${emfEff.toFixed(1)} V`,
            1235,
            234
          );

          bCtx.fillStyle = '#cbd5e1';
          bCtx.font = '20px "Segoe UI", Tahoma, sans-serif';
          bCtx.fillText(
            `f = ${fVal.toFixed(1)} Hz | N = ${nVal} | B = ${bVal.toFixed(2)} T | A = ${aVal.toFixed(2)} m²`,
            1235,
            286
          );

          const radEff = (effThetaDeg * Math.PI) / 180;
          const s = Math.abs(Math.sin(radEff));
          let bannerBg = 'rgba(234, 179, 8, 0.22)';
          let bannerBorder = '#fde047';
          let statusText = isCoilMode
            ? `EMF لحظية - زاوية الملف α = ${Math.round(displayDeg)}°`
            : `EMF لحظية - زاوية العمودي θ = ${Math.round(displayDeg)}°`;
          let statusColor = '#fde047';
          if (s > 0.94) {
            bannerBg = 'rgba(34, 197, 94, 0.28)';
            bannerBorder = '#4ade80';
            statusText = 'موازي للمجال - EMF نهاية عظمى!';
            statusColor = '#4ade80';
          } else if (s < 0.14) {
            bannerBg = 'rgba(244, 63, 94, 0.28)';
            bannerBorder = '#fb7185';
            statusText = 'عمودي على المجال - EMF = صفر (انعدام)';
            statusColor = '#fb7185';
          }

          bCtx.fillStyle = bannerBg;
          bCtx.strokeStyle = bannerBorder;
          bCtx.lineWidth = 3;
          bCtx.fillRect(675, 318, 560, 66);
          bCtx.strokeRect(675, 318, 560, 66);

          bCtx.textAlign = 'center';
          bCtx.fillStyle = statusColor;
          bCtx.font = 'bold 26px "Segoe UI", Tahoma, sans-serif';
          bCtx.fillText(statusText, 955, 360);

          bCtx.textAlign = 'right';
          bCtx.fillStyle = '#38bdf8';
          bCtx.font = '22px "Segoe UI", Tahoma, sans-serif';
          bCtx.fillText('الوضع: حلقتان منزلقان — متردد AC', 1235, 426);

          const gx = 86;
          const gy = 92;
          const gw = 508;
          const gh = 304;
          const fixedMaxV = 120;
          const midY = gy + gh / 2;

          bCtx.textAlign = 'left';
          bCtx.fillStyle = '#fde68a';
          bCtx.font = 'bold 23px "Segoe UI", Tahoma, sans-serif';
          bCtx.fillText(
            isCoilMode
              ? 'منحنى AC بدلالة زاوية الملف (α) — cos(α)'
              : 'منحنى AC بدلالة زاوية العمودي (θ) — sin(θ)',
            gx,
            62
          );

          bCtx.strokeStyle = 'rgba(255,255,255,0.24)';
          bCtx.lineWidth = 1.5;
          bCtx.strokeRect(gx, gy, gw, gh);

          bCtx.setLineDash([5, 5]);
          bCtx.strokeStyle = 'rgba(255,255,255,0.14)';
          [0, 90, 180, 270, 360].forEach((degTick) => {
            const tx = gx + (degTick / 360) * gw;
            bCtx.beginPath();
            bCtx.moveTo(tx, gy);
            bCtx.lineTo(tx, gy + gh);
            bCtx.stroke();
          });
          bCtx.setLineDash([]);

          bCtx.textAlign = 'center';
          bCtx.fillStyle = '#cbd5e1';
          bCtx.font = '14px monospace';
          [0, 90, 180, 270, 360].forEach((degTick) => {
            const tx = gx + (degTick / 360) * gw;
            bCtx.fillText(`${degTick}°`, tx, gy + gh + 20);
          });

          const valueToY = (val) => {
            const clamped = Math.max(-fixedMaxV, Math.min(fixedMaxV, val));
            return midY - (clamped / fixedMaxV) * (gh / 2 - 12);
          };

          bCtx.textAlign = 'right';
          bCtx.fillStyle = '#cbd5e1';
          bCtx.font = '14px monospace';
          bCtx.fillText('+120V', gx - 8, valueToY(fixedMaxV) + 5);
          bCtx.fillText('0V', gx - 8, midY + 5);
          bCtx.fillText('-120V', gx - 8, valueToY(-fixedMaxV) + 5);

          bCtx.beginPath();
          bCtx.moveTo(gx, midY);
          bCtx.lineTo(gx + gw, midY);
          bCtx.strokeStyle = 'rgba(255,255,255,0.65)';
          bCtx.lineWidth = 2;
          bCtx.stroke();

          bCtx.beginPath();
          bCtx.strokeStyle = isCoilMode ? '#38bdf8' : '#fde047';
          bCtx.lineWidth = 3.8;
          const steps = 240;
          for (let i = 0; i <= steps; i++) {
            const degStep = (i / steps) * 360;
            const radStep = (degStep * Math.PI) / 180;
            const plotVal = isCoilMode
              ? emfMax * Math.cos(radStep)
              : emfMax * Math.sin(radStep);
            const px = gx + (degStep / 360) * gw;
            const py = valueToY(plotVal);
            if (i === 0) bCtx.moveTo(px, py);
            else bCtx.lineTo(px, py);
          }
          bCtx.stroke();

          const normDisplay = normalizeDeg(displayDeg);
          const markerX = gx + (normDisplay / 360) * gw;
          const markerY = valueToY(emfOut);

          bCtx.save();
          bCtx.setLineDash([6, 5]);
          bCtx.strokeStyle = 'rgba(251, 113, 133, 0.85)';
          bCtx.lineWidth = 2;
          bCtx.beginPath();
          bCtx.moveTo(markerX, gy + gh);
          bCtx.lineTo(markerX, markerY);
          bCtx.stroke();

          bCtx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
          bCtx.beginPath();
          bCtx.moveTo(gx, markerY);
          bCtx.lineTo(markerX, markerY);
          bCtx.stroke();
          bCtx.restore();

          const halo = bCtx.createRadialGradient(
            markerX,
            markerY,
            2,
            markerX,
            markerY,
            24
          );
          halo.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
          halo.addColorStop(0.45, 'rgba(251, 146, 60, 0.55)');
          halo.addColorStop(1, 'rgba(251, 146, 60, 0)');
          bCtx.fillStyle = halo;
          bCtx.beginPath();
          bCtx.arc(markerX, markerY, 24, 0, Math.PI * 2);
          bCtx.fill();

          bCtx.fillStyle = '#ffffff';
          bCtx.strokeStyle = '#f97316';
          bCtx.lineWidth = 3.5;
          bCtx.beginPath();
          bCtx.arc(markerX, markerY, 7.5, 0, Math.PI * 2);
          bCtx.fill();
          bCtx.stroke();

          const annotation = getAngleAnnotation(normDisplay, curAngleRefMode);
          if (annotation) {
            bCtx.font = 'bold 17px "Segoe UI", Tahoma, sans-serif';
            const textW = bCtx.measureText(annotation).width;
            const boxW = textW + 24;
            const boxH = 36;
            const placeLeft = markerX > gx + gw * 0.52;
            const rawBoxX = placeLeft ? markerX - boxW - 16 : markerX + 16;
            const boxX = Math.max(gx + 6, Math.min(gx + gw - boxW - 6, rawBoxX));
            const rawBoxY = markerY - boxH / 2;
            const boxY = Math.max(gy + 6, Math.min(gy + gh - boxH - 6, rawBoxY));

            bCtx.fillStyle = 'rgba(15, 23, 42, 0.92)';
            bCtx.strokeStyle = '#fde047';
            bCtx.lineWidth = 2;
            drawRoundedRect(bCtx, boxX, boxY, boxW, boxH, 8);
            bCtx.fill();
            bCtx.stroke();

            bCtx.textAlign = 'center';
            bCtx.fillStyle = '#fef08a';
            bCtx.fillText(annotation, boxX + boxW / 2, boxY + 23);
          }

          bCtx.textAlign = 'center';
          bCtx.fillStyle = 'rgba(253, 230, 138, 0.85)';
          bCtx.font = 'bold 22px "Segoe UI", Tahoma, sans-serif';
          bCtx.fillText('تصميم عمرو علي', 640, 476);

          boardTexture.needsUpdate = true;
        };

        const handleResize = () => {
          if (!mountRef.current || !renderer || !camera) return;
          const w = mountRef.current.clientWidth || window.innerWidth;
          const h = mountRef.current.clientHeight || window.innerHeight;
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        };
        window.addEventListener('resize', handleResize);
        removeResizeListener = () => {
          window.removeEventListener('resize', handleResize);
          controls.removeEventListener('start', onControlStart);
          renderer.domElement.removeEventListener('dblclick', onDblClick);
          renderer.domElement.removeEventListener('touchend', onTouchEnd);
        };

        setIsLoaded(true);

        let frameCount = 0;
        const tmpCamVec = new THREE.Vector3();
        const tmpTargetVec = new THREE.Vector3();
        const tmpLayerWorldPos = new THREE.Vector3();
        const tmpLayerCamDir = new THREE.Vector3();

        const animate = () => {
          if (isDisposed) return;
          animationFrameId = requestAnimationFrame(animate);
          try {
            const {
              isPlaying: playing,
              freq: fVal,
              turns: nVal,
              coilArea: aVal,
              fieldB: bVal,
              angleRefMode: curAngleRefMode,
              isMuted: muted,
              showCoilArrows: coilArrowsVisible,
              showFlemingRule: flemingRuleVisible,
              showExtArrows: extArrowsVisible,
            } = stateRef.current;

            const isoPart = stateRef.current.isolatedPart;
            if (!isoPart) {
              slipRingsGroup.visible = true;
            }

            updateCoilGeometry(nVal, aVal);
            updateMagneticFieldVisuals(bVal);

            if (playing) {
              const degPerFrame = 0.45 + fVal * 2.4;
              if (curAngleRefMode === 'coil') {
                // Advance alphaDeg strictly forward from 0° to 360° and repeat
                const nextAlphaDeg =
                  (fromEffectiveTheta(thetaDeg, 'coil') + degPerFrame) % 360;
                thetaDeg = toEffectiveTheta(nextAlphaDeg, 'coil');
              } else {
                thetaDeg = (thetaDeg + degPerFrame) % 360;
              }
              boardDirty = true;
              const now = performance.now();
              if (now - lastUiSyncTime > 65) {
                lastUiSyncTime = now;
                setAngleDeg(
                  Math.round(fromEffectiveTheta(thetaDeg, curAngleRefMode))
                );
              }
            }

            const thetaRad = (thetaDeg * Math.PI) / 180;
            rotorGroup.rotation.z = thetaRad + Math.PI / 2;

            const omega = 2 * Math.PI * fVal;
            const emfMax = nVal * bVal * aVal * omega;
            const emfEff = emfMax / Math.SQRT2;
            const sinT = Math.sin(thetaRad);
            const emfOutput = emfMax * sinT;
            const absRatio = Math.abs(sinT);

            if (boardDirty || frameCount % 2 === 0) {
              updateChalkboard(
                thetaDeg,
                emfOutput,
                emfMax,
                emfEff,
                fVal,
                nVal,
                aVal,
                bVal,
                curAngleRefMode
              );
              boardDirty = false;
            }
            frameCount++;

            if (
              stateRef.current.isTransitioning &&
              stateRef.current.targetCamPos &&
              stateRef.current.targetLookAt
            ) {
              const { targetCamPos, targetLookAt } = stateRef.current;
              tmpCamVec.set(targetCamPos.x, targetCamPos.y, targetCamPos.z);
              tmpTargetVec.set(
                targetLookAt.x,
                targetLookAt.y,
                targetLookAt.z
              );
              camera.position.lerp(tmpCamVec, 0.08);
              controls.target.lerp(tmpTargetVec, 0.08);
              if (
                camera.position.distanceTo(tmpCamVec) < 0.05 &&
                controls.target.distanceTo(tmpTargetVec) < 0.05
              ) {
                stateRef.current.isTransitioning = false;
              }
            }
            controls.update();

            const normDegNow = normalizeDeg(thetaDeg);
            const isZeroPosition =
              normDegNow < 2 ||
              normDegNow > 358 ||
              Math.abs(normDegNow - 180) < 2;
            const isFirstHalf = normDegNow >= 0 && normDegNow < 180;

            const showPolarity =
              !isZeroPosition &&
              (coilArrowsVisible || extArrowsVisible) &&
              (!isoPart || isoPart === 'brushes');
            plusSpriteRight.visible = showPolarity && isFirstHalf;
            minusSpriteRight.visible = showPolarity && !isFirstHalf;
            plusSpriteLeft.visible = showPolarity && !isFirstHalf;
            minusSpriteLeft.visible = showPolarity && isFirstHalf;

            const showCoilCornerLabels =
              (coilArrowsVisible || extArrowsVisible) &&
              (!isoPart || isoPart === 'coil');
            coilCornerDecals.forEach((decal) => {
              decal.visible = showCoilCornerLabels;
            });

            coilArrowsGroup.visible =
              !isZeroPosition &&
              coilArrowsVisible &&
              (!isoPart || isoPart === 'coil');
            extArrowsGroup.visible =
              !isZeroPosition && extArrowsVisible && !isoPart;
            leadArrowsGroup.visible =
              !isZeroPosition &&
              (coilArrowsVisible || extArrowsVisible) &&
              (!isoPart || isoPart === 'rings' || isoPart === 'coil');

            const nowMs = performance.now();
            const dtSec = Math.min((nowMs - lastFrameTime) * 0.001, 0.05);
            lastFrameTime = nowMs;

            const shouldShowFleming =
              !isZeroPosition &&
              flemingRuleVisible &&
              (!isoPart || isoPart === 'coil');
            if (shouldShowFleming) {
              flemingReveal = Math.min(1, flemingReveal + dtSec * 0.75);
            } else {
              flemingReveal = Math.max(0, flemingReveal - dtSec * 2.5);
            }

            if (flemingReveal > 0.01) {
              flemingGroup.visible = true;
              flemingArmPos
                .set(-0.92, 0.16, 0.22)
                .applyMatrix4(coilBundleGroup.matrixWorld);
              flemingGroup.position.lerp(flemingArmPos, 0.25);

              const radialX = flemingArmPos.x - dynamoGroup.position.x;
              const radialY = flemingArmPos.y - axisY;
              flemingVDir.set(-radialY, radialX, 0).normalize();
              flemingBDir.set(1, 0, 0);
              flemingIDir
                .crossVectors(flemingVDir, flemingBDir)
                .normalize();

              const smoothStep = (t) => t * t * (3 - 2 * t);
              const sB = smoothStep(
                Math.max(0, Math.min(1, flemingReveal / 0.35))
              );
              const sV = smoothStep(
                Math.max(0, Math.min(1, (flemingReveal - 0.25) / 0.35))
              );
              const sI = smoothStep(
                Math.max(0, Math.min(1, (flemingReveal - 0.5) / 0.4))
              );

              flemingPalm.scale.setScalar(Math.max(0.01, sB));
              flemingQuat.setFromUnitVectors(flemingUpAxis, flemingBDir);
              flemingFieldB.quaternion.slerp(flemingQuat, 0.22);
              flemingFieldB.scale.setScalar(Math.max(0.001, sB));

              flemingQuat.setFromUnitVectors(flemingUpAxis, flemingVDir);
              flemingMotionV.quaternion.slerp(flemingQuat, 0.22);
              flemingMotionV.scale.setScalar(Math.max(0.001, sV));

              flemingQuat.setFromUnitVectors(flemingUpAxis, flemingIDir);
              flemingCurrentI.quaternion.slerp(flemingQuat, 0.22);
              flemingCurrentI.scale.setScalar(Math.max(0.001, sI));
            } else {
              flemingGroup.visible = false;
            }

            if (!isZeroPosition && (coilArrowsVisible || extArrowsVisible)) {
              const extForwardDir = isFirstHalf ? 1 : -1;
              const tmpPt = new THREE.Vector3();
              const tmpNextPt = new THREE.Vector3();
              const tmpTan = new THREE.Vector3();
              const tmpRight = new THREE.Vector3();
              const tmpUp = new THREE.Vector3();
              const camDir = new THREE.Vector3();
              const pulse =
                0.88 + absRatio * 0.24 + Math.sin(nowMs * 0.004) * 0.05;

              const computeAlignedRotation = (worldPos, worldTan) => {
                camDir.subVectors(camera.position, worldPos).normalize();
                tmpRight.crossVectors(camera.up, camDir);
                if (tmpRight.lengthSq() < 1e-5) {
                  tmpRight.set(1, 0, 0);
                } else {
                  tmpRight.normalize();
                }
                tmpUp.crossVectors(camDir, tmpRight).normalize();
                const projX = worldTan.dot(tmpRight);
                const projY = worldTan.dot(tmpUp);
                return Math.atan2(projY, projX) - Math.PI / 2;
              };

              if (coilArrowsVisible) {
                const topNormal = new THREE.Vector3(0, 1, 0)
                  .transformDirection(coilBundleGroup.matrixWorld)
                  .normalize();
                coilBundleGroup.getWorldPosition(tmpLayerWorldPos);
                tmpLayerCamDir
                  .subVectors(camera.position, tmpLayerWorldPos)
                  .normalize();
                const topFacingDot = topNormal.dot(tmpLayerCamDir);
                const activeLayerIdx = topFacingDot >= 0 ? 0 : 1;

                const coilFlowSpeed = 0.14 + fVal * 0.16;
                coilFlowPhase = (coilFlowPhase + coilFlowSpeed * dtSec) % 1;
                const coilForwardDir = isFirstHalf ? 1 : -1;
                const coilStepDelta = coilForwardDir * 0.025;

                coilArrows.forEach(
                  ({ sprite, mat, phase, yOffset, layerIdx }) => {
                    const isVisibleFace = layerIdx === activeLayerIdx;
                    sprite.visible = isVisibleFace;
                    if (!isVisibleFace) return;

                    const t =
                      coilForwardDir > 0
                        ? (phase + coilFlowPhase) % 1
                        : (((phase - coilFlowPhase) % 1) + 1) % 1;
                    const nextT = (((t + coilStepDelta) % 1) + 1) % 1;
                    coilLoopCurve.getPointAt(t, tmpPt);
                    coilLoopCurve.getPointAt(nextT, tmpNextPt);
                    tmpPt.y = yOffset;
                    tmpNextPt.y = yOffset;
                    sprite.position.copy(tmpPt);

                    const worldPt = tmpPt
                      .clone()
                      .applyMatrix4(coilBundleGroup.matrixWorld);
                    const worldNextPt = tmpNextPt
                      .clone()
                      .applyMatrix4(coilBundleGroup.matrixWorld);
                    tmpTan.subVectors(worldNextPt, worldPt);
                    if (tmpTan.lengthSq() < 1e-8) {
                      coilLoopCurve.getTangentAt(t, tmpTan);
                      if (coilForwardDir < 0) tmpTan.negate();
                      tmpTan.transformDirection(coilBundleGroup.matrixWorld);
                    }
                    tmpTan.normalize();
                    mat.rotation = computeAlignedRotation(worldPt, tmpTan);
                    const s = 0.22 * pulse;
                    sprite.scale.set(s, s, 1);
                  }
                );
              }

              if (leadArrowsGroup.visible) {
                const leadFlowSpeed = 0.16 + fVal * 0.18;
                if (!coilArrowsVisible) {
                  coilFlowPhase = (coilFlowPhase + leadFlowSpeed * dtSec) % 1;
                }
                const leadStep = 0.04;
                leadArrows.forEach(({ sprite, mat, curve, leadIdx, phase }) => {
                  const dir = isFirstHalf
                    ? leadIdx === 0
                      ? -1
                      : 1
                    : leadIdx === 0
                      ? 1
                      : -1;
                  const t =
                    dir > 0
                      ? (phase + coilFlowPhase) % 1
                      : (((phase - coilFlowPhase) % 1) + 1) % 1;
                  const nextT = Math.max(0, Math.min(1, t + dir * leadStep));
                  curve.getPointAt(t, tmpPt);
                  curve.getPointAt(nextT, tmpNextPt);
                  sprite.position.copy(tmpPt);

                  const worldPt = tmpPt
                    .clone()
                    .applyMatrix4(slipRingsGroup.matrixWorld);
                  const worldNextPt = tmpNextPt
                    .clone()
                    .applyMatrix4(slipRingsGroup.matrixWorld);
                  tmpTan.subVectors(worldNextPt, worldPt);
                  if (tmpTan.lengthSq() < 1e-8) {
                    curve.getTangentAt(t, tmpTan);
                    if (dir < 0) tmpTan.negate();
                    tmpTan.transformDirection(slipRingsGroup.matrixWorld);
                  }
                  tmpTan.normalize();
                  mat.rotation = computeAlignedRotation(worldPt, tmpTan);
                  const s = 0.21 * pulse;
                  sprite.scale.set(s, s, 1);
                });
              }

              if (extArrowsVisible) {
                const extFlowSpeed = 0.045 + fVal * 0.04;
                extFlowPhase = (extFlowPhase + extFlowSpeed * dtSec) % 1;
                const stepDelta = extForwardDir * 0.025;
                extSparks.forEach(({ sprite, mat, phase }) => {
                  const t =
                    extForwardDir > 0
                      ? (phase + extFlowPhase) % 1
                      : (((phase - extFlowPhase) % 1) + 1) % 1;
                  const nextT = (((t + stepDelta) % 1) + 1) % 1;
                  extCircuitCurve.getPointAt(t, tmpPt);
                  extCircuitCurve.getPointAt(nextT, tmpNextPt);
                  tmpTan.subVectors(tmpNextPt, tmpPt);
                  if (tmpTan.lengthSq() < 1e-8) {
                    extCircuitCurve.getTangentAt(t, tmpTan);
                    if (extForwardDir < 0) tmpTan.negate();
                  }
                  tmpTan.normalize();
                  sprite.position.copy(tmpPt);
                  mat.rotation = computeAlignedRotation(tmpPt, tmpTan);
                  const s = 0.26 * pulse;
                  sprite.scale.set(s, s, 1);
                });
              }
            }

            const targetNeedle = -sinT * 0.92;
            const needleLerp = Math.min(0.65, 0.16 + fVal * 0.24);
            needlePivot.rotation.z +=
              (targetNeedle - needlePivot.rotation.z) * needleLerp;

            const glowScale = Math.min(emfMax / 12, 1.4);
            const glow = absRatio * glowScale;
            bulbLight.intensity = glow * 4.8;
            filamentMat.color.setRGB(
              0.25 + Math.min(glow * 0.75, 0.75),
              0.15 + Math.min(glow * 0.7, 0.7),
              0.05 + Math.min(glow * 0.35, 0.35)
            );

            audioEngine.update(!muted, playing, fVal, absRatio, emfMax);
            renderer.render(scene, camera);
          } catch (loopErr) {
            console.error('Error inside 3D render loop:', loopErr);
          }
        };

        animate();
      } catch (err) {
        console.error('Error initializing 3D Dynamo scene:', err);
        setLoadError(
          'تعذر تحميل محرك الرسومات ثلاثية الأبعاد (Three.js). يرجى التأكد من الاتصال بالإنترنت.'
        );
      }
    };

    initScene();

    return () => {
      isDisposed = true;
      if (removeResizeListener) removeResizeListener();
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      audioEngine.dispose();
      if (controls) controls.dispose();
      if (renderer) renderer.dispose();
    };
  }, []);

  const correctCount = Object.entries(answers).filter(
    ([idx, val]) => QUIZ_QUESTIONS[Number(idx)]?.correct === val
  ).length;

  return (
    <div
      dir="rtl"
      className="relative w-full h-screen overflow-hidden bg-slate-950 font-sans text-slate-100 select-none"
    >
      {/* 3D Canvas Container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Header Bar */}
      <header className="pointer-events-none fixed top-0 left-0 right-0 z-20 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5">
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <button
            onClick={() => setShowQuiz(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/95 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg transition cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>(3) أسئلة</span>
          </button>
        </div>

        <div className="pointer-events-auto flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleResetSimulation}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700/70 text-slate-100 text-xs font-medium shadow-lg transition cursor-pointer backdrop-blur-md"
              title="إعادة ضبط المحاكاة"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden md:inline">إعادة ضبط</span>
            </button>
            <button
              onClick={() => setIsMuted((prev) => !prev)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700/70 text-slate-100 text-xs font-medium shadow-lg transition cursor-pointer backdrop-blur-md"
              title={isMuted ? 'تشغيل الصوت' : 'كتم الصوت'}
            >
              {isMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-rose-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
              )}
              <span className="hidden md:inline">
                {isMuted ? 'كتم' : 'صوت'}
              </span>
            </button>
          </div>

          <div className="flex flex-col items-stretch gap-1.5">
            <button
              type="button"
              onClick={() => {
                setCoilMode((prev) => (prev + 1) % 3);
                audioRef.current?.playClick(!isMuted);
              }}
              className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shadow-lg transition cursor-pointer border backdrop-blur-md ${
                coilMode === 2
                  ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                  : coilMode === 1
                    ? 'bg-orange-400 text-slate-950 border-orange-200'
                    : 'bg-slate-900/85 text-slate-200 border-slate-700/70 hover:bg-slate-800'
              }`}
              title="الضغطة 1: اتجاهات داخل الملف | الضغطة 2: قاعدة فليمنج لليد اليمنى | الضغطة 3: إخفاء"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>
                {coilMode === 0
                  ? 'اتجاهات داخل الملف'
                  : coilMode === 1
                    ? 'إظهار فليمنج لليد اليمنى'
                    : 'إخفاء داخل الملف'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowExtArrows((prev) => !prev);
                audioRef.current?.playClick(!isMuted);
              }}
              className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shadow-lg transition cursor-pointer border backdrop-blur-md ${
                showExtArrows
                  ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                  : 'bg-slate-900/85 text-slate-200 border-slate-700/70 hover:bg-slate-800'
              }`}
              title="إظهار أو إخفاء أسهم التيار في الدائرة الخارجية"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>
                {showExtArrows ? 'إخفاء خارج الملف' : 'اتجاهات خارج الملف'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Loading / Error State */}
      {!isLoaded && !loadError && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 px-6 py-4 rounded-2xl text-sm font-semibold text-amber-300 shadow-2xl">
            جاري تحميل بيئة المعمل ثلاثية الأبعاد...
          </div>
        </div>
      )}
      {loadError && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/90 p-4">
          <div className="bg-rose-950/80 border border-rose-700 px-6 py-4 rounded-2xl text-sm text-rose-200 max-w-md text-center">
            {loadError}
          </div>
        </div>
      )}

      {/* Camera Presets */}
      <div className="pointer-events-auto fixed right-2.5 sm:right-4 top-1/2 -translate-y-1/2 z-10 flex flex-col gap-1.5 sm:gap-2">
        {isolatedPart ? (
          <button
            onClick={handleExitIsolation}
            title="رجوع للمعمل وإظهار جميع المكونات"
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold shadow-lg transition-all cursor-pointer border backdrop-blur-md bg-rose-500/95 hover:bg-rose-400 text-white border-rose-300"
          >
            <X className="w-3.5 h-3.5 shrink-0" />
            <span>إغلاق</span>
          </button>
        ) : activePreset === 'overview' ? (
          Object.values(CAMERA_PRESETS).map((preset) => (
            <button
              key={preset.id}
              onClick={() => handlePresetClick(preset.id)}
              title={preset.label}
              className={`flex items-center gap-2 p-2 sm:px-3 sm:py-2 rounded-xl text-xs font-semibold shadow-lg transition-all cursor-pointer border backdrop-blur-md ${
                activePreset === preset.id
                  ? 'bg-amber-500/95 text-slate-950 border-amber-300'
                  : 'bg-slate-900/80 text-slate-200 border-slate-700/70 hover:bg-slate-800'
              }`}
            >
              <Camera className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline">{preset.label}</span>
            </button>
          ))
        ) : (
          <button
            onClick={() => handlePresetClick('overview')}
            title="إعادة للنظرة العامة وإظهار أزرار الزوم"
            className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold shadow-lg transition-all cursor-pointer border backdrop-blur-md bg-amber-500/95 hover:bg-amber-400 text-slate-950 border-amber-300"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>إعادة</span>
          </button>
        )}
      </div>

      {/* Isolated Component Title Banner */}
      {isolatedPart && (
        <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-4 py-2 rounded-2xl bg-slate-900/90 border border-amber-400/70 shadow-2xl backdrop-blur-md">
          <span className="text-xs sm:text-sm font-bold text-amber-300">
            {isolatedPart === 'magnets' &&
              'القطبان المغناطيسيان N و S والمجال المغناطيسي'}
            {isolatedPart === 'coil' && 'الملف المستطيل (ABCD)'}
            {isolatedPart === 'rings' && 'الحلقتان المنزلقتان S₁ و S₂'}
            {isolatedPart === 'brushes' && 'الفرشتان الكربونيتان B₁ و B₂'}
          </span>
        </div>
      )}

      {/* Bottom Controls */}
      <footer className="fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-10 w-[96%] max-w-6xl bg-slate-900/90 backdrop-blur-md border border-slate-700/80 px-3 sm:px-4 py-2.5 rounded-2xl shadow-2xl flex flex-col lg:flex-row items-center justify-between gap-2.5 sm:gap-3">
        <button
          onClick={() => setIsPlaying((prev) => !prev)}
          className={`flex items-center justify-center gap-2 px-4 py-2 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer shadow-lg whitespace-nowrap shrink-0 w-full lg:w-auto ${
            isPlaying
              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
          }`}
        >
          {isPlaying ? (
            <Pause className="w-4 h-4" />
          ) : (
            <Play className="w-4 h-4" />
          )}
          <span>{isPlaying ? 'إيقاف الدوران' : 'استئناف الدوران'}</span>
        </button>

        <div className="flex flex-1 flex-wrap md:flex-nowrap items-center gap-2.5 w-full">
          <div className="flex-1 min-w-[230px] flex flex-col gap-1.5 bg-slate-800/75 border border-slate-700/60 px-3 py-2 rounded-xl">
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-semibold">
              <span className="text-slate-300">
                {angleRefMode === 'normal'
                  ? 'زاوية العمودي على الملف (θ)'
                  : 'زاوية الملف (α)'}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleAngleRefModeChange('normal')}
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer border ${
                    angleRefMode === 'normal'
                      ? 'bg-sky-400 text-slate-950 border-sky-200'
                      : 'bg-slate-900/80 text-slate-300 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  زاوية العمودي (θ)
                </button>
                <button
                  type="button"
                  onClick={() => handleAngleRefModeChange('coil')}
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer border ${
                    angleRefMode === 'coil'
                      ? 'bg-amber-400 text-slate-950 border-amber-200'
                      : 'bg-slate-900/80 text-slate-300 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  زاوية الملف (α)
                </button>
                <span className="text-sky-400 font-mono mr-1">
                  {angleDeg}°
                </span>
              </div>
            </div>
            <input
              type="range"
              min="0"
              max="360"
              step="1"
              value={angleDeg}
              onPointerDown={() => setIsPlaying(false)}
              onChange={(e) => {
                const rawDeg = Number(e.target.value);
                const snapped = getSnappedAngle(rawDeg);
                const nextDeg = snapped !== null ? snapped : rawDeg;
                setIsPlaying(false);
                setAngleDeg(nextDeg);
                const effTheta = toEffectiveTheta(nextDeg, angleRefMode);
                stateRef.current.syncThetaToUi?.(effTheta);
                stateRef.current.forceBoardRedraw?.();
                if (snapped !== null && angleDeg !== snapped) {
                  audioRef.current?.playClick(!isMuted);
                }
              }}
              className="accent-sky-400 cursor-pointer h-1.5"
            />
            <div className="flex items-center justify-between gap-1 pt-0.5 overflow-x-auto">
              {FAMOUS_ANGLES.map((degBtn) => {
                const isActive = angleDeg === degBtn;
                return (
                  <button
                    key={degBtn}
                    type="button"
                    onClick={() => applyAngleJump(degBtn)}
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold transition cursor-pointer shrink-0 ${
                      isActive
                        ? 'bg-sky-400 text-slate-950 shadow'
                        : 'bg-slate-900/80 text-slate-300 hover:bg-slate-700 hover:text-amber-300 border border-slate-700/70'
                    }`}
                  >
                    {degBtn}°
                  </button>
                );
              })}
            </div>
          </div>

          <div className="w-full md:w-80 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-2 gap-1.5 shrink-0">
            <label className="flex flex-col gap-0.5 bg-slate-800/75 border border-slate-700/60 px-2.5 py-1.5 rounded-xl">
              <div className="flex justify-between text-[10px] font-semibold">
                <span className="text-slate-300">التردد (f)</span>
                <span className="text-amber-400 font-mono">
                  {freq.toFixed(1)} Hz
                </span>
              </div>
              <input
                type="range"
                min="0.2"
                max="2.0"
                step="0.1"
                value={freq}
                onChange={(e) => setFreq(Number(e.target.value))}
                className="accent-amber-400 cursor-pointer h-1.5 touch-none"
              />
            </label>

            <label className="flex flex-col gap-0.5 bg-slate-800/75 border border-slate-700/60 px-2.5 py-1.5 rounded-xl">
              <div className="flex justify-between text-[10px] font-semibold">
                <span className="text-slate-300">عدد اللفات (N)</span>
                <span className="text-orange-400 font-mono">{turns}</span>
              </div>
              <input
                type="range"
                min="50"
                max="300"
                step="5"
                value={turns}
                onChange={(e) => {
                  const nextTurns = Number(e.target.value);
                  if (Math.floor(nextTurns / 25) !== Math.floor(turns / 25)) {
                    audioRef.current?.playClick(!isMuted);
                  }
                  setTurns(nextTurns);
                }}
                className="accent-orange-400 cursor-pointer h-1.5 touch-none"
              />
            </label>

            <label className="flex flex-col gap-0.5 bg-slate-800/75 border border-slate-700/60 px-2.5 py-1.5 rounded-xl">
              <div className="flex justify-between text-[10px] font-semibold">
                <span className="text-slate-300">المساحة (A)</span>
                <span className="text-emerald-400 font-mono">
                  {coilArea.toFixed(2)} m²
                </span>
              </div>
              <input
                type="range"
                min="0.01"
                max="0.10"
                step="0.01"
                value={coilArea}
                onChange={(e) => {
                  const nextArea = Number(e.target.value);
                  if (nextArea !== coilArea) {
                    audioRef.current?.playClick(!isMuted);
                  }
                  setCoilArea(nextArea);
                }}
                className="accent-emerald-400 cursor-pointer h-1.5 touch-none"
              />
            </label>

            <label className="flex flex-col gap-0.5 bg-slate-800/75 border border-slate-700/60 px-2.5 py-1.5 rounded-xl">
              <div className="flex justify-between text-[10px] font-semibold">
                <span className="text-slate-300">كثافة الفيض (B)</span>
                <span className="text-cyan-400 font-mono">
                  {fieldB.toFixed(2)} T
                </span>
              </div>
              <input
                type="range"
                min="0.10"
                max="1.00"
                step="0.05"
                value={fieldB}
                onChange={(e) => {
                  const nextB = Number(e.target.value);
                  if (nextB !== fieldB) {
                    audioRef.current?.playClick(!isMuted);
                  }
                  setFieldB(nextB);
                }}
                className="accent-cyan-400 cursor-pointer h-1.5 touch-none"
              />
            </label>
          </div>
        </div>
      </footer>

      {/* Quiz Modal */}
      {showQuiz && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-slate-900 border border-slate-700 rounded-2xl p-6 shadow-2xl">
            <button
              onClick={() => setShowQuiz(false)}
              className="absolute top-4 left-4 p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1 pr-0 pl-10">
              <h2 className="text-xl font-bold text-amber-400">
                (3) أسئلة قبل التنفيذ
              </h2>
              <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-emerald-300">
                النتيجة: {correctCount} / {QUIZ_QUESTIONS.length}
              </span>
            </div>
            <p className="text-xs text-slate-400 mb-5">
              اختبر فهمك لأساسيات المولد الكهربائي (الدينامو) من منهج فيزياء
              الصف الثالث الثانوي.
            </p>
            <div className="space-y-4">
              {QUIZ_QUESTIONS.map((item, qIdx) => {
                const selected = answers[qIdx];
                const isAnswered = selected !== undefined;
                const isCorrect = selected === item.correct;
                return (
                  <div
                    key={qIdx}
                    className="bg-slate-800/70 border border-slate-700/70 rounded-xl p-4"
                  >
                    <p className="font-semibold text-sm text-slate-100 mb-3">
                      {qIdx + 1}. {item.q}
                    </p>
                    <div className="space-y-2">
                      {item.options.map((opt, oIdx) => {
                        const chosen = selected === oIdx;
                        const rightOpt = item.correct === oIdx;
                        let btnStyle =
                          'bg-slate-900/70 border-slate-700 hover:bg-slate-700/70 text-slate-200';
                        if (isAnswered) {
                          if (rightOpt)
                            btnStyle =
                              'bg-emerald-900/50 border-emerald-500 text-emerald-200';
                          else if (chosen)
                            btnStyle =
                              'bg-rose-900/50 border-rose-500 text-rose-200';
                        }
                        return (
                          <button
                            key={oIdx}
                            onClick={() =>
                              setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))
                            }
                            className={`w-full text-right px-3.5 py-2 rounded-lg border text-xs sm:text-sm transition cursor-pointer ${btnStyle}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {!isAnswered ? (
                      <p className="text-[11px] text-amber-300/90 mt-2.5">
                        تلميح: {item.hint}
                      </p>
                    ) : (
                      <div
                        className={`mt-3 p-2.5 rounded-lg text-xs flex items-start gap-2 ${
                          isCorrect
                            ? 'bg-emerald-950/60 text-emerald-200 border border-emerald-800'
                            : 'bg-rose-950/60 text-rose-200 border border-rose-800'
                        }`}
                      >
                        {isCorrect ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                        ) : (
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                        )}
                        <span>{item.explanation}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <SimulationErrorBoundary>
      <DynamoSimulationApp />
    </SimulationErrorBoundary>
  );
}
