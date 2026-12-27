// Server-side policy primitives for the MADSI autonomous worker.
// This module deliberately contains no database, network, model, or credential access.
export const AUTONOMY_DEFAULTS = Object.freeze({
  enabled: false,
  allowedOperations: Object.freeze([]),
  maxRunsPerDay: 0,
  maxPromptCharacters: 8000,
  maxOutputCharacters: 12000,
  maxDurationMs: 60000,
});

export const APPROVAL_REQUIRED_OPERATIONS = Object.freeze([
  'publish',
  'send_email',
  'send_sms',
  'send_social',
  'send_dm',
  'purchase',
  'place_supplier_order',
  'subscribe',
  'spend_ads',
  'refund',
  'payout',
  'transfer_funds',
  'change_price',
  'change_payment_settings',
  'change_ownership',
  'change_roles',
  'change_credentials',
  'change_integrations',
  'change_production_infrastructure',
]);

const SAFE_INTERNAL_OPERATIONS = new Set([
  'market_research',
  'opportunity_scoring',
  'funnel_analysis',
  'draft_offer',
  'draft_content',
  'draft_outreach',
  'create_internal_task',
  'summarize_metrics',
]);

const isPlainObject = value =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

export function resolveAutonomyPolicy(serverPolicy) {
  if (!isPlainObject(serverPolicy)) return AUTONOMY_DEFAULTS;
  const allowed = Array.isArray(serverPolicy.allowedOperations)
    ? [...new Set(serverPolicy.allowedOperations.filter(
        operation => typeof operation === 'string' && SAFE_INTERNAL_OPERATIONS.has(operation)
      ))]
    : [];
  const boundedInteger = (value, fallback, max) =>
    Number.isInteger(value) && value > 0 ? Math.min(value, max) : fallback;

  const maxRunsPerDay = boundedInteger(serverPolicy.maxRunsPerDay, 0, 24);
  return Object.freeze({
    enabled: serverPolicy.enabled === true && allowed.length > 0 && maxRunsPerDay > 0,
    allowedOperations: Object.freeze(allowed),
    maxRunsPerDay,
    maxPromptCharacters: boundedInteger(serverPolicy.maxPromptCharacters, 8000, 8000),
    maxOutputCharacters: boundedInteger(serverPolicy.maxOutputCharacters, 12000, 12000),
    maxDurationMs: boundedInteger(serverPolicy.maxDurationMs, 60000, 60000),
  });
}

export function authorizeAutonomousRun({ policy, operation, prompt }) {
  const resolved = resolveAutonomyPolicy(policy);
  if (!resolved.enabled) return { allowed: false, reason: 'autonomy_disabled' };
  if (typeof operation !== 'string' || !resolved.allowedOperations.includes(operation)) {
    return { allowed: false, reason: 'operation_not_allowlisted' };
  }
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > resolved.maxPromptCharacters) {
    return { allowed: false, reason: 'prompt_invalid_or_too_large' };
  }
  return { allowed: true, operation, limits: resolved };
}

export function requireApprovalForProposals(proposedActions) {
  if (!Array.isArray(proposedActions)) {
    return { approvalRequired: true, actions: [], reason: 'invalid_action_list' };
  }
  const actions = proposedActions
    .filter(action => typeof action === 'string' && action.trim())
    .map(action => action.trim().slice(0, 500));
  return {
    approvalRequired: actions.length > 0,
    actions,
    reason: actions.length > 0 ? 'external_action_proposed' : null,
  };
}
