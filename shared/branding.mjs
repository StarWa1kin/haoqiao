export const brandFields = [
  { key: 'siteName', label: '中文名称', maxLength: 24, placeholder: '好巧' },
  { key: 'siteEnglishName', label: '英文名称', maxLength: 48, placeholder: 'NICE 2 MEET U' },
  {
    key: 'siteDomain',
    label: '网站域名',
    maxLength: 253,
    placeholder: 'nice2meetu.cc',
    hint: '仅填写域名，不含协议和路径。用于首页规范网址，域名解析需单独配置。',
  },
  { key: 'siteSlogan', label: '品牌标语', maxLength: 80, placeholder: '好巧，正是你要找的网站。' },
  { key: 'siteTitle', label: '浏览器标题', maxLength: 120, placeholder: '好巧 - 发现值得收藏的实用网站' },
]

export function branding(config) {
  const brand = { siteLogo: config.siteLogo ?? '' }
  for (const { key, placeholder } of brandFields) {
    brand[key] = config[key] ?? placeholder
  }
  if (!config.siteTitle) brand.siteTitle = brand.siteName + ' - 发现值得收藏的实用网站'
  return brand
}
