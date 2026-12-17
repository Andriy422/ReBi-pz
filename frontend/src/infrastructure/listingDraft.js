export function listingKey(userId, vehicleId) {
  return `rebi.listing.${userId ?? 'guest'}.${vehicleId ?? 'new'}`
}

export function readDraft(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key)) || {}
  } catch {
    return {}
  }
}

// Only an explicit sign-in can transfer the guest form to an account.
export function claimGuestDraft(userId) {
  const guest = listingKey()
  const target = listingKey(userId)
  try {
    const draft = sessionStorage.getItem(guest)
    if (draft && !sessionStorage.getItem(target)) {
      sessionStorage.setItem(target, draft)
      sessionStorage.removeItem(guest)
    }
  } catch {
    // Storage may be disabled.
  }
}

// Files exceed the Web Storage quota. Only the tab holds the key to its photos.
let connection
export function openPhotos() {
  if (!connection) {
    connection = new Promise((resolve, reject) => {
      const request = indexedDB.open('rebi-listing-photos', 1)
      request.onupgradeneeded = () => {
        request.result.createObjectStore('photos').createIndex('expires', 'expires')
      }
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const db = request.result
        const store = db.transaction('photos', 'readwrite').objectStore('photos')
        const expired = store.index('expires').openKeyCursor(IDBKeyRange.upperBound(Date.now()))
        expired.onsuccess = () => {
          const cursor = expired.result
          if (cursor) {
            store.delete(cursor.primaryKey)
            cursor.continue()
          }
        }
        resolve(db)
      }
    })
  }
  return connection
}

export async function draftPhotos(id, files) {
  const db = await openPhotos()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('photos', files ? 'readwrite' : 'readonly')
    const store = tx.objectStore('photos')
    let request
    if (!files) request = store.get(id)
    else if (!files.length) store.delete(id)
    else store.put({ files, expires: Date.now() + 86400000 }, id)
    tx.oncomplete = () => resolve(request?.result?.files)
    tx.onabort = () => reject(tx.error)
  })
}

export function removeDraft(key) {
  const { photoId } = readDraft(key)
  if (photoId) draftPhotos(photoId, []).catch(() => {})
  try {
    sessionStorage.removeItem(key)
  } catch {
    // The form also works without browser storage.
  }
}
