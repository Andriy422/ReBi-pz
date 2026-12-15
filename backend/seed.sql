-- backend/seed.sql — ТЕСТОВІ ДАНІ ДЛЯ РОЗРОБКИ (не для продакшну).
-- Запуск (БД уже створена з init.sql):
--   docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U rebi_user -d rebi_db < backend/seed.sql
-- Скрипт в одній транзакції: якщо щось піде не так, нічого не збережеться. Можна запускати повторно.

BEGIN;

INSERT INTO users (email, full_name, role) VALUES
  ('admin@rebi.test',    'Адміністратор (seed)',   'admin'),
  ('landlord@rebi.test', 'Орендодавець (seed)',    'landlord')
ON CONFLICT (email) DO NOTHING;

INSERT INTO rental_stations (district, name, address, latitude, longitude)
SELECT 'halytskyi', 'Центр', 'вул. Староєврейська, 12', 49.841400, 24.032000
WHERE NOT EXISTS (SELECT 1 FROM rental_stations WHERE name = 'Центр');

DO $$
DECLARE
  v_admin   BIGINT;
  v_owner   BIGINT;
  v_station BIGINT;
  v_id      BIGINT;
  rec       RECORD;
BEGIN
  SELECT id INTO v_admin   FROM users WHERE email = 'admin@rebi.test';
  SELECT id INTO v_owner   FROM users WHERE email = 'landlord@rebi.test';
  SELECT id INTO v_station FROM rental_stations WHERE name = 'Центр' LIMIT 1;

  FOR rec IN
    SELECT * FROM (VALUES
      -- vtype,   brand,      model,      title,            age, range, speed, payload, weight, power, wh,     battery,         rack,  child, second, p_hour, p_day, p_week, p_month, deposit
      ('ebike',  'Rider',    'X1',       'Rider X1',        14,  70,    25,    120,     22.0,   250,   768.0,  'removable',     TRUE,  FALSE, FALSE,  50,     250,   1500,   5400,    1000),
      ('ebike',  'Lectric',  'XP 2.0',   'Lectric XP 2.0',  14,  90,    32,    136,     29.0,   500,   672.0,  'removable',     TRUE,  FALSE, TRUE,   70,     350,   2100,   7500,    1000),
      ('emoped', 'FADA',     'R8',       'FADA R8',         16,  80,    45,    150,     60.0,   1500,  1440.0, 'non_removable', TRUE,  FALSE, FALSE,  60,     300,   1800,   6500,    3000),
      ('ebike',  'Engwe',    'EP-2',     'Engwe EP-2',      14,  100,   25,    120,     28.0,   250,   624.0,  'removable',     TRUE,  FALSE, TRUE,   55,     280,   1680,   6000,    1000),
      ('ebike',  'Himo',     'C20',      'Himo C20',        14,  55,    25,    120,     28.0,   250,   360.0,  'removable',     TRUE,  TRUE,  FALSE,  45,     230,   1380,   5000,    1000),
      ('emoped', 'Yadea',    'C1S',      'Yadea C1S',       16,  60,    45,    150,     55.0,   1200,  1200.0, 'removable',     TRUE,  FALSE, FALSE,  65,     320,   1920,   7000,    3000),
      ('ebike',  'Samebike', 'LO26',     'Samebike LO26',   14,  35,    32,    150,     31.0,   500,   720.0,  'removable',     TRUE,  FALSE, FALSE,  50,     260,   1560,   5500,    1000),
      ('emoped', 'Cyber',    'CM-1',     'Cyber CM-1',      16,  90,    50,    150,     62.0,   2000,  2160.0, 'removable',     TRUE,  FALSE, TRUE,   75,     380,   2280,   8200,    3000)
    ) AS t(vtype, brand, model, title, age, range_km, max_speed, payload, weight, power, wh, battery, rack, child, second, p_hour, p_day, p_week, p_month, deposit)
  LOOP
    IF NOT EXISTS (SELECT 1 FROM vehicles WHERE brand = rec.brand AND model = rec.model) THEN
      INSERT INTO vehicles (owner_id, type, brand, model, year, title_ua, current_station_id,
                            min_driver_age, moderation_status, moderated_by, moderated_at)
      VALUES (v_owner, rec.vtype::vehicle_type, rec.brand, rec.model, 2024, rec.title, v_station,
              rec.age, 'approved', v_admin, now())
      RETURNING id INTO v_id;

      INSERT INTO vehicle_options (vehicle_id, range_km, max_speed_kmh, max_payload_kg, vehicle_weight_kg,
                                   power_watts, battery_capacity_wh, battery_type,
                                   has_luggage_rack, has_child_seat, has_second_battery)
      VALUES (v_id, rec.range_km, rec.max_speed, rec.payload, rec.weight,
              rec.power, rec.wh, rec.battery::battery_type,
              rec.rack, rec.child, rec.second);

      INSERT INTO vehicle_tariffs (vehicle_id, price_hour, price_day, price_week, price_month, deposit_amount)
      VALUES (v_id, rec.p_hour, rec.p_day, rec.p_week, rec.p_month, rec.deposit);
    END IF;
  END LOOP;
END $$;

COMMIT;
