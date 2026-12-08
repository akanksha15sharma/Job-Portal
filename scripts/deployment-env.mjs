import { Buffer } from 'node:buffer';

const publicVariables = new Set([
  'VITE_CLERK_PUBLISHABLE_KEY',
  'VITE_CLERK_DEMO_MODE',
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_PUBLISHABLE_KEY',
]);
const privateValue = /^(?:sk_(?:live|test)_|sb_secret_|gh[pousr]_|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/;

export function isClerkPublishableKey(value) {
  if (typeof value !== 'string' || !/^pk_(?:test|live)_[A-Za-z0-9+/=_-]+$/.test(value)) return false;
  const encoded = value.replace(/^pk_(?:test|live)_/, '');
  const host = Buffer.from(encoded, 'base64').toString('utf8');
  return /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\$$/i.test(host) && host.includes('.');
}

function isPrivilegedSupabaseKey(value) {
  if (value.startsWith('sb_secret_')) return true;
  const parts = value.split('.');
  if (parts.length !== 3) return false;
  try { return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')).role === 'service_role'; }
  catch { return false; }
}

export function validateDeploymentEnv(env) {
  const errors = [];
  for (const [name, value] of Object.entries(env)) {
    if (!name.startsWith('VITE_') || !value) continue;
    if (!publicVariables.has(name) && !name.startsWith('VITE_VERCEL_')) errors.push(`${name} is not an approved public client variable. Remove it or explicitly review it before exposing it.`);
    if (privateValue.test(String(value)) || /SECRET|PASSWORD|PRIVATE|SERVICE_ROLE|TOKEN/i.test(name)) errors.push(`${name} must not expose a private credential to the frontend.`);
  }
  const key = env.VITE_CLERK_PUBLISHABLE_KEY;
  if (!isClerkPublishableKey(key)) errors.push('Set VITE_CLERK_PUBLISHABLE_KEY to a valid Clerk publishable key before building.');
  else if (env.VERCEL_ENV === 'production') {
    const demoMode = env.VITE_CLERK_DEMO_MODE === 'true';
    const vercelAppDomain = typeof env.VERCEL_PROJECT_PRODUCTION_URL === 'string'
      && /^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.vercel\.app$/i.test(env.VERCEL_PROJECT_PRODUCTION_URL);
    if (key.startsWith('pk_test_') && !(demoMode && vercelAppDomain)) {
      errors.push('Vercel Production requires a Clerk production publishable key (pk_live_). Development keys are allowed only when VITE_CLERK_DEMO_MODE=true and the production URL is a *.vercel.app domain.');
    }
    if (demoMode && !vercelAppDomain) errors.push('VITE_CLERK_DEMO_MODE is only allowed on Vercel projects using their default *.vercel.app production domain.');
  }
  if (env.VITE_SUPABASE_PUBLISHABLE_KEY && isPrivilegedSupabaseKey(env.VITE_SUPABASE_PUBLISHABLE_KEY)) errors.push('VITE_SUPABASE_PUBLISHABLE_KEY must be an anon/publishable key, never a service-role or secret key.');
  if (errors.length) throw new Error(`Deployment configuration is incomplete:\n- ${errors.join('\n- ')}`);
}
