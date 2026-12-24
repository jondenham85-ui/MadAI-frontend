/**
 * MADSI platform capability catalog and fail-closed authorization policy.
 * This catalog does not execute tools. Runtime executors must authorize before
 * invoking a fixed adapter and must enforce the returned approval requirement.
 */
const freeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) freeze(child);
  }
  return value;
};
const definitions = [
  {
    id: 'core.orchestrate', kind: 'agent', name: 'MADSI Core',
    lifecycle: 'available', effect: 'plan', risk: 'low',
    roles: ['OWNER'], requiredScopes: [], requiresApproval: false,
    summary: 'Plan a request and coordinate registered specialist agents.',
    evidence: 'Existing MADSI Core orchestration and specialist delegation path.',
  },
  {
    id: 'knowledge.review', kind: 'workflow', name: 'Knowledge review',
    lifecycle: 'available', effect: 'write', risk: 'medium',
    roles: ['OWNER'], requiredScopes: ['knowledge:review'], requiresApproval: true,
    summary: 'Review and promote a draft lesson into shared approved knowledge.',
    evidence: 'Existing owner-reviewed, versioned knowledge approval workflow.',
  },
  ...[
    ['research', 'Research Agent'], ['code', 'Code Agent'],
    ['website', 'Website Agent'], ['audit', 'Audit Agent'],
    ['business', 'Business Agent'], ['revenue', 'Revenue Agent'],
    ['funnel', 'Funnel Agent'], ['task', 'Task Agent'],
    ['data', 'Data Agent'], ['creative', 'Creative Agent'],
    ['video', 'Video Agent'], ['automation', 'Automation Agent'],
    ['scheduler', 'Scheduler Agent'], ['monitoring', 'Monitoring Agent'],
    ['integration', 'Integration Agent'], ['repository', 'Repository Agent'],
    ['auth', 'Authentication Agent'],
  ].map(([id, name]) => ({
    id: 'agent.' + id, kind: 'agent', name, lifecycle: 'registered',
    effect: 'plan', risk: 'medium', roles: ['OWNER'], requiredScopes: [],
    requiresApproval: false,
    summary: 'Registered specialist role; end-to-end execution is not certified by this catalog.',
    evidence: 'Present in the MADSI agent registry; capabilities require individual verification.',
  })),
  {
    id: 'model.madsi_inference', kind: 'model', name: 'MADSI inference',
    lifecycle: 'available', effect: 'generate', risk: 'low',
    roles: ['OWNER'], requiredScopes: [], requiresApproval: false,
    summary: 'Primary inference route through the MADSI Cloudflare Worker.',
    evidence: 'Supabase API forwards inference requests to the MADSI inference Worker.',
  },
  {
    id: 'tool.repository.snapshot', kind: 'tool', name: 'Public repository snapshot',
    lifecycle: 'available', effect: 'read', risk: 'low',
    roles: ['OWNER'], requiredScopes: ['repository:read'], requiresApproval: false,
    summary: 'Read a bounded file-path snapshot of the MADSI public GitHub repository.',
    evidence: 'Fixed GitHub public repository tree endpoint; GET-only adapter with strict input schema.',
  },
  ...[
    ['web.search', 'Web research'], ['browser.control', 'Browser control'],
    ['code.execute', 'Code execution'], ['files.read', 'File reading'],
    ['files.write', 'File creation and editing'], ['image.generate', 'Image generation'],
    ['audio.generate', 'Audio generation'], ['video.generate', 'Video generation'],
    ['documents.create', 'Document creation'], ['spreadsheets.create', 'Spreadsheet creation'],
    ['shopify.read', 'Shopify read actions'], ['shopify.write', 'Shopify write actions'],
  ].map(([id, name]) => ({
    id: 'tool.' + id, kind: 'tool', name, lifecycle: 'planned',
    effect: id.endsWith('.write') || id === 'files.write' ? 'write' : 'read',
    risk: id.endsWith('.write') || id === 'files.write' ? 'high' : 'medium',
    roles: ['OWNER'], requiredScopes: [], requiresApproval: true,
    summary: 'Capability target; no active executor is registered in this first milestone.',
    evidence: 'Planned platform connector; execution must not be inferred from this catalog entry.',
  })),
];
export const MADSI_CAPABILITIES = freeze(definitions);
const byId = new Map(MADSI_CAPABILITIES.map((item) => [item.id, item]));
export function listCapabilities({ kind, lifecycle } = {}) {
  return MADSI_CAPABILITIES.filter((item) =>
    (!kind || item.kind === kind) && (!lifecycle || item.lifecycle === lifecycle)
  );
}
export function getCapability(id) {
  return typeof id === 'string' ? byId.get(id) ?? null : null;
}
/**
 * Fail-closed policy check for a future runtime executor. A successful decision
 * authorizes only the described capability, not a URL, command, or broad access.
 */
export function authorizeCapability(id, context = {}) {
  const capability = getCapability(id);
  if (!capability) return { allowed: false, reason: 'unknown_capability' };
  if (capability.lifecycle !== 'available') {
    return { allowed: false, reason: 'capability_not_available', lifecycle: capability.lifecycle };
  }
  const role = typeof context.role === 'string' ? context.role : '';
  if (!capability.roles.includes(role)) return { allowed: false, reason: 'role_not_permitted' };
  const scopes = new Set(Array.isArray(context.scopes) ? context.scopes : []);
  const missingScopes = capability.requiredScopes.filter((scope) => !scopes.has(scope));
  if (missingScopes.length) return { allowed: false, reason: 'missing_scopes', missingScopes };
  if (capability.requiresApproval && context.approved !== true) {
    return { allowed: false, reason: 'approval_required', requiresApproval: true };
  }
  return {
    allowed: true, capabilityId: capability.id, effect: capability.effect,
    risk: capability.risk, requiresApproval: capability.requiresApproval,
  };
}
