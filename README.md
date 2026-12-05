# Atmos Weather Station — Assignment 4

A responsive weather station dashboard built using **Node.js and Express.js**. It demonstrates Express routing, middleware, request/response handling, static files, form processing, server-side validation, API error handling, and deployment on Vercel.

## Features

- Dashboard showing the latest temperature, humidity, wind speed, condition, and recent station observations.
- Add weather observations using an HTML form.
- Server-side validation for station, location, temperature, humidity, wind speed, weather condition, and notes.
- REST API routes to list, create, delete, and health-check records.
- Middleware for request IDs, request logging, URL-encoded form parsing, JSON parsing, and static assets.
- 404 handling and a centralized error-handling middleware.
- Responsive layout for desktop and mobile.

> **Data note:** The project starts with clearly illustrative demo readings. New readings are held in server memory. On Vercel, serverless instances can restart and do not provide durable storage, so data may reset after a cold start or when traffic is handled by another instance. Persistent multi-user data would require a database such as MongoDB Atlas or Neon/Postgres. This assignment version intentionally avoids an external database requirement.

## Requirements

- Node.js 20 or newer
- npm

## Run locally

```bash
npm install
npm start
```

Open <http://localhost:3000>.

For automatic restarts during development:

```bash
npm run dev
```

## API routes

| Method | Route | Purpose |
|---|---|---|
| GET | `/` | Serve the dashboard |
| GET | `/api/health` | Health-check endpoint |
| GET | `/api/readings` | Return recent weather readings |
| POST | `/api/readings` | Validate and add a weather reading |
| POST | `/readings` | Native HTML form fallback |
| DELETE | `/api/readings/:id` | Delete a reading by ID |

### Example form/API request

```bash
curl -X POST http://localhost:3000/api/readings \
  -H "Content-Type: application/x-www-form-urlencoded" \
  --data-urlencode "station=Campus East" \
  --data-urlencode "location=Pune, Maharashtra" \
  --data-urlencode "temperature=29.5" \
  --data-urlencode "humidity=60" \
  --data-urlencode "windSpeed=7.5" \
  --data-urlencode "condition=Sunny" \
  --data-urlencode "notes=Clear afternoon"
```

Expected successful response: HTTP `201 Created` with `{ "success": true, "reading": ... }`.

Try an invalid value such as `humidity=140`; the server responds with HTTP `422 Unprocessable Entity` and a field-specific validation message.

## Middleware and validation mapping

1. **Request ID middleware:** creates an ID for each request and returns it in `X-Request-ID`.
2. **Logger middleware:** logs request method, URL, status code, duration, and request ID.
3. **Body parsing middleware:** `express.urlencoded()` processes form data and `express.json()` processes JSON.
4. **Static file middleware:** `express.static()` serves `public/` during local development. On Vercel, files inside `public/` are served by Vercel's CDN.
5. **Validation:** `validateReading()` performs server-side checks before a record is stored.
6. **Error handling:** API 404 handling and a centralized Express error handler return appropriate responses.

## Deploy to Vercel

This repository is configured for Vercel's Express framework detection. The Express app is exported from root `index.js`; browser assets are in `public/`.

From the project directory, with the Vercel CLI installed and authenticated:

```bash
npm install
npm install -g vercel
vercel login
vercel
vercel --prod
```

No environment variables are required for this assignment demo.

## Suggested assignment demonstration

1. Open the deployed dashboard and point out the latest weather summary and metric cards.
2. Open browser DevTools → Network and reload to show `GET /api/health` and `GET /api/readings`.
3. Submit a valid observation and show the `POST /api/readings` response with status `201`.
4. Submit invalid input (for example humidity `140`) and show the server returning status `422` with a validation message.
5. Delete one observation and show the `DELETE /api/readings/:id` route.
6. Mention that request IDs, logging, body parsing, static assets, 404 handling, and the centralized error handler are implemented in `index.js`.

## Academic scope

The app stores manually entered observations; it does not claim to read live sensor hardware or fetch a real-time weather feed. The dashboard's initial values are sample data for demonstrating the system interface and server-side assignment requirements.
