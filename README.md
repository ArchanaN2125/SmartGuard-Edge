# SmartGuard Edge

SmartGuard Edge is a hackathon-style prototype for AI-powered structural health monitoring of industrial machinery. It combines a React dashboard, a Node.js/WebSocket backend, and a trained Python anomaly detection model to simulate real-time monitoring for cranes and excavators.

## Features
- Live digital twin with sensor health states
- Real-time telemetry charts using Recharts
- Simulated sensor nodes with streaming data
- Lightweight ML anomaly scoring with Isolation Forest
- Alert feed with acknowledgment endpoint
- Predictive maintenance cards and health score view

## Project structure
- frontend: React + Vite + Tailwind + Recharts
- backend: Express + WebSocket server
- ml: synthetic training script and serialized model

## Setup

### 1) Install frontend dependencies
```bash
cd frontend
npm install
```

### 2) Install backend dependencies
```bash
cd backend
npm install
```

### 3) Train the ML model
```bash
cd ml
python train_model.py
```

### 4) Run the backend
```bash
cd backend
npm start
```

### 5) Run the frontend
```bash
cd frontend
npm run dev
```

Open http://localhost:5173 to view the dashboard.

## API overview
- GET /api/sensors
- GET /api/sensors/:id/history
- GET /api/alerts
- POST /api/alerts/:id/acknowledge
- WS /ws/live-data
