export const defaultDistrict = 'frankivskyi'

export function searchDistrict(params) {
  if (params.get('station')) return ''
  return params.get('district') ?? defaultDistrict
}
