export type Book = { id: string; title: string; author: string; category: string; level: string; progress: number; format: string; size?: string; description: string; uploaded?: boolean }
export type StageBook = { title: string; author: string; focus: string }
export type StageVideo = { title: string; provider: string; focus: string; url: string }

const bili = (keyword: string) => `https://search.bilibili.com/all?keyword=${encodeURIComponent(keyword)}`

export const stages = [
  {
    period: '第 1—2 月', title: '财务启蒙', subtitle: '先看清自己的钱',
    goal: '建立正确的金钱观，看懂收入、支出、资产与负债。',
    topics: ['个人资产负债表', '现金流与记账', '复利与通胀', '风险与收益'],
    books: [
      { title: '小狗钱钱', author: '博多·舍费尔', focus: '建立储蓄与目标意识' },
      { title: '富爸爸穷爸爸', author: '罗伯特·清崎', focus: '辨析资产、负债与现金流' },
      { title: '要钱还是要生活', author: '维姬·罗宾、乔·多明格斯', focus: '理解消费选择与生命能量' },
    ],
    videos: [
      { title: '耶鲁大学《金融市场》公开课', provider: '体系公开课', focus: '先建立金融市场全景认知', url: bili('耶鲁大学 金融市场 公开课') },
      { title: '清华大学《金融学》公开课', provider: '大学金融学课程', focus: '补货币、利率与金融基础', url: bili('清华大学 金融学 公开课') },
    ],
    outcome: '完成一份个人财务体检，并建立可持续的记账习惯。',
    assessment: '建议通关：读完至少 2 本书、学完 2 组课程，能独立讲清资产、负债、现金流和复利。',
  },
  {
    period: '第 3—4 月', title: '预算与保障', subtitle: '搭建财务安全垫',
    goal: '学会预算管理、应急金规划、个人税务常识和基础保险保障逻辑。',
    topics: ['预算分配', '应急备用金', '个税与社保基础', '保障型保险', '常见消费陷阱'],
    books: [
      { title: '个人理财', author: '阿瑟·J·基翁', focus: '系统学习个人财务与税务规划' },
      { title: '保险学', author: '孙祁祥', focus: '理解保险原理与保障边界' },
      { title: '理财最重要的事', author: '卡尔·理查兹', focus: '把财务目标落实到行动' },
    ],
    videos: [
      { title: '个人理财规划系统课', provider: 'B站课程检索', focus: '跟做预算、应急金、税务事项与财务目标', url: bili('个人理财规划 公开课 预算 应急金 个税') },
      { title: '保险学基础公开课', provider: '大学课程检索', focus: '重点看风险管理与保险合同', url: bili('保险学 公开课 孙祁祥') },
    ],
    outcome: '形成家庭预算表、应急金计划、个人年度税务事项清单与保障需求清单。',
    assessment: '建议通关：独立完成月度预算和应急金测算，能说明不同险种的保障作用，并知道个人所得税及专项附加扣除的官方查询路径。',
  },
  {
    period: '第 5—7 月', title: '投资基础', subtitle: '理解工具，不追热点',
    goal: '理解存款、债券、基金、股票等工具的收益来源、风险与交易成本。',
    topics: ['利率与债券', '指数基金', '股票基础', '基金费用', '投资税费核验'],
    books: [
      { title: '指数基金投资指南', author: '银行螺丝钉', focus: '掌握指数与定投基础' },
      { title: '共同基金常识', author: '约翰·博格', focus: '理解费用、长期与指数化' },
      { title: '投资学', author: '兹维·博迪等', focus: '补齐证券与组合理论框架' },
    ],
    videos: [
      { title: '证券投资基金基础知识系统课', provider: '基金从业知识体系', focus: '按章节学习股票、债券与基金', url: bili('证券投资基金基础知识 系统课') },
      { title: '上海财经大学《货币金融学》', provider: '大学公开课', focus: '重点理解利率、债券与金融市场', url: bili('上海财经大学 货币金融学 戴国强') },
    ],
    outcome: '能独立说明常见投资工具的特点，并识别高风险营销话术。',
    assessment: '建议通关：画出各类产品的风险收益来源，完成一次ETF模拟买卖并记录交易理由，同时列出费用和税务核验项。',
  },
  {
    period: '第 8—10 月', title: '资产配置', subtitle: '建立适合自己的组合',
    goal: '根据目标、期限与风险承受力，理解分散和再平衡。',
    topics: ['风险测评', '目标与期限', '股债配置', '定期再平衡'],
    books: [
      { title: '漫步华尔街', author: '伯顿·马尔基尔', focus: '建立长期与指数化视角' },
      { title: '资产配置的艺术', author: '戴维·达斯特', focus: '学习资产类别与组合构建' },
      { title: '投资最重要的事', author: '霍华德·马克斯', focus: '理解周期、风险与逆向思考' },
    ],
    videos: [
      { title: '《证券投资学》公开课', provider: '大学投资学课程', focus: '学习组合理论与资产配置章节', url: bili('证券投资学 公开课 资产配置 投资组合') },
      { title: '行为金融学：资产配置行为', provider: '行为金融课程', focus: '认识分散不足与过度交易', url: bili('行为金融学 资产配置行为 公开课') },
    ],
    outcome: '写出个人投资政策说明书，而不是依赖临时情绪做决策。',
    assessment: '建议通关：在实验室搭建多资产模拟组合，写清配置比例、适用场景和再平衡规则。',
  },
  {
    period: '第 11—15 月', title: '财税与财会', subtitle: '看懂报表，也算清税费',
    goal: '掌握会计基础、三张财务报表和适用于个人理财的税务框架，能区分收入、利润、现金流与应纳税额。',
    topics: ['会计恒等式', '借贷与会计要素', '三大财务报表', '个人所得税', '投资相关税费'],
    books: [
      { title: '一本书读懂财报', author: '肖星', focus: '从经营逻辑理解三张财务报表' },
      { title: '基础会计', author: '陈国辉等', focus: '补会计要素、复式记账与报表基础' },
      { title: '税法', author: '中国注册会计师协会', focus: '建立个人所得税与主要税种框架' },
    ],
    videos: [
      { title: '清华大学《财务分析与决策》公开课', provider: '肖星 · 大学课程', focus: '理解资产负债表、利润表和现金流量表', url: bili('清华大学 肖星 财务分析与决策 公开课') },
      { title: '《基础会计》系统课', provider: '大学课程检索', focus: '学习会计要素、借贷记账与报表形成', url: bili('基础会计 公开课 会计要素 借贷记账') },
      { title: '个人所得税与税法基础', provider: '税务课程检索', focus: '学习综合所得、扣除项目与依法申报常识', url: bili('个人所得税 税法 公开课 综合所得 专项附加扣除') },
    ],
    outcome: '完成一家公司的三表勾稽分析和一份个人年度税务知识清单，建立最新官方规定的查询习惯。',
    assessment: '建议通关：能解释“利润不等于现金”，读懂三表关键项目，讲清综合所得与常见扣除概念。税率和优惠政策可能调整，实际处理以国家税务总局等官方最新规定为准。',
  },
  {
    period: '第 16—20 月', title: '研究与实践', subtitle: '把财税知识用于独立判断',
    goal: '将财报、税务和财会知识用于公司研究与估值，并用模拟方式验证。',
    topics: ['三表勾稽关系', '商业模式', '估值与税务影响', '投资复盘'],
    books: [
      { title: '聪明的投资者', author: '本杰明·格雷厄姆', focus: '理解安全边际与市场波动' },
      { title: '证券分析', author: '本杰明·格雷厄姆、戴维·多德', focus: '训练证券研究的基本框架' },
      { title: '财务报表分析', author: '张新民、钱爱民', focus: '从报表理解企业经营质量' },
    ],
    videos: [
      { title: '对外经贸大学《企业财务报表分析》', provider: '张新民、钱爱民', focus: '按完整课程体系学习三张报表', url: 'https://www.bilibili.com/list/ml3117519989?bvid=BV1QK4y1W7t3&oid=886263378' },
      { title: '公司金融公开课', provider: '大学课程检索', focus: '补充现金流、资本成本与估值', url: bili('公司金融 公开课 现金流 估值') },
    ],
    outcome: '完成一份包含三表分析、税务事项核验和估值假设的公司研究模板，以及至少四次投资决策复盘。',
    assessment: '建议通关：独立解释报表之间的勾稽关系，完成研究报告，并用模拟交易记录验证假设，而非只看最终盈亏。',
  },
  {
    period: '第 21—24 月', title: '体系与表达', subtitle: '形成方法论并清晰输出',
    goal: '沉淀个人投资框架，能把复杂知识讲得准确、通俗。',
    topics: ['投资原则清单', '行为金融学', '知识结构化', '短视频表达'],
    books: [
      { title: '穷查理宝典', author: '彼得·考夫曼 编', focus: '建立多元思维模型' },
      { title: '思考，快与慢', author: '丹尼尔·卡尼曼', focus: '识别判断中的认知偏差' },
      { title: '金字塔原理', author: '芭芭拉·明托', focus: '提升结构化表达能力' },
    ],
    videos: [
      { title: '行为金融学系统公开课', provider: '行为金融课程', focus: '系统复盘情绪与决策偏差', url: bili('行为金融学 系统 公开课') },
      { title: '金字塔原理与结构化表达', provider: 'B站课程检索', focus: '练习结论先行与清晰表达', url: bili('金字塔原理 结构化表达 课程') },
    ],
    outcome: '建立个人理财知识库，完成系列化科普内容作品。',
    assessment: '建议通关：形成个人原则清单，发布系列学习作品，并用事实核验和风险提示完成内容自查。',
  },
]

