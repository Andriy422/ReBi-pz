const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { SupabasePhotoStorage } = require('../../src/infrastructure/storage/SupabasePhotoStorage');
const { AddVehiclePhotos } = require('../../src/application/use-cases/LandlordUseCases');

function fixture(t, request, key = 'test-key') {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rebi-storage-'));
  t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));
  return new SupabasePhotoStorage({ rootDir, user: 'postgres.abcdefghijklmnopqrst', key, request });
}

test('Only photo objects from the configured bucket can be removed', async t => {
  const calls = [];
  const storage = fixture(t, async (url, init) => {
    calls.push({ url, ...init });
    return Response.json({});
  });
  const url = await storage.savePublic(Buffer.from('image'), 'jpg');
  assert.ok(url.startsWith('https://abcdefghijklmnopqrst.supabase.co/storage/v1/object/public/rebi-photos/'));
  assert.equal(calls[0].headers.apikey, 'test-key');
  assert.equal(calls[0].headers['Content-Type'], 'image/jpeg');
  await storage.removePublic(url.replace('rebi-photos', 'private'));
  await storage.removePublic(url.replace('.jpg', '.pdf'));
  await storage.removePublic(storage.publicPrefix + '../' + path.basename(url));
  await storage.removePublic(url);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].method, 'DELETE');
  assert.deepEqual(JSON.parse(calls[1].body).prefixes, [path.basename(url)]);
  await assert.rejects(storage.savePublic(Buffer.alloc(0), 'pdf'));
  const doc = await storage.savePrivate(Buffer.from('private'), 'pdf');
  assert.ok(fs.existsSync(storage.privatePath(doc)));
  assert.equal(calls.length, 2);
});

test('A failed second upload cleans up the first photo before any DB write', async t => {
  const calls = [];
  const storage = fixture(t, async (_, init) => {
    calls.push(init.method);
    return Response.json({}, { status: calls.length === 2 ? 500 : 200 });
  });
  const action = new AddVehiclePhotos({ storage, landlordRepository: { getOwnedFull: async () => ({}) } });
  const photo = { buffer: Buffer.from('ffd8ff000000000000000000', 'hex') };
  await assert.rejects(action.execute({ user: { id: 4 }, id: 2, files: [photo, photo] }), { status: 502 });
  assert.deepEqual(calls, ['POST', 'POST', 'DELETE']);
});

test('Missing key cannot silently store uploads on the Render filesystem', async t => {
  const storage = fixture(t, undefined, '');
  await assert.rejects(storage.savePublic(Buffer.from('image'), 'webp'), { status: 503 });
});

test('Existing private bucket stays private', async t => {
  const storage = fixture(t, async () => Response.json([{ id: 'rebi-photos', public: false }]));
  await assert.rejects(storage.setupBucket(), /private/);
});
