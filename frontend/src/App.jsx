import { useState, useRef, useEffect, useCallback } from 'react';
import './App.css';

const API_BASE = 'http://localhost:8000';

const DEFAULT_MATRIX = `0, 10, 15, 20, 25
10, 0, 35, 25, 30
15, 35, 0, 30, 20
20, 25, 30, 0, 15
25, 30, 20, 15, 0`;

function parseMatrix(text) {
  return text
    .trim()
    .split('\n')
    .map(row => row.split(',').map(v => parseFloat(v.trim())));
}

/* ─────────────────── Convergence Chart ─────────────────── */
function ConvergenceChart({ data, color = '#000000', label = '' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!data || data.length === 0) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    const W = rect.width;
    const H = rect.height;
    const pad = { top: 30, right: 20, bottom: 40, left: 60 };

    const values = data.map(d => d.best_length);
    const minV = Math.min(...values) * 0.95;
    const maxV = Math.max(...values) * 1.05;

    ctx.clearRect(0, 0, W, H);

    // Grid lines
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + ((H - pad.top - pad.bottom) * i) / 4;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(W - pad.right, y);
      ctx.stroke();
    }

    // Y-axis labels
    ctx.fillStyle = '#64748b';
    ctx.font = '10px JetBrains Mono, monospace';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + ((H - pad.top - pad.bottom) * i) / 4;
      const val = maxV - ((maxV - minV) * i) / 4;
      ctx.fillText(val.toFixed(1), pad.left - 8, y + 3);
    }

    // X-axis labels
    ctx.textAlign = 'center';
    const step = Math.ceil(data.length / 6);
    for (let i = 0; i < data.length; i += step) {
      const x =
        pad.left +
        ((W - pad.left - pad.right) * i) / (data.length - 1 || 1);
      ctx.fillText(data[i].iteration, x, H - pad.bottom + 18);
    }

    // Axis labels
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Iteration', W / 2, H - 5);

    ctx.save();
    ctx.translate(12, H / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('Best Length', 0, 0);
    ctx.restore();

    // Title
    ctx.fillStyle = '#0f172a';
    ctx.font = '600 11px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, pad.left, 16);

    // Line
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    for (let i = 0; i < values.length; i++) {
      const x =
        pad.left +
        ((W - pad.left - pad.right) * i) / (values.length - 1 || 1);
      const y =
        pad.top +
        ((maxV - values[i]) / (maxV - minV || 1)) *
          (H - pad.top - pad.bottom);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Fill underneath
    const lastX =
      pad.left +
      ((W - pad.left - pad.right) * (values.length - 1)) /
        (values.length - 1 || 1);
    const lastY =
      pad.top +
      ((maxV - values[values.length - 1]) / (maxV - minV || 1)) *
        (H - pad.top - pad.bottom);
    ctx.lineTo(lastX, H - pad.bottom);
    ctx.lineTo(pad.left, H - pad.bottom);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, pad.top, 0, H - pad.bottom);
    grad.addColorStop(0, color + '30');
    grad.addColorStop(1, color + '00');
    ctx.fillStyle = grad;
    ctx.fill();
  }, [data, color, label]);

  return (
    <div className="chart-container">
      <canvas ref={canvasRef} />
    </div>
  );
}

/* ─────────────────── Graph Visualization ─────────────────── */
function GraphVis({ tour, nCities }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!tour || nCities === 0) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    const W = rect.width;
    const H = rect.height;
    const cx = W / 2;
    const cy = H / 2;
    const R = Math.min(W, H) / 2 - 40;

    // Node positions in a circle
    const positions = [];
    for (let i = 0; i < nCities; i++) {
      const angle = (2 * Math.PI * i) / nCities - Math.PI / 2;
      positions.push({ x: cx + R * Math.cos(angle), y: cy + R * Math.sin(angle) });
    }

    ctx.clearRect(0, 0, W, H);

    // Draw all edges light
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 1;
    for (let i = 0; i < nCities; i++) {
      for (let j = i + 1; j < nCities; j++) {
        ctx.beginPath();
        ctx.moveTo(positions[i].x, positions[i].y);
        ctx.lineTo(positions[j].x, positions[j].y);
        ctx.stroke();
      }
    }

    // Draw tour edges
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = 'rgba(0,0,0,0.1)';
    ctx.shadowBlur = 8;
    for (let i = 0; i < tour.length - 1; i++) {
      const from = positions[tour[i]];
      const to = positions[tour[i + 1]];
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;

    // Draw arrow heads
    ctx.fillStyle = '#000000';
    for (let i = 0; i < tour.length - 1; i++) {
      const from = positions[tour[i]];
      const to = positions[tour[i + 1]];
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const len = Math.sqrt(dx * dx + dy * dy);
      const nx = dx / len;
      const ny = dy / len;
      const arrowX = from.x + nx * (len - 18);
      const arrowY = from.y + ny * (len - 18);
      const size = 6;
      ctx.beginPath();
      ctx.moveTo(arrowX + nx * size, arrowY + ny * size);
      ctx.lineTo(arrowX - ny * size * 0.5, arrowY + nx * size * 0.5);
      ctx.lineTo(arrowX + ny * size * 0.5, arrowY - nx * size * 0.5);
      ctx.fill();
    }

    // Draw nodes
    for (let i = 0; i < nCities; i++) {
      const { x, y } = positions[i];
      // Node circle
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, 2 * Math.PI);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = i === tour[0] ? '#10b981' : '#000000';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = i === tour[0] ? '#10b981' : '#0f172a';
      ctx.font = '600 12px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(i, x, y);
    }
  }, [tour, nCities]);

  return (
    <div className="graph-vis">
      <canvas ref={canvasRef} />
    </div>
  );
}

