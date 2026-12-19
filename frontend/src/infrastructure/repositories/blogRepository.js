import { getJson } from '../http/httpClient'
import { createBlogPost } from '../../domain/entities/blogPost'

export function makeBlogRepository() {
  async function findAll() {
    const [articles, { posts: defaults }] = await Promise.all([
      getJson('/api/articles'),
      import('../../domain/entities/defaultPosts'),
    ])
    const posts = defaults.map(createBlogPost)
    return [...articles.map(createBlogPost), ...posts.filter((p) => !articles.some((a) => a.slug === p.slug))]
  }
  return {
    findAll,
    async findBySlug(slug) {
      return (await findAll()).find((p) => p.slug === slug) || null
    },
  }
}
