// INFRASTRUCTURE: низькорівневий HTTP-клієнт до бекенда (/api/...).
export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.name = 'HttpError'
    this.status = status
  }
}

async function request(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'include', // cookie сесії (вхід через Google)
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...options,
  })
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new HttpError(
      response.status,
      data?.error || (response.status === 413 ? 'Файл завеликий' : 'Не вдалося виконати запит'),
    )
  }
  if (response.status === 204) return null
  return response.json() // якщо прийшов не JSON (наприклад, HTML), буде виняток -> спрацює fallback
}

export const getJson = (path) => request(path)

export const postJson = (path, body, signal) =>
  request(path, { method: 'POST', signal, body: body === undefined ? undefined : JSON.stringify(body) })
