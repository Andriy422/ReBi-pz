const { setTimeout: wait } = require('node:timers/promises');

const bookingTrigger = `DECLARE
  v_blacklisted BOOLEAN;
  v vehicles%ROWTYPE;
BEGIN
  SELECT is_blacklisted INTO v_blacklisted FROM users WHERE id = NEW.tenant_id;
  IF v_blacklisted IS TRUE THEN
    RAISE EXCEPTION 'User % is blacklisted', NEW.tenant_id USING ERRCODE = 'check_violation';
  END IF;

  SELECT * INTO v FROM vehicles WHERE id = NEW.vehicle_id FOR SHARE;
  IF NOT FOUND
     OR v.moderation_status NOT IN ('approved','published')
     OR v.is_blocked
     OR v.status IN ('maintenance', 'retired') THEN
    RAISE EXCEPTION 'Vehicle % is not available for booking', NEW.vehicle_id
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;`;

// Check the actual schema so existing deployments do not need a migration ledger.
// Each step commits separately to release locks before touching the next table.
const steps = [
  ['published', "ALTER TYPE moderation_status ADD VALUE IF NOT EXISTS 'published'"],
  ['rental_stations.district', 'ALTER TABLE rental_stations ADD COLUMN IF NOT EXISTS district VARCHAR(32)'],
  ['station_district_backfill', `UPDATE rental_stations SET district='halytskyi'
    WHERE district IS NULL AND address='вул. Староєврейська, 12' AND city IN ('Lviv','Львів')`],
  ['bookings.handed_over_at', 'ALTER TABLE bookings ADD COLUMN IF NOT EXISTS handed_over_at timestamptz'],
  ['one_outstanding_handover', `CREATE UNIQUE INDEX IF NOT EXISTS one_outstanding_handover ON bookings(vehicle_id)
    WHERE status='active' AND handed_over_at IS NOT NULL`],
  ['validate_new_booking', `CREATE OR REPLACE FUNCTION validate_new_booking() RETURNS trigger AS $$
${bookingTrigger}
$$ LANGUAGE plpgsql;`],
  ['users.email_notifications', 'ALTER TABLE users ADD COLUMN IF NOT EXISTS email_notifications boolean NOT NULL DEFAULT true'],
  ['users.avatar_url', 'ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url text'],
  ['bookings.reminded_end', 'ALTER TABLE bookings ADD COLUMN IF NOT EXISTS reminded_end timestamptz'],
  ['articles', `CREATE TABLE IF NOT EXISTS articles (
    slug text PRIMARY KEY, title text NOT NULL, excerpt text NOT NULL, body text[] NOT NULL,
    published_at timestamptz NOT NULL DEFAULT now(), visible boolean NOT NULL DEFAULT true
  )`],
  ['booking_messages', `CREATE TABLE IF NOT EXISTS booking_messages (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    booking_id bigint NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    sender_id bigint NOT NULL REFERENCES users(id),
    body text NOT NULL CHECK (length(body) BETWEEN 1 AND 1500),
    sent_at timestamptz NOT NULL DEFAULT now()
  )`],
  ['booking_messages.read_at', 'ALTER TABLE booking_messages ADD COLUMN IF NOT EXISTS read_at timestamptz'],
  ['booking_messages.client_id', 'ALTER TABLE booking_messages ADD COLUMN IF NOT EXISTS client_id uuid'],
  ['booking_message_request', `CREATE UNIQUE INDEX IF NOT EXISTS booking_message_request
    ON booking_messages (booking_id,sender_id,client_id)`],
  ['booking_messages_unread', `CREATE INDEX IF NOT EXISTS booking_messages_unread
    ON booking_messages (booking_id,sender_id) WHERE read_at IS NULL`],
  ['booking_messages_thread', 'CREATE INDEX IF NOT EXISTS booking_messages_thread ON booking_messages (booking_id,id)'],
  ['favorites', `CREATE TABLE IF NOT EXISTS favorites (
    user_id bigint REFERENCES users(id) ON DELETE CASCADE,
    vehicle_id bigint REFERENCES vehicles(id) ON DELETE CASCADE,
    PRIMARY KEY(user_id,vehicle_id)
  )`],
];

async function existingSteps(database) {
  const { rows } = await database.query(`
    SELECT c.relname::text AS step FROM pg_class c
      WHERE c.relnamespace='public'::regnamespace AND c.relkind IN ('r','i') AND c.relname=ANY($1::text[])
    UNION ALL
    SELECT c.relname || '.' || a.attname FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid
      WHERE c.relnamespace='public'::regnamespace AND NOT a.attisdropped AND a.attnum>0
        AND c.relname IN ('rental_stations','bookings','users','booking_messages')
    UNION ALL
    SELECT 'published' FROM pg_enum WHERE enumtypid='moderation_status'::regtype AND enumlabel='published'
    UNION ALL
    SELECT 'validate_new_booking' FROM pg_proc
      WHERE oid=to_regprocedure('public.validate_new_booking()') AND btrim(prosrc, chr(10) || chr(13) || ' ')=$2
  `, [steps.map(([name]) => name), bookingTrigger]);
  return new Set(rows.map(({ step }) => step));
}

async function runStep(database, name, sql) {
  for (let attempt = 1; ; attempt++) {
    try {
      await database.transaction(async (client) => {
        await client.query("SET LOCAL lock_timeout = '3s'");
        await client.query("SET LOCAL statement_timeout = '15s'");
        await client.query(sql);
      });
      return;
    } catch (err) {
      err.step = name;
      if (attempt >= 3 || !['55P03', '40P01', '57014'].includes(err.code)) throw err;
      console.warn('Retrying database setup', name, err.code, attempt);
      await wait(250 * attempt);
    }
  }
}

async function prepare(database) {
  const existing = await existingSteps(database);
  for (const [name, sql] of steps) {
    if (existing.has(name)) continue;
    if (name === 'station_district_backfill' && existing.has('rental_stations.district')) {
      const { rowCount } = await database.query(`SELECT 1 FROM rental_stations
        WHERE district IS NULL AND address='вул. Староєврейська, 12' AND city IN ('Lviv','Львів') LIMIT 1`);
      if (!rowCount) continue;
    }
    await runStep(database, name, sql);
  }
}
module.exports = { prepare };
