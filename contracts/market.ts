export type AssetKind = '股票' | '基金' | '黄金'
export type MarketAsset = {
  symbol: string
  code: string
  name: string
  kind: AssetKind
  market: string
  description: string
}

export type Quote = {
  symbol: string
  price: number
  previousClose: number
  change: number
  changePercent: number
  quoteTime: string
}

export const MARKET_ASSETS: MarketAsset[] = [
  { symbol: 'sh600519', code: '600519.SH', name: '贵州茅台', kind: '股票', market: '上交所', description: 'A股示例，用于练习个股交易与复盘。' },
  { symbol: 'sz000001', code: '000001.SZ', name: '平安银行', kind: '股票', market: '深交所', description: 'A股示例，用于观察不同公司的价格波动。' },
  { symbol: 'sh510300', code: '510300.SH', name: '沪深300ETF', kind: '基金', market: '上交所', description: '场内基金示例，跟踪沪深300指数。' },
  { symbol: 'sz159915', code: '159915.SZ', name: '创业板ETF', kind: '基金', market: '深交所', description: '场内基金示例，用于理解指数基金波动。' },
  { symbol: 'sh518880', code: '518880.SH', name: '黄金ETF', kind: '黄金', market: '上交所', description: '黄金资产示例，通过场内ETF进行模拟。' },
]