/* ─────────────────── Comparison Chart ─────────────────── */
function ComparisonChart({ asData, mmasData }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!asData || !mmasData || asData.length === 0) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    const W = rect.width;
    const H = rect.height;
    const pad = { top: 30, right: 20, bottom: 40, left: 60 };

    const allValues = [
      ...asData.map(d => d.best_length),
      ...mmasData.map(d => d.best_length),
    ];
    const minV = Math.min(...allValues) * 0.95;
    const maxV = Math.max(...allValues) * 1.05;

    ctx.clearRect(0, 0, W, H);

    // Grid
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + ((H - pad.top - pad.bottom) * i) / 4;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(W - pad.right, y);
      ctx.stroke();
    }

    // Y labels
    ctx.fillStyle = '#8888a0';
    ctx.font = '10px JetBrains Mono, monospace';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + ((H - pad.top - pad.bottom) * i) / 4;
      const val = maxV - ((maxV - minV) * i) / 4;
      ctx.fillText(val.toFixed(1), pad.left - 8, y + 3);
    }

    // X labels
    ctx.textAlign = 'center';
    const maxLen = Math.max(asData.length, mmasData.length);
    const step = Math.ceil(maxLen / 6);
    for (let i = 0; i < maxLen; i += step) {
      const x =
        pad.left + ((W - pad.left - pad.right) * i) / (maxLen - 1 || 1);
      ctx.fillText(i + 1, x, H - pad.bottom + 18);
    }

    const drawLine = (data, col) => {
      const vals = data.map(d => d.best_length);
      ctx.beginPath();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      for (let i = 0; i < vals.length; i++) {
        const x =
          pad.left +
          ((W - pad.left - pad.right) * i) / (vals.length - 1 || 1);
        const y =
          pad.top +
          ((maxV - vals[i]) / (maxV - minV || 1)) *
            (H - pad.top - pad.bottom);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    drawLine(asData, '#000000');
    drawLine(mmasData, '#22c55e');

    // Legend
    const lx = pad.left + 10;
    ctx.fillStyle = '#000000';
    ctx.fillRect(lx, 8, 12, 3);
    ctx.fillStyle = '#0f172a';
    ctx.font = '500 10px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('AS', lx + 17, 13);

    ctx.fillStyle = '#22c55e';
    ctx.fillRect(lx + 45, 8, 12, 3);
    ctx.fillStyle = '#0f172a';
    ctx.fillText('MMAS', lx + 62, 13);
  }, [asData, mmasData]);

  return (
    <div className="chart-container">
      <canvas ref={canvasRef} />
    </div>
  );
}

/* ─────────────────── Tour Display ─────────────────── */
function TourDisplay({ tour }) {
  if (!tour) return null;
  return (
    <div className="tour-path">
      {tour.map((node, i) => (
        <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <span className="tour-node">{node}</span>
          {i < tour.length - 1 && <span className="tour-arrow">→</span>}
        </span>
      ))}
    </div>
  );
}

/* ─────────────────── Result Panel ─────────────────── */
function ResultPanel({ result, color = '#000000' }) {
  if (!result) return null;
  const nCities = result.parameters?.n_ants
    ? result.best_tour.length - 1
    : result.best_tour.length - 1;

  return (
    <div className="fade-in">
      <div className="section">
        <div className="grid-3" style={{ marginBottom: '1rem' }}>
          <div className="metric">
            <div className="metric-value accent">{result.best_length.toFixed(2)}</div>
            <div className="metric-label">Best Tour Length</div>
          </div>
          <div className="metric">
            <div className="metric-value green">{result.execution_time}s</div>
            <div className="metric-label">Execution Time</div>
          </div>
          <div className="metric">
            <div className="metric-value orange">{result.convergence.length}</div>
            <div className="metric-label">Iterations Run</div>
          </div>
        </div>
      </div>

      <div className="section">
        <div className="section-title">Optimal Tour</div>
        <TourDisplay tour={result.best_tour} />
      </div>

      <div className="grid-2 section">
        <div>
          <div className="section-title">Graph Visualization</div>
          <GraphVis tour={result.best_tour} nCities={nCities} />
        </div>
        <div>
          <div className="section-title">Convergence</div>
          <ConvergenceChart
            data={result.convergence}
            color={color}
            label={result.algorithm}
          />
        </div>
      </div>
    </div>
  );
}

