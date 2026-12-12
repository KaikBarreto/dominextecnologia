import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleProposalPage, handleProposalAccess } from '../functions/_lib/proposal-access.js';
test('old passwords and cookies cannot authorize the simulator', async () => {
  for (const method of ['GET', 'POST', 'DELETE']) {
    const response = await handleProposalAccess({request:new Request('https://example.test/api/proposal-access',{method,headers:{Cookie:'ecosistema_proposal_access=true; dominex_proposal_access=true'}}),env:{}});
    assert.equal(response.status,410); assert.equal((await response.json()).authorized,false);
    assert.match(response.headers.get('Cache-Control'),/no-store/); assert.equal(response.headers.has('Set-Cookie'),false);
  }
});
test('document bootstraps normal login privately without requiring shared secrets', async () => {
  const response=await handleProposalPage({request:new Request('https://example.test/proposta'),env:{},next:()=>new Response('app shell')});
  assert.equal(response.status,200); assert.equal(await response.text(),'app shell'); assert.match(response.headers.get('Cache-Control'),/private, no-store/);
  assert.equal(response.headers.get('X-Robots-Tag'),'noindex, nofollow');
});
test('document rejects unsupported mutations', async () => {
  const response=await handleProposalPage({request:new Request('https://example.test/proposta',{method:'POST'}),next:()=>{throw Error('unreachable');}});
  assert.equal(response.status,405);
});
