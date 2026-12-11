// DOMAIN: сутність «Стаття блогу».
export function createBlogPost({ slug, title, excerpt, date, readMinutes, body }) {
  return Object.freeze({ slug, title, excerpt, date, readMinutes, body: Object.freeze([...body]) })
}
