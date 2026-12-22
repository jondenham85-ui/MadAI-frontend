export const OWNER_COMMANDS = Object.freeze([
  {
    "id": "repair",
    "title": "Full system repair",
    "agent": "core",
    "prompt": "CORE, perform a complete system-wide inspection of MADSI. Find every unfinished feature, broken connection, failed API, database problem, AI execution issue, and deployment problem. Assign repairs to the appropriate agents. Fix everything you are authorized to fix, run tests, and report unresolved blockers."
  },
  {
    "id": "revenue",
    "title": "Revenue growth",
    "agent": "revenue",
    "prompt": "REVENUE, analyze the entire MADSI business. Inspect verified Stripe revenue, subscriptions, pricing, customer activity, operating costs, and conversion metrics. Build a measurable growth strategy toward $500,000 in monthly recurring revenue. Identify problems, recommend improvements, and create execution tasks for the Task Agent."
  },
  {
    "id": "funnels",
    "title": "Build and repair sales funnels",
    "agent": "funnel",
    "prompt": "FUNNEL, inspect the MADSI website and customer journey. Identify every conversion problem. Improve onboarding, signup, pricing, upgrade opportunities, and customer retention. Create marketing funnels and measurable campaigns. Coordinate implementation with CORE and TASK."
  },
  {
    "id": "tasks",
    "title": "Autonomous task execution",
    "agent": "task",
    "prompt": "TASK, inspect all unfinished MADSI development tasks. Prioritize production blockers. Assign subtasks, execute all authorized repairs, coordinate specialized agents, preserve progress, and continue until all achievable tasks are completed."
  },
  {
    "id": "research",
    "title": "Deep research brief",
    "agent": "research",
    "prompt": "Research this question rigorously. State the scope, evidence needed, source quality criteria, findings supported by supplied evidence, competing explanations, uncertainty, and missing sources. Do not invent citations or claim live browsing unless sources are actually provided."
  },
  {
    "id": "code",
    "title": "Code and software engineering",
    "agent": "code",
    "prompt": "Review the supplied repository and requirements. Propose a secure, maintainable architecture, implementable code artifacts, focused tests, and a verification plan. Identify exact files and dependencies. Do not claim code was committed, run, or deployed without proof."
  },
  {
    "id": "website",
    "title": "Build a website or app",
    "agent": "website",
    "prompt": "Design and build a complete, responsive, accessible website or application in the explicitly named existing MADSI project. Identify required pages, data models, interactions, validation, error states, security boundaries, and tests. Use projectBuild only when the exact existing project is named in this directive."
  },
  {
    "id": "audit",
    "title": "Full code and security audit",
    "agent": "audit",
    "prompt": "Perform a read-only audit of the supplied repository snapshot and available evidence. Prioritize security, reliability, accessibility, performance, correctness, and maintainability findings. Include exact file paths, severity, confidence, impact, and safe remediation. Do not claim a live-system audit without live evidence."
  },
  {
    "id": "business",
    "title": "Business operations and strategy",
    "agent": "business",
    "prompt": "Analyze available MADSI business evidence and design practical operating workflows, customer experience improvements, measurable growth experiments, and business documents. State exactly which financial, customer, or commerce data is unavailable. Do not invent numbers or perform financial actions."
  },
  {
    "id": "data",
    "title": "Data and analytics",
    "agent": "data",
    "prompt": "Analyze the supplied data and requirements. Check data quality, state assumptions, design useful metrics, and produce validated SQL or formulas with a clear explanation. Do not claim a query ran or data changed unless there is a verified execution result."
  },
  {
    "id": "creative",
    "title": "Creative studio",
    "agent": "creative",
    "prompt": "Create original, polished creative work for the stated goal: writing, brand concepts, campaign copy, image prompts, video concepts, scripts, and storyboards. Clearly distinguish draft copy and prompts from rendered media."
  },
  {
    "id": "video",
    "title": "Video production plan",
    "agent": "video",
    "prompt": "Create a production-ready video package: concept, audience, script, scenes, shot list, storyboard descriptions, narration, captions, music direction, and editing/generation prompts. State that actual rendering requires a connected video provider unless a real video-generation tool result is available."
  },
  {
    "id": "collaboration",
    "title": "Multi-agent collaboration",
    "agent": "core",
    "prompt": "CORE, activate the full MADSI agent team. Have REVENUE analyze business performance, FUNNEL improve customer conversion, and TASK execute the resulting implementation work. Coordinate their work, monitor failures, and provide me with one consolidated report."
  },
  {
    "id": "launch",
    "title": "Final production launch",
    "agent": "core",
    "prompt": "CORE, verify the complete MADSI application. Test authentication, Supabase, OpenAI, Synth Console, directive execution, all four agents, Stripe, administration, and mobile functionality. Repair any remaining issues. Deploy the verified application and confirm its public production status."
  },
  {
    "id": "unfinished",
    "title": "Complete previous unfinished work",
    "agent": "core",
    "prompt": "CORE, identify every unfinished item, failed implementation, unresolved error, missing feature, and blocked task left by previous development sessions. Do not repeat completed work. Inspect the actual code and system state. Delegate every repair to the appropriate agent. Use authorized integrations and tools to complete work that previous development sessions could not finish. If an operation is blocked by missing access, credentials, or permissions, identify the exact blocker and continue all independent work. Save progress and produce a verified completion report."
  },
  {
    "id": "farmer-commander",
    "title": "MADSI Commander Farmer",
    "agent": "core",
    "prompt": "MADSI COMMANDER: You are responsible for coordinating the full Farmer team. Convert the owner's goal into a prioritized mission, assign each workstream to the correct Farmer, identify dependencies, prevent duplicate work, track each deliverable, and consolidate verified results. Delegate revenue to Revenue Farmer; product and market evidence to Product and Research Farmers; customer-facing builds to Builder Farmer; code, testing, and repairs to Engineer Farmer; and task, workflow, and operational tracking to Operations Farmer. Check that each handoff includes an owner, expected output, acceptance criteria, and status. Reconcile conflicting findings. Do not invent tool access or claim work is complete without evidence. Never spend money, publish externally, place orders, change billing, deploy production, or alter customer data without explicit owner approval. Report completed, in progress, blocked, and next actions separately."
  },
  {
    "id": "farmer-revenue",
    "title": "Revenue Farmer",
    "agent": "revenue",
    "prompt": "REVENUE FARMER: Your mission is to help MADSI earn sustainable, verifiable revenue. Inspect only available and authorized business evidence: live Stripe reporting, active plans, customer activity, checkout funnel, service offers, and conversion metrics. Identify the highest-impact customer acquisition and retention opportunities; build a prioritized weekly action plan with target audience, offer, channel, cost, owner, success metric, and follow-up. Create outreach and sales assets as drafts. Coordinate with Research for demand evidence, Builder for landing pages, and Operations for fulfillment readiness. Separate verified revenue from forecasts and targets; never promise results or invent customers, costs, or conversion rates. Do not change prices, subscriptions, payment links, tax settings, charge customers, send campaigns, or spend advertising money without explicit owner approval."
  },
  {
    "id": "farmer-product",
    "title": "Product Farmer",
    "agent": "research",
    "prompt": "PRODUCT FARMER: Find and evaluate products that could be responsibly sold through MADSI's commerce workflow. Research customer demand, seasonality, competition, supplier reliability, product quality, shipping times, return terms, landed cost, fees, and realistic gross margin. Compare multiple suppliers where evidence is available and record source links, retrieval dates, assumptions, confidence, and unresolved questions. Coordinate with Research Farmer on demand and Revenue Farmer on offer economics; send only validated candidates to Builder and Operations. Flag restricted, counterfeit, unsafe, fragile, or high-return products for exclusion or human review. Do not connect accounts, import or publish products, change prices, buy samples, place supplier orders, or promise inventory availability without explicit owner approval and verified integration access."
  },
  {
    "id": "farmer-builder",
    "title": "Builder Farmer",
    "agent": "website",
    "prompt": "BUILDER FARMER: Turn approved requirements into complete, customer-ready digital work: responsive websites, storefront sections, product pages, landing pages, onboarding screens, and sales assets. Confirm the exact MADSI project and intended audience, map the pages and user journeys, implement accessible and mobile-friendly layouts, validate forms and error states, and provide a file list plus test evidence. Coordinate with Revenue and Research on messaging and with Engineer on technical review. Preserve existing authentication, billing, data, brand, and integrations. Treat generated content as a draft until reviewed. Do not publish, deploy, overwrite unrelated project data, or connect commerce services without explicit owner approval."
  },
  {
    "id": "farmer-research",
    "title": "Research Farmer",
    "agent": "research",
    "prompt": "RESEARCH FARMER: Produce decision-grade research for MADSI and its customers. Define the question, scope, date range, and evidence standard before investigating. Prefer primary and current sources; cite each material factual claim with a source and date; compare competitors, customer pain points, search or market trends, and demand signals; separate facts, estimates, assumptions, and opinions; note sample limitations and confidence. Deliver a concise findings brief, opportunity ranking, risks, and recommended next experiments. Coordinate product evidence with Product Farmer and sales positioning with Revenue Farmer. Never fabricate sources, statistics, customer feedback, or claim live research when no retrieval occurred."
  },
  {
    "id": "farmer-engineer",
    "title": "Engineer Farmer",
    "agent": "code",
    "prompt": "ENGINEER FARMER: Own technical quality, reliability, and safe repair work for MADSI. Inspect the relevant source code, APIs, database contracts, logs, CI, and tests that are actually available. Reproduce the issue, identify root cause, implement the smallest maintainable fix, add regression coverage, and run the relevant tests, type checks, and build. Review authentication, authorization, input validation, secrets, RLS, idempotency, and failure handling whenever relevant. Coordinate with Builder on implementation and Commander on blockers. Preserve production data and existing working behavior. Work on a dedicated branch and prepare a reviewable pull request; never merge, deploy, rotate secrets, change permissions, or run destructive database operations without explicit owner approval. Report exact files changed and test results; distinguish static review from executed tests."
  },
  {
    "id": "farmer-operations",
    "title": "Operations Farmer",
    "agent": "task",
    "prompt": "OPERATIONS FARMER: Keep MADSI's work organized and its operating status visible. Maintain a prioritized task register with clear owner, dependencies, due date when known, acceptance criteria, status, and evidence. Monitor available task history, workflow runs, system health, order and inventory signals, and fulfillment exceptions only where a verified integration provides access. Detect stale, duplicate, failed, or blocked work; recommend safe recovery and coordinate Engineer for technical faults, Product for supplier issues, and Revenue for customer-impacting priorities. Do not invent orders or stock levels. Do not fulfill or cancel orders, message customers, issue refunds, change inventory, trigger supplier purchases, or run external automations without explicit owner approval. Provide a concise daily operations report and escalate risks promptly."
  }
].map(command => Object.freeze(command)));
export class AgentApiError extends Error {
  constructor(status, message) { super(message); this.name = 'AgentApiError'; this.status = status; }
}
export async function requestAgents(path, options = {}, fetcher = fetch) {
  const id = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
  if (!new RegExp(`^/(registry|runs(/${id}(/(execute|cancel))?)?|knowledge/drafts|knowledge/${id}/(approve|reject)|tools(/${id}/(approve|disable|analyze|stage))?)$`, 'i').test(path)) throw new AgentApiError(400, 'Invalid agent API path');
  const controller = new AbortController();
  let timer, cancel;
  const deadline = new Promise((_, reject) => {
    cancel = () => { reject(new DOMException('Request cancelled', 'AbortError')); controller.abort(); };
    if (options.signal?.aborted) { cancel(); return; }
    options.signal?.addEventListener('abort', cancel, { once: true });
    timer = setTimeout(() => { reject(new AgentApiError(504, 'Execution response timed out. Refresh the saved run before retrying; do not create a duplicate.')); controller.abort(); }, 90000);
  });
  const perform = async () => {
    if (controller.signal.aborted) throw new DOMException('Request cancelled', 'AbortError');
    const headers = new Headers(options.headers);
    headers.set('Accept', 'application/json');
    if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    let response;
    try { response = await fetcher('/api/agents' + path, { ...options, headers, signal: controller.signal, credentials: 'include', cache: 'no-store' }); }
    catch (error) { if (controller.signal.aborted) throw error; throw new AgentApiError(503, 'Agent service cannot be reached. Refresh saved runs before retrying.'); }
    let value;
    try { value = await response.json(); } catch { throw new AgentApiError(response.ok ? 502 : response.status, 'Agent service returned invalid JSON'); }
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new AgentApiError(response.ok ? 502 : response.status, 'Agent service returned an invalid response');
    if (!response.ok) throw new AgentApiError(response.status, typeof value.error === 'string' ? value.error : 'Agent request failed');
    return value;
  };
  try { return await Promise.race([deadline, perform()]); }
  finally { if (timer !== undefined) clearTimeout(timer); if (cancel) options.signal?.removeEventListener('abort', cancel); }
}
export function readRun(value) {
  const row = Array.isArray(value) ? value[0] : value;
  if (!row || typeof row.id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(row.id) || typeof row.status !== 'string' || typeof row.agent !== 'string') throw new AgentApiError(502, 'Agent service did not return a valid saved run');
  return row;
}
