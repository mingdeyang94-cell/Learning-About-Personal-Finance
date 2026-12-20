import { MARKET_ASSETS, type Quote } from '@contracts/market'

type MarketResponse = { quotes: Quote[]; source: string; fetchedAt: string }
const STATIC_DEPLOY = import.meta.env.VITE_STATIC_DEPLOY === 'true'

function parseQuoteTime(raw: string) {
  if (!/^\d{14}$/.test(raw)) return ''
  return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}T${raw.slice(8, 10)}:${raw.slice(10, 12)}:${raw.slice(12, 14)}+08:00`
}

function parseFields(symbol: string, raw: string): Quote | null {
  const fields = raw.split('~')
  const price = Number(fields[3])
  const previousClose = Number(fields[4])
  if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(previousClose)) return null
  return {
    symbol,
    price,
    previousClose,
    change: Number(fields[31]) || 0,
    changePercent: Number(fields[32]) || 0,
    quoteTime: parseQuoteTime(fields[30] || ''),
  }
}

function loadBrowserQuotes(): Promise<MarketResponse> {
  return new Promise((resolve, reject) => {
    const symbols = MARKET_ASSETS.map(asset => asset.symbol)
    const script = document.createElement('script')
    script.async = true
    script.charset = 'gbk'
    script.src = `https://qt.gtimg.cn/q=${symbols.join(',')}&_ts=${Date.now()}`
    let settled = false
    const cleanup = () => { window.clearTimeout(timer); script.remove() }
    const fail = () => {
      if (settled) return
      settled = true
      cleanup()
      reject(new Error('公开行情连接失败，请检查网络后重试'))
    }
    const timer = window.setTimeout(fail, 12000)
    script.onerror = fail
    script.onload = () => {
      if (settled) return
      const values = window as unknown as Record<string, string | undefined>
      const quotes = symbols.map(symbol => {
        const raw = values[`v_${symbol}`]
        return raw ? parseFields(symbol, raw) : null
      }).filter((quote): quote is Quote => !!quote)
      if (quotes.length !== symbols.length) { fail(); return }
      settled = true
      cleanup()
      resolve({ quotes, source: '腾讯证券公开行情 · 浏览器直连', fetchedAt: new Date().toISOString() })
    }
    document.head.appendChild(script)
  })
}

export async function getMarketQuotes(): Promise<MarketResponse> {
  if (!STATIC_DEPLOY) {
    try {
      const response = await fetch('/api/market/quotes', { cache: 'no-store' })
      const data = await response.json()
      if (response.ok) return data
    } catch {
      // 公共部署或接口暂时不可用时，继续使用浏览器公开行情。
    }
  }
  return loadBrowserQuotes()
}
