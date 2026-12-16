const test = require('node:test');
const assert = require('node:assert/strict');
const { loadConfig } = require('../../src/config');
const env = {
  DATABASE_URL: 'postgres://localhost/rebi',
  JWT_SECRET: 'test',
  SUPABASE_HOST: 'aws-1-eu-west-1.pooler.supabase.com',
  SUPABASE_USER: 'postgres.abcdefghijklmnopqrst',
  SUPABASE_DB_PASSWORD: 'test@:/#%$',
};

test('Local mode remains the default with Supabase credentials configured', () => {
  const config = loadConfig(env);
  assert.equal(config.databaseUrl, env.DATABASE_URL);
  assert.equal(config.supabase, undefined);
});

test('Supabase session mode requires TLS and preserves special characters', () => {
  const config = loadConfig({ ...env, REBI_DB_MODE: 'supabase' });
  assert.equal(config.supabase.ssl.rejectUnauthorized, true);
  assert.equal(config.supabase.password, env.SUPABASE_DB_PASSWORD);
  assert.equal(config.supabase.port, 5432);
  assert.equal(config.databaseUrl, undefined);
});

test('Invalid cloud configuration cannot silently select another database', () => {
  for (const patch of [{ SUPABASE_DB_PASSWORD: '' }, { SUPABASE_HOST: 'localhost' }, { REBI_DB_MODE: 'cloud' }]) {
    assert.throws(() => loadConfig({ ...env, REBI_DB_MODE: 'supabase', ...patch }));
  }
});
