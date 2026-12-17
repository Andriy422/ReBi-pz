// Повторний запуск безпечний і для наявних томів Docker.
async function prepare(database) {
  await database.query("ALTER TYPE moderation_status ADD VALUE IF NOT EXISTS 'published'");
  await database.query(`
    ALTER TABLE rental_stations ADD COLUMN IF NOT EXISTS district VARCHAR(32);
    UPDATE rental_stations SET district='halytskyi'
      WHERE district IS NULL AND address='вул. Староєврейська, 12' AND city IN ('Lviv','Львів');
    ALTER TABLE bookings ADD COLUMN IF NOT EXISTS handed_over_at timestamptz;
    CREATE UNIQUE INDEX IF NOT EXISTS one_outstanding_handover ON bookings(vehicle_id)
      WHERE status='active' AND handed_over_at IS NOT NULL;
    CREATE OR REPLACE FUNCTION validate_new_booking() RETURNS trigger AS $$
DECLARE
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
END;
$$ LANGUAGE plpgsql;

    ALTER TABLE users ADD COLUMN IF NOT EXISTS email_notifications boolean NOT NULL DEFAULT true,
      ADD COLUMN IF NOT EXISTS avatar_url text;
    ALTER TABLE bookings ADD COLUMN IF NOT EXISTS reminded_end timestamptz;
    CREATE TABLE IF NOT EXISTS articles (
      slug text PRIMARY KEY, title text NOT NULL, excerpt text NOT NULL, body text[] NOT NULL,
      published_at timestamptz NOT NULL DEFAULT now(), visible boolean NOT NULL DEFAULT true
    );
    CREATE TABLE IF NOT EXISTS booking_messages (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      booking_id bigint NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      sender_id bigint NOT NULL REFERENCES users(id),
      body text NOT NULL CHECK (length(body) BETWEEN 1 AND 1500),
      sent_at timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE booking_messages ADD COLUMN IF NOT EXISTS read_at timestamptz,
      ADD COLUMN IF NOT EXISTS client_id uuid;
    CREATE UNIQUE INDEX IF NOT EXISTS booking_message_request ON booking_messages (booking_id,sender_id,client_id);
    CREATE INDEX IF NOT EXISTS booking_messages_unread ON booking_messages (booking_id,sender_id) WHERE read_at IS NULL;
    CREATE INDEX IF NOT EXISTS booking_messages_thread ON booking_messages (booking_id,id);
    CREATE TABLE IF NOT EXISTS favorites (
      user_id bigint REFERENCES users(id) ON DELETE CASCADE,
      vehicle_id bigint REFERENCES vehicles(id) ON DELETE CASCADE,
      PRIMARY KEY(user_id,vehicle_id)
    );
  `);
}
module.exports = { prepare };
