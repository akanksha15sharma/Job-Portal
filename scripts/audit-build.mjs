import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

export function containsPrivateCredential(content) {
  return /(?:sk_(?:live|test)_[A-Za-z0-9]{20,}|sb_secret_[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/.test(content);
}
export async function auditBuild(directory = 'dist', env = {}) {
  const issues = [];
  const secrets = Object.entries(env).filter(([name, value]) => !name.startsWith('VITE_') && /SECRET|PASSWORD|TOKEN|PRIVATE_KEY|SERVICE_ROLE/i.test(name) && typeof value === 'string' && value.length >= 16);
  const walk = async (current) => {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const filename = path.join(current, entry.name);
      const relative = path.relative(directory, filename);
      if (entry.name === '.git' || entry.name === '.vercel' || entry.name.startsWith('.env')) { issues.push(`${relative}: environment/account files must not be deployed`); continue; }
      if (entry.isDirectory()) await walk(filename);
      else if (entry.name.endsWith('.map')) issues.push(`${relative}: public source maps are disabled for this deployment`);
      else if (/\.(?:js|mjs|html|css|json|txt|svg)$/.test(entry.name)) {
        const content = await readFile(filename, 'utf8');
        if (containsPrivateCredential(content)) issues.push(`${relative}: private-credential pattern detected`);
        for (const [name, value] of secrets) if (content.includes(value)) issues.push(`${relative}: server-only variable ${name} was included in client output`);
      }
    }
  };
  await walk(directory);
  if (issues.length) throw new Error(`Deployment asset audit failed:\n- ${issues.join('\n- ')}`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { await auditBuild('dist', process.env); console.log('Deployment asset audit passed: no private-key patterns, server-only environment values, environment files, or source maps detected.'); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
