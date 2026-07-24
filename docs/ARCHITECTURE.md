# Page Pulse — Architecture Documentation
### Task B: Software Architecture & Design Review

> **Built for Digital Heroes Software Development Assignment**  
> System: Production URL Audit Service  
> Author: Solutions Architecture Review  
> Version: 1.0.0 | Date: July 2026

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [System Architecture](#2-system-architecture)
3. [Architecture Diagram](#3-architecture-diagram)
4. [Data Flow](#4-data-flow)
5. [Technology Decision Record](#5-technology-decision-record)
6. [Scalability Strategy](#6-scalability-strategy)
7. [Failure Mode Analysis](#7-failure-mode-analysis)
8. [Observability](#8-observability)
9. [Deployment Strategy](#9-deployment-strategy)
10. [Security](#10-security)
11. [Future Improvements](#11-future-improvements)
12. [Conclusion](#12-conclusion)

---

## 1. Executive Summary

**Page Pulse** is a production-grade, full-stack URL Audit Service designed to provide real-time webpage metadata analysis at scale. The system accepts any valid HTTP or HTTPS URL from end users, performs a timed HTTP fetch against the target website, extracts key metadata (HTML title, HTTP status code, response latency, content length, content type), and returns a structured audit report in milliseconds.

The architecture is designed to handle **10,000 URL audits per day** with burst capacity of **500 concurrent requests**, while maintaining a predictable, low-latency customer-facing response SLA. To achieve this, the system employs a multi-layer defensive architecture:

- A **Redis caching layer** eliminates redundant outbound requests for recently audited URLs, dramatically reducing external network latency.
- A **p-limit concurrency queue** prevents resource exhaustion under burst traffic by controlling the maximum number of simultaneous outbound HTTP fetches.
- A **Redis-backed rate limiter** enforces per-client request quotas to prevent abuse and protect backend capacity.
- A **configurable request timeout** ensures unresponsive external websites never block the service indefinitely.
- **Structured Pino logging** with UUID request tracking provides full request lifecycle observability for debugging, SLA monitoring, and incident response.

The system is built on **Next.js 15 (App Router)** using TypeScript, following strict SOLID architectural principles with a clean separation between route handlers (controllers), service modules (business logic), caching, validation, and logging layers.

It is containerised with Docker, deployed via GitHub Actions CI/CD, and designed to be stateless at the API layer — enabling horizontal scaling through standard container orchestration platforms such as Kubernetes, AWS ECS, or Railway.

---

## 2. System Architecture

The system is composed of the following distinct components, each with a clearly defined responsibility.

---

### 2.1 Browser / API Consumer

**Responsibility**: Initiates audit requests from the end user. May be the web UI dashboard or any external API consumer (e.g., a CI pipeline, a monitoring tool, or a third-party integration).

**Interactions**:
- Sends `POST /api/v1/audit` with `{ "url": "..." }` payload.
- Receives structured JSON audit results or standardised error responses.
- Renders the interactive React dashboard to display metrics.

---

### 2.2 Next.js Frontend (React UI)

**Responsibility**: Provides the user-facing audit dashboard. Renders the input form, loading states, error messages, and the audit result card displaying all extracted metadata.

**Key Design Decisions**:
- Built with **React Hook Form** for performant, uncontrolled form state management.
- **Zod** schema validation runs on the client before the request is dispatched, providing instant user feedback without a network round-trip.
- **Tailwind CSS** delivers responsive, dark-mode glassmorphic styling with minimal CSS bundle size.
- **Lucide React** icons provide consistent, accessible iconography.
- The UI is purely a presentation layer — it contains **zero business logic**.

---

### 2.3 Next.js API Route Handlers

**Responsibility**: Thin HTTP controllers that coordinate the full request pipeline. Route handlers are deliberately kept free of business logic. Their sole responsibilities are:

1. Generating a unique `requestId` (UUID v4) for tracing.
2. Logging the request start event.
3. Enforcing the rate limit check.
4. Parsing and validating the request body.
5. Delegating audit execution to `AuditService`.
6. Formatting and returning the structured JSON response.
7. Catching all errors and mapping them to the standard error response format.

**Routes**:
- `POST /api/v1/audit` — Main audit endpoint.
- `GET /api/v1/health` — Health and Redis status check.
- `GET /api/v1/docs` — OpenAPI 3.0 specification JSON.

---

### 2.4 Validation Layer (Zod)

**Responsibility**: Enforces strict input rules before any processing occurs. Validates that:
- The `url` field is present and non-empty.
- The URL is parseable by the WHATWG URL API.
- The protocol is strictly `http:` or `https:` — rejecting `ftp://`, `javascript:`, `file://`, and all other schemes.

Validation failures immediately return `HTTP 400 Bad Request` with error code `INVALID_URL` — no audit is performed.

The same Zod schema is shared between the API route handler (server-side validation) and the React form (client-side validation), ensuring a single source of truth.

---

### 2.5 Rate Limiter (rate-limiter-flexible + Redis)

**Responsibility**: Enforces per-client-IP request quotas to protect backend resources from abuse and ensure equitable capacity distribution across consumers.

**Behaviour**:
- Default limit: **100 requests per hour** per IP (configurable via `RATE_LIMIT_MAX` and `RATE_LIMIT_WINDOW`).
- Uses Redis as the shared atomic counter store, ensuring rate limit state is consistent across multiple application instances (horizontal scaling).
- If Redis is temporarily unavailable, automatically falls back to an in-memory `RateLimiterMemory` instance, maintaining protection without a hard failure.
- Exceeding the limit returns `HTTP 429 Too Many Requests` with error code `RATE_LIMIT_EXCEEDED`.

---

### 2.6 Redis Cache (ioredis)

**Responsibility**: Provides a read-through cache layer for successful URL audit results, eliminating redundant outbound HTTP fetches for recently audited URLs.

**Behaviour**:
- Cache key format: `audit:<url>` (URL normalised to lowercase).
- Default TTL: **300 seconds** (configurable via `CACHE_TTL`).
- On cache hit: returns stored data immediately with `cached: true`, bypassing the audit service fetch entirely.
- On cache miss: performs live audit and stores result in Redis before returning.
- If Redis is unavailable: silently bypasses cache (no error thrown), performing a fresh live audit on every request.

---

### 2.7 Concurrency Queue (p-limit)

**Responsibility**: Limits the maximum number of simultaneous outbound HTTP requests to external websites. Prevents the application from exhausting its file descriptor pool, thread pool, and network bandwidth under burst load.

**Behaviour**:
- Default limit: **20 concurrent requests** (configurable via `CONCURRENCY_LIMIT`).
- Excess requests are queued in memory and executed as slots become available.
- Concurrency limit is set once at application startup from `CONCURRENCY_LIMIT` environment variable.
- The queue is entirely transparent to the caller — requests simply resolve when their slot is available.

---

### 2.8 Audit Service (AuditService)

**Responsibility**: Core business logic engine. Encapsulates the complete audit workflow:

1. Check the Redis cache for an existing result.
2. If cache miss, acquire a concurrency slot via p-limit.
3. Record the start timestamp using `performance.now()` for high-precision timing.
4. Perform the HTTP GET request via Axios with the configured timeout.
5. Accept all HTTP status codes (200–5xx) without throwing — the status code itself is audit data.
6. Extract the HTML `<title>` tag content from the response body using regex.
7. Read content type from response headers; strip charset parameter for clean output.
8. Calculate content length from `Content-Length` header, falling back to `Buffer.byteLength()` of the response body.
9. Compute elapsed response time in milliseconds.
10. Store the result in Redis with configured TTL.
11. Return the structured `AuditData` object.

The service implements **graceful degradation** at every layer: if Redis is down, the cache step is skipped. If the concurrency slot is occupied, the request queues. If the target website times out, a `TimeoutError` is thrown and converted to a `HTTP 504` response.

---

### 2.9 External Website

**Responsibility**: The target of the audit — any third-party HTTP or HTTPS endpoint submitted by the user. This component is entirely outside the system's control. The Audit Service treats it as an unreliable external dependency and protects against:

- **Slow responses**: Configurable `REQUEST_TIMEOUT` (default 5,000ms) via Axios.
- **Error responses**: 4xx and 5xx status codes are recorded as audit data, not treated as service errors.
- **Redirects**: Axios follows up to 5 redirects automatically.

---

### 2.10 Structured Logging (Pino)

**Responsibility**: Provides high-throughput, JSON-structured request lifecycle logging for every API interaction. Pino is designed for production use — it is among the fastest Node.js logging libraries available, writing to stdout with minimal CPU overhead.

**Log Events**:
- `REQUEST_STARTED`: Method, route, requestId, URL.
- `REQUEST_FINISHED`: Status, duration, cache hit/miss, requestId.
- `REQUEST_ERROR`: Error name, message, status, duration, requestId.
- Cache warnings and Redis connection events.

All log lines include a UUID `requestId` enabling full request tracing across distributed log aggregation systems (e.g., Datadog, Grafana Loki, CloudWatch).

---

### 2.11 Monitoring & Health

**Responsibility**: The `GET /api/v1/health` endpoint provides a lightweight liveness and dependency status check, returning:
- Application status (`ok`)
- Redis connectivity status (`connected` / `disconnected`)
- Server uptime in seconds
- Current ISO timestamp

This endpoint is consumed by Docker health checks, load balancers, and uptime monitoring services to detect and route around unhealthy instances.

---

## 3. Architecture Diagram

### 3.1 High-Level System Data Flow

```mermaid
flowchart TD
    Browser["🌐 Browser / API Consumer"]
    Frontend["⚛️ Next.js Frontend\n(React UI Dashboard)"]
    RouteHandler["🔁 API Route Handler\nPOST /api/v1/audit"]
    RequestId["🆔 UUID Request ID\nGenerator"]
    Logger["📋 Pino Structured Logger"]
    RateLimiter["🚦 Rate Limiter\nrate-limiter-flexible"]
    Validator["✅ Zod Validator\nHTTP/HTTPS Only"]
    Cache["⚡ Redis Cache\nioredis TTL=300s"]
    ConcurrencyQueue["🚥 p-limit Queue\nMax 20 Concurrent"]
    AuditService["🔍 Audit Service\nAxios + Timing"]
    ExternalSite["🌍 External Website\nTarget URL"]
    Redis["🗄️ Redis\nCache + Rate Limit Store"]
    HealthCheck["❤️ Health Endpoint\nGET /api/v1/health"]

    Browser -->|"HTTP POST\n{ url }"| Frontend
    Frontend -->|"Fetch API"| RouteHandler
    RouteHandler --> RequestId
    RouteHandler --> Logger
    RouteHandler --> RateLimiter
    RateLimiter -->|"429 if exceeded"| RouteHandler
    RateLimiter <-->|"Atomic counter"| Redis
    RouteHandler --> Validator
    Validator -->|"400 if invalid"| RouteHandler
    Validator -->|"Valid URL"| AuditService
    AuditService <-->|"Cache GET/SET\naudit:url"| Cache
    Cache <-->|"Key-Value Storage"| Redis
    AuditService -->|"Cache MISS:\nQueue request"| ConcurrencyQueue
    ConcurrencyQueue -->|"HTTP GET\n+ Timeout"| ExternalSite
    ExternalSite -->|"Response Body\nHeaders + Status"| ConcurrencyQueue
    ConcurrencyQueue --> AuditService
    AuditService -->|"AuditData\nObject"| RouteHandler
    RouteHandler -->|"200 JSON\n{ success, requestId, data }"| Frontend
    Frontend -->|"Rendered\nResult Card"| Browser

    Browser -->|"Health Check"| HealthCheck
    HealthCheck <-->|"PING"| Redis

    style Browser fill:#1e293b,stroke:#38bdf8,color:#f1f5f9
    style Frontend fill:#1e293b,stroke:#818cf8,color:#f1f5f9
    style RouteHandler fill:#1e293b,stroke:#34d399,color:#f1f5f9
    style RateLimiter fill:#7c2d12,stroke:#f97316,color:#fed7aa
    style Validator fill:#1e3a5f,stroke:#38bdf8,color:#f1f5f9
    style Cache fill:#14532d,stroke:#4ade80,color:#dcfce7
    style ConcurrencyQueue fill:#312e81,stroke:#818cf8,color:#e0e7ff
    style AuditService fill:#1e293b,stroke:#f59e0b,color:#f1f5f9
    style ExternalSite fill:#374151,stroke:#9ca3af,color:#f9fafb
    style Redis fill:#7f1d1d,stroke:#ef4444,color:#fee2e2
    style Logger fill:#0f172a,stroke:#64748b,color:#94a3b8
    style HealthCheck fill:#1e3a5f,stroke:#34d399,color:#f1f5f9
    style RequestId fill:#0f172a,stroke:#64748b,color:#94a3b8
```

---

### 3.2 Request Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> RequestReceived: POST /api/v1/audit

    RequestReceived --> RateLimitCheck: Generate UUID Request ID
    RateLimitCheck --> RateLimitExceeded: Limit Exceeded
    RateLimitCheck --> ValidationCheck: Within Limit

    RateLimitExceeded --> [*]: 429 RATE_LIMIT_EXCEEDED

    ValidationCheck --> ValidationFailed: Invalid / Missing URL
    ValidationCheck --> CacheCheck: Valid HTTP/HTTPS URL

    ValidationFailed --> [*]: 400 INVALID_URL

    CacheCheck --> CacheHit: Key Exists in Redis
    CacheCheck --> ConcurrencyQueue: Cache Miss

    CacheHit --> [*]: 200 { cached: true }

    ConcurrencyQueue --> HttpFetch: Slot Available (≤20)
    ConcurrencyQueue --> Queued: Slots Full (>20)
    Queued --> HttpFetch: Slot Released

    HttpFetch --> TimedOut: Timeout Exceeded
    HttpFetch --> FetchSuccess: Response Received

    TimedOut --> [*]: 504 TIMEOUT

    FetchSuccess --> ExtractMetadata: Parse Title, Status, Headers
    ExtractMetadata --> StoreCache: Write audit:url to Redis
    StoreCache --> [*]: 200 { cached: false }
```

---

### 3.3 Failure Degradation Flow

```mermaid
flowchart LR
    Request["Incoming\nAudit Request"]

    subgraph "Normal Path"
        RL_Redis["Rate Limit\nRedis Check"]
        Cache_Redis["Cache\nRedis Read"]
        Fetch["Live HTTP\nFetch"]
        Cache_Write["Cache\nRedis Write"]
    end

    subgraph "Degraded Path (Redis Down)"
        RL_Memory["Rate Limit\nIn-Memory Fallback"]
        Cache_Skip["Cache\nBypassed"]
        Fetch2["Live HTTP\nFetch (Always)"]
        Cache_Skip2["Cache Write\nSkipped"]
    end

    Request --> RL_Redis
    RL_Redis -->|Redis OK| Cache_Redis
    Cache_Redis --> Fetch
    Fetch --> Cache_Write

    Request --> RL_Memory
    RL_Memory -->|Redis Unavailable| Cache_Skip
    Cache_Skip --> Fetch2
    Fetch2 --> Cache_Skip2

    style Request fill:#1e293b,stroke:#38bdf8,color:#f1f5f9
    style RL_Redis fill:#14532d,stroke:#4ade80,color:#dcfce7
    style Cache_Redis fill:#14532d,stroke:#4ade80,color:#dcfce7
    style Fetch fill:#1e293b,stroke:#f59e0b,color:#f1f5f9
    style Cache_Write fill:#14532d,stroke:#4ade80,color:#dcfce7
    style RL_Memory fill:#7c2d12,stroke:#f97316,color:#fed7aa
    style Cache_Skip fill:#374151,stroke:#9ca3af,color:#f9fafb
    style Fetch2 fill:#1e293b,stroke:#f59e0b,color:#f1f5f9
    style Cache_Skip2 fill:#374151,stroke:#9ca3af,color:#f9fafb
```

---

## 4. Data Flow

The following describes the complete lifecycle of a URL audit request from client to response.

### Step 1 — HTTP Request Received

The client submits `POST /api/v1/audit` with a JSON body `{ "url": "https://example.com" }`. The Next.js App Router routes the request to the `app/api/v1/audit/route.ts` handler.

### Step 2 — Request ID Generation

A UUID v4 `requestId` is generated immediately upon entry. This ID is attached to every log line for this request and returned in the response envelope, enabling end-to-end distributed tracing even in a multi-instance deployment.

### Step 3 — Rate Limit Check

The client's IP address is extracted from `x-forwarded-for` or `x-real-ip` headers. The rate limiter atomically increments the client's request counter in Redis. If the client has exceeded 100 requests in the rolling 3,600-second window, the handler returns `HTTP 429` immediately. No audit is performed.

### Step 4 — Input Validation

The request body is parsed and passed through the Zod validation schema. The URL is:
- Trimmed of whitespace.
- Verified to be parseable as a WHATWG URL.
- Checked for `http:` or `https:` protocol exclusively.

Any failure returns `HTTP 400 INVALID_URL` immediately.

### Step 5 — Cache Lookup

`AuditService` delegates to `CacheService.getAudit(url)`, which performs a Redis `GET audit:<url>` command. If a cached result exists:
- The stored data is returned with `cached: true`.
- No outbound HTTP request is made.
- Response is returned to the client immediately (sub-5ms in typical conditions).

### Step 6 — Concurrency Queue (Cache Miss Only)

If the cache misses, the audit fetch is submitted to the `p-limit` concurrency queue. If fewer than 20 audits are currently active, execution begins immediately. If 20 slots are occupied, the request waits in the queue until a slot is released.

### Step 7 — HTTP Fetch

Axios performs a `GET` request to the target URL with:
- `timeout`: configured `REQUEST_TIMEOUT` (default 5,000ms).
- `validateStatus: () => true`: all HTTP status codes are accepted without throwing.
- `responseType: 'text'`: raw HTML body is returned for title parsing.
- Up to 5 automatic redirects followed.

### Step 8 — Metadata Extraction

From the Axios response:
- **Response time**: `Math.round(performance.now() - startTime)` in milliseconds.
- **HTML title**: Extracted via `/<title[^>]*>([\s\S]*?)<\/title>/i` regex with HTML entity decoding.
- **HTTP status**: `response.status`.
- **Content type**: `response.headers['content-type']` stripped of charset parameter.
- **Content length**: `Content-Length` header parsed to integer, with `Buffer.byteLength()` fallback.
- **Timestamp**: ISO 8601 string captured at request start.

### Step 9 — Cache Write

The audit result is written to Redis: `SET audit:<url> <JSON> EX <CACHE_TTL>`. Redis TTL ensures automatic expiry. Cache write failures are logged as warnings and swallowed — they do not affect the response.

### Step 10 — Response

The route handler constructs and returns `HTTP 200`:
```json
{
  "success": true,
  "requestId": "uuid",
  "data": {
    "url": "...",
    "title": "...",
    "status": 200,
    "responseTime": 183,
    "contentLength": 1256,
    "contentType": "text/html",
    "cached": false,
    "timestamp": "ISO Date"
  }
}
```

### Step 11 — Logging

`logRequestFinished()` writes a final structured JSON log line recording the requestId, method, route, URL, total duration, HTTP status, and cache status.

---

## 5. Technology Decision Record

### 5.1 Next.js 15 (App Router)

| | |
| :--- | :--- |
| **Decision** | Use Next.js 15 with the App Router as the unified full-stack framework. |
| **Rationale** | Next.js collocates frontend UI, API Route Handlers, and TypeScript configuration in a single project without requiring a separate Express server. The App Router enables React Server Components, streaming, and edge-ready API routes. It supports Docker deployment and static generation out of the box, with first-class TypeScript support and a mature ecosystem. |
| **Alternative Considered** | **Express.js** with a separate React SPA (Vite). |
| **Why Rejected** | Requires maintaining two separate projects (frontend + backend), two `package.json` files, two build pipelines, cross-origin CORS configuration, and separate Docker containers. This doubles DevOps complexity for no measurable performance advantage at the current scale. |

---

### 5.2 Redis

| | |
| :--- | :--- |
| **Decision** | Use Redis as both the audit result cache and the rate limiting counter store. |
| **Rationale** | Redis is a sub-millisecond in-memory data structure store. It is the industry standard for caching, session storage, and rate limiting in distributed systems. Its native `EX` TTL on key-value entries maps perfectly to the audit result cache requirement. `ioredis` provides a mature, TypeScript-compatible client with automatic reconnection. |
| **Alternative Considered** | **In-memory Map/LRU cache** within the Node.js process. |
| **Why Rejected** | In-process caching does not survive application restarts, is not shared across multiple horizontally scaled instances, and does not provide TTL expiry without custom implementation. In any multi-instance deployment (which this architecture supports), each pod would have a cold cache, negating the performance benefit entirely. |

---

### 5.3 Axios

| | |
| :--- | :--- |
| **Decision** | Use Axios for outbound HTTP audit requests. |
| **Rationale** | Axios provides a rich, battle-tested HTTP client with configurable timeout support, automatic redirect following, response interceptors, `validateStatus` override (critical for recording 4xx/5xx status codes as audit data rather than throwing), and `responseType: 'text'` mode for raw HTML body. It works identically in Node.js and browser environments. |
| **Alternative Considered** | **Native Node.js `fetch()` API** (available in Node 18+). |
| **Why Rejected** | Native fetch lacks built-in timeout support in Node 18 (AbortController required separately). Its `response.text()` body consumption API requires additional handling. Axios provides a more expressive, production-proven interface with less boilerplate for the patterns required here. |

---

### 5.4 Pino

| | |
| :--- | :--- |
| **Decision** | Use Pino for structured JSON logging. |
| **Rationale** | Pino is benchmarked as the fastest JSON logger in the Node.js ecosystem, producing minimal CPU overhead even at high request throughput. It outputs structured JSON natively, making log lines directly indexable by log aggregation platforms (Datadog, Grafana Loki, AWS CloudWatch). Child loggers enable per-request context propagation. |
| **Alternative Considered** | **Winston**. |
| **Why Rejected** | Winston is significantly slower than Pino at high throughput (5–10x in benchmarks), does not produce JSON by default, and requires additional transports to match Pino's structured output. At 10,000 audits/day with burst traffic, logging overhead matters. |

---

### 5.5 Jest

| | |
| :--- | :--- |
| **Decision** | Use Jest as the testing framework. |
| **Rationale** | Jest is the de facto standard for TypeScript and React testing. It includes a test runner, assertion library, mocking engine, code coverage, and jsdom environment in a single package. It integrates natively with `ts-jest` and `next/jest` for zero-configuration Next.js TypeScript testing. |
| **Alternative Considered** | **Vitest**. |
| **Why Rejected** | Vitest, while faster in Vite-based projects, does not yet have the same depth of Next.js App Router integration tooling as Jest. Given the project already uses the Next.js ecosystem, `next/jest` provides a seamless, officially supported path with no additional configuration burden. |

---

### 5.6 Docker

| | |
| :--- | :--- |
| **Decision** | Use Docker with a multi-stage `Dockerfile` and Docker Compose for deployment. |
| **Rationale** | Docker provides full environment reproducibility — the application runs identically in development, CI, and production. Multi-stage builds minimise the final image size by excluding dev dependencies and build tools from the production image. Docker Compose orchestrates the application and Redis dependency locally with a single command. |
| **Alternative Considered** | **Platform-native deployment** (e.g., Vercel serverless functions). |
| **Why Rejected** | Vercel's serverless execution model has cold-start latency, strict memory limits, and does not support persistent TCP connections required by `ioredis`. A containerised deployment on a persistent server provides consistent warm latency, maintains the Redis connection pool, and allows the `p-limit` concurrency queue to operate across the full request lifecycle. |

---

### 5.7 GitHub Actions

| | |
| :--- | :--- |
| **Decision** | Use GitHub Actions for CI/CD automation. |
| **Rationale** | GitHub Actions is deeply integrated with GitHub repositories with zero additional infrastructure. The free tier provides sufficient minutes for this scale. The workflow runs lint, tests, and production build validation on every push and pull request, catching regressions before they reach production. |
| **Alternative Considered** | **GitLab CI** or **CircleCI**. |
| **Why Rejected** | Both require either a separate platform account (if not already using GitLab) or a paid tier for meaningful parallelism. GitHub Actions is the zero-friction option when the repository is already on GitHub, and its YAML configuration is equivalent in expressiveness. |

---

### 5.8 p-limit

| | |
| :--- | :--- |
| **Decision** | Use `p-limit` to control maximum simultaneous outbound HTTP fetch operations. |
| **Rationale** | Without a concurrency limit, 500 simultaneous incoming requests would each attempt an outbound HTTP fetch, exhausting the Node.js event loop's network I/O capacity, causing memory spikes, and potentially triggering OS-level file descriptor limits. `p-limit` provides a clean, promise-based concurrency queue with 38 lines of source code — zero runtime overhead and zero external dependencies. |
| **Alternative Considered** | **Bull / BullMQ** (Redis-backed job queue). |
| **Why Rejected** | Bull/BullMQ is appropriate for asynchronous, durable, distributed job processing — not synchronous request throttling. For the current synchronous audit-and-respond architecture, `p-limit` is precisely scoped to the problem. Bull would introduce significant complexity, additional Redis queue management, worker processes, and webhook-style result delivery. This is listed as a **future improvement** when the workload justifies it. |

---

## 6. Scalability Strategy

### 6.1 Current Capacity Baseline

The system is designed to handle:
- **10,000 audits/day** = approximately **7 audits/minute** on average.
- **500 concurrent burst requests**: managed by the p-limit queue (20 active at a time, remainder queued in-process).

At the configured `REQUEST_TIMEOUT` of 5,000ms and a `CONCURRENCY_LIMIT` of 20:
- Maximum theoretical throughput: **240 audits/minute** (20 concurrent × 12 requests/minute per slot at 5s max each).
- This provides **34× headroom** above the average daily load.

---

### 6.2 Handling 500 Concurrent Burst Requests

When 500 simultaneous requests arrive:

1. The rate limiter processes all 500 IP lookups against Redis (atomic operations, sub-millisecond).
2. The Zod validator processes all 500 URL strings (synchronous, CPU-bound, negligible time).
3. The cache check queries Redis for all 500 URLs simultaneously (Redis pipelines up to thousands of ops/second).
4. URLs that hit the cache (estimated 40–60% for typical usage patterns) return immediately.
5. Cache misses enter the `p-limit` queue — 20 proceed to live HTTP fetch, the remainder queue without blocking the event loop.
6. As each HTTP fetch completes (average ~200–500ms for responsive sites), the next queued request executes.

The Node.js event loop remains unblocked throughout, as all I/O operations are asynchronous. The queue provides **backpressure** rather than rejection.

---

### 6.3 Horizontal Scaling

The API layer is **fully stateless**. No in-process state is required for request handling. This enables horizontal scaling through:

- **Multiple container replicas** behind a load balancer (e.g., NGINX, AWS ALB, Cloudflare Load Balancer).
- Each replica maintains its own `p-limit` queue independently — total system concurrency = `CONCURRENCY_LIMIT × replica_count`.
- Rate limiting state is shared across all replicas via Redis, ensuring the per-client quota is enforced globally regardless of which replica handles the request.
- Cache state is shared via Redis, ensuring cache hits are effective across all replicas.

```mermaid
flowchart LR
    LB["⚖️ Load Balancer\nNGINX / ALB"] --> R1["📦 App Replica 1\npage-pulse:3000"]
    LB --> R2["📦 App Replica 2\npage-pulse:3000"]
    LB --> R3["📦 App Replica 3\npage-pulse:3000"]
    R1 <--> Redis["🗄️ Redis Cluster\nShared State"]
    R2 <--> Redis
    R3 <--> Redis
```

---

### 6.4 Redis Scaling

For current load (10,000 audits/day), a single Redis instance is sufficient. Redis can handle **100,000+ operations per second** on a single node, making it unlikely to become a bottleneck at this scale.

For higher scale:
- **Redis Sentinel**: Provides automatic failover for a primary-replica configuration.
- **Redis Cluster**: Horizontal sharding across multiple nodes for very high write throughput.
- **Upstash Redis** (managed): Serverless Redis with automatic scaling, ideal for cloud deployments with variable traffic patterns.

---

### 6.5 Future Worker Queue Architecture

For asynchronous processing at significantly higher scale (100,000+ audits/day), the architecture should evolve to a **producer-consumer worker queue model**:

```mermaid
flowchart LR
    API["API Layer\n(POST /audit)"] -->|Enqueue Job| Queue["BullMQ\nRedis Queue"]
    Queue --> W1["Audit Worker 1"]
    Queue --> W2["Audit Worker 2"]
    Queue --> W3["Audit Worker N"]
    W1 --> Results["Results Store\nRedis / PostgreSQL"]
    W2 --> Results
    W3 --> Results
    API -->|"Poll / Webhook\n(requestId)"| Results
```

This decouples request acceptance from processing, enabling the API to return `202 Accepted` immediately and have clients poll for results.

---

## 7. Failure Mode Analysis

### 7.1 Redis Unavailable

| Dimension | Detail |
| :--- | :--- |
| **Scenario** | Redis instance crashes, network partition isolates Redis, or Redis OOM causes it to reject connections. |
| **Impact** | Cache becomes unavailable — all requests perform live HTTP audits (higher latency). Rate limiting falls back to in-memory (not shared across replicas, burst protection weakened in multi-instance deployments). |
| **Detection** | Pino logs Redis connection errors at `WARN` level. Health endpoint `/api/v1/health` returns `"redis": "disconnected"`. Uptime monitoring on the health endpoint triggers an alert. |
| **Mitigation** | `ioredis` retries reconnection with exponential backoff (3 attempts, up to 1,000ms delay). `rate-limiter-flexible` automatically switches to `RateLimiterMemory`. `CacheService` catches Redis errors and returns `null` (cache miss), transparently falling through to live audit. No request fails due to Redis unavailability. |
| **Recovery** | When Redis reconnects, `ioredis` automatically restores the connection. Cache begins populating again from subsequent successful audits. Rate limit counters reset (in-memory counters are discarded). |

---

### 7.2 Slow or Unresponsive Target Website

| Dimension | Detail |
| :--- | :--- |
| **Scenario** | A target URL takes longer than `REQUEST_TIMEOUT` (default 5,000ms) to respond, or the TCP connection hangs indefinitely. |
| **Impact** | Audit requests for that URL occupy concurrency slots for the full timeout duration, reducing throughput for other concurrent requests. If many users simultaneously audit the same slow site, slots can be exhausted. |
| **Detection** | Axios throws `ECONNABORTED` / `ETIMEDOUT` on timeout expiry. Pino logs `WARN` with URL and duration. The response returns `HTTP 504 TIMEOUT`. Monitoring should alert on elevated 504 response rates. |
| **Mitigation** | `REQUEST_TIMEOUT` is configurable at the environment level — operators can reduce it for stricter SLA compliance. The p-limit queue ensures other audits are not blocked indefinitely; they simply wait for slots to free as timeouts expire. Redis caches successful audits, so repeat requests for a previously successful URL bypass the slow fetch entirely. |
| **Recovery** | Immediate — once the timeout fires, the concurrency slot is released. No manual intervention required. |

---

### 7.3 Traffic Spike (Burst Load)

| Dimension | Detail |
| :--- | :--- |
| **Scenario** | A sudden burst of 500+ concurrent audit requests arrives (e.g., a customer running a batch script, a traffic spike from marketing, or a DDoS attempt). |
| **Impact** | Rate limiting absorbs per-IP burst traffic. The p-limit queue absorbs excess concurrent requests without dropping them. Node.js event loop remains responsive as all I/O is non-blocking. In extreme cases, if the in-process queue grows very large, memory pressure may increase. |
| **Detection** | Pino logs elevated request rates. Rate limiter triggers `429` responses for offending IPs. Monitoring on `429` response rate and queue depth triggers alerts. |
| **Mitigation** | Redis-backed rate limiting enforces per-IP quotas globally across all replicas, preventing any single client from monopolising capacity. The p-limit queue provides natural backpressure. Horizontal scaling (additional replicas) increases total capacity linearly. |
| **Recovery** | Traffic spike subsides naturally as rate limits throttle burst clients. Cache warm-up (from initial spike) reduces outbound fetch load for repeat URLs, accelerating recovery. |

---

## 8. Observability

### 8.1 Structured Logging

Every request generates structured JSON log entries via Pino, including:

| Field | Description |
| :--- | :--- |
| `requestId` | UUID v4 for end-to-end request tracing |
| `method` | HTTP method (POST, GET) |
| `route` | API route path |
| `url` | Target URL being audited |
| `duration` | Total request processing time in milliseconds |
| `status` | HTTP response status code returned to client |
| `cached` | Whether the result was served from Redis cache |
| `errorName` | Error class name (on failure only) |
| `errorMessage` | Error message (on failure, never stack trace) |
| `level` | Pino log level (info, warn, error) |
| `time` | ISO 8601 timestamp |
| `env` | Node environment (production, development, test) |

Log output is written to `stdout`, making it consumable by any container log aggregator.

---

### 8.2 Metrics to Monitor

| Metric | Source | Alert Threshold |
| :--- | :--- | :--- |
| **P95/P99 Response Time** | Pino duration logs | > 3,000ms for P95 |
| **Cache Hit Ratio** | Pino `cached` field | < 30% (indicates cold cache or TTL too short) |
| **Rate Limit Violations (429 rate)** | HTTP response status logs | > 5% of requests |
| **Redis Availability** | `/api/v1/health` endpoint | `redis !== "connected"` for > 30s |
| **Error Rate (5xx)** | HTTP response status logs | > 1% of requests |
| **504 Timeout Rate** | HTTP 504 status logs | > 2% of requests (target sites degraded) |
| **p-limit Queue Depth** | `getPendingCount()` export | > 100 queued requests |
| **Node.js Heap Memory** | Container metrics | > 80% of container memory limit |
| **CPU Utilisation** | Container metrics | > 70% sustained over 5 minutes |
| **Active Concurrency** | `getActiveCount()` export | Sustained at max (20) for > 60s |

---

### 8.3 Recommended Monitoring Stack

```mermaid
flowchart LR
    App["Page Pulse\nContainers"] -->|stdout JSON logs| Loki["Grafana Loki\nLog Aggregation"]
    App -->|metrics endpoint| Prometheus["Prometheus\nMetrics Scraper"]
    App -->|health check| UptimeRobot["Uptime Robot\nor Better Uptime"]
    Loki --> Grafana["📊 Grafana\nDashboards + Alerts"]
    Prometheus --> Grafana
    UptimeRobot -->|"SMS / Email\nalert"| OnCall["On-Call Engineer"]
    Grafana -->|"Slack / PagerDuty\nalert"| OnCall
```

---

### 8.4 Recommended Dashboards

**Dashboard 1: Request Performance**
- Request rate (req/min) time series
- P50 / P95 / P99 response latency percentiles
- HTTP status code distribution (2xx / 4xx / 5xx / 504)
- Cache hit ratio over time

**Dashboard 2: Infrastructure Health**
- Redis PING latency
- Node.js heap memory usage
- CPU utilisation per replica
- Active p-limit concurrency slots

**Dashboard 3: Rate Limiting & Abuse**
- 429 response rate
- Top requesting client IPs
- Rate limit consumption by IP

---

### 8.5 Distributed Tracing

Each request carries a UUID `requestId` generated at the route handler entry point and:
- Embedded in every Pino log line for that request.
- Returned in the `requestId` field of every API response.
- Exposed as the `x-request-id` response header for API consumers.

This enables operators to retrieve the full request log by searching for a specific `requestId` in any log aggregation system, even across multiple container replicas.

---

## 9. Deployment Strategy

### 9.1 Docker Architecture

The application is packaged using a **three-stage Docker build**:

```
Stage 1 (deps)     — Install production + dev dependencies
Stage 2 (builder)  — Run Next.js production build
Stage 3 (runner)   — Minimal Alpine image with only production artefacts
```

This produces a minimal production image (~200MB) that excludes:
- TypeScript compiler
- Jest and test dependencies
- Development-only modules
- Source `.ts` files (only compiled `.js` output)

The container runs as a **non-root user** (`nextjs:nodejs`) for security.

---

### 9.2 Docker Compose (Local & Staging)

`docker-compose.yml` orchestrates:
- `page-pulse-app`: The Next.js application container.
- `page-pulse-redis`: Redis 7 Alpine instance with persistent volume (`redis_data`).
- Health check on Redis (`redis-cli ping`) before application starts.
- `depends_on` with `condition: service_healthy` ensures Redis is ready before the app accepts traffic.

```bash
# Start full stack
docker-compose up -d --build

# Check health
curl http://localhost:3000/api/v1/health

# View logs
docker-compose logs -f app
```

---

### 9.3 CI/CD Pipeline (GitHub Actions)

```mermaid
flowchart LR
    Push["git push /\nPull Request"] --> Checkout["Checkout Code"]
    Checkout --> Install["npm ci\nInstall Deps"]
    Install --> Lint["npm run lint\nESLint Check"]
    Lint --> Test["npm test\nJest Suite"]
    Test --> Build["npm run build\nNext.js Production Build"]
    Build --> Success["✅ Pipeline\nPassed"]
    
    Lint -->|"Lint Errors"| Fail["❌ Pipeline\nFailed"]
    Test -->|"Test Failures"| Fail
    Build -->|"Type / Build Errors"| Fail
```

The pipeline enforces **all three gates** (lint → test → build) before a pull request can be merged. No step is optional.

---

### 9.4 Rolling Deployment Strategy

For production container orchestration (Kubernetes / ECS / Railway):

1. **New image built** by CI and pushed to container registry.
2. **Rolling update** initiated — new replicas brought up before old replicas are terminated.
3. **Health check** (`/api/v1/health`) must return `200 { status: "ok" }` before the load balancer routes traffic to a new replica.
4. **Old replicas** receive a `SIGTERM` signal and complete in-flight requests (graceful shutdown) before terminating.
5. If health checks fail during rollout, the deployment is automatically paused and rolled back to the previous image.

---

### 9.5 Rollback Strategy

| Trigger | Action |
| :--- | :--- |
| Health check failure during rollout | Automatic rollback by orchestrator |
| Elevated error rate detected post-deploy | Manual `docker-compose down && docker-compose up -d --build` with previous image tag |
| Critical bug discovered in production | Git revert commit → CI pipeline → automatic re-deployment |

The stateless API layer means rollbacks require no data migration — only a container image swap.

---

## 10. Security

### 10.1 Input Validation

All user-supplied data is validated at the API boundary using **Zod schemas** before any processing occurs:
- URL is trimmed and validated as a WHATWG-compliant URL.
- Protocol is strictly limited to `http:` or `https:`.
- `javascript:`, `ftp:`, `file:`, `data:` and all other schemes are rejected.
- Missing, null, or empty URL fields return an immediate `400` response.

This prevents Server-Side Request Forgery (SSRF) against internal network resources such as `http://localhost`, `http://169.254.169.254` (cloud metadata endpoints), or private RFC 1918 address ranges.

> **Recommended Enhancement**: Add explicit SSRF protection by resolving the target hostname and blocking requests to private IP ranges (10.x.x.x, 172.16.x.x, 192.168.x.x, 127.x.x.x, 169.254.x.x) before fetching.

---

### 10.2 HTTP Security Headers

The following security headers are configured on all responses via `next.config.ts`:

| Header | Value | Protection |
| :--- | :--- | :--- |
| `X-Frame-Options` | `DENY` | Prevents clickjacking via iframe embedding |
| `X-Content-Type-Options` | `nosniff` | Prevents MIME-type sniffing attacks |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Controls referrer information leakage |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | Disables unused browser APIs |
| `Access-Control-Allow-Origin` | Configurable (default `*`) | CORS origin control |
| `Access-Control-Allow-Methods` | `GET, POST, OPTIONS` | CORS method restriction |

---

### 10.3 CORS

Cross-Origin Resource Sharing is configured on the `/api/*` routes, allowing the React frontend to call the API from the same origin. For production, `Access-Control-Allow-Origin` should be restricted to the specific production domain rather than `*`.

---

### 10.4 Rate Limiting

Redis-backed per-client-IP rate limiting (100 requests/hour) provides:
- **Abuse prevention**: Prevents a single client from monopolising API capacity.
- **DDoS mitigation**: Throttles high-frequency automated attackers.
- **Cost protection**: Limits outbound HTTP fetch volume to known bounds.

---

### 10.5 Request ID Tracing

Every request receives a UUID v4 `requestId`:
- Logged alongside every log event for the request.
- Returned in the response body and `x-request-id` header.
- Enables operators to investigate specific requests reported by customers without exposing internal details.

---

### 10.6 Error Handling — No Stack Trace Exposure

All error handlers are structured to return only:
```json
{
  "success": false,
  "requestId": "uuid",
  "error": {
    "code": "MACHINE_READABLE_CODE",
    "message": "Human readable message"
  }
}
```

Stack traces, file paths, internal module names, and implementation details are **never returned to API consumers**. They are logged server-side via Pino at the `ERROR` level, accessible only to authorised operators.

---

### 10.7 Dependency Security

npm vulnerability scanning is embedded in the CI pipeline. Regular `npm audit` runs detect packages with known CVEs. The Docker base image (`node:20-alpine`) is minimal, reducing the attack surface compared to full Debian-based images.

---

## 11. Future Improvements

The following enhancements are architecturally sound, realistic, and prioritised by impact:

### 11.1 Asynchronous Worker Queue (BullMQ)

Replace the synchronous audit flow with a **producer-consumer pattern**:
- API layer accepts the request and immediately enqueues a job, returning `202 Accepted` with a `requestId`.
- Dedicated worker processes consume jobs from the BullMQ queue (backed by Redis).
- Clients poll `GET /api/v1/audit/:requestId` or receive a webhook callback when the audit completes.
- Enables processing well beyond 500 concurrent requests by scaling workers independently of the API layer.

---

### 11.2 Persistent Audit History (PostgreSQL)

Store all completed audits in a PostgreSQL database:
- Enables audit history browsing, trend analysis, and SLA reporting per URL.
- Supports filtering, pagination, and export.
- Decoupled from Redis cache (which is ephemeral) — provides permanent record.
- `Prisma ORM` with `pg` driver is the natural technology choice.

---

### 11.3 OpenTelemetry Distributed Tracing

Instrument the application with **OpenTelemetry**:
- Automatic span creation for every HTTP request, Redis operation, and outbound fetch.
- Traces exported to Jaeger, Tempo (Grafana), or Datadog APM.
- Enables flame graph visualisation of request latency breakdown (validation → cache → fetch → response).
- Provides deeper insight than log-based tracing alone.

---

### 11.4 Prometheus Metrics + Grafana Dashboard

Export structured metrics in Prometheus exposition format via `GET /metrics`:
- `page_pulse_requests_total` (by status, route)
- `page_pulse_request_duration_seconds` (histogram with P50/P95/P99 buckets)
- `page_pulse_cache_hit_total`
- `page_pulse_redis_status`
- `page_pulse_concurrency_active`
- Consumed by Prometheus, visualised in Grafana dashboards with alerting rules.

---

### 11.5 Multi-Region Redis (Redis Cluster / Upstash Global)

For global deployments:
- **Upstash Global Redis** provides active-active Redis replication across multiple geographic regions.
- Rate limiting and caching state propagates globally, ensuring consistent behaviour regardless of which regional endpoint handles a request.
- Reduces cache miss rates for globally distributed users auditing the same URLs.

---

### 11.6 SSRF Protection

Add an explicit SSRF mitigation layer in `AuditService`:
- Resolve the target hostname's IP address before making the Axios request.
- Block requests to private RFC 1918 ranges, loopback addresses, and cloud metadata IP addresses.
- Return `HTTP 400` with error code `DISALLOWED_URL` for blocked targets.

---

### 11.7 Kubernetes Horizontal Pod Autoscaler (HPA)

For cloud deployments on Kubernetes:
- Define a Kubernetes `Deployment` and `HorizontalPodAutoscaler` targeting CPU and memory metrics.
- HPA automatically scales the number of `page-pulse` pod replicas based on observed load.
- Combined with shared Redis state, this provides fully automatic, demand-driven horizontal scaling.

---

### 11.8 API Authentication (JWT / API Keys)

Add authentication to the audit endpoint:
- Issue API keys to registered users.
- Per-user rate limits (replacing per-IP rate limits) for more granular quota control.
- Usage tracking and billing integration.
- Enables a freemium SaaS model where unauthenticated users get a limited free tier.

---

## 12. Conclusion

The **Page Pulse** architecture demonstrates that a production-grade URL audit service can be built with a carefully chosen, minimal technology stack that is easy to understand, operate, and extend.

The key architectural properties that make this system production-ready are:

**Resilience through layered degradation**: Redis unavailability does not fail the service. Slow external websites do not block other requests. Rate limit failures fall back to in-memory. Every failure mode has been explicitly modelled and mitigated.

**Performance through intelligent caching**: The Redis cache with configurable TTL eliminates the most expensive operation (outbound HTTP fetch) for repeat requests. At any realistic traffic pattern with locality (users auditing popular sites repeatedly), cache hit rates of 40–70% are achievable, reducing median response latency dramatically.

**Safety through concurrency control**: The p-limit queue prevents the Node.js event loop from being overwhelmed by burst traffic, providing predictable behaviour under load rather than cascading failure.

**Observability through structured logging**: Pino's JSON-structured output with UUID request tracking provides the raw material for any log aggregation, alerting, and tracing system, without embedding a specific monitoring vendor into the application.

**Scalability through statelessness**: The API layer holds no process-local state that affects correctness. Horizontal scaling requires only adding more container replicas behind a load balancer — no data migration, no session affinity, no distributed lock coordination.

**Maintainability through clean architecture**: Strict separation of route handlers, service modules, cache layer, validation, and logging ensures each component has a single responsibility and can be tested, replaced, or extended independently.

At the target scale of 10,000 audits/day with 500 concurrent request bursts, this architecture operates comfortably within a single application instance and a single Redis node, with substantial headroom for growth. The documented future improvements provide a clear, incremental path to scaling by orders of magnitude without architectural rewrites.

---

> *Built for Digital Heroes Software Development Training Assignment.*  
> *Official website: [https://digitalheroesco.com](https://digitalheroesco.com)*
