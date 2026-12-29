/** Explicit trusted host boundary. Never source a shell file, print secrets, or persist responses. */
import {readFileSync, lstatSync} from 'node:fs';
const credentialNames = new Set(['GEOCODE_MAPS_API_KEY']);
export function readProviderCredentials(path) {
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 16384)
    throw new Error('credential file must be a bounded regular file');
  const result = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/u)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/u.exec(line);
    if (!match || !credentialNames.has(match[1])) continue;
    if (Object.hasOwn(result, match[1])) throw new Error('duplicate provider credential');
    let value = match[2];
    if (value.startsWith('"') || value.startsWith("'")) {
      if (value.length < 2 || value.at(-1) !== value[0])
        throw new Error('invalid quoted provider credential');
      value = value.slice(1, -1);
    } else value = value.replace(/\s+#.*$/u, '');
    if (!value.trim() || /[\x00-\x20\x7f]/u.test(value) || value.includes('$') || value.includes('`'))
      throw new Error('invalid provider credential');
    result[match[1]] = value;
  }
  return result;
}
const origins = new Set(['https://geocode.maps.co', 'https://ipwho.is', 'https://api.open-meteo.com',
  'https://geocoding-api.open-meteo.com', 'https://archive-api.open-meteo.com',
  'https://historical-forecast-api.open-meteo.com', 'https://ensemble-api.open-meteo.com',
  'https://previous-runs-api.open-meteo.com', 'https://single-runs-api.open-meteo.com',
  'https://climate-api.open-meteo.com', 'https://air-quality-api.open-meteo.com',
  'https://marine-api.open-meteo.com', 'https://satellite-api.open-meteo.com',
  'https://seasonal-api.open-meteo.com', 'https://flood-api.open-meteo.com']);
export async function providerTransport(prepared, timeout = 10, {currentUser, fetchImpl = fetch, signal} = {}) {
  if (signal?.aborted) return {ok: false, status: 0, error: 'provider request cancelled'};
  if (prepared?.method === 'LOCAL' && prepared?.request?.url === 'local://app/whoami') {
    return typeof currentUser === 'string' && currentUser.trim()
      ? {ok: true, status: 200, json: {name: currentUser}}
      : {ok: false, status: 0, error: 'current user not explicitly supplied'};
  }
  let response;
  try {
    if (prepared?.ok !== true || prepared?.method !== 'GET' ||
        !Number.isInteger(timeout) || timeout < 1 || timeout > 30) throw new Error();
    const url = new URL(prepared.request.url);
    if (!origins.has(url.origin) || url.username || url.password || url.hash) throw new Error();
    // Never send a key to another service, even if an imported declaration asks.
    if ([...url.searchParams.keys()].some(k => /key|token|password|secret/iu.test(k)) &&
        url.origin !== 'https://geocode.maps.co') throw new Error();
    const deadline = AbortSignal.timeout(timeout * 1000);
    const cancellation = signal ? AbortSignal.any([signal, deadline]) : deadline;
    response = await fetchImpl(url, {method: 'GET', redirect: 'error',
      signal: cancellation, headers: {accept: 'application/json'}});
    if (!response.ok) return {ok: false, status: response.status, error: 'provider HTTP refusal'};
    if (Number(response.headers.get('content-length')) > 65536) throw new Error();
    if (!response.body) throw new Error();
    const reader = response.body.getReader(), parts = [];
    const cancelBody = () => { void reader.cancel().catch(() => {}); };
    cancellation.addEventListener('abort',cancelBody,{once:true});
    let size = 0;
    try {
      if(cancellation.aborted) throw new Error();
      for (;;) {
        const {value, done} = await reader.read();
        if(cancellation.aborted) throw new Error();
        if (done) break;
        size += value.byteLength;
        if (size > 65536) throw new Error();
        parts.push(value);
      }
    } finally {
      cancellation.removeEventListener('abort',cancelBody);
      await reader.cancel().catch(() => {}); reader.releaseLock();
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const part of parts) { bytes.set(part, offset); offset += part.length; }
    const text = new TextDecoder('utf-8', {fatal: true}).decode(bytes);
    return {ok: true, status: response.status, json: JSON.parse(text)};
  } catch {
    return {ok: false, status: response?.status ?? 0, error: 'provider request or bounded JSON refused'};
  } finally { if (response?.body && !response.body.locked) await response.body.cancel().catch(() => {}); }
}
export function prepareGeocodeSearch(query, credentials) {
  if (typeof query !== 'string' || !query.trim() || query.length > 512)
    throw new Error('bounded geocode search text required');
  const key = credentials?.GEOCODE_MAPS_API_KEY;
  if (typeof key !== 'string' || !key.trim()) throw new Error('geocode credential required');
  const url = new URL('https://geocode.maps.co/search');
  for (const [k,v] of Object.entries({q: query, limit: '1', format: 'json',
    addressdetails: '1', api_key: key})) url.searchParams.set(k,v);
  const safe = new URL(url); safe.searchParams.set('api_key','REDACTED');
  return {ok: true, method: 'GET', url: safe.href, request: {url: url.href}};
}
