const PRIVATE_HEADERS = { 'Cache-Control': 'private, no-store, max-age=0', Pragma: 'no-cache', 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff' };
export function privateProposalResponse(response) {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(PRIVATE_HEADERS)) headers.set(name, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
/** The shell loads the existing login; can_access_proposals enforces authorization in Postgres. */
export async function handleProposalPage(context) {
  if (!['GET', 'HEAD'].includes(context.request.method)) return new Response(null, { status: 405, headers: { ...PRIVATE_HEADERS, Allow: 'GET, HEAD' } });
  return privateProposalResponse(await context.next());
}
/** Old shared passwords and cookies no longer authorize anything. */
export function handleProposalAccess() {
  return new Response(JSON.stringify({ authorized: false, error: 'Use sua conta administrativa.' }), { status: 410, headers: { ...PRIVATE_HEADERS, 'Content-Type': 'application/json; charset=utf-8' } });
}
