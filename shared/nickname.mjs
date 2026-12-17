const characters = new Intl.Segmenter('zh', { granularity: 'grapheme' })
export const nicknameLimit = 10

export function nicknameLength(name) {
  return Array.from(characters.segment(name.trim())).length
}

export function nicknameError(name) {
  if (typeof name !== 'string' || !name.trim()) return '请输入昵称'
  if (nicknameLength(name) > nicknameLimit) return `昵称最多 ${nicknameLimit} 个字符`
  return ''
}
