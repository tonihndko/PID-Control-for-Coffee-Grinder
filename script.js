// ===== SIMULASI PID BURR GRINDER =====

// State Aplikasi
const state = {
  isRunning: false,
  rpm: 0,
  targetRpm: 0,
  output: 0,
  beanLevel: 0,
  mode: "sedang",
  pidParams: {
    kp: 0.5,
    ki: 0.05,
    kd: 0.2,
  },
  graphData: Array(50).fill(0),
  integral: 0,
  lastError: 0,
  speed: 0,
  load: 0,
};

// Mode Configuration
const modeConfig = {
  kasar: {
    label: "Kasar (French Press)",
    target: 800,
    friction: 10,
    colorText: "text-blue-400",
    colorBorder: "border-blue-500",
  },
  sedang: {
    label: "Sedang (Pour Over)",
    target: 1200,
    friction: 15,
    colorText: "text-green-400",
    colorBorder: "border-green-500",
  },
  halus: {
    label: "Halus (Espresso)",
    target: 1800,
    friction: 25,
    colorText: "text-orange-400",
    colorBorder: "border-orange-500",
  },
};

// DOM Elements
const elements = {
  startBtn: document.getElementById("startBtn"),
  resetBtn: document.getElementById("resetBtn"),
  addBeansBtn: document.getElementById("addBeansBtn"),
  modeContainer: document.getElementById("modeContainer"),
  rpmDisplay: document.getElementById("rpmDisplay"),
  targetDisplay: document.getElementById("targetDisplay"),
  errorDisplay: document.getElementById("errorDisplay"),
  hopperStatus: document.getElementById("hopperStatus"),
  outputValue: document.getElementById("outputValue"),
  outputBar: document.getElementById("outputBar"),
  grinderVisual: document.getElementById("grinderVisual"),
  beanContainer: document.getElementById("beanContainer"),
  burr: document.getElementById("burr"),
  kpSlider: document.getElementById("kpSlider"),
  kiSlider: document.getElementById("kiSlider"),
  kdSlider: document.getElementById("kdSlider"),
  kpValue: document.getElementById("kpValue"),
  kiValue: document.getElementById("kiValue"),
  kdValue: document.getElementById("kdValue"),
  rpmLine: document.getElementById("rpmLine"),
  targetLine: document.getElementById("targetLine"),
  graph: document.getElementById("graph"),
};

// Initialize Mode Buttons
function initModes() {
  elements.modeContainer.innerHTML = "";
  Object.entries(modeConfig).forEach(([key, config]) => {
    const btn = document.createElement("button");
    btn.className = `w-full p-4 rounded-lg border text-left transition-all relative overflow-hidden ${
      state.mode === key
        ? `${config.colorBorder} bg-slate-800`
        : "border-slate-700 hover:bg-slate-800 hover:border-slate-600"
    }`;

    btn.innerHTML = `
            <div class="flex justify-between items-center z-10 relative">
                <span class="font-bold ${
                  state.mode === key ? config.colorText : "text-slate-300"
                }">
                    ${config.label}
                </span>
                <span class="text-xs text-slate-500 bg-slate-950 px-2 py-1 rounded">
                    Target: ${config.target} RPM
                </span>
            </div>
            <div class="absolute bottom-0 left-0 h-1 bg-slate-700 w-full">
                <div class="h-full bg-slate-500 transition-all duration-300" 
                    style="width: ${(config.friction / 30) * 100}%"></div>
            </div>
        `;

    btn.onclick = () => changeMode(key);
    elements.modeContainer.appendChild(btn);
  });
}

// Change Mode
function changeMode(newMode) {
  state.mode = newMode;
  state.integral = 0;
  initModes();
  updateGraph();
}

// Event Listeners
elements.startBtn.addEventListener("click", () => {
  state.isRunning = !state.isRunning;
  updateStartButton();
  elements.addBeansBtn.disabled = !state.isRunning || state.beanLevel > 90;
});

elements.resetBtn.addEventListener("click", () => {
  state.isRunning = false;
  state.speed = 0;
  state.integral = 0;
  state.lastError = 0;
  state.rpm = 0;
  state.load = 0;
  state.beanLevel = 0;
  state.output = 0;
  state.graphData = Array(50).fill(0);
  updateStartButton();
  updateDisplay();
  updateGraph();
});

elements.addBeansBtn.addEventListener("click", () => {
  state.beanLevel = Math.min(state.beanLevel + 100, 100);
});

// PID Sliders
elements.kpSlider.addEventListener("input", (e) => {
  state.pidParams.kp = parseFloat(e.target.value);
  elements.kpValue.textContent = state.pidParams.kp.toFixed(2);
});

elements.kiSlider.addEventListener("input", (e) => {
  state.pidParams.ki = parseFloat(e.target.value);
  elements.kiValue.textContent = state.pidParams.ki.toFixed(3);
});

elements.kdSlider.addEventListener("input", (e) => {
  state.pidParams.kd = parseFloat(e.target.value);
  elements.kdValue.textContent = state.pidParams.kd.toFixed(2);
});

