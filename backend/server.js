import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import { spawnSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

const server = createServer(app);
const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (request, socket, head) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  if (pathname === '/ws/live-data') {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  } else {
    socket.destroy();
  }
});

const sensors = [
  { id: 'boom', name: 'Boom Joint', status: 'Normal', healthScore: 94, predictedFault: 'None', remainingLife: 180, recommendedAction: 'Routine inspection', history: [] },
  { id: 'bearing', name: 'Main Bearing', status: 'Normal', healthScore: 90, predictedFault: 'None', remainingLife: 168, recommendedAction: 'Lubrication', history: [] },
  { id: 'chassis', name: 'Chassis', status: 'Normal', healthScore: 92, predictedFault: 'None', remainingLife: 175, recommendedAction: 'Tighten mounts', history: [] },
  { id: 'hydraulic', name: 'Hydraulic Arm', status: 'Normal', healthScore: 91, predictedFault: 'None', remainingLife: 172, recommendedAction: 'Pressure check', history: [] }
];

const alertsPath = path.join(__dirname, 'alerts.json');
const alerts = JSON.parse(fs.existsSync(alertsPath) ? fs.readFileSync(alertsPath, 'utf8') : '[]');
let alertCounter = alerts.length;

function persistAlerts() {
  fs.writeFileSync(alertsPath, JSON.stringify(alerts, null, 2));
}

function makeReading(sensor, index) {
  const base = 1.5 + Math.sin(index / 6 + sensor.id.length) * 0.6 + Math.random() * 0.2;
  const wave = base + (sensor.id === 'bearing' && index % 17 === 0 ? 1.4 : 0) + (sensor.id === 'boom' && index % 29 === 0 ? 0.9 : 0);
  const freq = 28 + Math.sin(index / 10) * 3 + (sensor.id === 'hydraulic' && index % 11 === 0 ? 6 : 0) + (sensor.id === 'chassis' && index % 19 === 0 ? 4 : 0);
  const acoustic = 55 + Math.sin(index / 8) * 6 + (sensor.id === 'boom' && index % 19 === 0 ? 12 : 0) + (sensor.id === 'bearing' && index % 23 === 0 ? 10 : 0);
  const temp = 38 + Math.cos(index / 7) * 2 + (sensor.id === 'chassis' && index % 23 === 0 ? 5 : 0);
  return { timestamp: new Date().toISOString(), vibration: Number(wave.toFixed(2)), frequency: Number(freq.toFixed(1)), acoustic: Number(acoustic.toFixed(1)), temperature: Number(temp.toFixed(1)) };
}

function runInference(history) {
  const window = history.slice(-12).map((entry) => ({
    vibration: entry.vibration,
    frequency: entry.frequency,
    acoustic: entry.acoustic,
    temperature: entry.temperature
  }));

  const result = spawnSync('python', [path.join(__dirname, '..', 'ml', 'infer_model.py'), JSON.stringify(window)], {
    encoding: 'utf8',
    cwd: path.join(__dirname, '..')
  });

  if (result.status !== 0) {
    return { status: 'Normal', healthScore: 92, predictedFault: 'No anomaly', remainingLife: 168, recommendedAction: 'Routine maintenance' };
  }

  try {
    return JSON.parse(result.stdout.trim());
  } catch (error) {
    return { status: 'Normal', healthScore: 92, predictedFault: 'No anomaly', remainingLife: 168, recommendedAction: 'Routine maintenance' };
  }
}

function evaluateSensor(sensor, history) {
  const latest = history[history.length - 1];
  if (!latest) return sensor;

  const inference = runInference(history);
  const status = inference.status;
  const healthScore = Math.max(55, Math.round(inference.healthScore));
  const predictedFault = inference.predictedFault;
  const remainingLife = status === 'Critical' ? 24 : status === 'Warning' ? 72 : 168;
  const recommendedAction = status === 'Critical' ? 'Immediate shutdown and inspection' : status === 'Warning' ? 'Inspect lubrication and mounts' : 'Routine maintenance';
  return { ...sensor, status, healthScore, predictedFault, remainingLife, recommendedAction };
}

function pushSnapshot() {
  const snapshot = sensors.map((sensor) => ({ ...sensor, history: sensor.history.slice(-20) }));
  const payload = { type: 'snapshot', sensors: snapshot, alerts, history: Object.fromEntries(sensors.map((s) => [s.id, s.history.slice(-20)])) };
  wss.clients.forEach((client) => client.send(JSON.stringify(payload)));
}

function pushUpdate(sensorId, alert) {
  const sensor = sensors.find((item) => item.id === sensorId);
  if (!sensor) return;
  const snapshot = sensors.map((item) => ({ ...item, history: item.history.slice(-20) }));
  const payload = { type: 'update', sensorId, sensors: snapshot, alerts, history: Object.fromEntries(sensors.map((s) => [s.id, s.history.slice(-20)])), alert };
  wss.clients.forEach((client) => client.send(JSON.stringify(payload)));
}

function advanceSimulation() {
  sensors.forEach((sensor, idx) => {
    const reading = makeReading(sensor, Date.now() / 1000 + idx);
    sensor.history.push(reading);
    if (sensor.history.length > 50) sensor.history.shift();
  });

  sensors.forEach((sensor, idx) => {
    const updated = evaluateSensor(sensor, sensor.history);
    sensors[idx] = updated;
  });

  const unacknowledged = alerts.filter((alert) => !alert.acknowledged);
  if (!unacknowledged.length && Math.random() > 0.85) {
    const target = sensors[Math.floor(Math.random() * sensors.length)];
    const title = target.status === 'Critical' ? 'Critical anomaly pattern' : 'Emerging vibration irregularity';
    const alert = {
      id: ++alertCounter,
      sensorId: target.id,
      sensorName: target.name,
      severity: target.status,
      title,
      timestamp: new Date().toISOString(),
      acknowledged: false,
      status: 'Open'
    };
    alerts.unshift(alert);
    if (alerts.length > 8) alerts.pop();
    persistAlerts();
    pushUpdate(target.id, alert);
  } else {
    pushSnapshot();
  }
}

setInterval(advanceSimulation, 1800);

app.get('/api/sensors', (req, res) => {
  res.json(sensors.map((sensor) => ({ ...sensor, history: undefined })));
});

app.get('/api/sensors/:id/history', (req, res) => {
  const sensor = sensors.find((item) => item.id === req.params.id);
  if (!sensor) return res.status(404).json({ error: 'Sensor not found' });
  res.json(sensor.history);
});

app.get('/api/alerts', (req, res) => {
  res.json(alerts);
});

app.post('/api/alerts/:id/acknowledge', (req, res) => {
  const alert = alerts.find((item) => item.id === Number(req.params.id));
  if (!alert) return res.status(404).json({ error: 'Alert not found' });
  alert.acknowledged = true;
  alert.status = 'Acknowledged';
  persistAlerts();
  res.json(alert);
});

wss.on('connection', (ws) => {
  pushSnapshot();
});

app.get('/', (req, res) => {
  res.send('SmartGuard Edge API running');
});

server.listen(8000, '127.0.0.1', () => {
  console.log('SmartGuard Edge backend listening on http://127.0.0.1:8000');
});
