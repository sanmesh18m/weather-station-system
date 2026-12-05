const express = require('express');
const crypto = require('crypto');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const CONDITIONS = ['Sunny', 'Partly Cloudy', 'Cloudy', 'Overcast', 'Light Rain', 'Rainy', 'Thunderstorm', 'Foggy', 'Snowy', 'Windy'];

function makeReading(data, minutesAgo = 0) {
  return {
    id: crypto.randomUUID(),
    station: data.station,
    location: data.location,
    temperature: Number(data.temperature),
    humidity: Number(data.humidity),
    windSpeed: Number(data.windSpeed),
    condition: data.condition,
    notes: data.notes || '',
    recordedAt: new Date(Date.now() - minutesAgo * 60000).toISOString()
  };
}

// Illustrative sample records keep the dashboard populated on first launch.
const readings = [
  makeReading({ station: 'Alandi Main', location: 'Alandi, Pune', temperature: 28.4, humidity: 62, windSpeed: 8.2, condition: 'Partly Cloudy', notes: 'Afternoon observation' }),
  makeReading({ station: 'MIT Campus', location: 'Alandi, Pune', temperature: 27.1, humidity: 68, windSpeed: 5.6, condition: 'Cloudy' }, 18),
  makeReading({ station: 'River Side', location: 'Indrayani River, Pune', temperature: 25.8, humidity: 74, windSpeed: 11.3, condition: 'Light Rain' }, 48),
  makeReading({ station: 'North Field', location: 'Alandi, Pune', temperature: 29.6, humidity: 55, windSpeed: 6.4, condition: 'Sunny' }, 95)
];

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Middleware: request ID, request logging, body parsing and static file serving.
app.use((req, res, next) => {
  req.requestId = crypto.randomUUID();
  res.setHeader('X-Request-ID', req.requestId);
  next();
});
app.use((req, res, next) => {
  const started = Date.now();
  res.on('finish', () => console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - started}ms id=${req.requestId}`));
  next();
});
app.use(express.urlencoded({ extended: false, limit: '20kb' }));
app.use(express.json({ limit: '20kb' }));
app.use(express.static(path.join(__dirname, 'public')));

function validate(body = {}) {
  const errors = {};
  const station = String(body.station || '').trim();
  const location = String(body.location || '').trim();
  const condition = String(body.condition || '').trim();
  const notes = String(body.notes || '').trim();
  if (station.length < 2 || station.length > 40) errors.station = 'Station name must contain 2–40 characters.';
  if (location.length < 2 || location.length > 60) errors.location = 'Location must contain 2–60 characters.';
  const numeric = [
    ['temperature', 'Temperature', -50, 60],
    ['humidity', 'Humidity', 0, 100],
    ['windSpeed', 'Wind speed', 0, 300]
  ];
  const values = {};
  for (const [key, label, min, max] of numeric) {
    const raw = body[key];
    const value = raw === '' || raw === undefined || raw === null ? NaN : Number(raw);
    if (!Number.isFinite(value)) errors[key] = `${label} must be a valid number.`;
    else if (value < min || value > max) errors[key] = `${label} must be between ${min} and ${max}${key === 'temperature' ? ' °C' : key === 'humidity' ? '%' : ' km/h'}.`;
    else values[key] = value;
  }
  if (!CONDITIONS.includes(condition)) errors.condition = 'Select a valid weather condition.';
  if (notes.length > 200) errors.notes = 'Notes must be 200 characters or fewer.';
  return { errors, value: { station, location, condition, notes, ...values } };
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function sendFormResult(res, status, title, message, errors = {}) {
  const list = Object.values(errors).map(escapeHtml).map(msg => `<li>${msg}</li>`).join('');
  res.status(status).type('html').send(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title><style>body{margin:0;background:#101a1c;color:#eff5ef;font:16px Arial;min-height:100vh;display:grid;place-items:center;padding:24px}.card{max-width:560px;background:#1a292a;border:1px solid #344746;border-radius:18px;padding:32px}a{color:#c5f17c}</style><main class="card"><p>ATMOS • WEATHER STATION</p><h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p>${list ? `<ul>${list}</ul>` : ''}<a href="/">← Return to dashboard</a></main></html>`);
}

// Routes: health check, list, create (API + HTML fallback), delete and home page.
app.get('/api/health', (req, res) => res.json({ success: true, status: 'ok', service: 'weather-station-system', timestamp: new Date().toISOString(), requestId: req.requestId }));
app.get('/api/readings', (req, res) => {
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 50, 1), 100);
  res.json({ success: true, count: Math.min(readings.length, limit), readings: readings.slice(0, limit) });
});
app.post('/api/readings', (req, res) => {
  const { errors, value } = validate(req.body);
  if (Object.keys(errors).length) return res.status(422).json({ success: false, message: 'Please correct the highlighted fields.', errors, requestId: req.requestId });
  const reading = makeReading(value);
  readings.unshift(reading);
  readings.length = Math.min(readings.length, 100);
  return res.status(201).json({ success: true, message: 'Weather observation saved.', reading });
});
app.post('/readings', (req, res) => {
  const { errors, value } = validate(req.body);
  if (Object.keys(errors).length) return sendFormResult(res, 422, 'Check your observation', 'The server found validation errors:', errors);
  readings.unshift(makeReading(value));
  readings.length = Math.min(readings.length, 100);
  return sendFormResult(res, 201, 'Observation saved', 'Your observation was accepted by the Express server.');
});
app.delete('/api/readings/:id', (req, res) => {
  const index = readings.findIndex(item => item.id === req.params.id);
  if (index < 0) return res.status(404).json({ success: false, message: 'Reading not found.' });
  const [reading] = readings.splice(index, 1);
  return res.json({ success: true, message: 'Reading deleted.', reading });
});
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

// 404 and central error handler.
app.use((req, res) => res.status(404).json({ success: false, message: 'Route not found.', requestId: req.requestId }));
app.use((err, req, res, next) => {
  console.error(`Request failed id=${req.requestId}`, err);
  if (res.headersSent) return next(err);
  const status = err.status || 500;
  return res.status(status).json({ success: false, message: status === 500 ? 'An unexpected server error occurred.' : err.message, requestId: req.requestId });
});

if (require.main === module) app.listen(PORT, () => console.log(`Atmos Weather Station running at http://localhost:${PORT}`));
module.exports = app;