// Update Start Button
function updateStartButton() {
  if (state.isRunning) {
    elements.startBtn.textContent = "⏹️ Stop Motor";
    elements.startBtn.className =
      "flex items-center gap-2 px-6 py-2 rounded-lg font-bold transition-all shadow-lg bg-red-600 hover:bg-red-700 text-white";
    elements.grinderVisual.classList.remove("opacity-50", "grayscale");
    elements.grinderVisual.classList.add("opacity-100");
  } else {
    elements.startBtn.textContent = "▶️ Start Motor";
    elements.startBtn.className =
      "flex items-center gap-2 px-6 py-2 rounded-lg font-bold transition-all shadow-lg bg-green-600 hover:bg-green-700 text-white";
    elements.grinderVisual.classList.add("opacity-50", "grayscale");
    elements.grinderVisual.classList.remove("opacity-100");
  }
}

// Update Display
function updateDisplay() {
  elements.rpmDisplay.textContent = state.rpm;
  elements.targetDisplay.textContent = state.targetRpm + " RPM";
  elements.errorDisplay.textContent = state.targetRpm - state.rpm;
  elements.outputValue.textContent = (state.output * 100).toFixed(1) + "%";
  elements.outputBar.style.width = state.output * 100 + "%";

  if (state.beanLevel > 0) {
    elements.hopperStatus.textContent = Math.round(state.beanLevel) + "% Biji";
  } else {
    elements.hopperStatus.textContent = "Kosong";
  }

  // Error color
  const errorValue = state.targetRpm - state.rpm;
  if (Math.abs(errorValue) > 100) {
    elements.errorDisplay.className =
      "text-sm font-mono font-bold text-red-400";
  } else {
    elements.errorDisplay.className =
      "text-sm font-mono font-bold text-green-400";
  }

  // Bean animation
  updateBeanAnimation();

  // Burr rotation
  const spinSpeed =
    state.isRunning && state.rpm > 0 ? Math.max(0.1, 2000 / state.rpm) : 0;
  if (spinSpeed > 0) {
    elements.burr.style.animation = `spin ${spinSpeed}s linear infinite`;
  } else {
    elements.burr.style.animation = "none";
  }
}

// Update Bean Animation
function updateBeanAnimation() {
  elements.beanContainer.innerHTML = "";
  if (state.beanLevel > 0) {
    const beanCount = Math.ceil(state.beanLevel / 10);
    for (let i = 0; i < beanCount; i++) {
      const bean = document.createElement("div");
      bean.className =
        "w-2 h-3 bg-amber-700 rounded-full m-0.5 transform rotate-12";
      elements.beanContainer.appendChild(bean);
    }
  }
}

// Update Graph
function updateGraph() {
  const maxVal = 2500;
  const height = 50;
  const targetY = height - (modeConfig[state.mode].target / maxVal) * height;

  elements.targetLine.setAttribute("y1", targetY);
  elements.targetLine.setAttribute("y2", targetY);

  // Update RPM line
  const width = 100;
  const points = state.graphData
    .map((val, idx) => {
      const x = (idx / (state.graphData.length - 1)) * width;
      const y = height - (val / maxVal) * height;
      return `${x},${y}`;
    })
    .join(" ");
  elements.rpmLine.setAttribute("points", points);
}

// Physics & PID Loop
function simulationLoop() {
  if (!state.isRunning) return;

  const currentTarget = modeConfig[state.mode].target;
  state.targetRpm = currentTarget;

  // PID Calculation
  const error = currentTarget - state.speed;

  // Proportional
  const P = state.pidParams.kp * error;

  // Integral (with anti-windup)
  state.integral += error;
  if (state.integral > 2000) state.integral = 2000;
  if (state.integral < -2000) state.integral = -2000;
  const I = state.pidParams.ki * state.integral;

  // Derivative
  const D = state.pidParams.kd * (error - state.lastError);
  state.lastError = error;

  // PID Output
  let pidOutput = P + I + D;
  pidOutput = Math.max(0, Math.min(100, pidOutput / 50));
  state.output = pidOutput;

  // Physics
  let friction = modeConfig[state.mode].friction;
  let beanLoad = 0;

  if (state.beanLevel > 0) {
    state.beanLevel = Math.max(0, state.beanLevel - 0.5);
    beanLoad = state.beanLevel > 0 ? 40 : 0;
  }
  state.load = beanLoad;

  // Motor Acceleration
  const acceleration =
    pidOutput * 200 - friction - state.speed * 0.05 - beanLoad * 5;
  state.speed += acceleration * 0.1;
  if (state.speed < 0) state.speed = 0;

  // Update RPM
  state.rpm = Math.round(state.speed);

  // Update Graph
  state.graphData = [...state.graphData.slice(1), state.speed];

  // Update UI
  updateDisplay();
  updateGraph();
}

// Animation Loop
let simulationInterval;

function startSimulationLoop() {
  if (simulationInterval) clearInterval(simulationInterval);
  simulationInterval = setInterval(() => {
    simulationLoop();
  }, 50); // 20 FPS
}

function stopSimulationLoop() {
  if (simulationInterval) {
    clearInterval(simulationInterval);
    simulationInterval = null;
  }
}

// Watch for running state changes
const originalRun = Object.getOwnPropertyDescriptor(state, "isRunning");
Object.defineProperty(state, "isRunning", {
  set: function (value) {
    this._isRunning = value;
    if (value) {
      startSimulationLoop();
    } else {
      stopSimulationLoop();
    }
  },
  get: function () {
    return this._isRunning;
  },
});

// Manual simulation trigger
setInterval(() => {
  if (state.isRunning) {
    simulationLoop();
  }
}, 50);

// Initialize
initModes();
updateDisplay();
updateGraph();
