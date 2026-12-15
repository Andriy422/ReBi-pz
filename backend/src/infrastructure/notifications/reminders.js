// Один лист на конкретну дату повернення. Після продовження діє нова дата.
async function sendReminders(database, notifier) {
  if (!notifier.transport) return;
  const { rows } = await database.query(`
    WITH due AS (
      SELECT b.id FROM bookings b JOIN users u ON u.id=b.tenant_id
       WHERE b.status='active' AND b.handed_over_at IS NOT NULL AND b.end_at>now()
         AND b.end_at<=now()+interval '1 hour' AND u.email_notifications AND u.deleted_at IS NULL
         AND b.reminded_end IS DISTINCT FROM b.end_at
       ORDER BY b.end_at LIMIT 50 FOR UPDATE OF b SKIP LOCKED
    )
    UPDATE bookings b SET reminded_end=b.end_at FROM due,users u
     WHERE b.id=due.id AND u.id=b.tenant_id
     RETURNING b.id,b.end_at,u.email,u.preferred_lang`);
  for (const row of rows) {
    try {
      await notifier.reminder(row);
    } catch (err) {
      await database.query('UPDATE bookings SET reminded_end=NULL WHERE id=$1 AND reminded_end=$2', [
        row.id,
        row.end_at,
      ]);
      console.error('Reminder failed', err.code);
    }
  }
}
module.exports = { sendReminders };