const objectiveGuides: Record<string, { outcome: string; bookIndex: number }[]> = {
  财务启蒙: [
    { outcome: '列出个人资产、负债与净资产，理解房子和车子要结合贷款与现金流判断。', bookIndex: 1 },
    { outcome: '分清收入、必要支出和可选支出，建立能够长期坚持的月度记录。', bookIndex: 2 },
    { outcome: '用简单数字解释复利、通胀与实际购买力，理解长期时间的作用。', bookIndex: 0 },
    { outcome: '认识收益来源和可能损失，不再只凭收益率高低做选择。', bookIndex: 0 },
  ],
  预算与保障: [
    { outcome: '完成一份可执行的月度预算，并为储蓄和目标支出预留空间。', bookIndex: 2 },
    { outcome: '按必要支出和收入稳定性计算应急金目标，安排安全、流动的存放方式。', bookIndex: 0 },
    { outcome: '建立个税、社保和专项附加扣除的基本框架，知道如何查询官方规定。', bookIndex: 0 },
    { outcome: '先识别需要转移的风险，再理解保障型保险的作用与合同边界。', bookIndex: 1 },
    { outcome: '识别冲动消费、分期成本和收益营销话术，形成消费前的检查习惯。', bookIndex: 2 },
  ],
  投资基础: [
    { outcome: '解释利率变化如何影响债券价格，理解票息、期限和信用风险。', bookIndex: 2 },
    { outcome: '说清指数、跟踪误差和定投逻辑，能读懂一只指数基金的基本资料。', bookIndex: 0 },
    { outcome: '理解股票代表的权益、收益来源和波动风险，建立基础研究视角。', bookIndex: 2 },
    { outcome: '找齐申购、管理、托管和交易等费用，理解成本对长期结果的影响。', bookIndex: 1 },
    { outcome: '列出常见投资活动的税费核验项，实际处理时查询最新官方规则。', bookIndex: 2 },
  ],
  资产配置: [
    { outcome: '结合资金用途、期限和损失承受力，写出自己的风险边界。', bookIndex: 2 },
    { outcome: '把短期、中期和长期目标分开，避免用短期资金承担过高波动。', bookIndex: 1 },
    { outcome: '理解股票、债券和现金类资产的不同作用，设计基础配置比例。', bookIndex: 1 },
    { outcome: '预先写明再平衡触发条件和执行规则，减少情绪化追涨杀跌。', bookIndex: 1 },
  ],
  财税与财会: [
    { outcome: '用会计恒等式解释资产、负债和所有者权益的关系，并联系个人财务。', bookIndex: 1 },
    { outcome: '理解会计要素与复式记账的基本逻辑，能追踪一笔交易的双重影响。', bookIndex: 1 },
    { outcome: '读懂资产负债表、利润表和现金流量表的核心项目及相互区别。', bookIndex: 0 },
    { outcome: '建立综合所得、扣除项目和依法申报的知识框架，知道官方查询路径。', bookIndex: 2 },
    { outcome: '识别常见投资活动的税务核验事项，不把历史税率当成永久规则。', bookIndex: 2 },
  ],
  研究与实践: [
    { outcome: '核对三表之间的勾稽关系，解释为什么利润、净资产和现金变化不同。', bookIndex: 2 },
    { outcome: '从客户、收入、成本和竞争优势理解一家企业如何持续经营。', bookIndex: 1 },
    { outcome: '写出估值假设及其税务影响，区分事实、推断和不确定性。', bookIndex: 1 },
    { outcome: '记录投资理由、风险边界和结果，用复盘改进过程而非只评价盈亏。', bookIndex: 0 },
  ],
  体系与表达: [
    { outcome: '形成个人投资原则清单，写清适用范围、禁止事项和检查流程。', bookIndex: 0 },
    { outcome: '识别过度自信、损失厌恶和从众等偏差，为决策设置纠偏动作。', bookIndex: 1 },
    { outcome: '用结论、分组和逻辑层次整理知识，形成可检索的个人知识库。', bookIndex: 2 },
    { outcome: '把复杂概念讲成准确、通俗的短视频内容，并完成事实与风险自查。', bookIndex: 2 },
  ],
}

