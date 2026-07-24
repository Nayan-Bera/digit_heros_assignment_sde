
# Page Pulse — Production URL Audit Service

> Built for Digital Heroes Training Task. Official website: [https://digitalheroesco.com](https://digitalheroesco.com)

**Page Pulse** is a production-grade full-stack URL audit application built with Next.js 15 (App Router), TypeScript, React, Tailwind CSS, Redis, Axios, Pino, p-limit, and rate-limiter-flexible.

It provides real-time URL metadata analysis, high-precision latency measurement, HTML title extraction, Redis cache acceleration, p-limit concurrency queuing, client-based rate limiting, and an interactive OpenAPI 3.0 API documentation interface.

---

## Key Features

- **⚡ Real-Time Webpage Audit**: Audits any HTTP or HTTPS URL to extract HTML `<title>`, HTTP status code, response time (ms), content length (bytes), and content type.
- **🚀 Redis Caching Layer**: Caches successful audits using key format `audit:<url>` with configurable TTL (default 300 seconds). Cached responses are served with `cached: true` with zero latency.
- **🔒 Rate Limiting**: Built-in client IP rate limiting via `rate-limiter-flexible` (Redis-backed with in-memory fallback) limiting clients to 100 requests/hour (configurable).
- **🚥 Concurrency Control**: Uses `p-limit` to restrict maximum simultaneous audits to 20 (configurable via `CONCURRENCY_LIMIT`), queuing excess concurrent requests cleanly.
- **📋 Structured Observability**: Integrates `Pino` structured logging with UUID request tracking across all API lifecycle stages (request started, finished, duration, cache status, errors).
- **🛡️ Security & Defensive Coding**: Configured with strict security headers (CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, HSTS), CORS support, and input validation via Zod schemas.
- **🎨 Modern Glassmorphic UI**: Responsive dashboard built with Tailwind CSS, React Hook Form, Lucide icons, live loading states, metric cards, and copyable UUID request badges.
- **📖 Interactive OpenAPI Docs**: Embedded Swagger UI accessible at `/docs` backed by raw OpenAPI 3.0 spec at `/api/v1/docs`.
- **🐳 Docker Ready**: Multi-stage `Dockerfile` and `docker-compose.yml` for automated orchestration of the application and Redis service.

---

## Technology Stack

### Framework & Core
- **Next.js 15+ (App Router)**: Full-stack framework coordinating frontend pages and API Route Handlers.
- **TypeScript**: Strict mode type safety across services, validators, and components.
- **Node.js 20**: LTS runtime environment.

### Frontend
- **React 19**: Modern UI component library.
- **Tailwind CSS v4**: Utility-first CSS styling with custom dark theme and glassmorphism.
- **React Hook Form**: Form state management.
- **Zod**: Schema-based validation for inputs and environment configuration.
- **Lucide React**: Modern icon set.
- **Swagger UI React**: Interactive API documentation viewer.

### Backend & Business Logic
- **Next.js Route Handlers**: Thin controllers delegating work to decoupled services.
- **Axios**: HTTP client with custom timeout (`REQUEST_TIMEOUT`) and header customization.
- **Redis (`ioredis`)**: High-performance key-value cache and rate limiting store.
- **Pino**: High-speed JSON structured logger.
- **p-limit**: Concurrency limiter for backend tasks.
- **rate-limiter-flexible**: Atomic Redis-backed rate limiting with memory fallback.
- **UUID**: Unique request identifier generation (`v4`).

### Testing & CI/CD
- **Jest**: Delivers comprehensive unit and integration test coverage.
- **React Testing Library**: Frontend component assertion utilities.
- **GitHub Actions**: Continuous Integration pipeline checking linting, testing, and production builds.

---

## Folder Structure

```
assaignment-dh/
├── .github/
│   └── workflows/
│       └── ci.yml                 # GitHub Actions CI pipeline
├── app/
│   ├── api/
│   │   └── v1/
│   │       ├── audit/
│   │       │   └── route.ts       # POST /api/v1/audit route handler
│   │       ├── health/
│   │       │   └── route.ts       # GET /api/v1/health route handler
│   │       └── docs/
│   │           └── route.ts       # GET /api/v1/docs (OpenAPI 3.0 JSON spec)
│   ├── docs/
│   │   └── page.tsx               # Swagger / Interactive API documentation
│   ├── globals.css                # Global styles & Tailwind configuration
│   ├── layout.tsx                 # Root layout with Header & Footer
│   └── page.tsx                   # Page Pulse Frontend UI Dashboard
├── src/
│   ├── config/
│   │   └── env.ts                 # Validated environment variables (Zod)
│   ├── lib/
│   │   ├── concurrency.ts         # p-limit concurrency limiter
│   │   ├── errors.ts              # Custom domain errors (InvalidUrlError, TimeoutError, etc.)
│   │   ├── logger.ts              # Pino logger instance & helper functions
│   │   ├── rate-limiter.ts        # Redis-backed rate limiter with memory fallback
│   │   ├── redis.ts               # Redis client connection manager
│   │   └── security.ts            # Security headers configuration
│   ├── services/
│   │   ├── audit.service.ts       # Core audit service (timing, fetch, title parsing, cache integration)
│   │   └── cache.service.ts       # Redis caching layer (setAudit, getAudit, getRedisStatus)
│   ├── types/
│   │   └── audit.ts               # TypeScript interfaces for API requests/responses
│   ├── validators/
│   │   └── audit.validator.ts     # Zod schema for URL validation (HTTP/HTTPS)
│   └── components/
│       ├── Header.tsx             # Navigation header
│       ├── Footer.tsx             # Mandatory Digital Heroes footer
│       └── AuditResultCard.tsx    # Card displaying audit metadata & badges
├── tests/
│   ├── unit/
│   │   ├── audit.service.test.ts  # Service logic unit tests
│   │   ├── audit.validator.test.ts# Validation unit tests
│   │   └── cache.service.test.ts  # Cache layer unit tests
│   └── integration/
│       ├── audit.api.test.ts      # POST /api/v1/audit route integration tests
│       └── health.api.test.ts     # GET /api/v1/health route integration tests
├── .env.example                   # Environment variable template
├── Dockerfile                     # Multi-stage production build container
├── docker-compose.yml             # Docker Compose for app + Redis services
├── jest.config.ts                 # Jest configuration
├── jest.setup.ts                  # Jest setup & Web API polyfills
├── next.config.ts                 # Next.js security headers & compression config
└── README.md                      # Complete project documentation
```

---

## Environment Variables

Copy `.env.example` to `.env.local` for local development:

```bash
cp .env.example .env.local
```

| Variable | Default Value | Description |
| :--- | :--- | :--- |
| `PORT` | `3000` | Application HTTP port |
| `REDIS_URL` | `redis://localhost:6379` | Connection string for Redis instance |
| `CACHE_TTL` | `300` | Cache expiration TTL in seconds |
| `REQUEST_TIMEOUT` | `5000` | Timeout in ms for HTTP audit requests |
| `CONCURRENCY_LIMIT` | `20` | Maximum simultaneous audits (p-limit) |
| `RATE_LIMIT_MAX` | `100` | Maximum allowed requests per window |
| `RATE_LIMIT_WINDOW` | `3600` | Rate limiting window size in seconds |
| `LOG_LEVEL` | `info` | Pino logger verbosity (`info`, `debug`, `warn`, `error`) |
| `NODE_ENV` | `development` | Runtime mode (`development`, `production`, `test`) |

---

## Running Locally

### Prerequisites
- Node.js >= 20.x
- npm >= 10.x
- Redis server running on `localhost:6379` (optional; service automatically falls back to in-memory mode if Redis is unreachable)

### Installation
```bash
npm install
```

### Running Development Server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Docker Setup

Run the full production setup (Next.js Application + Redis) in isolated containers using Docker Compose:

```bash
docker-compose up --build
```

The application will be accessible at `http://localhost:3000` and Redis will run on `localhost:6379` with automatic health checks.

To stop the containers:
```bash
docker-compose down
```

---

## API Documentation

Interactive Swagger documentation is available in your browser at `/docs` (e.g., `http://localhost:3000/docs`).

### 1. Audit URL Endpoint
- **URL**: `POST /api/v1/audit`
- **Headers**: `Content-Type: application/json`

#### Request Body
```json
{
  "url": "https://example.com"
}
```

#### Success Response (200 OK)
```json
{
  "success": true,
  "requestId": "b548b261-2292-4211-9257-19d67b7f14fa",
  "data": {
    "url": "https://example.com",
    "title": "Example Domain",
    "status": 200,
    "responseTime": 183,
    "contentLength": 1256,
    "contentType": "text/html",
    "cached": false,
    "timestamp": "2026-07-24T21:56:57.000Z"
  }
}
```

#### Validation Error (400 Bad Request)
```json
{
  "success": false,
  "requestId": "b548b261-2292-4211-9257-19d67b7f14fa",
  "error": {
    "code": "INVALID_URL",
    "message": "Please provide a valid HTTP or HTTPS URL."
  }
}
```

#### Rate Limit Error (429 Too Many Requests)
```json
{
  "success": false,
  "requestId": "b548b261-2292-4211-9257-19d67b7f14fa",
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Too many requests."
  }
}
```

#### Gateway Timeout (504 Gateway Timeout)
```json
{
  "success": false,
  "requestId": "b548b261-2292-4211-9257-19d67b7f14fa",
  "error": {
    "code": "TIMEOUT",
    "message": "Website did not respond within timeout."
  }
}
```

---

### 2. Health Endpoint
- **URL**: `GET /api/v1/health`

#### Success Response (200 OK)
```json
{
  "status": "ok",
  "redis": "connected",
  "uptime": 12345,
  "timestamp": "2026-07-24T21:56:57.000Z"
}
```

---

## Testing

The project uses Jest and React Testing Library for unit and integration testing.

```bash
# Run all tests
npm test

# Run tests with coverage report
npm run test:coverage
```

### Included Test Cases:
- `✓ valid audit`: Verifies full live audit flow and metric computation.
- `✓ invalid URL`: Rejects missing, malformed, non-HTTP/HTTPS URLs with HTTP 400.
- `✓ timeout`: Returns HTTP 504 when target site exceeds `REQUEST_TIMEOUT`.
- `✓ Redis cache hit`: Returns cached response with `cached: true`.
- `✓ Redis cache miss`: Performs live audit on cache miss and stores in Redis.
- `✓ rate limiting`: Enforces 100 requests/hour limit with HTTP 429 response.
- `✓ health endpoint`: Verifies application uptime and Redis status.
- `✓ API error handling`: Ensures stack traces are never exposed in production error responses.

---

## CI/CD Pipeline

The project includes a GitHub Actions workflow (`.github/workflows/ci.yml`) that automatically runs on every push and pull request to `main` or `master` branches:

1. **Install Dependencies**: `npm ci`
2. **Lint Code**: `npm run lint`
3. **Run Test Suite**: `npm test`
4. **Build Production Bundle**: `npm run build`

---

## Architecture Overview

```
Client Browser / API Consumer
           │
           ▼
    Next.js Route Handlers (app/api/v1/audit/route.ts)  <-- Thin Controllers
           │
           ├── Rate Limiter (rate-limiter-flexible + Redis)
           ├── Validator (Zod Schema)
           │
           ▼
      AuditService (src/services/audit.service.ts)     <-- Business Logic
           │
           ├── CacheService (src/services/cache.service.ts)
           │      └── Redis Cache (Key: audit:<url>, TTL: 300s)
           │
           └── Concurrency Limiter (p-limit max 20)
                  └── Axios HTTP Fetcher (Timeout: 5000ms)
```

1. **Separation of Concerns**: Route handlers handle HTTP request parsing and response formatting. All audit business logic, caching, rate limiting, and concurrency control reside in pure TypeScript service layers under `src/services/` and `src/lib/`.
2. **Fault Tolerance**: If Redis is offline, the system degrades gracefully by using in-memory rate limiting and bypassing cache reads/writes without throwing 500 errors.

---

## Assumptions & Design Decisions

- **URL Normalization**: URLs are converted to lowercase and trimmed before cache key generation (`audit:<url>`).
- **HTTP Statuses**: Non-200 HTTP responses (e.g. 404, 500) from audited target sites are recorded accurately with their respective status codes rather than failing the audit service.
- **Security**: Stack traces are never exposed to API consumers.

---

## Statement on AI Tool Usage

AI tools were used for brainstorming architecture ideas, reviewing implementation approaches, and improving documentation. All implementation decisions, debugging, testing, and final code were completed and verified by me.

---

## License & Attribution

Built for **Digital Heroes Training Task**.
Website: [https://digitalheroesco.com](https://digitalheroesco.com)
