import { services } from './services.js'
// Metadata describes the canonical Ukrainian page, regardless of local UI preferences.
const tariff = (item) =>
  [
    ['Day', 'добу'],
    ['Hour', 'год'],
    ['Week', 'тиждень'],
    ['Month', 'місяць'],
  ]
    .filter(([unit]) => item['pricePer' + unit])
    .map(([unit, label]) => Number(item['pricePer' + unit]) + ' грн/' + label)
    .join(' · ')

export const pageSize = 9

// Use the raw query on both sides. Express can turn bracket notation into objects.
export function catalogPage(params) {
  const values = params.getAll('page')
  if (!values.length) return 1
  const [value] = values
  if (values.length !== 1 || !/^[1-9]\d*$/.test(value)) return null
  const page = Number(value)
  return Number.isSafeInteger(page) ? page : null
}

export const isVehiclePath = (path) =>
  /^\/catalog\/[1-9]\d{0,15}$/.test(path) && Number.isSafeInteger(Number(path.slice('/catalog/'.length)))

export const catalogPath = (page) => (page > 1 ? '/catalog?page=' + page : '/catalog')
export const pages = new Map([
  [
    '/',
    [
      'Оренда електровелосипедів та електромопедів у Львові',
      'Орендуйте електровелосипед або електромопед у Львові напряму у власника. Порівняйте ціни, виберіть місце отримання й забронюйте транспорт онлайн.',
    ],
  ],
  [
    '/catalog',
    [
      'Каталог електротранспорту у Львові',
      'Порівняйте електровелосипеди та електромопеди за ціною, запасом ходу й потужністю. Перевірте доступність на потрібний час.',
    ],
  ],
  [
    '/blog',
    ['Блог ReBi про електротранспорт', 'Маршрути Львовом, вибір електротранспорту та поради для поїздок містом.'],
  ],
  [
    '/rental-terms',
    [
      'Умови оренди електротранспорту у Львові',
      'Вимоги до водія, скасування бронювання й тарифи на довгострокову оренду.',
    ],
  ],
  ...services.map((s) => [s.path, [s.title[0], s.intro[0]]]),
])

export function articleBlocks(lines) {
  const blocks = []
  for (const line of lines) {
    const media = line.match(/^(!?)\[([^\]]+)\]\((\/(?!\/)[^\s\\)]+|https:\/\/[^\s\\)]+)\)$/)
    if (media && (media[1] || media[3].startsWith('/'))) {
      blocks.push({ tag: media[1] ? 'img' : 'a', text: media[2], url: media[3] })
    } else if (line.startsWith('- ')) {
      if (blocks.at(-1)?.tag !== 'ul') blocks.push({ tag: 'ul', items: [] })
      blocks.at(-1).items.push(line.slice(2))
    } else {
      const prefix = line.match(/^(##|###) /)?.[1]
      blocks.push(
        prefix ? { tag: 'h' + prefix.length, text: line.slice(prefix.length + 1) } : { tag: 'p', text: line },
      )
    }
  }
  return blocks
}

export function pageInfo(path, page = 1, item) {
  if (path === '/catalog' && page === null) return null
  const service = services.find((s) => s.path === path)
  if (pages.has(path)) {
    const [heading, description] = pages.get(path)
    const suffix = path === '/catalog' && page > 1 ? ' — сторінка ' + page : ''
    return {
      path: path === '/catalog' ? catalogPath(page) : path,
      heading: heading + suffix,
      description: suffix ? 'Сторінка ' + page + '. ' + description : description,
      image: service?.cover,
      service,
    }
  }
  if (!item) return null
  if (path === '/blog/' + encodeURIComponent(item.slug)) {
    return {
      path,
      heading: item.title,
      description: item.excerpt,
      article: true,
      date: item.date,
      image: articleBlocks(item.body).find((b) => b.tag === 'img')?.url,
    }
  }
  if (!isVehiclePath(path) || path !== '/catalog/' + item.id) return null
  const type = item.type === 'bike' ? 'Електровелосипед' : 'Електромопед'
  return {
    path,
    heading: item.name + ' в оренду у Львові №' + item.id,
    description: [type + ' ' + item.name + ' №' + item.id, item.rangeKm + ' км', tariff(item), item.station]
      .filter(Boolean)
      .join(' · '),
    image: item.photos?.[0],
    service: true,
  }
}

export function headTags(origin, info) {
  if (!info) return [['meta', { name: 'robots', content: 'noindex' }]]
  const { path, heading, description, article, service, date } = info
  const title = heading + ' | ReBi'
  const url = origin + path
  let image = origin + '/rebi.png'
  if (/^(https:\/\/|\/(?!\/))/.test(info.image)) {
    try {
      image = new URL(info.image, origin).href
    } catch {
      /* keep default */
    }
  }
  const organization = {
    '@type': 'Organization',
    '@id': origin + '/#organization',
    name: 'ReBi',
    url: origin + '/',
  }
  const graph = [
    organization,
    { '@type': 'WebSite', name: 'ReBi', url: origin + '/', publisher: { '@id': organization['@id'] } },
  ]
  if (path !== '/') {
    const crumbs = [['ReBi', '/']]
    if (article) crumbs.push(['Блог', '/blog'])
    if (path.startsWith('/catalog/')) crumbs.push(['Каталог', '/catalog'])
    crumbs.push([heading, path])
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map(([name, link], i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name,
        item: origin + link,
      })),
    })
  }
  if (article)
    graph.push({
      '@type': 'Article',
      headline: heading,
      description,
      image,
      datePublished: date,
      mainEntityOfPage: url,
      publisher: { '@id': organization['@id'] },
    })
  if (service)
    graph.push({
      '@type': 'Service',
      name: heading,
      description,
      url,
      image,
      areaServed: { '@type': 'City', name: 'Львів' },
    })
  const social = {
    'og:title': title,
    'og:description': description,
    'og:image': image,
    'og:url': url,
    'og:type': article ? 'article' : 'website',
    'og:locale': 'uk_UA',
    'twitter:card': 'summary_large_image',
    'twitter:title': title,
    'twitter:description': description,
    'twitter:image': image,
  }
  return [
    ['title', {}, title],
    ['meta', { name: 'description', content: description }],
    ['link', { rel: 'canonical', href: url }],
    ...Object.entries(social).map(([key, content]) => [
      'meta',
      { [key.startsWith('og:') ? 'property' : 'name']: key, content },
    ]),
    [
      'script',
      { type: 'application/ld+json' },
      JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll('<', '\\u003c'),
    ],
  ]
}
