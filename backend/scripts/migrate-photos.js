const fs = require('node:fs/promises');
const path = require('node:path');
const { loadConfig } = require('../src/config');
const { Database } = require('../src/infrastructure/db/Database');
const { SupabasePhotoStorage } = require('../src/infrastructure/storage/SupabasePhotoStorage');
const { sniffFileType } = require('../src/infrastructure/storage/fileType');

async function migrate() {
  const config = loadConfig();
  if (!config.supabase || !config.storageKey) throw new Error('Missing Storage configuration');
  const storage = new SupabasePhotoStorage({
    rootDir: config.uploadDir, user: config.supabase.user, key: config.storageKey,
  });
  const database = new Database(config.supabase);
  try {
    await storage.setupBucket();
    const { rows } = await database.query("SELECT id,url FROM vehicle_photos WHERE url LIKE '/uploads/%'");
    let missing = 0;
    for (const { id, url } of rows) {
      if (!/^\/uploads\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(url)) throw new Error('Invalid local photo path');
      const file = path.join(storage.publicDir, path.basename(url));
      const buffer = await fs.readFile(file).catch(err => {
        if (err.code !== 'ENOENT') throw err;
        return null;
      });
      if (!buffer) {
        console.warn('Missing local photo', id);
        missing++;
        continue;
      }
      const type = sniffFileType(buffer);
      if (!type || !url.endsWith('.' + type.ext)) throw new Error('Invalid image');
      const remote = await storage.savePublic(buffer, type.ext);
      try {
        const response = await fetch(remote, { redirect: 'error', signal: AbortSignal.timeout(30000) });
        if (!response.ok || !buffer.equals(Buffer.from(await response.arrayBuffer()))) {
          throw new Error('Uploaded file did not match');
        }
      } catch (err) {
        await storage.removePublic(remote);
        throw err;
      }
      const result = await database.query('UPDATE vehicle_photos SET url=$1 WHERE id=$2 AND url=$3', [remote, id, url]);
      if (result.rowCount === 0) await storage.removePublic(remote);
      else console.log('Verified and migrated photo', id);
    }
    console.log('Local references checked:', rows.length, 'missing:', missing);
    if (missing) process.exitCode = 1;
  } finally {
    await database.close();
  }
}
migrate().catch(err => {
  console.error('Photo migration failed', err.code || err.status || err.name, err.name === 'AppError' ? err.message : '');
  process.exitCode = 1;
});
