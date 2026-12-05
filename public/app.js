const form = document.getElementById('readingForm');
const table = document.getElementById('readingsBody');
const toast = document.getElementById('toast');
let toastTimer;
const symbols = { Sunny: '☀', 'Partly Cloudy': '◒', Cloudy: '☁', Overcast: '☁', 'Light Rain': '☂', Rainy: '☂', Thunderstorm: 'ϟ', Foggy: '≋', Snowy: '❄', Windy: '↝' };
const escapeText = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dateTime = value => new Intl.DateTimeFormat('en-IN',{hour:'2-digit',minute:'2-digit',hour12:true}).format(new Date(value));
const dateText = value => new Intl.DateTimeFormat('en-IN',{day:'2-digit',month:'short',year:'numeric'}).format(new Date(value));
function showToast(message) { toast.textContent = message; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2600); }
function clearErrors() {
  document.querySelectorAll('.field').forEach(el => el.classList.remove('invalid'));
  document.querySelectorAll('[data-error]').forEach(el => el.textContent = '');
  document.getElementById('formMessage').textContent = '';
  document.getElementById('formMessage').className = 'form-message';
}
function showErrors(errors) {
  clearErrors();
  for (const [name, message] of Object.entries(errors)) {
    const input = document.querySelector(`[name="${name}"]`);
    const output = document.querySelector(`[data-error="${name}"]`);
    if (input) input.closest('.field').classList.add('invalid');
    if (output) output.textContent = message;
  }
  document.getElementById('formMessage').textContent = 'Please review the highlighted fields.';
}
function render(items) {
  const latest = items[0];
  document.getElementById('todayDate').textContent = new Intl.DateTimeFormat('en-IN',{weekday:'short',day:'2-digit',month:'short'}).format(new Date());
  document.getElementById('metricReadings').textContent = String(items.length).padStart(2,'0');
  document.getElementById('tableCount').textContent = `${String(items.length).padStart(2,'0')} RECORDS`;
  if (!latest) {
    ['heroTemp','metricTemp'].forEach(id => document.getElementById(id).textContent = '—');
    table.innerHTML = '<tr><td colspan="6" class="empty">No observations yet. Add your first reading.</td></tr>';
    return;
  }
  const temp = Number(latest.temperature), humidity = Number(latest.humidity);
  document.getElementById('heroTemp').innerHTML = `${temp.toFixed(1)}<span>°</span>`;
  document.getElementById('heroCondition').textContent = latest.condition;
  document.getElementById('heroSymbol').textContent = symbols[latest.condition] || '◒';
  document.getElementById('heroLocation').textContent = latest.location;
  document.getElementById('heroStation').textContent = latest.station;
  document.getElementById('latestTime').textContent = dateTime(latest.recordedAt);
  document.getElementById('feelsLike').textContent = `${(temp + humidity * .035).toFixed(1)}°C`;
  document.getElementById('observationId').textContent = latest.id.slice(0,8).toUpperCase();
  document.getElementById('lastUpdated').textContent = `${dateText(latest.recordedAt)} · ${dateTime(latest.recordedAt)}`;
  document.getElementById('metricTemp').innerHTML = `${temp.toFixed(1)}<span>°C</span>`;
  document.getElementById('metricHumidity').innerHTML = `${humidity.toFixed(0)}<span>%</span>`;
  document.getElementById('metricWind').innerHTML = `${Number(latest.windSpeed).toFixed(1)}<span>km/h</span>`;
  table.replaceChildren();
  items.slice(0,8).forEach(item => {
    const row = document.createElement('tr');
    row.innerHTML = `<td><span class="station-name">${escapeText(item.station)}</span><span class="station-location">${escapeText(item.location)}</span></td><td class="temp">${Number(item.temperature).toFixed(1)}°C</td><td><span class="condition ${/rain/i.test(item.condition)?'rain':/cloud|fog|overcast/i.test(item.condition)?'cloud':/storm/i.test(item.condition)?'storm':''}">${escapeText(item.condition)}</span></td><td>${Number(item.humidity).toFixed(0)}%</td><td>${dateTime(item.recordedAt)}</td><td><button class="delete" type="button" data-delete="${escapeText(item.id)}" aria-label="Delete ${escapeText(item.station)}" title="Delete reading">×</button></td>`;
    table.appendChild(row);
  });
}
async function loadReadings() {
  try {
    const [healthResponse, readingsResponse] = await Promise.all([fetch('/api/health'), fetch('/api/readings?limit=50')]);
    if (!healthResponse.ok || !readingsResponse.ok) throw new Error('API request failed');
    const [health, data] = await Promise.all([healthResponse.json(), readingsResponse.json()]);
    document.getElementById('apiStatus').textContent = health.status === 'ok' ? 'Connected' : 'Unavailable';
    render(data.readings || []);
  } catch (error) {
    document.getElementById('apiStatus').textContent = 'Unavailable';
    table.innerHTML = '<tr><td colspan="6" class="empty">Could not connect to the Express API. Refresh to retry.</td></tr>';
  }
}
form.addEventListener('submit', async event => {
  event.preventDefault(); clearErrors();
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true; button.querySelector('span').textContent = 'Saving…';
  try {
    const body = new URLSearchParams(new FormData(form));
    const response = await fetch('/api/readings', { method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'}, body });
    const data = await response.json();
    if (response.status === 422) { showErrors(data.errors || {}); return; }
    if (!response.ok || !data.success) throw new Error(data.message || 'Could not save observation');
    form.reset(); const msg = document.getElementById('formMessage'); msg.textContent = '✓ Observation saved successfully.'; msg.classList.add('success');
    showToast('New weather observation saved.'); await loadReadings();
  } catch (error) { document.getElementById('formMessage').textContent = error.message; }
  finally { button.disabled = false; button.querySelector('span').textContent = 'Save observation'; }
});
table.addEventListener('click', async event => {
  const button = event.target.closest('[data-delete]'); if (!button) return;
  button.disabled = true;
  try {
    const response = await fetch(`/api/readings/${encodeURIComponent(button.dataset.delete)}`, { method:'DELETE' });
    const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Delete failed');
    showToast('Observation removed.'); await loadReadings();
  } catch (error) { showToast(error.message); button.disabled = false; }
});
loadReadings();
