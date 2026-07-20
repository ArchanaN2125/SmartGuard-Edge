import { useEffect, useMemo, useState } from 'react';
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import { Activity, AlertTriangle, Gauge, Layers3, ShieldCheck, Sparkles } from 'lucide-react';
import { AreaChart, Area, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const statusColors = {
  Normal: 'text-emerald-400',
  Warning: 'text-amber-400',
  Critical: 'text-rose-500'
};

const statusBg = {
  Normal: 'from-emerald-500/20 to-emerald-400/5',
  Warning: 'from-amber-500/20 to-amber-400/5',
  Critical: 'from-rose-500/20 to-rose-400/5'
};

function App() {
  const [sensors, setSensors] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [selectedSensor, setSelectedSensor] = useState(null);
  const [historyBySensor, setHistoryBySensor] = useState({});
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const ws = new WebSocket('ws://127.0.0.1:8000/ws/live-data');

    ws.onmessage = (event) => {
      const payload = JSON.parse(event.data);
      if (payload.type === 'snapshot') {
        setSensors(payload.sensors);
        setAlerts(payload.alerts);
        setSelectedSensor(payload.sensors[0]?.id || null);
        setHistoryBySensor(payload.history);
      }
      if (payload.type === 'update') {
        setSensors(payload.sensors);
        setAlerts(payload.alerts);
        setHistoryBySensor((prev) => ({ ...prev, [payload.sensorId]: payload.history }));
        if (payload.alert) {
          setToast({ message: `${payload.alert.sensorName}: ${payload.alert.title}`, severity: payload.alert.severity });
          setTimeout(() => setToast(null), 3000);
        }
      }
    };

    return () => ws.close();
  }, []);

  useEffect(() => {
    fetch('/api/sensors').then((r) => r.json()).then((data) => {
      setSensors(data);
      setSelectedSensor(data[0]?.id || null);
    });
    fetch('/api/alerts').then((r) => r.json()).then((data) => setAlerts(data));
  }, []);

  const selected = useMemo(() => sensors.find((sensor) => sensor.id === selectedSensor) || sensors[0], [sensors, selectedSensor]);
  const machineHealth = Math.round(sensors.reduce((acc, item) => acc + item.healthScore, 0) / Math.max(sensors.length, 1));
  const latestAlert = alerts[0];

  const chartData = useMemo(() => {
    if (!selected) return [];
    const history = historyBySensor[selected.id] || [];
    return history.map((entry, idx) => ({
      index: idx + 1,
      vibration: entry.vibration,
      frequency: entry.frequency,
      acoustic: entry.acoustic,
      temperature: entry.temperature
    }));
  }, [selected, historyBySensor]);

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-950 text-slate-100">
        <div className="mx-auto max-w-7xl px-4 py-6 lg:px-8">
          <header className="mb-6 flex flex-col gap-4 rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl shadow-cyan-950/30 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="mb-2 flex items-center gap-2 text-cyan-400">
                <ShieldCheck size={20} />
                <span className="text-sm font-semibold uppercase tracking-[0.25em]">AI at the Edge</span>
              </div>
              <h1 className="text-3xl font-semibold text-white">SmartGuard Edge</h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-400">Live structural health monitoring for heavy machinery with anomaly-aware edge intelligence.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <NavLink to="/" className={({ isActive }) => `rounded-full px-4 py-2 text-sm ${isActive ? 'bg-cyan-500/20 text-cyan-300' : 'bg-slate-800 text-slate-300'}`}>Landing</NavLink>
              <NavLink to="/dashboard" className={({ isActive }) => `rounded-full px-4 py-2 text-sm ${isActive ? 'bg-cyan-500/20 text-cyan-300' : 'bg-slate-800 text-slate-300'}`}>Dashboard</NavLink>
              <NavLink to="/alerts" className={({ isActive }) => `rounded-full px-4 py-2 text-sm ${isActive ? 'bg-cyan-500/20 text-cyan-300' : 'bg-slate-800 text-slate-300'}`}>Alerts</NavLink>
            </div>
          </header>

          {toast && (
            <div className={`mb-4 rounded-2xl border px-4 py-3 text-sm ${toast.severity === 'Critical' ? 'border-rose-500/40 bg-rose-500/10 text-rose-200' : 'border-amber-500/40 bg-amber-500/10 text-amber-200'}`}>
              <div className="flex items-center gap-2"><AlertTriangle size={16} /> {toast.message}</div>
            </div>
          )}

          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/dashboard" element={(
              <>
                <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
                  <section className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl shadow-slate-950/40">
                    <div className="mb-4 flex items-center justify-between">
                      <div>
                        <p className="text-sm text-slate-400">Machine health overview</p>
                        <h2 className="text-xl font-semibold text-white">Digital twin</h2>
                      </div>
                      <div className="rounded-full bg-slate-800 px-3 py-1 text-sm text-slate-300">Crane boom • 4 nodes</div>
                    </div>

                    <div className="rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-950 to-slate-900 p-6">
                      <svg viewBox="0 0 500 300" className="w-full">
                        <rect x="60" y="80" width="360" height="140" rx="20" fill="#0f172a" stroke="#334155" />
                        <rect x="120" y="110" width="120" height="20" rx="10" fill="#1e293b" />
                        <rect x="240" y="90" width="140" height="20" rx="10" fill="#1e293b" />
                        <path d="M170 130 L330 130 L380 80" stroke="#64748b" strokeWidth="10" strokeLinecap="round" />
                        <circle cx="170" cy="130" r="12" fill={selected?.status === 'Critical' ? '#ef4444' : selected?.status === 'Warning' ? '#f59e0b' : '#34d399'} />
                        <circle cx="250" cy="130" r="12" fill={sensors[1]?.status === 'Critical' ? '#ef4444' : sensors[1]?.status === 'Warning' ? '#f59e0b' : '#34d399'} />
                        <circle cx="330" cy="130" r="12" fill={sensors[2]?.status === 'Critical' ? '#ef4444' : sensors[2]?.status === 'Warning' ? '#f59e0b' : '#34d399'} />
                        <circle cx="380" cy="80" r="12" fill={sensors[3]?.status === 'Critical' ? '#ef4444' : sensors[3]?.status === 'Warning' ? '#f59e0b' : '#34d399'} />
                        <text x="165" y="165" textAnchor="middle" fontSize="12" fill="#e2e8f0">Boom Joint</text>
                        <text x="250" y="165" textAnchor="middle" fontSize="12" fill="#e2e8f0">Main Bearing</text>
                        <text x="330" y="165" textAnchor="middle" fontSize="12" fill="#e2e8f0">Chassis</text>
                        <text x="380" y="65" textAnchor="middle" fontSize="12" fill="#e2e8f0">Hydraulic Arm</text>
                      </svg>
                    </div>
                  </section>

                  <section className="space-y-6">
                    <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl shadow-slate-950/40">
                      <div className="mb-4 flex items-center justify-between">
                        <div>
                          <p className="text-sm text-slate-400">Overall health score</p>
                          <h2 className="text-xl font-semibold text-white">Machine confidence</h2>
                        </div>
                        <Gauge className="text-cyan-400" />
                      </div>
                      <div className="rounded-2xl bg-gradient-to-br from-cyan-500/20 to-slate-800 p-6 text-center">
                        <div className="text-5xl font-semibold text-white">{machineHealth}</div>
                        <div className="mt-2 text-sm text-slate-300">/100</div>
                      </div>
                    </div>

                    <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl shadow-slate-950/40">
                      <div className="mb-4 flex items-center justify-between">
                        <div>
                          <p className="text-sm text-slate-400">Latest event</p>
                          <h2 className="text-xl font-semibold text-white">Alert feed</h2>
                        </div>
                        <AlertTriangle className="text-orange-400" />
                      </div>
                      <div className="space-y-2 text-sm text-slate-300">
                        {latestAlert ? (
                          <div className="rounded-2xl border border-slate-800 bg-slate-800/70 p-3">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold">{latestAlert.sensorName}</span>
                              <span className={`rounded-full px-2 py-1 text-xs ${latestAlert.severity === 'Critical' ? 'bg-rose-500/20 text-rose-200' : 'bg-amber-500/20 text-amber-200'}`}>{latestAlert.severity}</span>
                            </div>
                            <div className="mt-2 text-slate-400">{latestAlert.title}</div>
                          </div>
                        ) : <div className="text-slate-500">No alerts yet.</div>}
                      </div>
                    </div>
                  </section>
                </div>

                <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
                  <section className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl shadow-slate-950/40">
                    <div className="mb-4 flex items-center justify-between">
                      <div>
                        <p className="text-sm text-slate-400">Live telemetry</p>
                        <h2 className="text-xl font-semibold text-white">Sensor health matrix</h2>
                      </div>
                      <Layers3 className="text-cyan-400" />
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      {sensors.map((sensor) => (
                        <button key={sensor.id} onClick={() => setSelectedSensor(sensor.id)} className={`rounded-2xl border p-4 text-left transition ${selectedSensor === sensor.id ? 'border-cyan-400/40 bg-cyan-500/10' : 'border-slate-800 bg-slate-800/60'}`}>
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-white">{sensor.name}</span>
                            <span className={`text-sm font-medium ${statusColors[sensor.status]}`}>{sensor.status}</span>
                          </div>
                          <div className="mt-3 h-2 rounded-full bg-slate-700">
                            <div className={`h-2 rounded-full ${sensor.status === 'Critical' ? 'bg-rose-500' : sensor.status === 'Warning' ? 'bg-amber-400' : 'bg-emerald-400'}`} style={{ width: `${sensor.healthScore}%` }} />
                          </div>
                          <div className="mt-3 text-sm text-slate-400">Score {sensor.healthScore}/100 • {sensor.predictedFault}</div>
                        </button>
                      ))}
                    </div>
                  </section>

                  <section className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl shadow-slate-950/40">
                    <div className="mb-4 flex items-center justify-between">
                      <div>
                        <p className="text-sm text-slate-400">Predictive maintenance</p>
                        <h2 className="text-xl font-semibold text-white">Remaining useful life</h2>
                      </div>
                      <Sparkles className="text-fuchsia-400" />
                    </div>
                    <div className="space-y-3">
                      {sensors.map((sensor) => (
                        <div key={sensor.id} className="rounded-2xl border border-slate-800 bg-slate-800/70 p-3">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium text-white">{sensor.name}</span>
                            <span className={`font-semibold ${statusColors[sensor.status]}`}>{sensor.status}</span>
                          </div>
                          <div className="mt-2 text-xs text-slate-400">RUL {sensor.remainingLife}h • {sensor.recommendedAction}</div>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>

                <div className="mt-6 rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl shadow-slate-950/40">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <p className="text-sm text-slate-400">Windowed behavior</p>
                      <h2 className="text-xl font-semibold text-white">{selected?.name || 'Sensor'} trend view</h2>
                    </div>
                    <div className="text-sm text-slate-400">Tap a sensor card to inspect its streams</div>
                  </div>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData}>
                        <defs>
                          <linearGradient id="colorVibration" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.8} />
                            <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.1} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                        <XAxis dataKey="index" stroke="#94a3b8" />
                        <YAxis stroke="#94a3b8" />
                        <Tooltip />
                        <Area type="monotone" dataKey="vibration" stroke="#38bdf8" fillOpacity={1} fill="url(#colorVibration)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </>
            )} />
            <Route path="/alerts" element={<AlertsPage alerts={alerts} />} />
          </Routes>
        </div>
      </div>
    </BrowserRouter>
  );
}

