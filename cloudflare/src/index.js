import { DurableObject } from "cloudflare:workers";

const PORT = 8000;
const IDLE_TIMEOUT_MS = 15 * 60 * 1000;
const STARTUP_TIMEOUT_MS = 90 * 1000;

// CPU is billed on use; memory and disk are billed on size while awake.
const INSTANCE = { vcpu: 4, memoryMib: 8192, diskMb: 16000 };

// Worker variables and secrets handed to the container.
const FORWARDED = [
  "DATABASE_URL",
  "SECRET_KEY",
  "REDIS_URL",
  "ALLOWED_ORIGINS",
  "FRONTEND_URL",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GOOGLE_REDIRECT_URI",
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USER",
  "SMTP_PASSWORD",
  "SMTP_FROM",
];

export class GunjBackend extends DurableObject {
  starting;

  constructor(ctx, env) {
    super(ctx, env);
    if (ctx.container.running) {
      ctx.blockConcurrencyWhile(() => ctx.container.setInactivityTimeout(IDLE_TIMEOUT_MS));
    }
  }

  async fetch(request) {
    // Concurrent requests share one start-up.
    this.starting ??= this.ensureStarted().finally(() => {
      this.starting = undefined;
    });
    try {
      await this.starting;
    } catch (error) {
      console.error("Gunj container did not start", error);
      return Response.json(
        { detail: "Gunj is starting up. Please try again in a minute." },
        { status: 503, headers: { "Retry-After": "30" } },
      );
    }

    const url = new URL(request.url);
    url.protocol = "http:";
    return this.ctx.container.getTcpPort(PORT).fetch(new Request(url, request));
  }

  async ensureStarted() {
    const { container } = this.ctx;
    if (container.running && (await this.isHealthy())) return;

    if (!container.running) {
      const env = {
        // Only the Worker can reach the container, and it always sets
        // X-Forwarded-For itself, so any peer address is our own proxy.
        TRUSTED_PROXY_IPS: "0.0.0.0/0,::/0",
        INFERENCE_THREADS: String(INSTANCE.vcpu),
      };
      for (const name of FORWARDED) {
        if (this.env[name]) env[name] = String(this.env[name]);
      }
      container.start({
        image: container.images.backend,
        instance: INSTANCE,
        enableInternet: true,
        env,
      });
      this.ctx.waitUntil(
        container.monitor().then(
          () => console.log("Gunj container stopped"),
          (error) => console.error("Gunj container failed", error),
        ),
      );
    }
    await container.setInactivityTimeout(IDLE_TIMEOUT_MS);

    const deadline = Date.now() + STARTUP_TIMEOUT_MS;
    while (Date.now() < deadline) {
      if (await this.isHealthy()) return;
      if (!container.running) throw new Error("Container exited during start-up");
      await scheduler.wait(500);
    }
    throw new Error("Container did not answer /health in time");
  }

  async isHealthy() {
    try {
      const response = await this.ctx.container
        .getTcpPort(PORT)
        .fetch("http://container/health", { signal: AbortSignal.timeout(2000) });
      await response.body?.cancel();
      return response.ok;
    } catch {
      return false;
    }
  }
}

export default {
  async fetch(request, env) {
    const headers = new Headers(request.headers);
    // Replace, never append: the API uses this for guest limits and IP blocks.
    headers.set("X-Forwarded-For", request.headers.get("CF-Connecting-IP") ?? "");
    // Job queue and results live inside the container, so there is exactly one.
    return env.BACKEND.getByName("main").fetch(new Request(request, { headers }));
  },
};
