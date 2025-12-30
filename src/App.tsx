import { useState, useEffect, useRef } from "react";
import {
  Play,
  Pause,
  RotateCw,
  Settings,
  Coffee,
  RefreshCcw,
  Activity,
} from "lucide-react";

// Tipe data untuk parameter PID
type PIDParams = {
  kp: number;
  ki: number;
  kd: number;
};

// Tipe data untuk mode gilingan
type GrindMode = "kasar" | "sedang" | "halus";

const CoffeeGrinderPID = () => {
  // State Simulasi
  const [isRunning, setIsRunning] = useState(false);
  const [rpm, setRpm] = useState(0);
  const [targetRpm, setTargetRpm] = useState(0);
  const [beanLevel, setBeanLevel] = useState(0); // Jumlah biji kopi
  const [output, setOutput] = useState(0); // Output motor (0 - 100%)

  // State Mode
  const [mode, setMode] = useState<GrindMode>("sedang");

  // State Parameter PID (Default values)
  const [pidParams, setPidParams] = useState<PIDParams>({
    kp: 0.5,
    ki: 0.05,
    kd: 0.2,
  });

  // Data untuk Grafik
  const [graphData, setGraphData] = useState<number[]>(Array(50).fill(0));

  // Refs untuk kalkulasi fisika (agar tidak memicu re-render berlebih pada variabel internal)
  const integralRef = useRef(0);
  const lastErrorRef = useRef(0);
  const speedRef = useRef(0);

  // Konfigurasi Mode
  const modeConfig = {
    kasar: {
      label: "Kasar (French Press)",
      target: 800,
      friction: 10,
      color: "text-blue-400",
      border: "border-blue-500",
    },
    sedang: {
      label: "Sedang (Pour Over)",
      target: 1200,
      friction: 15,
      color: "text-green-400",
      border: "border-green-500",
    },
    halus: {
      label: "Halus (Espresso)",
      target: 1800,
      friction: 25,
      color: "text-orange-400",
      border: "border-orange-500",
    },
  };

  // Reset Simulasi
  const handleReset = () => {
    setIsRunning(false);
    speedRef.current = 0;
    integralRef.current = 0;
    lastErrorRef.current = 0;
    setRpm(0);
    setBeanLevel(0);
    setOutput(0);
    setGraphData(Array(50).fill(0));
  };

  // Mengganti Mode
  const changeMode = (newMode: GrindMode) => {
    setMode(newMode);
    // Kita set target RPM berdasarkan mode, tapi biarkan PID yang mengejarnya
    // Reset integral agar tidak terjadi "windup" saat ganti mode drastis
    integralRef.current = 0;
  };

  // Menambahkan Biji Kopi (Gangguan/Disturbance)
  const addBeans = () => {
    setBeanLevel((prev) => Math.min(prev + 100, 100)); // Penuh 100%
  };

  // Loop Fisika & PID
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isRunning) {
      interval = setInterval(() => {
        // 1. Tentukan Target
        const currentTarget = modeConfig[mode].target;
        setTargetRpm(currentTarget);

        // 2. Hitung Error
        const error = currentTarget - speedRef.current;

        // 3. Kalkulasi PID
        // Proportional
        const P = pidParams.kp * error;

        // Integral
        integralRef.current += error;
        // Anti-windup sederhana (membatasi akumulasi integral)
        if (integralRef.current > 2000) integralRef.current = 2000;
        if (integralRef.current < -2000) integralRef.current = -2000;
        const I = pidParams.ki * integralRef.current;

        // Derivative
        const D = pidParams.kd * (error - lastErrorRef.current);
        lastErrorRef.current = error;

        // Total Output PID (Sinyal ke Motor)
        let pidOutput = P + I + D;

        // Normalisasi Output ke 0-100% (Voltage motor simulasi)
        // Kita asumsikan motor butuh sinyal positif untuk berputar
        pidOutput = Math.max(0, Math.min(100, pidOutput / 50));
        setOutput(pidOutput);

        // 4. Fisika Motor & Beban
        // Friction dasar dari Burr
        let friction = modeConfig[mode].friction;

        // Beban tambahan dari biji kopi
        let beanLoad = 0;
        if (beanLevel > 0) {
          // Mengurangi biji kopi seiring waktu (digiling)
          setBeanLevel((prev) => Math.max(0, prev - 0.5));
          // Beban biji kopi sangat berat, menurunkan RPM
          beanLoad = beanLevel > 0 ? 40 : 0;
        }

        // Akselerasi Motor = (Tenaga Motor - Gesekan - Beban Biji) / Inersia
        // Faktor pengali disesuaikan agar simulasi terasa realistis
        const acceleration =
          pidOutput * 200 - friction - speedRef.current * 0.05 - beanLoad * 5;

        speedRef.current += acceleration * 0.1; // dt simulasi
        if (speedRef.current < 0) speedRef.current = 0;

        // Update State UI
        setRpm(Math.round(speedRef.current));

        // Update Grafik
        setGraphData((prev) => {
          const newData = [...prev.slice(1), speedRef.current];
          return newData;
        });
      }, 50); // Loop setiap 50ms (20 FPS)
    }

    return () => clearInterval(interval);
  }, [isRunning, mode, pidParams, beanLevel]);

  // Render Grafik Sederhana (SVG)
  const renderGraph = () => {
    const maxVal = 2500;
    const width = 100; // viewbox unit
    const height = 50; // viewbox unit

    // Titik target line
    const targetY = height - (modeConfig[mode].target / maxVal) * height;

    const points = graphData
      .map((val, idx) => {
        const x = (idx / (graphData.length - 1)) * width;
        const y = height - (val / maxVal) * height;
        return `${x},${y}`;
      })
      .join(" ");

    return (
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-full bg-slate-900 rounded border border-slate-700"
      >
        {/* Grid lines */}
        <line
          x1="0"
          y1="10"
          x2="100"
          y2="10"
          stroke="#334155"
          strokeWidth="0.5"
        />
        <line
          x1="0"
          y1="25"
          x2="100"
          y2="25"
          stroke="#334155"
          strokeWidth="0.5"
        />
        <line
          x1="0"
          y1="40"
          x2="100"
          y2="40"
          stroke="#334155"
          strokeWidth="0.5"
        />

        {/* Target Line */}
        <line
          x1="0"
          y1={targetY}
          x2="100"
          y2={targetY}
          stroke="#ef4444"
          strokeWidth="1"
          strokeDasharray="2"
          opacity="0.7"
        />

        {/* RPM Line */}
        <polyline
          points={points}
          fill="none"
          stroke="#22d3ee"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 p-4 md:p-8 font-sans">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <header className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Coffee className="text-amber-600" size={32} />
              Simulasi PID Burr Grinder
            </h1>
            <p className="text-slate-400 mt-1">
              Sistem kendali kecepatan motor (RPM) adaptif terhadap beban
              gilingan.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleReset}
              className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors border border-slate-700"
            >
              <RefreshCcw size={18} /> Reset
            </button>
            <button
              onClick={() => setIsRunning(!isRunning)}
              className={`flex items-center gap-2 px-6 py-2 rounded-lg font-bold transition-all shadow-lg ${
                isRunning
                  ? "bg-red-600 hover:bg-red-700 text-white"
                  : "bg-green-600 hover:bg-green-700 text-white"
              }`}
            >
              {isRunning ? (
                <>
                  <Pause size={18} /> Stop
                </>
              ) : (
                <>
                  <Play size={18} /> Start Motor
                </>
              )}
            </button>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Kolom Kiri: Kontrol & Mode */}
          <div className="lg:col-span-1 space-y-6">
            {/* Panel Mode */}
            <div className="bg-slate-900 p-6 rounded-xl border border-slate-800 shadow-xl">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Settings size={20} className="text-slate-400" /> Mode Kehalusan
              </h2>
              <div className="space-y-3">
                {(Object.keys(modeConfig) as GrindMode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => changeMode(m)}
                    className={`w-full p-4 rounded-lg border text-left transition-all relative overflow-hidden group ${
                      mode === m
                        ? `${modeConfig[m].border} bg-slate-800`
                        : "border-slate-700 hover:bg-slate-800 hover:border-slate-600"
                    }`}
                  >
                    <div className="flex justify-between items-center z-10 relative">
                      <span
                        className={`font-bold ${
                          mode === m ? modeConfig[m].color : "text-slate-300"
                        }`}
                      >
                        {modeConfig[m].label}
                      </span>
                      <span className="text-xs text-slate-500 bg-slate-950 px-2 py-1 rounded">
                        Target: {modeConfig[m].target} RPM
                      </span>
                    </div>
                    {/* Progress bar visual untuk friksi */}
                    <div className="absolute bottom-0 left-0 h-1 bg-slate-700 w-full">
                      <div
                        className="h-full bg-slate-500 transition-all duration-300"
                        style={{
                          width: `${(modeConfig[m].friction / 30) * 100}%`,
                        }}
                      ></div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Panel Tuning PID */}
            <div className="bg-slate-900 p-6 rounded-xl border border-slate-800 shadow-xl">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Activity size={20} className="text-blue-400" /> PID Tuning
              </h2>
              <div className="space-y-5">
                {/* KP */}
                <div>
                  <div className="flex justify-between mb-1">
                    <label className="text-sm font-medium text-slate-300">
                      Proportional (Kp)
                    </label>
                    <span className="text-xs bg-blue-900/50 text-blue-300 px-2 rounded">
                      {pidParams.kp.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="2"
                    step="0.01"
                    value={pidParams.kp}
                    onChange={(e) =>
                      setPidParams({
                        ...pidParams,
                        kp: parseFloat(e.target.value),
                      })
                    }
                    className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    Respons instan terhadap error (Tenaga utama).
                  </p>
                </div>

                {/* KI */}
                <div>
                  <div className="flex justify-between mb-1">
                    <label className="text-sm font-medium text-slate-300">
                      Integral (Ki)
                    </label>
                    <span className="text-xs bg-purple-900/50 text-purple-300 px-2 rounded">
                      {pidParams.ki.toFixed(3)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="0.2"
                    step="0.001"
                    value={pidParams.ki}
                    onChange={(e) =>
                      setPidParams({
                        ...pidParams,
                        ki: parseFloat(e.target.value),
                      })
                    }
                    className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    Mengoreksi error akumulatif (Menghilangkan offset).
                  </p>
                </div>

                {/* KD */}
                <div>
                  <div className="flex justify-between mb-1">
                    <label className="text-sm font-medium text-slate-300">
                      Derivative (Kd)
                    </label>
                    <span className="text-xs bg-emerald-900/50 text-emerald-300 px-2 rounded">
                      {pidParams.kd.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={pidParams.kd}
                    onChange={(e) =>
                      setPidParams({
                        ...pidParams,
                        kd: parseFloat(e.target.value),
                      })
                    }
                    className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    Meredam overshoot (Stabilitas).
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Kolom Tengah & Kanan: Visualisasi */}
          <div className="lg:col-span-2 space-y-6">
            {/* Dashboard Utama */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Visual Grinder */}
              <div className="bg-slate-900 p-6 rounded-xl border border-slate-800 flex flex-col items-center justify-center relative overflow-hidden">
                <div className="absolute top-2 right-2 text-xs text-slate-500 font-mono">
                  Motor DC Output
                </div>

                <div
                  className={`transition-all duration-300 ${
                    isRunning ? "opacity-100" : "opacity-50 grayscale"
                  }`}
                >
                  {/* Burr Luar (Statis) */}
                  <div className="w-48 h-48 rounded-full border-8 border-slate-600 flex items-center justify-center relative bg-slate-800">
                    {/* Biji Kopi di dalam */}
                    {beanLevel > 0 && (
                      <div className="absolute inset-0 flex items-center justify-center flex-wrap p-8 animate-pulse">
                        {Array.from({ length: Math.ceil(beanLevel / 10) }).map(
                          (_, i) => (
                            <div
                              key={i}
                              className="w-2 h-3 bg-amber-700 rounded-full m-0.5 transform rotate-12"
                            />
                          )
                        )}
                      </div>
                    )}

                    {/* Burr Dalam (Berputar) */}
                    <RotateCw
                      size={100}
                      className="text-slate-400"
                      style={{
                        animation: isRunning
                          ? `spin ${Math.max(
                              0.1,
                              2000 / (rpm || 1)
                            )}s linear infinite`
                          : "none",
                      }}
                    />
                  </div>
                </div>

                <div className="mt-4 w-full">
                  <div className="flex justify-between text-xs mb-1">
                    <span>Power Input</span>
                    <span>{(output * 100).toFixed(1)}%</span>
                  </div>
                  <div className="w-full bg-slate-700 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-amber-500 h-full transition-all duration-100"
                      style={{ width: `${output * 100}%` }}
                    ></div>
                  </div>
                </div>
              </div>

              {/* Status RPM */}
              <div className="bg-slate-900 p-6 rounded-xl border border-slate-800 flex flex-col justify-between">
                <div>
                  <h3 className="text-slate-400 text-sm font-medium uppercase tracking-wider mb-1">
                    RPM Aktual
                  </h3>
                  <div className="text-5xl font-mono font-bold text-cyan-400 tabular-nums">
                    {rpm}
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-xs text-slate-500">Target:</span>
                    <span className="text-sm font-bold text-slate-300">
                      {targetRpm} RPM
                    </span>
                  </div>
                </div>

                <div className="mt-6 space-y-2">
                  <div className="flex justify-between items-center bg-slate-800/50 p-2 rounded">
                    <span className="text-xs text-slate-400">Error</span>
                    <span
                      className={`text-sm font-mono font-bold ${
                        Math.abs(targetRpm - rpm) > 100
                          ? "text-red-400"
                          : "text-green-400"
                      }`}
                    >
                      {targetRpm - rpm}
                    </span>
                  </div>
                  <div className="flex justify-between items-center bg-slate-800/50 p-2 rounded">
                    <span className="text-xs text-slate-400">
                      Status Hopper
                    </span>
                    <span className="text-sm font-bold text-amber-500">
                      {beanLevel > 0
                        ? `${Math.round(beanLevel)}% Biji`
                        : "Kosong"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Grafik Real-time */}
            <div className="bg-slate-900 p-6 rounded-xl border border-slate-800 h-64 flex flex-col">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-slate-300 font-semibold text-sm">
                  Respons Kecepatan vs Waktu
                </h3>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 text-xs text-slate-400">
                    <div className="w-3 h-0.5 bg-red-500 opacity-70"></div>{" "}
                    Target
                  </div>
                  <div className="flex items-center gap-1 text-xs text-slate-400">
                    <div className="w-3 h-0.5 bg-cyan-400"></div> RPM
                  </div>
                </div>
              </div>
              <div className="flex-1 w-full overflow-hidden relative">
                {renderGraph()}
              </div>
            </div>

            {/* Panel Aksi (Disturbance) */}
            <div className="bg-gradient-to-r from-amber-900/30 to-amber-800/10 border border-amber-900/50 p-6 rounded-xl flex justify-between items-center">
              <div>
                <h3 className="text-amber-400 font-bold text-lg">
                  Hopper Test
                </h3>
                <p className="text-amber-200/60 text-sm max-w-md">
                  Simulasikan beban mendadak dengan menambahkan biji kopi saat
                  motor berjalan. Perhatikan bagaimana PID menstabilkan RPM
                  kembali ke target.
                </p>
              </div>
              <button
                onClick={addBeans}
                disabled={!isRunning || beanLevel > 90}
                className="bg-amber-600 hover:bg-amber-500 disabled:bg-slate-700 disabled:text-slate-500 text-white px-6 py-3 rounded-lg font-bold shadow-lg transition-transform active:scale-95 flex items-center gap-2"
              >
                <Coffee size={20} />+ Tambah Biji
              </button>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default CoffeeGrinderPID;
