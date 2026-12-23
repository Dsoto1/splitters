// Loaded before the real hub: its one question to the sign-in service (the public keys) is answered with our test key.
import { ISSUER, jwks } from './key.mjs';
const real = globalThis.fetch;
globalThis.fetch = (u, o) => (String(u) === `${ISSUER}/.well-known/jwks.json` ? Promise.resolve(new Response(JSON.stringify(jwks), { status: 200, headers: { 'Content-Type': 'application/json' } })) : real(u, o));
