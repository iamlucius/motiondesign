/**
 * Cloudflare Pages Function — licence proxy.
 *
 *   POST /api/licenses/activate | validate | deactivate
 *
 * Forwards to Lemon Squeezy's License API server-to-server (so the browser
 * never needs CORS access to api.lemonsqueezy.com) and re-checks that the key
 * belongs to YOUR store/product. Set these in Cloudflare Pages → Settings →
 * Environment variables (plain text, not secrets — they're public ids):
 *   LS_STORE_ID     your store id
 *   LS_PRODUCT_ID   your product id (comma-separate several)
 * No Lemon Squeezy API key is needed for the License API.
 */
const ALLOWED = new Set(['activate', 'validate', 'deactivate']);
const UPSTREAM = 'https://api.lemonsqueezy.com/v1/licenses';

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

function belongs(meta, env) {
  const store = String(env.LS_STORE_ID || '').trim();
  const products = String(env.LS_PRODUCT_ID || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (store && String(meta?.store_id ?? '') !== store) return false;
  if (products.length && !products.includes(String(meta?.product_id ?? ''))) return false;
  return true;
}

async function forward(action, body) {
  return fetch(`${UPSTREAM}/${action}`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
}

export async function onRequestPost({ request, params, env }) {
  const action = String(params.action || '');
  if (!ALLOWED.has(action)) return json({ error: 'Not found' }, 404);

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ error: 'Expected a form-encoded body' }, 400);
  }
  const body = new URLSearchParams();
  for (const k of ['license_key', 'instance_name', 'instance_id']) {
    const v = form.get(k);
    if (typeof v === 'string' && v.length > 0 && v.length <= 256) body.set(k, v);
  }
  if (!body.get('license_key')) return json({ error: 'license_key is required' }, 400);

  let res;
  try {
    res = await forward(action, body);
  } catch {
    return json({ error: 'The licence server could not be reached.' }, 502);
  }
  const data = await res.json().catch(() => null);
  if (!data) return json({ error: 'The licence server returned an unexpected response.' }, 502);

  if (data.meta && !belongs(data.meta, env)) {
    // A real key, but for someone else's product: free the slot we just used and refuse.
    if (action === 'activate' && data.instance?.id) {
      const off = new URLSearchParams({ license_key: body.get('license_key'), instance_id: String(data.instance.id) });
      await forward('deactivate', off).catch(() => undefined);
    }
    return json({ activated: false, valid: false, deactivated: false, error: 'This key is for a different product.' }, 400);
  }
  return json(data, res.status);
}

export function onRequest() {
  return json({ error: 'Method not allowed' }, 405);
}
