import { useState, type InputHTMLAttributes } from 'react'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { Form } from './ui'
import PortalModal from './portal-modal'
import { emailError } from '../shared/email.mjs'
import { passwordHint, registrationPasswordError } from '../shared/password.mjs'
import { nicknameError, nicknameLength, nicknameLimit } from '../shared/nickname.mjs'

export const nicknameField = {
  key: 'name', label: '昵称', required: true, placeholder: '请输入昵称',
  hint: ({ name }: Record<string, string>) => `${nicknameLength(name)} / ${nicknameLimit} 个字符`,
}

export function checkNickname(name: string) {
  const error = nicknameError(name)
  if (error) throw new Error(error)
}

function AuthInput({ autoComplete, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false)
  const password = props.type === 'password'
  const Icon = password ? LockKeyhole : props.type === 'email' ? Mail : UserRound
  const Toggle = visible ? EyeOff : Eye
  return (
    <div className="auth-input">
      <Icon size={18} aria-hidden />
      <input {...props} autoComplete={autoComplete} type={visible ? 'text' : props.type} />
      {password && (
        <button type="button" aria-label={visible ? '隐藏密码' : '显示密码'}
          onClick={() => setVisible(!visible)}>
          <Toggle size={19} />
        </button>
      )}
    </div>
  )
}

export default function AuthDialog({ name, logo, close, save }) {
  const [register, setRegister] = useState(false)
  const input = (autoComplete: string) => (props: InputHTMLAttributes<HTMLInputElement>) =>
    <AuthInput {...props} autoComplete={autoComplete} />
  return (
    <PortalModal name={name} logo={logo} close={close}
      title={(register ? '注册' : '登录') + name}
      greeting={register ? '创建账号' : '嗨，你来啦！'}
      subtitle={register ? '注册后就能收藏喜欢的网站' : '登录后，随时查看你的收藏'}>
      <Form
        key={String(register)}
        fields={[
          ...(register ? [{ ...nicknameField, renderInput: input('nickname') }] : []),
          { key: 'email', label: register ? '邮箱' : '账号或邮箱',
            type: register ? 'email' : 'text', required: true,
            placeholder: register ? '请输入邮箱' : '请输入账号或邮箱',
            renderInput: input(register ? 'email' : 'username') },
          { key: 'password', label: '密码', type: 'password', required: true,
            placeholder: '请输入密码', hint: register ? passwordHint : '',
            renderInput: input(register ? 'new-password' : 'current-password') },
          ...(register ? [{
            key: 'confirmPassword', label: '确认密码', type: 'password', required: true,
            placeholder: '请再次输入密码', renderInput: input('new-password'),
          }] : []),
        ]}
        button={<>{register ? '注册并登录' : '登录'}<ArrowRight size={18} /></>}
        save={(values) => {
          if (register) {
            checkNickname(values.name)
            const error = emailError(values.email) ||
              registrationPasswordError(values.password, values.confirmPassword)
            if (error) throw new Error(error)
          }
          return save(register ? 'register' : 'login', values)
        }}
      />
      <div className="auth-switch">
        {register ? '已有账号？' : '还没有账号？'}
        <button type="button" onClick={() => setRegister(!register)}>
          {register ? '返回登录' : '立即注册'}
        </button>
      </div>
    </PortalModal>
  )
}
