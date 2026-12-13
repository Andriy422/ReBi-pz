// Точка входу: уся логіка в src/
const { start } = require('./src/main');

start().catch((err) => {
  console.error('Не вдалося запустити сервер:', err);
  process.exit(1);
});
