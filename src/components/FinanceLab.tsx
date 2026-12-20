import { useCallback, useEffect, useMemo, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import {
  ArrowDownLeft, ArrowUpRight, CheckCircle2, FlaskConical, History,
  RefreshCw, RotateCcw, ShieldAlert, TrendingUp, Wallet, X,
} from 'lucide-react'
import { MARKET_ASSETS, type Quote } from '@contracts/market'
import { getMarketQuotes } from '../lib/market-client'

type Holding = { quantity: number; cost: number }
type Trade = { id: string; side: 'buy' | 'sell'; symbol: string; name: string; quantity: number; price: number; time: string }
type Account = { cash: number; holdings: Record<string, Holding>; trades: Trade[] }

const INITIAL_ACCOUNT: Account = { cash: 100000, holdings: {}, trades: [] }
const money = (value: number) => new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY', maximumFractionDigits: 2 }).format(value)
const price = (value: number) => value.toFixed(value < 10 ? 3 : 2)

export default function FinanceLab({ onNotify }: { onNotify: (message: string) => void }) {
  const [quotes, setQuotes] = useState<Record<string, Quote>>({})
  const [source, setSource] = useState('腾讯证券行情')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [selectedSymbol, setSelectedSymbol] = useState(MARKET_ASSETS[2].symbol)
  const [side, setSide] = useState<'buy' | 'sell'>('buy')
  const [quantity, setQuantity] = useState('100')
  const [resetOpen, setResetOpen] = useState(false)
  const [account, setAccount] = useState<Account>(() => {
    try { const saved = localStorage.getItem('licai-lab-account'); return saved ? JSON.parse(saved) : INITIAL_ACCOUNT } catch { return INITIAL_ACCOUNT }
  })

  useEffect(() => { localStorage.setItem('licai-lab-account', JSON.stringify(account)) }, [account])

  const refreshQuotes = useCallback(async (initial = false) => {
    if (initial) setLoading(true); else setRefreshing(true)
    try {
      const data = await getMarketQuotes()
      const next: Record<string, Quote> = {}
      data.quotes.forEach((quote: Quote) => { next[quote.symbol] = quote })
      setQuotes(next); setSource(data.source); setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : '行情暂时不可用')
    } finally { setLoading(false); setRefreshing(false) }
  }, [])

  useEffect(() => {
    refreshQuotes(true)
    const timer = window.setInterval(() => refreshQuotes(), 30000)
    return () => window.clearInterval(timer)
  }, [refreshQuotes])

  const selectedAsset = MARKET_ASSETS.find(asset => asset.symbol === selectedSymbol) ?? MARKET_ASSETS[0]
  const selectedQuote = quotes[selectedSymbol]
  const numericQuantity = Number(quantity)
  const amount = selectedQuote && Number.isFinite(numericQuantity) && numericQuantity > 0 ? selectedQuote.price * numericQuantity : 0
  const positionValue = useMemo(() => Object.entries(account.holdings).reduce((total, [symbol, holding]) => total + holding.quantity * (quotes[symbol]?.price ?? holding.cost), 0), [account.holdings, quotes])
  const totalAssets = account.cash + positionValue
  const totalPnl = totalAssets - 100000
  const latestQuoteTime = Object.values(quotes).map(q => q.quoteTime).filter(Boolean).sort().at(-1)

  function placeTrade() {
    const quote = quotes[selectedSymbol]
    const count = Number(quantity)
    if (!quote) { onNotify('行情尚未就绪，暂时不能交易'); return }
    if (!Number.isInteger(count) || count <= 0 || count % 100 !== 0) { onNotify('数量需为 100 的正整数倍'); return }
    const tradeAmount = quote.price * count
    const current = account.holdings[selectedSymbol] ?? { quantity: 0, cost: 0 }
    if (side === 'buy' && tradeAmount > account.cash) { onNotify('可用模拟资金不足'); return }
    if (side === 'sell' && count > current.quantity) { onNotify('可卖持仓不足'); return }

    const holdings = { ...account.holdings }
    if (side === 'buy') {
      holdings[selectedSymbol] = { quantity: current.quantity + count, cost: (current.quantity * current.cost + tradeAmount) / (current.quantity + count) }
    } else if (current.quantity === count) delete holdings[selectedSymbol]
    else holdings[selectedSymbol] = { ...current, quantity: current.quantity - count }

    const trade: Trade = { id: `${Date.now()}`, side, symbol: selectedSymbol, name: selectedAsset.name, quantity: count, price: quote.price, time: new Date().toISOString() }
    setAccount({ cash: account.cash + (side === 'buy' ? -tradeAmount : tradeAmount), holdings, trades: [trade, ...account.trades].slice(0, 50) })
    onNotify(`${side === 'buy' ? '买入' : '卖出'}成交：${selectedAsset.name} ${count} 份`)
  }

  return <>
    <section className="page-heading"><div><p className="eyebrow">INVESTMENT LAB</p><h1>用模拟资金，验证你的判断。</h1><p>股票、场内ETF基金与黄金ETF，使用真实行情进行模拟交易，不涉及真实资金。</p></div><span className="prototype-label"><FlaskConical size={17} /> 虚拟资金 · 真实行情</span></section>

    <div className="market-status"><div><span className={`live-dot ${error ? 'has-error' : ''}`} /><strong>{loading ? '正在连接行情' : error ? '行情连接异常' : '实时行情已连接'}</strong><span>{loading ? '正在获取最新报价' : `${source} · 每 30 秒刷新`}</span></div><div>{latestQuoteTime && <span>行情时间：{new Date(latestQuoteTime).toLocaleString('zh-CN', { hour12: false })}</span>}<button className="icon-button" aria-label="刷新行情" title="刷新行情" onClick={() => refreshQuotes()} disabled={refreshing}><RefreshCw size={17} className={refreshing ? 'is-spinning' : ''} /></button></div></div>

    <section className="account-strip"><div><span>模拟总资产</span><strong>{money(totalAssets)}</strong></div><div><span>可用资金</span><strong>{money(account.cash)}</strong></div><div><span>持仓市值</span><strong>{money(positionValue)}</strong></div><div><span>累计盈亏</span><strong className={totalPnl > 0 ? 'up' : totalPnl < 0 ? 'down' : ''}>{totalPnl > 0 ? '+' : ''}{money(totalPnl)}</strong></div><button className="reset-account" onClick={() => setResetOpen(true)}><RotateCcw size={15} /> 重置账户</button></section>

    {error && <div className="market-error" role="alert"><ShieldAlert size={20} /><div><strong>暂时无法取得最新行情</strong><p>{error}。已暂停新交易，现有持仓不会被清除。</p></div><button className="secondary-button" onClick={() => refreshQuotes(true)}>重新连接</button></div>}

    <div className="lab-layout">
      <section className="market-panel"><div className="panel-heading"><div><p className="eyebrow">WATCHLIST</p><h2>选择实验标的</h2></div><span className="market-source">公开行情可能延迟，以交易所为准</span></div>{loading ? <div className="quote-loading"><RefreshCw size={24} className="is-spinning" /><p>正在连接实时行情…</p></div> : <div className="asset-list">{MARKET_ASSETS.map(asset => { const quote = quotes[asset.symbol]; return <button key={asset.symbol} className={selectedSymbol === asset.symbol ? 'active' : ''} onClick={() => setSelectedSymbol(asset.symbol)}><div className="asset-name"><span>{asset.kind} · {asset.code}</span><strong>{asset.name}</strong><small>{asset.description}</small></div><div className="asset-price">{quote ? <><strong>{price(quote.price)}</strong><span className={quote.changePercent >= 0 ? 'up' : 'down'}>{quote.changePercent >= 0 ? '+' : ''}{quote.changePercent.toFixed(2)}%</span></> : <span>暂无报价</span>}</div></button>})}</div>}</section>

      <section className="trade-ticket"><div className="panel-heading"><div><p className="eyebrow">PAPER TRADING</p><h2>模拟下单</h2></div></div><div className="selected-instrument"><span>{selectedAsset.kind} · {selectedAsset.market}</span><h3>{selectedAsset.name}</h3><p>{selectedQuote ? <>参考价 <strong>{price(selectedQuote.price)}</strong> 元</> : '等待行情'}</p></div><div className="trade-side"><button className={side === 'buy' ? 'active' : ''} onClick={() => setSide('buy')}><ArrowDownLeft size={17} /> 买入</button><button className={side === 'sell' ? 'active sell' : ''} onClick={() => setSide('sell')}><ArrowUpRight size={17} /> 卖出</button></div><label className="field"><span>交易数量（100 的整数倍）</span><input type="number" min="100" step="100" value={quantity} onChange={e => setQuantity(e.target.value)} /></label><div className="quantity-presets">{[100, 500, 1000].map(value => <button key={value} onClick={() => setQuantity(String(value))}>{value} 份</button>)}{side === 'sell' && <button onClick={() => setQuantity(String(account.holdings[selectedSymbol]?.quantity ?? 0))}>全部卖出</button>}</div><dl className="order-summary"><div><dt>预计成交额</dt><dd>{money(amount)}</dd></div><div><dt>{side === 'buy' ? '可用资金' : '当前持仓'}</dt><dd>{side === 'buy' ? money(account.cash) : `${account.holdings[selectedSymbol]?.quantity ?? 0} 份`}</dd></div></dl><button className="primary-button place-order" disabled={!selectedQuote || !!error || amount <= 0} onClick={placeTrade}>{side === 'buy' ? '确认模拟买入' : '确认模拟卖出'}</button><p className="trade-disclaimer">按当前参考价立即成交，数量按股/份简化处理；暂不计佣金、税费、滑点、涨跌停和T+1等实际规则。</p></section>
    </div>

    <div className="lab-lower">
      <section className="positions-panel"><div className="section-title"><div><p className="eyebrow">POSITIONS</p><h2>我的模拟持仓</h2></div><span>{Object.keys(account.holdings).length} 只标的</span></div>{Object.keys(account.holdings).length ? <div className="position-list">{Object.entries(account.holdings).map(([symbol, holding]) => { const asset = MARKET_ASSETS.find(item => item.symbol === symbol); const quote = quotes[symbol]; const currentPrice = quote?.price ?? holding.cost; const pnl = (currentPrice - holding.cost) * holding.quantity; return <div className="position-item" key={symbol}><div><strong>{asset?.name}</strong><span>{asset?.code}</span></div><div><span>持有</span><strong>{holding.quantity} 份</strong></div><div><span>成本 / 现价</span><strong>{price(holding.cost)} / {price(currentPrice)}</strong></div><div><span>持仓市值</span><strong>{money(holding.quantity * currentPrice)}</strong></div><div><span>浮动盈亏</span><strong className={pnl > 0 ? 'up' : pnl < 0 ? 'down' : ''}>{pnl > 0 ? '+' : ''}{money(pnl)}</strong></div></div>})}</div> : <div className="lab-empty"><Wallet size={28} /><p>还没有持仓。选择标的，完成第一笔模拟交易。</p></div>}</section>

      <aside className="lab-guide"><TrendingUp size={22} /><p className="eyebrow">LEARN BY DOING</p><h2>实验不是猜涨跌</h2><ol><li><span>01</span>下单前写下买入假设</li><li><span>02</span>区分股票、基金和黄金的风险来源</li><li><span>03</span>每周复盘决策，而不只看盈亏</li></ol><p>场外基金通常按每日净值确认，不提供盘中连续成交价；本实验室以可盘中交易的ETF作为基金示例。</p></aside>
    </div>

    <section className="trade-history"><div className="section-title"><div><p className="eyebrow">TRADE JOURNAL</p><h2>最近交易记录</h2></div><History size={20} /></div>{account.trades.length ? account.trades.slice(0, 8).map(trade => <div className="history-row" key={trade.id}><span className={trade.side === 'buy' ? 'up' : 'down'}>{trade.side === 'buy' ? '买入' : '卖出'}</span><strong>{trade.name}</strong><span>{trade.quantity} 份 × {price(trade.price)} 元</span><strong>{money(trade.quantity * trade.price)}</strong><time>{new Date(trade.time).toLocaleString('zh-CN', { hour12: false })}</time></div>) : <div className="lab-empty"><History size={26} /><p>成交后会自动生成交易日志，方便复盘。</p></div>}</section>

    <Dialog.Root open={resetOpen} onOpenChange={setResetOpen}><Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="dialog-content reset-dialog"><Dialog.Close className="dialog-close icon-button" aria-label="关闭重置"><X size={20} /></Dialog.Close><Dialog.Title>重置模拟账户？</Dialog.Title><Dialog.Description>可用资金将恢复为 100,000 元，所有模拟持仓和交易记录都会被清除。</Dialog.Description><div className="dialog-actions"><button className="secondary-button" onClick={() => setResetOpen(false)}>取消</button><button className="primary-button" onClick={() => { setAccount(INITIAL_ACCOUNT); setResetOpen(false); onNotify('模拟账户已重置') }}><CheckCircle2 size={17} /> 确认重置</button></div></Dialog.Content></Dialog.Portal></Dialog.Root>
  </>
}
