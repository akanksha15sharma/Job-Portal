import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { isClerkPublishableKey, validateDeploymentEnv } from '../scripts/deployment-env.mjs';

const key = (kind) => `pk_${kind}_${Buffer.from('clerk.example.com$').toString('base64')}`;
const development = { VITE_CLERK_PUBLISHABLE_KEY: key('test') };
const production = { VERCEL_ENV: 'production', VITE_CLERK_PUBLISHABLE_KEY: key('live') };

test('requires a structurally valid publishable key without disclosing its value', () => {
  assert.ok(isClerkPublishableKey(key('test')));
  assert.ok(isClerkPublishableKey(key('live')));
  for (const invalid of [undefined, '', 'pk_live_placeholder', 'sk_live_not_a_publishable_key']) {
    assert.equal(isClerkPublishableKey(invalid), false);
    assert.throws(() => validateDeploymentEnv({ VITE_CLERK_PUBLISHABLE_KEY: invalid }), (error) => error.message.includes('VITE_CLERK_PUBLISHABLE_KEY') && (!invalid || !error.message.includes(invalid)));
  }
});

test('production allows development authentication only for an explicitly marked vercel.app portfolio demo', () => {
  assert.doesNotThrow(() => validateDeploymentEnv(development));
  assert.doesNotThrow(() => validateDeploymentEnv({ ...development, VERCEL_ENV: 'preview' }));
  assert.doesNotThrow(() => validateDeploymentEnv(production));
  const vercelDemo = { ...development, VERCEL_ENV: 'production', VITE_CLERK_DEMO_MODE: 'true', VERCEL_PROJECT_PRODUCTION_URL: 'job-portal.vercel.app' };
  assert.doesNotThrow(() => validateDeploymentEnv(vercelDemo));
  assert.throws(() => validateDeploymentEnv({ ...development, VERCEL_ENV: 'production' }), /production publishable key/);
  assert.throws(() => validateDeploymentEnv({ ...vercelDemo, VERCEL_PROJECT_PRODUCTION_URL: 'jobs.example.com' }), /only allowed on Vercel projects/);
  assert.throws(() => validateDeploymentEnv({ ...vercelDemo, VITE_CLERK_DEMO_MODE: 'false' }), /production publishable key/);
  assert.throws(() => validateDeploymentEnv({ ...production, VERCEL_ENV: 'production', VITE_CLERK_DEMO_MODE: 'true', VERCEL_PROJECT_PRODUCTION_URL: 'jobs.example.com' }), /only allowed on Vercel projects/);
});

test('prevents accidental exposure of private credentials and unreviewed public variables', () => {
  const credential = 'sk_live_never_log_this_test_value';
  for (const variable of ['VITE_CLERK_SECRET_KEY', 'VITE_PASSWORD', 'VITE_INTERNAL_SETTING']) {
    assert.throws(() => validateDeploymentEnv({ ...development, [variable]: credential }), (error) => error.message.includes(variable) && !error.message.includes(credential));
  }
  assert.throws(() => validateDeploymentEnv({ ...development, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_example' }), /must not expose|never a service-role/);
  assert.doesNotThrow(() => validateDeploymentEnv({ ...production, CLERK_SECRET_KEY: credential, VITE_VERCEL_ENV: 'production' }));
});

test('rejects privileged Supabase JWTs while permitting anon and publishable keys', () => {
  const jwt = (role) => `${Buffer.from('{}').toString('base64url')}.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.signature`;
  assert.throws(() => validateDeploymentEnv({ ...development, VITE_SUPABASE_PUBLISHABLE_KEY: jwt('service_role') }), /never a service-role/);
  assert.doesNotThrow(() => validateDeploymentEnv({ ...development, VITE_SUPABASE_PUBLISHABLE_KEY: jwt('anon') }));
  assert.doesNotThrow(() => validateDeploymentEnv({ ...development, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example' }));
});

test('Vercel deployment uses reproducible Vite builds and preserves SPA path/query routing', () => {
  const configuration = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url)));
  assert.equal(configuration.framework, 'vite');
  assert.equal(configuration.installCommand, 'npm ci');
  assert.equal(configuration.buildCommand, 'npm run build');
  assert.equal(configuration.outputDirectory, 'dist');
  assert.deepEqual(configuration.rewrites, [{ source: '/(.*)', destination: '/index.html' }]);
  assert.equal(configuration.redirects, undefined);
  assert.equal(JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).engines.node, '22.x');
});

test('production asset audit permits public keys and rejects private credentials without echoing them', async () => {
  const { mkdtemp, writeFile, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const path = await import('node:path');
  const { auditBuild, containsPrivateCredential } = await import('../scripts/audit-build.mjs');
  const directory = await mkdtemp(path.join(tmpdir(), 'job-portal-audit-'));
  try {
    await writeFile(path.join(directory, 'index.html'), '<main>Job Portal</main>');
    await writeFile(path.join(directory, 'app.js'), `const publicKey = '${key('live')}';`);
    await assert.doesNotReject(() => auditBuild(directory));
    const privateKey = `sk_live_${'x'.repeat(32)}`;
    assert.ok(containsPrivateCredential(privateKey));
    await writeFile(path.join(directory, 'app.js'), privateKey);
    await assert.rejects(() => auditBuild(directory), (error) => error.message.includes('app.js') && !error.message.includes(privateKey));
    await writeFile(path.join(directory, 'app.js'), 'server-only-test-canary');
    await assert.rejects(() => auditBuild(directory, { CLERK_SECRET_KEY: 'server-only-test-canary' }), /server-only variable CLERK_SECRET_KEY/);
    await writeFile(path.join(directory, 'app.js'), 'safe');
    await writeFile(path.join(directory, '.env'), 'not deployable');
    await assert.rejects(() => auditBuild(directory), /environment\/account files/);
    await rm(path.join(directory, '.env'));
    await writeFile(path.join(directory, 'app.js.map'), '{}');
    await assert.rejects(() => auditBuild(directory), /source maps/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
