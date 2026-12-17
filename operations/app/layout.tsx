import '../../shared/base.css'
import '../../shared/banner.css'
import './style.css'
import '../../shared/controls.css'
import type { ReactNode } from 'react'

export const metadata = {
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  )
}
