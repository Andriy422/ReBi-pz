const { randomUUID } = require('node:crypto');
const { LocalFileStorage } = require('./LocalFileStorage');
const { AppError } = require('../../domain/errors');

const BUCKET = 'rebi-photos';
const TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const PHOTO = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}\.(jpg|png|webp)$/;

function storageOrigin(user) {
  const ref = user.split('.')[1];
  if (!/^[a-z0-9]{20}$/.test(ref)) throw new Error('Invalid Supabase project reference');
  return 'https://' + ref + '.supabase.co';
}

// Private documents stay outside the public photo bucket.
class SupabasePhotoStorage extends LocalFileStorage {
  #key;
  #fetch;

  constructor({ rootDir, user, key, request = fetch }) {
    super({ rootDir });
    this.origin = storageOrigin(user);
    this.publicPrefix = this.origin + '/storage/v1/object/public/' + BUCKET + '/';
    this.#key = key;
    this.#fetch = request;
  }

  async request(path, method, body, contentType = 'application/json') {
    if (!this.#key) throw new AppError(503, 'Сховище фото не налаштовано');
    const response = await this.#fetch(this.origin + '/storage/v1/' + path, {
      method, body, redirect: 'error', signal: AbortSignal.timeout(30000),
      headers: { apikey: this.#key, 'Content-Type': contentType },
    });
    if (!response.ok) throw new AppError(502, 'Помилка сховища фото (' + response.status + ')');
    return response.json();
  }

  async setupBucket() {
    const buckets = await this.request('bucket', 'GET');
    const existing = buckets.find(b => b.id === BUCKET);
    if (existing) {
      if (!existing.public) throw new Error('The existing rebi-photos bucket is private');
      return;
    }
    await this.request('bucket', 'POST', JSON.stringify({
      id: BUCKET, name: BUCKET, public: true, file_size_limit: 5 * 1024 * 1024,
      allowed_mime_types: Object.values(TYPES),
    }));
  }

  async savePublic(buffer, ext) {
    const name = randomUUID() + '.' + ext;
    if (!PHOTO.test(name)) throw new Error('Invalid photo type');
    await this.request('object/' + BUCKET + '/' + name, 'POST', buffer, TYPES[ext]);
    return this.publicPrefix + name;
  }

  async removePublic(url) {
    if (!url.startsWith(this.publicPrefix)) return;
    const name = url.slice(this.publicPrefix.length);
    if (!PHOTO.test(name)) return;
    await this.request('object/' + BUCKET, 'DELETE', JSON.stringify({ prefixes: [name] }));
  }
}

module.exports = { SupabasePhotoStorage, storageOrigin };
