import { useEffect, useState } from 'react'
import { Crown, Trophy } from 'lucide-react'
import { api } from './ui'
import { contributionLevel, frameNames } from '../shared/listing.mjs'
import './contributions.css'

type Score = { rank: number, count: number }
type Board = {
  levels: number[]
  mine: Score | null
  myOverride: number | null
  rows: (Score & { name: string, self: boolean, level: number })[]
}

function withDemoUsers(board: Board): Board {
  const samples: [string, number][] = [
    ['林间拾光', 218], ['南山客', 156], ['橘子汽水', 98], ['木棉', 76],
    ['云上书房', 51], ['小岛电台', 39], ['白昼', 32], ['阿澈', 24],
    ['夏日微风', 16], ['蓝鲸', 16], ['星野', 12], ['拾柒', 6],
  ]
  const sorted = board.rows.concat(samples.map(([name, count]) => ({
    name, count, rank: 0, self: false, level: contributionLevel(count, board.levels),
  }))).sort((a, b) => b.count - a.count)
  let rank = 0
  const rows = sorted.slice(0, 50).map((row, i) => {
    if (row.count !== sorted[i - 1]?.count) rank = i + 1
    return { ...row, rank }
  })
  const mine = board.mine
  return { ...board, rows, mine: mine && {
    count: mine.count, rank: mine.rank + samples.filter(([, count]) => count > mine.count).length,
  } }
}

export default function Contributions({ user, login }) {
  const [board, setBoard] = useState<Board>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (failed) return
    let active = true
    api('contributions').then(result => {
      const demo = process.env.NODE_ENV === 'development' &&
        process.env.NEXT_PUBLIC_DEMO_CONTRIBUTIONS === '1' &&
        new URLSearchParams(location.search).get('demo') !== '0'
      if (active) setBoard(demo ? withDemoUsers(result) : result)
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [failed])

  if (failed) return <div className="empty">贡献榜加载失败
    <button className="btn secondary" onClick={() => setFailed(false)}>重试</button>
  </div>
  if (!board) return <div className="empty" role="status">正在加载贡献榜…</div>
  const { rows, levels, mine } = board
  const remaining = rows.filter(row => row.rank > 3)
  const count = mine?.count ?? 0
  const level = board.myOverride ?? contributionLevel(count, levels)
  const next = levels[level]
  return (
    <div className="contributions">
      <aside className="panel">
        <h2>我的贡献</h2>
        {user ? <div className="contribution-summary">
          <strong>{count} 个 · {mine ? `第 ${mine.rank} 名` : '暂未上榜'}</strong>
          {board.myOverride != null ? <span>当前等级 Lv.{level} · 管理员指定</span> : <>
          <progress aria-label="收录进度" value={count} max={next ?? count} />
          <span>{next ? `再收录 ${next - count} 个网站即可升至 Lv.${level + 1}` : '已解锁最高等级边框'}</span>
          </>}
        </div> : <button className="btn secondary" onClick={login}>登录查看我的排名</button>}
        <h3>头像边框</h3>
        <div className="frame-options">
        {levels.map((min, i) => (
          <div className="frame-preview" key={i}>
            <span className="avatar" data-frame={i + 1} aria-hidden>{Array.from(String(user?.name || 'S'))[0]}</span>
            <strong>Lv.{i + 1} <span>{frameNames[i]}</span></strong>
            <span>{min} 个{level === i + 1 && ' · 当前'}</span>
          </div>
        ))}
        </div>
      </aside>
      <section className="panel">
        <h2>累计贡献 <small>前 50 名 · 同数并列</small></h2>
        {!rows.length ? <div className="empty"><Trophy size={34} />还没有人上榜，首个网站通过审核即可上榜。</div> : <>
          <div className="contribution-podium" role="group" aria-label="贡献榜前三名">
            {[1, 2, 3].map(rank => {
              const winners = rows.filter(row => row.rank === rank)
              if (!winners.length) return null
              return (
                <div className="podium-place" data-rank={rank} key={rank}>
                  {rank === 1 && <Crown size={26} aria-hidden />}
                  <ul aria-label={`第 ${rank} 名`}>
                    {winners.map(({ name, level, self }, index) => (
                      <li key={index}>
                        <span className="avatar" data-frame={level} aria-hidden>{Array.from(name)[0]}</span>
                        <strong title={name}>{name}</strong>
                        <small>Lv.{level}{self && '（我）'}</small>
                      </li>
                    ))}
                  </ul>
                  <b>{winners[0].count} 个</b>
                  <div className="podium-step">{rank}</div>
                </div>
              )
            })}
          </div>
          {remaining.length > 0 &&
          <ol className="contribution-list">
            {remaining.map(({ rank, name, count, self, level: tier }, index) => {
              return (
                <li key={index} data-self={self}>
                  <strong data-rank={rank}>{rank}</strong>
                  <span className="avatar" data-frame={tier} aria-hidden>{Array.from(name)[0]}</span>
                  <strong title={name}>{name}{self && '（我）'}</strong>
                  <small>Lv.{tier}</small>
                  <b>{count} 个</b>
                </li>
              )
            })}
          </ol>}
        </>}
      </section>
    </div>
  )
}
