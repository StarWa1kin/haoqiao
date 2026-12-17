'use client'

import { useEffect, useRef, useState } from 'react'
import { LogOut, ShieldCheck, UserRound } from 'lucide-react'
import { api, Form, Modal, type Field } from '../../shared/ui'
import Admin from './admin'

const credentials: Field[] = [
  { key: 'email', label: '账号或邮箱', required: true },
  { key: 'password', label: '密码', type: 'password', required: true },
]

import { defaultMode } from '../../shared/themes.mjs'
import Winter from '../../shared/winter'

export default function Operations({ initialUser, initialTheme, initialBrand }) {
  const [{ siteName, siteLogo }, setBrand] = useState(initialBrand)
  const [user, setUser] = useState(initialUser)
  const [platformTheme, setPlatformTheme] = useState(initialTheme)
  const [epoch, refresh] = useState(0)
  const [message, setMessage] = useState('')
  const [modal, setModal] = useState<{
    title: string
    fields: Field[]
    save: (values: any) => Promise<void>
  } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(null)

  useEffect(() => {
    document.documentElement.dataset.theme = platformTheme
    document.documentElement.dataset.mode = defaultMode(platformTheme)
  }, [platformTheme])
  useEffect(() => () => clearTimeout(timer.current), [])

  function notify(text: string) {
    setMessage(text)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setMessage(''), 3500)
  }
  function run(task: () => Promise<unknown>) {
    task().catch((error) => notify(error.message))
  }
  async function action(command: string, body: any, success?: string) {
    const result = await api(command, body)
    if (command === 'admin/settings' && body.siteName) {
      if (!result.brand) throw new Error('未收到网站设置的保存结果，请检查后台服务版本')
      setPlatformTheme(result.theme)
      setBrand(result.brand)
    }
    refresh((value) => value + 1)
    if (success) notify(success)
  }
  function form(title: string, fields: Field[], save: (values: any) => Promise<void>) {
    setModal({ title, fields, save })
  }

  return (
    <>
      <title>{siteName + '运营后台'}</title>
      {siteLogo && <link rel="icon" href={siteLogo} />}
      <Winter theme={platformTheme} />
      <header className="operations-header">
        <div className="operations-header-inner">
          <a href="/" className="operations-brand">
            {siteLogo ? (
              <img src={siteLogo} width={24} height={24} alt="" style={{ objectFit: 'contain' }} />
            ) : <span className="brand-mark"><ShieldCheck size={21} aria-hidden="true" /></span>}
            <span>{siteName}</span><small>运营后台</small>
          </a>
          {user && (
            <div className="row account">
              <UserRound size={17} /><span>{user.name}</span>
              <button
                className="btn"
                onClick={() =>
                  run(async () => {
                    await api('logout', {})
                    setUser(null)
                    setModal(null)
                  })
                }
              >
                <LogOut aria-hidden="true" />
                退出登录
              </button>
            </div>
          )}
        </div>
      </header>
      <main className="operations-main">
        {user ? (
          <Admin ctx={{ user, epoch, run, action, form }} />
        ) : (
          <section className="panel operations-login">
            <ShieldCheck className="login-mark" size={36} />
            <h1>管理员登录</h1>
            <Form
              fields={credentials}
              button="登录"
              save={async (values) => setUser(await api('login', values))}
            />
          </section>
        )}
      </main>
      {modal && (
        <Modal title={modal.title} close={() => setModal(null)}>
          <Form
            fields={modal.fields}
            save={async (values) => {
              await modal.save(values)
              setModal(null)
            }}
          />
        </Modal>
      )}
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </>
  )
}
