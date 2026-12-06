// Run only against a disposable demo workspace, with the API running and no other writers.
import assert from 'node:assert/strict';
const base = (process.env.SMOKE_API_URL || 'http://localhost:5000/api/v1').replace(/\/$/, '');
let id;
async function request(method, path, body, expected = 200) {
  const response = await fetch(`${base}${path}`, { method, headers: { 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(20000) });
  const json = await response.json();
  assert.equal(response.status, expected, `${method} ${path}: ${JSON.stringify(json)}`);
  assert.equal(json.success, expected < 400);
  console.log(`PASS ${method} ${path} → ${expected}`);
  return json.data;
}
try {
  await request('GET', '/health');
  const before = await request('GET', '/dashboard/stats');
  const name = `Smoke ${Date.now()}`;
  const input = { name, phone: '6000000099', email: 'smoke@example.invalid', budget: 4200000, location: 'Vashi', propertyType: '2 BHK', source: 'Google' };
  await request('POST', '/leads', { ...input, phone: 'bad' }, 400);
  await request('POST', '/leads', { ...input, userId: 'invalid' }, 400);
  await request('GET', '/leads?limit=101', undefined, 400);
  await request('GET', '/leads/bad-id', undefined, 400);
  const lead = await request('POST', '/leads', input, 201); id = lead._id;
  assert.equal(lead.status, 'New');
  const detail = await request('GET', `/leads/${id}`); assert.equal(detail.name, name);
  const page = await request('GET', `/leads?search=${encodeURIComponent(name)}&source=Google&status=New&sortBy=budget&sortOrder=asc&page=1&limit=10`);
  assert.equal(page.pagination.total, 1); assert.equal(page.items[0]._id, id);
  const phonePage = await request('GET', '/leads?search=6000000099'); assert(phonePage.items.some(x => x._id === id));
  const literal = await request('GET', '/leads?search=%2E%2A'); assert(!literal.items.some(x => x._id === id));
  const updated = await request('PATCH', `/leads/${id}`, { budget: 4500000 }); assert.equal(updated.budget, 4500000);
  const closed = await request('PATCH', `/leads/${id}/status`, { status: 'Closed' }); assert.equal(closed.status, 'Closed');
  await request('POST', `/leads/${id}/notes`, { content: ' ' }, 400);
  const first = await request('POST', `/leads/${id}/notes`, { content: 'Smoke note 1' }, 201);
  const second = await request('POST', `/leads/${id}/notes`, { content: 'Smoke note 2' }, 201);
  const notes = await request('GET', `/leads/${id}/notes`); assert.deepEqual(notes.map(n => n._id), [second._id, first._id]);
  const after = await request('GET', '/dashboard/stats'); assert.equal(after.total, before.total + 1);
  const countClosed = stats => stats.statuses.find(s => s.label === 'Closed').count;
  assert.equal(countClosed(after), countClosed(before) + 1); assert.equal(after.conversionRate, Math.round(countClosed(after) / after.total * 10000) / 100);
  assert.equal(after.sources.reduce((s,x) => s+x.count,0), after.total);
  const deletedId = id; await request('DELETE', `/leads/${id}`); id = undefined;
  await request('GET', `/leads/${deletedId}`, undefined, 404);
  await request('GET', `/leads/${deletedId}/notes`, undefined, 404);
  assert.deepEqual(await request('GET', '/dashboard/stats'), before);
  console.log('All API smoke checks passed.');
} finally {
  if (id) { try { await request('DELETE', `/leads/${id}`); } catch (error) { console.error('Cleanup failed; remove test lead manually:', id, error); } }
}
