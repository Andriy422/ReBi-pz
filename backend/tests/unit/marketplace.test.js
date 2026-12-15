const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  GetBooking, HandOverBooking, CompleteBooking, CancelBooking,
} = require('../../src/application/use-cases/BookingLifecycle');

const reservation = { id: 7, landlordId: 2, tenantId: 3, status: 'active' };
const owner = { id: 2 };
const tenant = { id: 3 };
const admin = { id: 1, role: 'admin' };

test('Only the listing owner may mark handover and return', async () => {
  const bookingRepository = { findById: async () => reservation };
  for (const Action of [HandOverBooking, CompleteBooking]) {
    const action = new Action({ bookingRepository });
    for (const user of [tenant, admin]) {
      await assert.rejects(action.execute({ user, id: 7 }), { status: 403 });
    }
    await assert.rejects(action.execute({ user: { id: 5 }, id: 7 }), { status: 404 });
  }
});

test('Handover locks cancellation and return requires a handover', async () => {
  const booking = { ...reservation };
  const bookingRepository = {
    findById: async () => ({ ...booking }),
    handover: async (id, actor) => {
      if (booking.handedOverAt || actor !== booking.landlordId || id !== booking.id) return false;
      booking.handedOverAt = new Date();
      return true;
    },
    complete: async (id, actor) => id === 7 && actor === 2 && !!booking.handedOverAt,
  };
  const input = { user: owner, id: 7 };
  const issue = new HandOverBooking({ bookingRepository });
  const finish = new CompleteBooking({ bookingRepository });
  await assert.rejects(finish.execute(input), { status: 409 });
  assert.ok((await issue.execute(input)).handedOverAt);
  await assert.rejects(issue.execute(input), { status: 409 });
  for (const user of [owner, tenant]) {
    await assert.rejects(new CancelBooking({ bookingRepository }).execute({ ...input, user }), { status: 409 });
  }
  await finish.execute(input);
});

test('Only participants receive booking messages', async () => {
  const action = new GetBooking({ bookingRepository: {
    findById: async () => reservation,
    messages: async () => ['hello'],
  } });
  for (const user of [owner, tenant, admin]) {
    const result = await action.execute({ id: 7, user });
    assert.deepEqual(result.messages, user === admin ? [] : ['hello']);
  }
});
