export const passwordHint = '8 到 200 位，只能使用英文字母和数字'

export function registrationPasswordError(password, confirmPassword) {
  if (typeof password !== 'string' || !/^[a-zA-Z0-9]{8,200}$/.test(password))
    return '密码需为 ' + passwordHint
  if (!confirmPassword) return '请再次输入密码'
  if (password !== confirmPassword) return '两次输入的密码不一致'
  return ''
}
