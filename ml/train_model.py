from pathlib import Path

import joblib
import numpy as np
from sklearn.ensemble import IsolationForest

DATA_DIR = Path(__file__).resolve().parent
MODEL_PATH = DATA_DIR / 'model' / 'isolation_forest.joblib'


def window_features(series, window=12):
    arr = np.array(series, dtype=float)
    if len(arr) < window:
        arr = np.pad(arr, (window - len(arr), 0), mode='edge')
    windowed = arr[-window:]
    return np.array([
        float(np.mean(windowed)),
        float(np.std(windowed)),
        float(np.max(windowed) - np.min(windowed)),
        float(np.ptp(windowed))
    ])


def generate_synthetic_data(samples=2000, anomalies=180):
    rng = np.random.default_rng(7)
    rows = []
    for i in range(samples):
        normal = np.sin(i / 7) + rng.normal(0, 0.08)
        if i < anomalies:
            normal += rng.choice([0.8, -0.9, 1.2]) + rng.normal(0, 0.2)
        rows.append(normal)

    X = []
    for i in range(len(rows) - 12):
        window = rows[i:i + 12]
        X.append(window_features(window))
    return np.array(X)


def build_model():
    X = generate_synthetic_data()
    clf = IsolationForest(n_estimators=200, contamination=0.07, random_state=7, n_jobs=-1)
    clf.fit(X)
    joblib.dump(clf, MODEL_PATH)
    return clf


if __name__ == '__main__':
    build_model()
    print(f'Model saved to {MODEL_PATH}')
