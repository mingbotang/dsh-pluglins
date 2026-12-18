/** 34 只重点宽基 ETF 与跟踪指数；代码与指数后缀以 T0 核验为准。 */
export const POOL = [
  { code: '510050', name: '上证50ETF华夏', indexName: '上证50', indexSecid: '1.000016' },
  { code: '510100', name: '上证50ETF易方达', indexName: '上证50', indexSecid: '1.000016' },
  { code: '588080', name: '科创50ETF易方达', indexName: '科创50', indexSecid: '1.000688' },
  { code: '588050', name: '科创50ETF工银', indexName: '科创50', indexSecid: '1.000688' },
  { code: '588000', name: '科创50ETF华夏', indexName: '科创50', indexSecid: '1.000688' },
  { code: '159915', name: '创业板ETF易方达', indexName: '创业板指', indexSecid: '0.399006' },
  { code: '159952', name: '创业板ETF广发', indexName: '创业板指', indexSecid: '0.399006' },
  { code: '159977', name: '创业板ETF天弘', indexName: '创业板指', indexSecid: '0.399006' },
  { code: '510300', name: '沪深300ETF华泰柏瑞', indexName: '沪深300', indexSecid: '1.000300' },
  { code: '510310', name: '沪深300ETF易方达', indexName: '沪深300', indexSecid: '1.000300' },
  { code: '510330', name: '沪深300ETF华夏', indexName: '沪深300', indexSecid: '1.000300' },
  { code: '159919', name: '沪深300ETF嘉实', indexName: '沪深300', indexSecid: '1.000300' },
  { code: '515330', name: '沪深300ETF天弘', indexName: '沪深300', indexSecid: '1.000300' },
  { code: '510500', name: '中证500ETF南方', indexName: '中证500', indexSecid: '1.000905' },
  { code: '159922', name: '中证500ETF嘉实', indexName: '中证500', indexSecid: '1.000905' },
  { code: '512500', name: '中证500ETF华夏', indexName: '中证500', indexSecid: '1.000905' },
  { code: '159338', name: '中证A500ETF国泰', indexName: '中证A500', indexSecid: '1.000510' },
  { code: '159351', name: 'A500ETF嘉实', indexName: '中证A500', indexSecid: '1.000510' },
  { code: '159352', name: 'A500ETF南方', indexName: '中证A500', indexSecid: '1.000510' },
  { code: '159361', name: 'A500ETF易方达', indexName: '中证A500', indexSecid: '1.000510' },
  { code: '512050', name: 'A500ETF华夏', indexName: '中证A500', indexSecid: '1.000510' },
  { code: '563220', name: 'A500ETF富国', indexName: '中证A500', indexSecid: '1.000510' },
  { code: '563360', name: 'A500ETF华泰柏瑞', indexName: '中证A500', indexSecid: '1.000510' },
  { code: '563800', name: 'A500ETF广发', indexName: '中证A500', indexSecid: '1.000510' },
  { code: '159633', name: '中证1000ETF易方达', indexName: '中证1000', indexSecid: '1.000852' },
  { code: '512100', name: '中证1000ETF南方', indexName: '中证1000', indexSecid: '1.000852' },
  { code: '159629', name: '中证1000ETF富国', indexName: '中证1000', indexSecid: '1.000852' },
  { code: '159845', name: '中证1000ETF华夏', indexName: '中证1000', indexSecid: '1.000852' },
  { code: '560010', name: '中证1000ETF广发', indexName: '中证1000', indexSecid: '1.000852' },
  { code: '510180', name: '上证180ETF华安', indexName: '上证180', indexSecid: '1.000010' },
  { code: '510230', name: '金融ETF国泰', indexName: '上证180金融', indexSecid: '1.000018' },
  { code: '159901', name: '深证100ETF易方达', indexName: '深证100', indexSecid: '0.399330' },
  { code: '515800', name: '中证800ETF汇添富', indexName: '中证800', indexSecid: '1.000906' },
  { code: '560050', name: 'MSCI中国A50ETF汇添富', indexName: 'MSCI中国A50', indexSecid: null },
]

export const POOL_BY_CODE = new Map(POOL.map(item => [item.code, item]))
export const POOL_CODES = POOL.map(item => item.code)

/** 市场量能使用：沪市全部股票、深市全部股票、北证50（京市代理）。 */
export const VOLUME_SYMBOLS = ['sh000001', 'sz399106', 'bj899050']

/** 允许额外拉取日线的指数代码（与池内 ETF 的跟踪指数对应）。 */
export const INDEX_SYMBOLS = {
  sh000001: { name: '上证指数' },
  sh000300: { name: '沪深300' },
  sz399006: { name: '创业板指' },
  sh000688: { name: '科创50' },
  sh000905: { name: '中证500' },
  sh000852: { name: '中证1000' },
  sh000510: { name: '中证A500' },
}

export function isAllowedCode(code) {
  return POOL_BY_CODE.has(code) || Object.prototype.hasOwnProperty.call(INDEX_SYMBOLS, code)
}

export function symbolOf(code) {
  if (/^(sh|sz|bj)/.test(code)) return code
  return (/^(51|56|58)/.test(code) ? 'sh' : 'sz') + code
}

export function secidOf(code) {
  if (/^(sh|sz|bj)/.test(code)) {
    if (code.startsWith('sh')) return `1.${code.slice(2)}`
    if (code.startsWith('sz')) return `0.${code.slice(2)}`
    return `0.${code.slice(2)}`
  }
  return (/^(51|56|58)/.test(code) ? '1.' : '0.') + code
}
