# Page Pulse — Docker Commands & Free Production Hosting Guide

This guide provides the exact commands needed to run **Page Pulse** locally with Docker, along with a step-by-step guide to hosting it **100% FREE** in production using modern cloud platforms.

---

## 1. Docker Commands (Local & Server Setup)

### Quick Start with Docker Compose (Recommended)

Run the entire application stack (Next.js Application + Redis Database) with a single command:

#### Build and Start Containers (Foreground with Live Logs)
```bash
docker-compose up --build
```

#### Build and Start Containers in Background (Detached Mode)
```bash
docker-compose up -d --build
```

#### Check Running Container Status
```bash
docker-compose ps
```

#### View Live Application Logs
```bash
docker-compose logs -f app
```

#### View Live Redis Logs
```bash
docker-compose logs -f redis
```

#### Stop and Remove Containers
```bash
docker-compose down
```

#### Stop Containers and Remove Volume Data (Fresh Start)
```bash
docker-compose down -v
```

---

### Running Single Docker Container (Without Docker Compose)

If you already have an external Redis instance or want to run just the application container:

#### Build Docker Image
```bash
docker build -t page-pulse-app .
```

#### Run Docker Container (Connecting to local host network or external Redis)
```bash
docker run -p 3000:3000 \
  -e PORT=3000 \
  -e REDIS_URL=redis://host.docker.internal:6379 \
  -e CACHE_TTL=300 \
  -e REQUEST_TIMEOUT=5000 \
  -e CONCURRENCY_LIMIT=20 \
  -e RATE_LIMIT_MAX=100 \
  -e RATE_LIMIT_WINDOW=3600 \
  -e LOG_LEVEL=info \
  -e NODE_ENV=production \
  --name page-pulse-container \
  page-pulse-app
```

---

## 2. Required Production Environment Variables

When hosting in production, configure the following environment variables in your cloud provider's dashboard:

| Environment Variable | Recommended Production Value | Description |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | Enables production optimizations and disables debug logs |
| `PORT` | `3000` (or set automatically by host) | Application HTTP listening port |
| `REDIS_URL` | `rediss://default:xxxx@xxxx.upstash.io:6379` | Production Redis connection URL (TLS `rediss://` supported) |
| `CACHE_TTL` | `300` | Redis cache expiration TTL (in seconds) |
| `REQUEST_TIMEOUT` | `5000` | HTTP request timeout for webpage auditing (in ms) |
| `CONCURRENCY_LIMIT` | `20` | Max simultaneous audits processed in parallel |
| `RATE_LIMIT_MAX` | `100` | Max allowed requests per client IP per window |
| `RATE_LIMIT_WINDOW` | `3600` | Rate limiting window duration (in seconds, e.g. 1 hour) |
| `LOG_LEVEL` | `info` | Pino logger output level (`info`, `warn`, `error`) |

> 💡 **Note**: If `REDIS_URL` is omitted or temporarily unreachable, Page Pulse will degrade gracefully by utilizing an in-memory rate limiter and bypassing cache reads/writes without crashing.

---

## 3. How to Host Page Pulse 100% FREE in Production

To host Page Pulse in production without paying anything, use **Vercel / Render** for the Next.js application and **Upstash Redis** for a free managed cloud Redis database.

---

### Step 1: Create a Free Managed Redis Database (Upstash)

1. Go to [Upstash.com](https://upstash.com) and create a free account.
2. Click **Create Database**.
3. Set Database Name to `page-pulse-redis` and select a region closest to your deployment.
4. Once created, copy the **`UPSTASH_REDIS_REST_URL`** or standard **`rediss://...` Redis Connection URL** from the database details page.
   - Example: `rediss://default:AbCdEf123456@us1-quick-slug-12345.upstash.io:6379`

---

### Step 2: Option A — Host Next.js App on Vercel (Recommended, Fastest)

[Vercel](https://vercel.com) provides generous free hosting for Next.js applications with global CDN performance.

1. Push your repository to **GitHub**.
2. Sign up / Log in to [Vercel](https://vercel.com) using your GitHub account.
3. Click **Add New** -> **Project** and import your GitHub repository (`assaignment-dh`).
4. Under **Environment Variables**, add the following keys:
   - `REDIS_URL`: `rediss://default:xxxx@xxxx.upstash.io:6379` (from Step 1)
   - `CACHE_TTL`: `300`
   - `REQUEST_TIMEOUT`: `5000`
   - `CONCURRENCY_LIMIT`: `20`
   - `RATE_LIMIT_MAX`: `100`
   - `RATE_LIMIT_WINDOW`: `3600`
   - `LOG_LEVEL`: `info`
   - `NODE_ENV`: `production`
5. Click **Deploy**.
6. Vercel will build and assign a free HTTPS URL (e.g. `https://page-pulse.vercel.app`).

---

### Step 3: Option B — Host Docker Container on Render (Free Tier)

If you prefer deploying the app via Docker container:

1. Create a free account on [Render.com](https://render.com).
2. Click **New +** -> **Web Service**.
3. Connect your GitHub repository.
4. Choose **Docker** as the Environment.
5. Select the **Free** instance tier.
6. Under **Environment Variables**, paste the variables listed in Step 2.
7. Click **Create Web Service**. Render will automatically build the `Dockerfile` and host it with free SSL.

---

### Step 4: Option C — Deploy Docker Compose on Koyeb (Free Container Hosting)

[Koyeb](https://koyeb.com) supports native Docker container deployments with high performance:

1. Push code to GitHub.
2. Log in to [Koyeb](https://koyeb.com) and create a **Web Service**.
3. Select GitHub source, set Builder to **Docker**, and enter `Dockerfile`.
4. Add environment variables (`REDIS_URL`, `CACHE_TTL`, `REQUEST_TIMEOUT`, etc.).
5. Deploy to receive a free `https://<your-app>.koyeb.app` URL.

---

## 4. Verification After Production Deployment

Once deployed:

1. Visit your production URL in browser (e.g. `https://page-pulse.vercel.app`).
2. Test auditing `https://example.com`.
3. Check status badges, response time, and verify cache status flips to **Cache HIT** on second audit.
4. Test the health endpoint: `GET /api/v1/health` (should return `"status": "ok"`, `"redis": "connected"`).
5. View API documentation at `/docs`.
