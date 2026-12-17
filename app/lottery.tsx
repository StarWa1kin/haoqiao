import { useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { Gift, History, Pointer, RefreshCw, Sparkles, Ticket, Trophy, X } from 'lucide-react'
import { api, date } from '../shared/ui'
import './lottery.css'

function Present() {
  return <span className="parcel" aria-hidden="true">
    <span className="parcel-spin">
      <span className="parcel-base">
        <i className="parcel-inside"/>
        <i className="parcel-front"><b>?</b></i>
        <i className="parcel-right"/>
      </span>
      <span className="parcel-lid">
        <i className="parcel-front"/>
        <i className="parcel-right"/>
        <i className="parcel-top"/>
        <i className="parcel-bow"/>
      </span>
    </span>
  </span>
}

const pause = (ms:number) => new Promise(resolve => setTimeout(resolve, ms))

export default function Lottery({ data, tickets, login, submit, refresh, run, onDraw }) {
  const { enabled, prizes, version, previewEnabled = true } = data.lottery
  const [phase, setPhase] = useState('idle')
  const reduced = useReducedMotion()
  const available = data.user && enabled && tickets.length > 0
  const [result, reveal] = useState<{prize:string|null} | null>(null)
  const source = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const target = useRef<HTMLSpanElement>(null)
  const [ticket, select] = useState<string | null>(null)
  const busy = phase === 'opening' || phase === 'arriving'
  function dismiss() {
    dialog.current?.close()
    setPhase('idle')
  }
  async function present() {
    if (phase !== 'idle' || (!available && !previewEnabled)) return
    select(available ? tickets[tickets.length - 1].id : null)
    reveal(null)
    setPhase('arriving')
    const from = source.current.getBoundingClientRect()
    dialog.current.showModal()
    const node = target.current
    const to = node.getBoundingClientRect()
    if (!reduced) {
      const dx = from.x + from.width/2 - to.x - to.width/2
      const dy = from.y + from.height/2 - to.y - to.height/2
      const flight = node.animate([
        { transform: 'translate('+dx+'px,'+dy+'px) scale('+from.width/to.width+') rotate(-10deg)' },
        { transform: 'translateY(-10px) scale(1.06) rotate(4deg)', offset: .76 },
        { transform: 'none' },
      ], { duration: 460, easing: 'cubic-bezier(.2,.75,.28,1)' })
      await flight.finished.catch(() => {})
    }
    if (dialog.current?.open) setPhase('ready')
  }
  async function open() {
    if (phase !== 'ready') return
    setPhase('opening')
    try {
      const [draw] = await Promise.all([
        ticket ? api('draw', { id:ticket, version }) : null,
        reduced ? null : pause(650),
      ])
      if (ticket) onDraw(ticket, draw)
      reveal(draw)
      setPhase('revealed')
    } catch (error) {
      dismiss()
      await refresh()
      throw error
    }
  }
  const history = data.applications.filter(a => a.draw).sort((a,b) => b.draw.time - a.draw.time)
  const won = !ticket || !!result?.prize
  return <div className="stack">
    <section className="box-stage">
      <button ref={source} className="box-toy" type="button" disabled={!available && !previewEnabled}
        aria-label={available ? '拿起盲盒' : previewEnabled ? '预览开盒动画' : '盲盒'}
        style={{visibility:phase === 'idle' ? 'visible' : 'hidden'}} onClick={() => run(present)}>
        <Present/>
      </button>
      <div>
        <span className="box-count"><Ticket size={18}/>剩余 {tickets.length} 次</span>
        <h2>{enabled ? '拆开你的幸运盲盒' : '盲盒暂未开放'}</h2>
        <p>{!enabled ? '已有机会将保留，开放后即可使用。' : available ? '拿起盲盒，点击拆开时消耗 1 次机会。' : '提交优质站点，审核通过即可开盒。'}</p>
        <button className="box-action" disabled={data.user && tickets.length > 0 && !enabled}
          onClick={!data.user ? login : !tickets.length ? submit : () => run(present)}>
          <Gift size={20}/>{!data.user ? '登录查看机会' : !tickets.length ? '申请收录' : !enabled ? '暂未开放' : '立即开盒'}
        </button>
        {!available && previewEnabled && <button className="box-preview" onClick={() => run(present)}>预览开盒动画</button>}
      </div>
    </section>
    <dialog ref={dialog} className="unbox" data-phase={phase} aria-label="拆开盲盒"
      onCancel={event => { event.preventDefault(); if (phase !== 'opening') dismiss() }}>
      <button className="unbox-close" aria-label="关闭" disabled={phase === 'opening'} onClick={dismiss}><X/></button>
      <button className="unbox-trigger" aria-label="点击拆开" disabled={busy || phase === 'revealed'}
        onClick={() => run(open)}>
        <span ref={target} className="unbox-flight"><Present/></span>
        {phase !== 'revealed' && <span className="unbox-hint">
          {busy ? phase === 'opening' ? '正在拆开…' : '' : <><Pointer/> 点击拆开</>}
          <small>{ticket ? '拆开将使用 1 次机会' : '动画预览 · 不消耗机会'}</small>
        </span>}
      </button>
      {phase === 'revealed' && <>
        {won && <div className="unbox-burst" aria-hidden="true">{Array.from({length:30},(_,i) =>
          <i key={i} style={{transform:'rotate('+i*12+'deg)'}}><b style={{background:['#ffd55f','#ff79ac','#75ffeb','#fff'][i%4],
            animationDelay:80+i%4*32+'ms'}}/></i>)}</div>}
        <div className="unbox-result" role="status">
          <Sparkles size={30}/>
          <span>{!ticket ? '动画预览' : won ? '恭喜获得' : '谢谢参与'}</span>
          <strong>{!ticket ? '盲盒已拆开' : result.prize || '这次未中奖'}</strong>
          {ticket && won && <small>请留意注册邮箱，工作人员将联系你发奖。</small>}
        </div>
        <button className="unbox-done" onClick={dismiss}>完成</button>
      </>}
    </dialog>
    <div className="box-details">
      <section className="panel box-pool">
        <div className="box-heading">
          <h2><Trophy size={21}/>本期奖池</h2>
          <button className="btn" disabled={busy} onClick={() => run(refresh)}
            aria-label="刷新奖池与次数" title="刷新奖池与次数"><RefreshCw/>刷新</button>
        </div>
        {enabled ? <div className="box-prizes">
          {prizes.map(p => <div className="box-prize" key={p.name}>
            <Gift size={20}/><strong>{p.name}</strong>
          </div>)}
        </div> : <p className="box-empty">开放后可查看本期奖品。</p>}
      </section>
      {data.user && <section className="panel box-history">
        <div className="box-heading">
          <h2><History size={21}/>我的开盒记录</h2>
          <small>共 {history.length} 次</small>
        </div>
        {!history.length && <p className="box-empty">还没有开盒记录</p>}
        {history.map(a => <div className="box-record" key={a.id}>
          <div>{a.name}<small>{date(a.draw.time)}</small></div>
          {a.draw.prize ? <strong><Gift size={16}/>{a.draw.prize}</strong> : <span>未中奖</span>}
        </div>)}
      </section>}
    </div>
  </div>
}
