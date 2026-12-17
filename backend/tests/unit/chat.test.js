const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { rentalRoutes } = require('../../src/interfaces/http/routes/rentals');

function api() {
  const router = express.Router();
  const noop = new Proxy({}, { get: () => () => {} });
  const bookingRepository = new Proxy({}, { get: (_, operation) => (...args) => ({ operation, args }) });
  rentalRoutes(router, { bookingRepository, bookings: noop, admin: noop, fleet: noop }, (req, res, next) => {
    if (!req.user) return next({ status: 401 });
    next();
  });
  return (url, body, user = { id: 42 }) => new Promise((resolve) => {
    router.handle({ url, method: body ? 'POST' : 'GET', user, body, query: {} },
      { json: resolve }, (err) => resolve({ status: err?.status }));
  });
}

test('Chat routes require authentication and use the session identity', async () => {
  const call = api();
  for (const path of ['/chats', '/chats/unread', '/bookings/9/messages']) {
    assert.deepEqual(await call(path, undefined, null), { status: 401 });
  }
  assert.deepEqual(await call('/chats'), { operation: 'chats', args: [42] });
  assert.deepEqual(await call('/chats/unread'), { operation: 'unread', args: [42] });
  assert.deepEqual(await call('/bookings/9/messages'), { operation: 'thread', args: [9, 42, undefined] });
  assert.deepEqual(await call('/bookings/9/messages', { body: ' Привіт! ', senderId: 8 }),
    { operation: 'sendMessage', args: [9, 42, { body: 'Привіт!' }] });
  assert.deepEqual(await call('/bookings/9/messages/read', { ids: [3, 4] }),
    { operation: 'markRead', args: [9, 42, [3, 4]] });
});

test('Chat routes reject invalid messages and read receipts', async () => {
  const call = api();
  for (const body of [{ body: '   ' }, { body: 'a'.repeat(1501) }, { body: 'test', clientId: 'bad' }]) {
    assert.deepEqual(await call('/bookings/9/messages', body), { status: 400 });
  }
  for (const ids of [[], [0], [-1], Array(101).fill(1)]) {
    assert.deepEqual(await call('/bookings/9/messages/read', { ids }), { status: 400 });
  }
});
