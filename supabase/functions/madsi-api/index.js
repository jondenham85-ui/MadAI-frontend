import {createClient} from '@supabase/supabase-js';
import {createHandler} from './app.mjs';
const getEnv=name=>Deno.env.get(name);
const inferenceEndpoint=getEnv('MADSI_INFERENCE_URL')||'https://madsi-inference.madsi.workers.dev/v1/inference';
console.info('MADSI_ENV_CHECK',{independentModelConfigured:Boolean(getEnv('MADSI_MODEL_BASE_URL')),cloudflareConfigured:Boolean(inferenceEndpoint),inferenceEndpointConfigured:Boolean(inferenceEndpoint),cloudflareManagementCredentialsConfigured:Boolean(getEnv('CLOUDFLARE_ACCOUNT_ID')&&getEnv('CLOUDFLARE_API_TOKEN')),modelName:getEnv('MADSI_MODEL_NAME')||'@cf/zai-org/glm-4.7-flash',externalAIProvidersEnabled:false,stripeConfigured:Boolean(getEnv('STRIPE_SECRET_KEY')),stripeWebhookConfigured:Boolean(getEnv('STRIPE_WEBHOOK_SECRET')),serviceRoleConfigured:Boolean(getEnv('SUPABASE_SERVICE_ROLE_KEY'))});
Deno.serve(createHandler({createClient,getEnv}));