function LandingPage() {
  return (
    <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8 shadow-2xl shadow-slate-950/40">
      <div className="max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-cyan-400">Industrial AI prototype</p>
        <h2 className="mt-3 text-3xl font-semibold text-white">Predict failures before they happen.</h2>
        <p className="mt-4 text-lg text-slate-400">SmartGuard Edge fuses simulated edge telemetry, a trained anomaly model, and a live digital twin to surface fatigue risk for cranes, excavators, and drilling rigs.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a href="/dashboard" className="rounded-full bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950">Open live dashboard</a>
          <a href="/alerts" className="rounded-full border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-100">Review alerts log</a>
        </div>
      </div>
    </div>
  );
}

function AlertsPage({ alerts }) {
  return (
    <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl shadow-slate-950/40">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-400">Historical alert stream</p>
          <h2 className="text-xl font-semibold text-white">Alert log</h2>
        </div>
        <div className="rounded-full bg-slate-800 px-3 py-1 text-sm text-slate-300">{alerts.length} events</div>
      </div>
      <div className="space-y-3">
        {alerts.map((alert) => (
          <div key={alert.id} className="rounded-2xl border border-slate-800 bg-slate-800/70 p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-white">{alert.sensorName}</div>
                <div className="text-sm text-slate-400">{alert.title}</div>
              </div>
              <div className="text-right text-sm">
                <div className={`rounded-full px-2 py-1 ${alert.severity === 'Critical' ? 'bg-rose-500/20 text-rose-200' : 'bg-amber-500/20 text-amber-200'}`}>{alert.severity}</div>
                <div className="mt-2 text-slate-400">{alert.status}</div>
              </div>
            </div>
            <div className="mt-3 text-xs text-slate-500">{new Date(alert.timestamp).toLocaleString()}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