export function getStageObjectives(stage: (typeof stages)[number]) {
  return stage.topics.map((title, index) => {
    const guide = objectiveGuides[stage.title]?.[index] ?? { outcome: `掌握${title}的核心概念，并完成一次个人实践。`, bookIndex: index % stage.books.length }
    return {
      id: `${stage.title}-${index + 1}`,
      title,
      outcome: guide.outcome,
      book: stage.books[guide.bookIndex],
      video: {
        title: `${title} · 专题视频课`,
        provider: 'B站定向检索',
        focus: guide.outcome,
        url: bili(`${stage.title} ${title} 公开课 系统课`),
      },
    }
  })
}

export const initialBooks: Book[] = stages.flatMap((stage, stageIndex) => stage.books.map((book, bookIndex) => ({
  id: `stage-${stageIndex + 1}-book-${bookIndex + 1}`,
  title: book.title,
  author: book.author,
  category: stage.title,
  level: stageIndex < 2 ? '入门' : stageIndex < 4 ? '进阶' : '拓展',
  progress: stageIndex === 0 && bookIndex === 0 ? 68 : stageIndex === 2 && bookIndex === 0 ? 24 : 0,
  format: bookIndex % 2 === 0 ? 'EPUB' : 'PDF',
  description: `${book.focus}。本书属于“${stage.title}”阶段推荐书单，建议配合视频课程和实践任务学习。`,
})))
