import '../shared/base.css'
import '../shared/banner.css'
import './style.css'
import './components.css'
import './movement.css'
import '../shared/controls.css'
import type { ReactNode } from 'react'
import InteractionFeedback from './interaction-feedback'
export const metadata = {
  description: '发现设计、开发与效率工具，整理你的关注清单，追踪网站状态。',
}
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body>
        <InteractionFeedback />
        {children}
      </body>
    </html>
  )
}
