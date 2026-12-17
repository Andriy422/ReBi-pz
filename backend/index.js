const { loadConfig } = require('./src/config');
const { build } = require('./src/main');

const config = loadConfig();
const { prepare } = require('./src/infrastructure/db/prepare');
const { app, database, expirePending, remind } = build(config);
let server;
async function tick() {
  try {
    await expirePending.execute();
    await remind();
  } catch (err) {
    console.error('Rental job failed', err.code);
  }
}
prepare(database)
  .then(() => {
    tick();
    setInterval(tick, config.expireJobIntervalMs).unref();
    server = app.listen(config.port, () => console.log('Backend running on port', config.port));
  })
  .catch((err) => {
    console.error('Database setup failed', err.step || 'schema inspection', err.code, err.routine);
    process.exit(1);
  });

const shutdown = () =>
  server?.close(async () => {
    await database.close();
    process.exit(0);
  });
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
