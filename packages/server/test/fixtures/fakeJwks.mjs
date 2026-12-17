// Test-only preload for a hub process (test/hubProcess.test.ts, `node --import`): the pool's key set (JWKS) answered
// from FAKE_JWKS (JSON) for FAKE_JWKS_URL, so the real hub.ts verifies tokens the test signs without reaching Cognito.
// Every other fetch goes through as usual. Nothing in src/ reads these variables.
const url = process.env.FAKE_JWKS_URL;
const body = process.env.FAKE_JWKS;
if (url && body) {
  const real = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const href = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (href === url) return new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } });
    return real(input, init);
  };
}
