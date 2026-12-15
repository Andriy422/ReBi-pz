const test = require('node:test');
const assert = require('node:assert/strict');
const { sendReminders } = require('../../src/infrastructure/notifications/reminders');
const { EmailNotifier } = require('../../src/infrastructure/notifications/EmailNotifier');

test('Нагадування враховує мову і не надсилається без адреси', async () => {
  const mail = new EmailNotifier({ from: 'qa@rebi.test', logger: console });
  const sent = [];
  mail.transport = { sendMail: async (message) => sent.push(message) };
  const row = { id: 17, email: 'test@rebi.test', end_at: new Date(), preferred_lang: 'en' };
  await sendReminders({ query: async () => ({ rows: [row] }) }, mail);
  await mail.reminder({ ...row, email: null });
  assert.equal(sent.length, 1);
  assert.match(sent[0].subject, /Rental #17/);
});

test('Без SMTP не позначаємо нагадування надісланими', async () => {
  await sendReminders({ query: () => assert.fail() }, { transport: null });
});
