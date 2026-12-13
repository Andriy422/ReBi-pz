// INFRASTRUCTURE: збереження файлів на диску (у Docker це том /app/uploads).
//  public/  віддається за /uploads/<ім'я> (фото транспорту)
//  private/ не віддається статично (техпаспорти, чеки); читає лише адмін через API
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SAFE_KEY = /^[a-f0-9-]{36}\.(jpg|png|webp|pdf)$/;

class LocalFileStorage {
  constructor({ rootDir }) {
    this.publicDir = path.join(rootDir, 'public');
    this.privateDir = path.join(rootDir, 'private');
    fs.mkdirSync(this.publicDir, { recursive: true });
    fs.mkdirSync(this.privateDir, { recursive: true });
  }

  async savePublic(buffer, ext) {
    const name = `${crypto.randomUUID()}.${ext}`;
    await fs.promises.writeFile(path.join(this.publicDir, name), buffer, { flag: 'wx' });
    return `/uploads/${name}`;
  }

  async savePrivate(buffer, ext) {
    const key = `${crypto.randomUUID()}.${ext}`;
    await fs.promises.writeFile(path.join(this.privateDir, key), buffer, { flag: 'wx' });
    return key;
  }

  async removePublic(url) {
    const name = path.basename(url || '');
    if (!SAFE_KEY.test(name)) return;
    await fs.promises.rm(path.join(this.publicDir, name), { force: true });
  }

  privatePath(key) {
    if (!SAFE_KEY.test(key)) return null;
    return path.join(this.privateDir, key);
  }
}

module.exports = { LocalFileStorage };
