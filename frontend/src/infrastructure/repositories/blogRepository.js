import { getJson } from '../http/httpClient'
import { createBlogPost } from '../../domain/entities/blogPost'
import { posts as defaults } from '../../domain/entities/defaultPosts'

const posts = defaults.map(createBlogPost)

export function makeBlogRepository() {
  async function findAll() {
    const articles = await getJson('/api/articles')
    return [...articles.map(createBlogPost), ...posts.filter((p) => !articles.some((a) => a.slug === p.slug))]
  }
  return {
    findAll,
    async findBySlug(slug) {
      return (await findAll()).find((p) => p.slug === slug) || null
    },
  }
}
