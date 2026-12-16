const { readFileSync } = require('node:fs');
const path = require('node:path');

function supabaseOptions(env) {
  const { SUPABASE_HOST: host, SUPABASE_USER: user, SUPABASE_DB_PASSWORD: password } = env;
  if (!/^[a-z0-9-]+\.pooler\.supabase\.com$/.test(host) || !/^[a-z0-9_]+\.[a-z0-9]{20}$/.test(user) || !password) {
    throw new Error('Перевірте SUPABASE_HOST, SUPABASE_USER і SUPABASE_DB_PASSWORD у .env');
  }
  return {
    host, user, password, database: 'postgres', port: 5432,
    ssl: { rejectUnauthorized: true, ca: readFileSync(path.join(__dirname, 'prod-ca-2021.crt'), 'utf8') },
    connectionTimeoutMillis: 15000,
    max: 3,
  };
}

module.exports = { supabaseOptions };
