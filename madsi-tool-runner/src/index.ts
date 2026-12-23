interface WorkerLoaderBinding {
  load(options: {
    compatibilityDate: string;
    mainModule: string;
    modules: Record<string, string>;
    globalOutbound: null;
    limits: { cpuMs: number; subRequests: number };
  }): {
    getEntrypoint<T>(name: string): T;
  };
}

interface Env {
  LOADER: WorkerLoaderBinding;
  MADSI_RUNNER_TOKEN: string;
}

type RunRequest = {
  artifact: string;
  artifact_sha256: string;
  input: unknown;
};

const MAX_BODY_BYTES = 48_000;
const MAX_ARTIFACT_CHARS = 30_000;
const MAX_INPUT_BYTES = 16_000;
const MAX_OUTPUT_BYTES = 32_000;
const TIMEOUT_MS = 5_000;
const CPU_MS = 50;
const COMPATIBILITY_DATE = "2026-12-17";

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

function constantTimeEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  let diff = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

class BodyTooLarge extends Error {}

async function readBoundedBody(request: Request): Promise<string> {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new BodyTooLarge();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

async function runIsolated(env: Env, artifact: string, input: unknown): Promise<unknown> {
  // A new Dynamic Worker is created for every call. It receives no application
  // bindings, secrets, storage, or outbound network access.
  const inputLiteral = JSON.stringify(JSON.stringify(input));
  const moduleSource = `
    import { WorkerEntrypoint } from "cloudflare:workers";
    export class Code extends WorkerEntrypoint {
      async run() {
        const input = JSON.parse(${inputLiteral});
        // Use a strict ordinary function with an explicit undefined receiver.
        // An arrow here would inherit the WorkerEntrypoint instance as `this`,
        // unnecessarily exposing its host-side context to the artifact.
        return await (async function () {
          ${artifact}
        }).call(undefined);
      }
    }
  `;

  const sandbox = env.LOADER.load({
    compatibilityDate: COMPATIBILITY_DATE,
    mainModule: "tool.js",
    modules: { "tool.js": moduleSource },
    globalOutbound: null,
    limits: { cpuMs: CPU_MS, subRequests: 1 },
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Tool execution timed out")), TIMEOUT_MS);
  });

  try {
    return await Promise.race([
      sandbox.getEntrypoint<{ run(): Promise<unknown> }>("Code").run(),
      timeout,
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method !== "POST") {
      return json(405, { error: "method_not_allowed" });
    }

    const authorization = request.headers.get("authorization") ?? "";
    const bearer = authorization.match(/^Bearer ([^\s]+)$/i);
    const configuredToken = typeof env.MADSI_RUNNER_TOKEN === "string" ? env.MADSI_RUNNER_TOKEN : "";
    if (!bearer || !configuredToken || !constantTimeEqual(bearer[1], configuredToken)) {
      return json(401, { error: "unauthorized" });
    }

    const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (contentType !== "application/json") {
      return json(415, { error: "content_type_must_be_json" });
    }

    const declaredLength = Number(request.headers.get("content-length") ?? 0);
    if (declaredLength > MAX_BODY_BYTES) {
      return json(413, { error: "request_too_large" });
    }

    let raw: string;
    try {
      raw = await readBoundedBody(request);
    } catch (error) {
      return error instanceof BodyTooLarge
        ? json(413, { error: "request_too_large" })
        : json(400, { error: "invalid_request" });
    }

    let body: RunRequest;
    try {
      body = JSON.parse(raw) as RunRequest;
    } catch {
      return json(400, { error: "invalid_json" });
    }

    if (!isRecord(body) || typeof body.artifact !== "string" ||
        !body.artifact.trim() || body.artifact.length > MAX_ARTIFACT_CHARS ||
        typeof body.artifact_sha256 !== "string" ||
        !/^[a-f0-9]{64}$/.test(body.artifact_sha256) ||
        !("input" in body)) {
      return json(400, { error: "invalid_tool_request" });
    }

    const digestBytes = new Uint8Array(await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(body.artifact),
    ));
    const actualDigest = Array.from(digestBytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    if (!constantTimeEqual(actualDigest, body.artifact_sha256)) {
      return json(409, { error: "artifact_digest_mismatch" });
    }

    const inputJson = JSON.stringify(body.input);
    if (inputJson === undefined ||
        new TextEncoder().encode(inputJson).byteLength > MAX_INPUT_BYTES) {
      return json(413, { error: "tool_input_too_large" });
    }

    try {
      const result = await runIsolated(env, body.artifact, body.input);
      if (result === undefined) {
        return json(422, { error: "tool_result_missing" });
      }
      let encoded: string | undefined;
      try {
        encoded = JSON.stringify({ result });
      } catch {
        return json(422, { error: "tool_result_not_json_serializable" });
      }
      if (typeof encoded !== "string") {
        return json(422, { error: "tool_result_not_json_serializable" });
      }
      if (new TextEncoder().encode(encoded).byteLength > MAX_OUTPUT_BYTES) {
        return json(413, { error: "tool_output_too_large" });
      }
      return new Response(encoded, {
        status: 200,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store",
          "x-content-type-options": "nosniff",
        },
      });
    } catch {
      // Do not return stack traces or runtime internals to callers.
      return json(422, { error: "tool_execution_failed" });
    }
  },
};
