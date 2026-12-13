import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { ObjectId } from 'mongodb';
import { createApp } from '../server/app.js';
import { openDatabase } from '../server/db.js';

const example = {
  title: '  Repair account redirect  ',
  description: 'Keep the active page.',
  assignee: '  Avery Chen ',
  status: 'To do',
  priority: 'High',
};

test('issue API with MongoDB', async t => {
  const name = 'patchboard_test_' + randomUUID().replaceAll('-', '');
  const { client, issues } = await openDatabase({ name });
  const server = createApp(issues).listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    try { await client.db(name).dropDatabase(); }
    finally { await client.close(); }
  });
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  function send(path = '/issues', method = 'GET', data) {
    return fetch(base + path, {
      method,
      headers: data === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: typeof data === 'string' ? data : JSON.stringify(data),
    });
  }

  await t.test('validates records, request bodies, routes and IDs', async () => {
    const invalid = await send('/issues', 'POST', { ...example, title: ' ', priority: 'Urgent' });
    assert.equal(invalid.status, 400);
    assert.deepEqual(Object.keys((await invalid.json()).errors), ['title', 'priority']);
    const malformed = await send('/issues', 'POST', '{broken');
    assert.equal(malformed.status, 400);
    assert.equal((await malformed.json()).message, 'Invalid JSON body.');
    assert.equal((await send('/issues', 'POST', { ...example, title: 'x'.repeat(17000) })).status, 413);
    assert.equal((await send('/issues/invalid')).status, 400);
    assert.equal((await send('/unknown')).status, 404);
    assert.equal(await issues.countDocuments(), 0);
    assert.deepEqual(await (await send()).json(), []);
  });

  await t.test('creates, lists, reads, edits, and deletes a persisted issue', async () => {
    const created = await send('/issues', 'POST', { ...example, extra: 'discard' });
    assert.equal(created.status, 201);
    const issue = await created.json();
    assert.match(issue._id, /^[a-f\d]{24}$/);
    const path = '/issues/' + issue._id;
    assert.equal(created.headers.get('location'), '/api' + path);
    const stored = await issues.findOne({ _id: new ObjectId(issue._id) });
    assert.equal(stored.title, 'Repair account redirect');
    assert.equal(stored.assignee, 'Avery Chen');
    assert.equal(stored.extra, undefined);
    assert.deepEqual(await (await send()).json(), [issue]);
    assert.deepEqual(await (await send(path)).json(), issue);

    const invalidUpdate = await send(path, 'PUT', { ...issue, status: 'Unknown' });
    assert.equal(invalidUpdate.status, 400);
    assert.deepEqual(await (await send(path)).json(), issue);

    const updated = await send(path, 'PUT', { ...issue, status: 'Done', title: 'Redirect repaired' });
    assert.equal(updated.status, 200);
    const changed = await updated.json();
    assert.equal(changed.status, 'Done');
    assert.equal(changed.createdAt, issue.createdAt);
    assert.equal((await issues.findOne({ _id: stored._id })).title, 'Redirect repaired');

    const deleted = await send(path, 'DELETE');
    assert.equal(deleted.status, 204);
    assert.equal(await deleted.text(), '');
    assert.equal(await issues.countDocuments(), 0);
    assert.equal((await send(path)).status, 404);
    assert.equal((await send(path, 'PUT', example)).status, 404);
    assert.equal((await send(path, 'DELETE')).status, 404);
  });
});