/* ─────────────────── Params Form ─────────────────── */
function ParamsForm({ params, setParams, extra = false }) {
  const update = (key, val) => setParams(p => ({ ...p, [key]: val }));

  return (
    <div className="card section">
      <div className="card-title">Parameters</div>
      <div className="grid-4" style={{ marginBottom: '1rem' }}>
        <div className="form-group">
          <label className="form-label">Ants</label>
          <input
            className="form-input"
            type="number"
            value={params.n_ants}
            onChange={e => update('n_ants', parseInt(e.target.value) || 1)}
          />
        </div>
        <div className="form-group">
          <label className="form-label">Iterations</label>
          <input
            className="form-input"
            type="number"
            value={params.n_iterations}
            onChange={e => update('n_iterations', parseInt(e.target.value) || 1)}
          />
        </div>
        <div className="form-group">
          <label className="form-label">Alpha (α)</label>
          <input
            className="form-input"
            type="number"
            step="0.1"
            value={params.alpha}
            onChange={e => update('alpha', parseFloat(e.target.value) || 0)}
          />
        </div>
        <div className="form-group">
          <label className="form-label">Beta (β)</label>
          <input
            className="form-input"
            type="number"
            step="0.1"
            value={params.beta}
            onChange={e => update('beta', parseFloat(e.target.value) || 0)}
          />
        </div>
      </div>
      <div className="grid-4">
        <div className="form-group">
          <label className="form-label">Evaporation (ρ)</label>
          <input
            className="form-input"
            type="number"
            step="0.05"
            value={params.rho}
            onChange={e => update('rho', parseFloat(e.target.value) || 0)}
          />
        </div>
        <div className="form-group">
          <label className="form-label">Q</label>
          <input
            className="form-input"
            type="number"
            step="0.1"
            value={params.Q}
            onChange={e => update('Q', parseFloat(e.target.value) || 0)}
          />
        </div>
        <div className="form-group">
          <label className="form-label">Init Pheromone</label>
          <input
            className="form-input"
            type="number"
            step="0.01"
            value={params.initial_pheromone}
            onChange={e =>
              update('initial_pheromone', parseFloat(e.target.value) || 0)
            }
          />
        </div>
        {extra && (
          <div className="form-group">
            <label className="form-label">τ_min</label>
            <input
              className="form-input"
              type="number"
              step="0.01"
              value={params.tau_min}
              onChange={e =>
                update('tau_min', parseFloat(e.target.value) || 0)
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}

/* ─────────────────── Main App ─────────────────── */
export default function App() {
  const [tab, setTab] = useState('as');
  const [matrix, setMatrix] = useState(DEFAULT_MATRIX);
  const [params, setParams] = useState({
    n_ants: 10,
    n_iterations: 100,
    alpha: 1.0,
    beta: 2.0,
    rho: 0.5,
    Q: 1.0,
    initial_pheromone: 0.1,
    tau_min: 0.01,
  });
  const [loading, setLoading] = useState(false);
  const [asResult, setAsResult] = useState(null);
  const [mmasResult, setMmasResult] = useState(null);
  const [compareData, setCompareData] = useState(null);

  const runAS = useCallback(async () => {
    setLoading(true);
    setAsResult(null);
    try {
      const res = await fetch(`${API_BASE}/api/ant-system`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ distance_matrix: parseMatrix(matrix), ...params }),
      });
      const data = await res.json();
      setAsResult(data);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  }, [matrix, params]);

  const runMMAS = useCallback(async () => {
    setLoading(true);
    setMmasResult(null);
    try {
      const res = await fetch(`${API_BASE}/api/max-min`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ distance_matrix: parseMatrix(matrix), ...params }),
      });
      const data = await res.json();
      setMmasResult(data);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  }, [matrix, params]);

  const runCompare = useCallback(async () => {
    setLoading(true);
    setCompareData(null);
    try {
      const res = await fetch(`${API_BASE}/api/compare`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ distance_matrix: parseMatrix(matrix), ...params }),
      });
      const data = await res.json();
      setCompareData(data);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  }, [matrix, params]);

  return (
    <div className="app">
      <header className="header">
        <div className="header-inner">
          <div className="header-logo">
            <div className="header-icon">🐜</div>
            <h1>
              ACO Lab <span>· Ant Colony Optimization</span>
            </h1>
          </div>
          <span className="header-badge">Lab 7</span>
        </div>
      </header>

      <main className="main">
        {/* Tab Bar */}
        <div className="tabs">
          <button
            className={`tab ${tab === 'as' ? 'active' : ''}`}
            onClick={() => setTab('as')}
          >
            Ant System
          </button>
          <button
            className={`tab ${tab === 'mmas' ? 'active' : ''}`}
            onClick={() => setTab('mmas')}
          >
            Max-Min AS
          </button>
          <button
            className={`tab ${tab === 'compare' ? 'active' : ''}`}
            onClick={() => setTab('compare')}
          >
            Compare
          </button>
        </div>

        {/* Distance Matrix Input */}
        <div className="card section">
          <div className="card-title">Distance Matrix</div>
          <textarea
            className="form-input"
            value={matrix}
            onChange={e => setMatrix(e.target.value)}
            placeholder="Enter comma-separated rows..."
            style={{ width: '100%' }}
          />
        </div>

        {/* Params */}
        <ParamsForm
          params={params}
          setParams={setParams}
          extra={tab === 'mmas' || tab === 'compare'}
        />

        {/* Run Button */}
        <div className="section" style={{ display: 'flex', gap: '0.75rem' }}>
          <button
            className="btn btn-primary"
            disabled={loading}
            onClick={
              tab === 'as' ? runAS : tab === 'mmas' ? runMMAS : runCompare
            }
          >
            {loading && <span className="spinner" />}
            {loading
              ? 'Running...'
              : tab === 'compare'
              ? 'Run Both & Compare'
              : `Run ${tab === 'as' ? 'Ant System' : 'Max-Min AS'}`}
          </button>
        </div>

        {/* ─── AS Results ────── */}
        {tab === 'as' && asResult && (
          <ResultPanel result={asResult} color="#000000" />
        )}

        {/* ─── MMAS Results ────── */}
        {tab === 'mmas' && mmasResult && (
          <ResultPanel result={mmasResult} color="#22c55e" />
        )}

        {/* ─── Compare Results ────── */}
        {tab === 'compare' && compareData && (
          <div className="fade-in">
            <div className="section">
              <div className="section-title">Comparison Summary</div>
              <div className="card">
                <table className="compare-table">
                  <thead>
                    <tr>
                      <th>Metric</th>
                      <th>Ant System</th>
                      <th>Max-Min AS</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Best Tour Length</td>
                      <td
                        className={
                          compareData.ant_system.best_length <=
                          compareData.max_min.best_length
                            ? 'winner'
                            : ''
                        }
                      >
                        {compareData.ant_system.best_length.toFixed(2)}
                      </td>
                      <td
                        className={
                          compareData.max_min.best_length <=
                          compareData.ant_system.best_length
                            ? 'winner'
                            : ''
                        }
                      >
                        {compareData.max_min.best_length.toFixed(2)}
                      </td>
                    </tr>
                    <tr>
                      <td>Execution Time</td>
                      <td
                        className={
                          compareData.ant_system.execution_time <=
                          compareData.max_min.execution_time
                            ? 'winner'
                            : ''
                        }
                      >
                        {compareData.ant_system.execution_time}s
                      </td>
                      <td
                        className={
                          compareData.max_min.execution_time <=
                          compareData.ant_system.execution_time
                            ? 'winner'
                            : ''
                        }
                      >
                        {compareData.max_min.execution_time}s
                      </td>
                    </tr>
                    <tr>
                      <td>Optimal Tour</td>
                      <td style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.75rem' }}>
                        {compareData.ant_system.best_tour.join(' → ')}
                      </td>
                      <td style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.75rem' }}>
                        {compareData.max_min.best_tour.join(' → ')}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="section">
              <div className="section-title">Convergence Comparison</div>
              <ComparisonChart
                asData={compareData.ant_system.convergence}
                mmasData={compareData.max_min.convergence}
              />
            </div>

            <div className="grid-2 section">
              <div>
                <div className="section-title">AS — Graph</div>
                <GraphVis
                  tour={compareData.ant_system.best_tour}
                  nCities={compareData.ant_system.best_tour.length - 1}
                />
              </div>
              <div>
                <div className="section-title">MMAS — Graph</div>
                <GraphVis
                  tour={compareData.max_min.best_tour}
                  nCities={compareData.max_min.best_tour.length - 1}
                />
              </div>
            </div>
          </div>
        )}

        {/* Empty state */}
        {((tab === 'as' && !asResult) ||
          (tab === 'mmas' && !mmasResult) ||
          (tab === 'compare' && !compareData)) &&
          !loading && (
            <div className="empty-state">
              <div className="empty-state-icon">🐜</div>
              <div className="empty-state-text">
                Configure parameters and run the algorithm to see results
              </div>
            </div>
          )}
      </main>
    </div>
  );
}
