export const themeNames = {
  apple: '苹果简约高级风',
  cyber: '赛博朋克风',
  winter: '冬季主题',
  christmas: '圣诞主题',
}

export function defaultMode(theme) {
  return theme === 'cyber' ? 'dark' : 'light'
}
