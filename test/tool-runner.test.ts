import test from "node:test";
import assert from "node:assert/strict";
import runner from "../madsi-tool-runner/src/index.ts";

const token = "test-only-runner-token";
const digest = async (source: string) => {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(source)));
  return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
};
const request = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("https://runner.example.workers.dev/", {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
// The production binding is generic by design; this deliberately small fake
// models only the entrypoint behavior needed by these request-boundary tests.
const env = (run: () => Promise<unknown>, capture?: (options: unknown) => void): any => ({
  MADSI_RUNNER_TOKEN: token,
  LOADER: {
    load(options: unknown) {
      capture?.(options);
      return { getEntrypoint: () => ({ run }) };
    },
  },
});

test("rejects unauthorized requests before parsing or executing code", async () => {
  const response = await runner.fetch(new Request("https://runner.example.workers.dev/", {
    method: "POST", headers: { "content-type": "application/json" }, body: "{}",
  }), env(async () => assert.fail("must not execute")));
  assert.equal(response.status, 401);
});

test("rejects non-POST and non-JSON requests", async () => {
  const method = await runner.fetch(new Request("https://runner.example.workers.dev/", { method: "GET" }), env(async () => null));
  assert.equal(method.status, 405);
  const contentType = await runner.fetch(request({}), env(async () => null, () => assert.fail("must not load")));
  assert.equal(contentType.status, 400);
  const wrongType = await runner.fetch(new Request("https://runner.example.workers.dev/", {
    method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "text/plain" }, body: "{}",
  }), env(async () => null));
  assert.equal(wrongType.status, 415);
});

test("rejects malformed requests and artifact digest mismatches", async () => {
  const malformed = await runner.fetch(request({ artifact: "", artifact_sha256: "x", input: {} }), env(async () => null));
  assert.equal(malformed.status, 400);
  const mismatch = await runner.fetch(request({
    artifact: "return input;",
    artifact_sha256: "0".repeat(64),
    input: {},
  }), env(async () => assert.fail("must not execute")));
  assert.equal(mismatch.status, 409);
  assert.deepEqual(await mismatch.json(), { error: "artifact_digest_mismatch" });
});

test("loads each valid request with no outbound network and strict execution limits", async () => {
  const artifact = "return { value: input.value + 1 };";
  let options: any;
  let calls = 0;
  const response = await runner.fetch(request({
    artifact, artifact_sha256: await digest(artifact), input: { value: 4 },
  }), env(async () => { calls++; return { value: 5 }; }, (value) => { options = value; }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { result: { value: 5 } });
  assert.equal(calls, 1);
  assert.equal(options.globalOutbound, null);
  assert.deepEqual(options.limits, { cpuMs: 50, subRequests: 1 });
  assert.equal(options.mainModule, "tool.js");
});

test("rejects oversized input and oversized output", async () => {
  const artifact = "return input;";
  const largeInput = await runner.fetch(request({
    artifact, artifact_sha256: await digest(artifact), input: "x".repeat(17_000),
  }), env(async () => assert.fail("oversized input must not execute")));
  assert.equal(largeInput.status, 413);

  const largeOutput = await runner.fetch(request({
    artifact, artifact_sha256: await digest(artifact), input: {},
  }), env(async () => "x".repeat(33_000)));
  assert.equal(largeOutput.status, 413);
});
