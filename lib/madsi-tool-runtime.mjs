import { authorizeCapability } from './madsi-capabilities.mjs';

const REPOSITORY = 'jondenham85-ui/MadAI-frontend';
const REPOSITORY_REF = 'main';
const GITHUB_TREE_URL = 'https://api.github.com/repos/jondenham85-ui/MadAI-frontend/git/trees/main?recursive=1';
const MAX_TREE_ENTRIES = 20000;

const schemas = Object.freeze({
  'tool.repository.snapshot': Object.freeze({
    type: 'object',
    required: ['repository', 'ref'],
    properties: Object.freeze({
      repository: Object.freeze({ type: 'string', const: REPOSITORY }),
      ref: Object.freeze({ type: 'string', enum: [REPOSITORY_REF] }),
    }),
    additionalProperties: false,
  }),
});

export function validateCapabilityInput(capabilityId, input) {
  const schema = schemas[capabilityId];
  if (!schema) return { valid: false, reason: 'input_schema_not_registered' };
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { valid: false, reason: 'input_must_be_object' };
  }
  const keys = Object.keys(input);
  if (schema.additionalProperties === false && keys.some((key) => !Object.hasOwn(schema.properties, key))) {
    return { valid: false, reason: 'unexpected_input_property' };
  }
  for (const key of schema.required) {
    if (!Object.hasOwn(input, key)) return { valid: false, reason: 'missing_required_property' };
  }
  for (const [key, value] of Object.entries(input)) {
    const rule = schema.properties[key];
    if (!rule || typeof value !== rule.type) return { valid: false, reason: 'invalid_property_type' };
    if (rule.const !== undefined && value !== rule.const) return { valid: false, reason: 'property_value_not_allowed' };
    if (rule.enum && !rule.enum.includes(value)) return { valid: false, reason: 'property_value_not_allowed' };
  }
  return { valid: true };
}

function receiptBase({ capabilityId, context, input, now }) {
  return {
    id: globalThis.crypto?.randomUUID?.() ?? 'receipt-unavailable',
    capabilityId,
    requestedBy: context.userId ?? null,
    status: 'rejected',
    startedAt: now().toISOString(),
    completedAt: null,
    input: input && typeof input === 'object' ? Object.fromEntries(Object.entries(input).slice(0, 8)) : null,
    result: null,
    error: null,
    evidence: [],
  };
}

export function createRepositorySnapshotAdapter({ fetchImpl = fetch } = {}) {
  return async function repositorySnapshot(input) {
    // The target is intentionally fixed. Caller input is validated but never used to
    // construct a URL, select another repository, or choose a branch.
    const response = await fetchImpl(GITHUB_TREE_URL, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'MADSI-Capability-Runtime',
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      const error = new Error('The read-only repository provider did not return a successful response.');
      error.code = 'provider_unavailable';
      throw error;
    }
    const tree = await response.json();
    if (!Array.isArray(tree?.tree) || tree.tree.length > MAX_TREE_ENTRIES) {
      const error = new Error('The repository provider returned an invalid or oversized tree.');
      error.code = 'invalid_provider_response';
      throw error;
    }
    const files = tree.tree.filter((item) => item?.type === 'blob').map((item) => item.path);
    return {
      repository: REPOSITORY,
      ref: REPOSITORY_REF,
      commit: typeof tree.sha === 'string' ? tree.sha : null,
      fileCount: files.length,
      paths: files.filter((path) => /^(app|components|lib|scripts|supabase\/functions|test|\.github\/workflows)\//.test(path)).slice(0, 150),
      readOnly: true,
    };
  };
}

export function createCapabilityRuntime({ adapters = {}, now = () => new Date() } = {}) {
  return async function executeCapability({ capabilityId, input, context = {} } = {}) {
    const receipt = receiptBase({ capabilityId, context, input, now });
    const decision = authorizeCapability(capabilityId, context);
    if (!decision.allowed) {
      receipt.error = { code: decision.reason, message: 'Capability authorization was denied.' };
      receipt.completedAt = now().toISOString();
      return receipt;
    }
    const validation = validateCapabilityInput(capabilityId, input);
    if (!validation.valid) {
      receipt.error = { code: validation.reason, message: 'Capability input did not match its registered schema.' };
      receipt.completedAt = now().toISOString();
      return receipt;
    }
    const adapter = adapters[capabilityId];
    if (typeof adapter !== 'function') {
      receipt.status = 'failed';
      receipt.error = { code: 'adapter_unavailable', message: 'No executor is registered for this capability.' };
      receipt.completedAt = now().toISOString();
      return receipt;
    }
    try {
      const result = await adapter(input);
      receipt.status = 'completed';
      receipt.result = result;
      receipt.evidence = [{
        type: 'provider_response',
        provider: 'github_public_repository_api',
        readOnly: true,
        commit: result?.commit ?? null,
      }];
    } catch (error) {
      receipt.status = 'failed';
      receipt.error = {
        code: typeof error?.code === 'string' ? error.code : 'execution_failed',
        message: typeof error?.message === 'string' ? error.message.slice(0, 240) : 'Capability execution failed.',
      };
    }
    receipt.completedAt = now().toISOString();
    return receipt;
  };
}

export const MADSI_TOOL_INPUT_SCHEMAS = schemas;
