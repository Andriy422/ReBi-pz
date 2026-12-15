export function makeGetBlogPosts({ blogRepository }) {
  return () => blogRepository.findAll()
}
export function makeGetBlogPost({ blogRepository }) {
  return (slug) => blogRepository.findBySlug(slug)
}
