// A sign-in of our own for the local hub: a test key made here, its public half as the hub fetches it, and tokens for made-up accounts.
import { createSign, generateKeyPairSync, createPrivateKey, createPublicKey } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// (Made at the first run, kept outside the repository: it signs nothing but this machine's own test hub.)
const FILE = process.env.TEST_KEY ?? join(tmpdir(), 'zombies-rewards-test-key.pem');
if (!existsSync(FILE)) writeFileSync(FILE, generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
const key = createPrivateKey(readFileSync(FILE, 'utf8'));
export const POOL = 'us-east-1_LocalTest', CLIENT_ID = 'localtestclient', KID = 'local-test';
export const ISSUER = `https://cognito-idp.us-east-1.amazonaws.com/${POOL}`;
export const jwks = { keys: [{ ...createPublicKey(key).export({ format: 'jwk' }), kid: KID, use: 'sig', alg: 'RS256' }] };
const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function token(claims) { const h = `${b({ alg: 'RS256', kid: KID })}.${b(claims)}`; return `${h}.${createSign('RSA-SHA256').update(h).sign(key).toString('base64url')}`; }
export function tokens(sub, seconds = 3600) {
  const now = Math.floor(Date.now() / 1000), base = { iss: ISSUER, sub, iat: now, exp: now + seconds };
  return { idToken: token({ ...base, token_use: 'id', aud: CLIENT_ID, name: 'Test Player' }), accessToken: token({ ...base, token_use: 'access', client_id: CLIENT_ID, username: sub }), expiresAt: (now + seconds) * 1000 };
}
