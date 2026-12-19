// INFRASTRUCTURE: збереження файлів на диску (у Docker це том /app/uploads).
//  public/  віддається за /uploads/<ім'я> (фото транспорту)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SAFE_KEY = /^[a-f0-9-]{36}\.(jpg|png|webp)$/;

class LocalFileStorage {
  constructor({ rootDir }) {
    this.publicDir = path.join(rootDir, 'public');
    fs.mkdirSync(this.publicDir, { recursive: true });
  }

  async savePublic(buffer, ext) {
    const name = `${crypto.randomUUID()}.${ext}`;
    await fs.promises.writeFile(path.join(this.publicDir, name), buffer, { flag: 'wx' });
    return `/uploads/${name}`;
  }

  async removePublic(url) {
    const name = path.basename(url || '');
    if (!SAFE_KEY.test(name)) return;
    await fs.promises.rm(path.join(this.publicDir, name), { force: true });
  }
}

module.exports = { LocalFileStorage };
