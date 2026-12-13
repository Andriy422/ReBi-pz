-- Тестові дані лише для розробки. На продакшені не підключати.
BEGIN;

INSERT INTO users (email, full_name, role) VALUES
  ('admin@rebi.test',    'Test Admin',    'admin'),
  ('landlord@rebi.test', 'Test Landlord', 'landlord'),
  ('tenant@rebi.test',   'Test Tenant',   'tenant');

INSERT INTO rental_stations (owner_id, name, address, latitude, longitude)
SELECT id, 'Центр', 'пл. Ринок, 1, Львів', 49.841952, 24.031592
  FROM users WHERE email = 'landlord@rebi.test';

INSERT INTO vehicles (owner_id, type, brand, model, year, title_ua, title_en,
                      current_station_id, min_driver_age, requires_license,
                      moderation_status, moderated_by, moderated_at)
SELECT l.id, 'ebike', 'Xiaomi', 'Mi Explorer', 2023,
       'Електровелосипед Xiaomi', 'Xiaomi e-bike',
       s.id, 14, FALSE, 'approved', a.id, now()
  FROM users l, users a, rental_stations s
 WHERE l.email = 'landlord@rebi.test' AND a.email = 'admin@rebi.test'
 LIMIT 1;

INSERT INTO vehicle_options (vehicle_id, range_km, max_speed_kmh, max_payload_kg,
                             power_watts, battery_type)
SELECT id, 60, 25, 100, 250, 'removable' FROM vehicles WHERE brand = 'Xiaomi';

INSERT INTO vehicle_tariffs (vehicle_id, price_day, price_week, deposit_amount)
SELECT id, 300, 1500, 2000 FROM vehicles WHERE brand = 'Xiaomi';

INSERT INTO vehicle_telemetry (vehicle_id, battery_level_pct, latitude, longitude, recorded_at)
SELECT id, 85, 49.8419, 24.0316, now() FROM vehicles WHERE brand = 'Xiaomi';

COMMIT;
