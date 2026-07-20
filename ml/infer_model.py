import json
import sys
from pathlib import Path

import joblib
import numpy as np

MODEL_PATH = Path(__file__).resolve().parent / 'model' / 'isolation_forest.joblib'


def window_features(series):
    arr = np.array(series, dtype=float)
    if len(arr) < 12:
        arr = np.pad(arr, (12 - len(arr), 0), mode='edge')
    windowed = arr[-12:]
    return np.array([
        float(np.mean(windowed)),
        float(np.std(windowed)),
        float(np.max(windowed) - np.min(windowed)),
        float(np.ptp(windowed))
    ]).reshape(1, -1)


def infer(payload):
    clf = joblib.load(MODEL_PATH)
    features = []
    for window in payload:
        features.append([
            window['vibration'],
            window['frequency'],
            window['acoustic'],
            window['temperature'],
        ])
    values = np.array(features, dtype=float)
    if len(values) < 12:
        values = np.pad(values, ((12 - len(values), 0), (0, 0)), mode='edge')
    if values.shape[0] > 12:
        values = values[-12:]
    vector = np.array([
        float(np.mean(values[:, 0])),
        float(np.std(values[:, 0])),
        float(np.max(values[:, 0]) - np.min(values[:, 0])),
        float(np.ptp(values[:, 0]))
    ]).reshape(1, -1)
    score = clf.decision_function(vector)[0]
    pred = clf.predict(vector)[0]
    health = max(55, min(100, int(round(100 - (abs(score) * 11)))))
    if pred == -1:
        status = 'Critical' if health < 74 else 'Warning'
        predicted_fault = 'Possible bearing wear' if status == 'Warning' else 'Vibration irregularity detected'
    else:
        status = 'Normal'
        predicted_fault = 'No anomaly'
    return {
        'status': status,
        'healthScore': health,
        'predictedFault': predicted_fault,
        'remainingLife': 24 if status == 'Critical' else 72 if status == 'Warning' else 168,
        'recommendedAction': 'Immediate shutdown and inspection' if status == 'Critical' else 'Inspect lubrication and mounts' if status == 'Warning' else 'Routine maintenance'
    }


if __name__ == '__main__':
    payload = json.loads(sys.argv[1])
    result = infer(payload)
    print(json.dumps(result))
