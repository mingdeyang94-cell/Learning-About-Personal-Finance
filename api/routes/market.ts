import { Hono } from 'hono'
import { MARKET_ASSETS, type Quote } from '@contracts/market'

export const marketRoutes = new Hono()

function parseQuoteTime(raw: string) {
  if (!/^\d{14}$/.test(raw)) return ''
  return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}T${raw.slice(8, 10)}:${raw.slice(10, 12)}:${raw.slice(12, 14)}+08:00`
}

marketRoutes.get('/quotes', async (c) => {
  try {
    const symbols = MARKET_ASSETS.map(asset => asset.symbol).join(',')
    const response = await fetch(`https://qt.gtimg.cn/q=${symbols}`, {
      headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://finance.qq.com/' },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) throw new Error(`Quote provider returned ${response.status}`)
    const text = new TextDecoder('gbk').decode(await response.arrayBuffer())
    const quotes: Quote[] = []

    for (const asset of MARKET_ASSETS) {
      const match = text.match(new RegExp(`v_${asset.symbol}="([^"]*)"`))
      if (!match) continue
      const fields = match[1].split('~')
      const price = Number(fields[3])
      const previousClose = Number(fields[4])
      if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(previousClose)) continue
      quotes.push({
        symbol: asset.symbol,
        price,
        previousClose,
        change: Number(fields[31]) || 0,
        changePercent: Number(fields[32]) || 0,
        quoteTime: parseQuoteTime(fields[30] || ''),
      })
    }

    if (quotes.length !== MARKET_ASSETS.length) throw new Error('Incomplete quote response')
    c.header('Cache-Control', 'no-store, max-age=0')
    return c.json({ quotes, source: '腾讯证券行情', fetchedAt: new Date().toISOString() })
  } catch {
    return c.json({ error: '行情暂时不可用，请稍后重试' }, 502)
  }
})
