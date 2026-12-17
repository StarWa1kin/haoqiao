import { useState } from 'react'
import { Gift, History, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { date } from '../../shared/ui'

export default function Lottery({ info, ctx, reload }) {
  const [enabled, toggle] = useState(info.lottery.enabled)
  const [previewEnabled, setPreviewEnabled] = useState(info.lottery.previewEnabled ?? true)
  const [rows, setRows] = useState(() => info.lottery.prizes.map(p => ({
    name: p.name, percent: String(p.points / 100),
  })))
  const [busy, setBusy] = useState(false)
  const prizes = rows.map(p => ({ name: p.name, points: Math.round(Number(p.percent) * 100) }))
  const remaining = 10000 - prizes.reduce((total, p) => total + p.points, 0)
  const history = info.applications.filter(a => a.draw).sort((a,b) => b.draw.time - a.draw.time)
  const emails = new Map<string,string>(info.users.map(u => [u.id, u.email]))
  function update(index, change) {
    setRows(rows.map((row, i) => i === index ? { ...row, ...change } : row))
  }
  return <div className="stack lottery-admin">
    <form className="panel" onSubmit={event => {
      event.preventDefault()
      setBusy(true)
      ctx.run(async () => {
        try {
          await ctx.action('admin/lottery', { enabled, previewEnabled, prizes }, '盲盒设置已保存')
        } finally { setBusy(false) }
      })
    }}>
      <div className="section-head">
        <h2 className="row"><Gift size={21}/>盲盒奖池</h2>
        <label className="row lottery-toggle">开启抽奖
          <input type="checkbox" role="switch" checked={enabled} onChange={e => toggle(e.target.checked)} />
        </label>
      </div>
      <p className="muted">每条审核通过的收录申请可抽奖一次，历史申请也计入。暂停抽奖期间保留机会。</p>
      <div className="lottery-preview-setting">
        <label className="row lottery-toggle">体验盲盒动画
          <input type="checkbox" role="switch" checked={previewEnabled}
            onChange={e => setPreviewEnabled(e.target.checked)} />
        </label>
        <small className="muted">允许访客和暂时无法抽奖的用户预览开盒动画。关闭后，正常抽奖仍有动画。</small>
      </div>
      <div className="lottery-settings">
        <div>
          <div className="prize-grid prize-head" aria-hidden="true">
            <span>奖品名称</span><span>中奖概率</span>
          </div>
          {rows.map((row,i) => <div className="prize-grid" key={i}>
            <input required maxLength={60} aria-label={`奖品名称 ${i+1}`} placeholder="填写奖品名称" value={row.name}
              onChange={e => update(i,{name:e.target.value})}/>
            <div className="prize-rate">
              <input type="number" aria-label={`中奖概率 (%) ${i+1}`} required min="0.01" max="100" step="0.01"
                value={row.percent} onChange={e => update(i,{percent:e.target.value})}/>
              <span aria-hidden="true">%</span>
            </div>
            <button className="prize-remove" aria-label={'移除奖品 '+(i+1)} type="button"
              onClick={() => setRows(rows.filter((_,j) => i !== j))}><Trash2 size={17}/></button>
          </div>)}
          <button type="button" className="btn prize-add" disabled={rows.length >= 30}
            onClick={() => setRows([...rows,{name:'',percent:''}])}><Plus/>添加奖品</button>
        </div>
        <aside className="lottery-summary">
          <div role="status">
            <div className="lottery-ring" data-invalid={remaining < 0}
              style={{backgroundImage:`conic-gradient(currentColor ${Math.max(0,10000-remaining)/100}%, var(--line) 0)`}}>
              <div><strong>{(10000-remaining)/100}%</strong>总中奖率</div>
            </div>
            {remaining < 0 ? <p className="error">概率合计超过 100%</p>
              : <p>未中奖概率 <strong>{remaining/100}%</strong></p>}
          </div>
          <button className="primary" disabled={busy || remaining < 0 || (enabled && !rows.length)}>
            {busy ? '保存中…' : '保存设置'}
          </button>
        </aside>
      </div>
    </form>
    <section className="panel">
      <div className="section-head">
        <h2 className="row"><History size={21}/>抽奖记录</h2>
        <button className="btn" onClick={() => ctx.run(reload)}><RefreshCw/>刷新记录</button>
      </div>
      {!history.length ? <div className="lottery-empty muted"><History size={30}/>暂无抽奖记录</div>
        : <p className="muted">请根据中奖记录联系用户发奖。</p>}
      {history.map(a => <div className="list-row" key={a.id} style={{overflowWrap:'anywhere'}}>
        <div>{emails.get(a.submitter) || a.submitter}<small className="block muted">{a.name} · {date(a.draw.time)}</small></div>
        <strong>{a.draw.prize ?? '未中奖'}</strong>
      </div>)}
    </section>
  </div>
}
