/**
 * 多智能体协同系统 - 场景模板库
 * 
 * 使用方法：
 *   1. 复制下方需要的场景
 *   2. 修改参数为你的真实信息
 *   3. 保存为 scenario.json
 *   4. node multi-agent-pipeline.js < scenario.json
 */

// ============================================
// 场景模板1: 新零售（咖啡馆-已演示）
// ============================================
const scenario_coffee = {
  business: "精品咖啡馆CoffeeLab",
  campaign: "冰咖啡夏季推广",
  productInfo: {
    name: "限量冰拿铁",
    features: ["精选单品豆", "低温冷萃", "顺滑口感", "健康无糖"],
    price: "¥28-38",
    uniquePoint: "采用日本高山水，最大化咖啡香气"
  },
  targetAudience: {
    primary: ["白领(25-35岁)", "咖啡爱好者", "小资群体"],
    secondary: ["学生", "社交媒体活跃用户"],
    painPoints: ["工作压力大", "需要仪式感", "追求品质生活"],
    preferences: ["小红书", "抖音", "微博", "微信朋友圈"]
  },
  marketingGoal: {
    objective: "扩大新客获取，提升夏季销量",
    kpi: ["新客人数: 500+", "转化率: 8-12%", "复购率: 30%"],
    budget: "¥3000",
    timeline: "7天"
  }
};

// ============================================
// 场景模板2: 美妆护肤品（小红书导向）
// ============================================
const scenario_beauty = {
  business: "自然护肤品牌EcoGlow",
  campaign: "素颜霜秋冬新品上市",
  productInfo: {
    name: "植萃素颜霜SPF50",
    features: ["植物精油", "防晒修饰", "高保湿", "敏感肌友好"],
    price: "¥168-228",
    uniquePoint: "首个零化学防晒剂的护肤素颜霜"
  },
  targetAudience: {
    primary: ["20-40岁女性", "敏感肌用户", "护肤达人"],
    secondary: ["环保意识消费者", "极简主义者"],
    painPoints: ["防晒vs护肤难兼顾", "化学防晒伤肌肤", "口碑产品难找"],
    preferences: ["小红书", "微博", "微信朋友圈", "抖音"]
  },
  marketingGoal: {
    objective: "新品首月销售¥100万+，沉淀5000+核心粉丝",
    kpi: ["新品销量: 5000+支", "复购率: 40%+", "好评度: 4.8+"],
    budget: "¥15000",
    timeline: "30天"
  }
};

// ============================================
// 场景模板3: 教育科技（获客导向）
// ============================================
const scenario_edtech = {
  business: "在线编程教育平台CodeMaster",
  campaign: "Python零基础班秋季招生",
  productInfo: {
    name: "Python编程12周实战班",
    features: ["名师团队", "项目实战", "就业指导", "一对一答疑"],
    price: "¥1980-2980",
    uniquePoint: "累计培养10000+程序员，就业率92%"
  },
  targetAudience: {
    primary: ["大学生(20-25岁)", "转行人群(25-40岁)", "求职者"],
    secondary: ["自学爱好者", "职场提升者"],
    painPoints: ["自学效率低", "不知道学什么", "缺乏就业机会"],
    preferences: ["抖音", "小红书", "微信朋友圈", "知乎"]
  },
  marketingGoal: {
    objective: "9月招生100人，10月再招200人",
    kpi: ["报名人数: 300+", "转化率: 15%+", "班级满座度: 80%+"],
    budget: "¥8000",
    timeline: "30天"
  }
};

// ============================================
// 场景模板4: SaaS企业应用（B2B）
// ============================================
const scenario_saas = {
  business: "团队协作工具 CollabHub Pro",
  campaign: "秋季企业版年度采购节",
  productInfo: {
    name: "CollabHub Premium企业版",
    features: ["无限项目数", "高级权限管理", "数据安全", "24h支持"],
    price: "¥99-159/人/月",
    uniquePoint: "首个AI驱动的智能工作流工具，节省40%管理时间"
  },
  targetAudience: {
    primary: ["初创企业CEO", "技术团队主管", "HR负责人"],
    secondary: ["财务决策者", "IT采购"],
    painPoints: ["协作效率低下", "工具太多无法整合", "成本控制困难"],
    preferences: ["LinkedIn", "行业论坛", "企业微信", "邮件"]
  },
  marketingGoal: {
    objective: "新增企业客户50家，续约率90%+",
    kpi: ["试用激活: 200+企业", "付费转化: 50家", "年度合约额: ¥300万+"],
    budget: "¥20000",
    timeline: "90天"
  }
};

// ============================================
// 场景模板5: 餐饮品牌（社交营销）
// ============================================
const scenario_food = {
  business: "中式快餐连锁 鲜滋味",
  campaign: "新店开业100天引流活动",
  productInfo: {
    name: "招牌盖饭套餐",
    features: ["每日新鲜配菜", "30分钟快速配送", "健康低卡", "社交打卡热点"],
    price: "¥18-28",
    uniquePoint: "首个'米其林评选员参与菜单设计'的快餐品牌"
  },
  targetAudience: {
    primary: ["上班族(25-45岁)", "学生(18-25岁)", "家庭用户"],
    secondary: ["健身爱好者", "美食博主"],
    painPoints: ["外卖选择太多不知吃什么", "快餐普遍不健康", "想要有特色"],
    preferences: ["抖音", "小红书", "美团", "微信朋友圈"]
  },
  marketingGoal: {
    objective: "开业100天营收破100万，储值会员3000+",
    kpi: ["日均订单: 500+", "复购率: 50%+", "社交分享: 每周500+"],
    budget: "¥10000",
    timeline: "100天"
  }
};

// ============================================
// 场景模板6: 健身房/瑜伽馆（续费驱动）
// ============================================
const scenario_fitness = {
  business: "高端瑜伽馆 内在美",
  campaign: "秋冬健身季新会员抢购",
  productInfo: {
    name: "瑜伽年卡会员",
    features: ["不限课程次数", "名师小班教学", "冥想冥想主题周末", "社区文化"],
    price: "¥2999-3999/年",
    uniquePoint: "唯一获得'国际瑜伽协会认证'的本地馆"
  },
  targetAudience: {
    primary: ["白领女性(28-45岁)", "瑜伽爱好者", "艺术工作者"],
    secondary: ["新手入门者", "健康生活追求者"],
    painPoints: ["找不到志同道合的人", "普通健身房氛围差", "需要身心放松"],
    preferences: ["小红书", "微信朋友圈", "抖音", "微博"]
  },
  marketingGoal: {
    objective: "秋冬新增100+年卡会员，续费率95%",
    kpi: ["新卡销售: 150+", "转化率: 20%+", "老会员续费: 95%"],
    budget: "¥5000",
    timeline: "60天"
  }
};

// ============================================
// 场景模板7: 房产/房贷产品（高端客户）
// ============================================
const scenario_realestate = {
  business: "房产金融平台 RealFinance",
  campaign: "房贷年底清单活动-降息推广",
  productInfo: {
    name: "RealFinance智能房贷方案",
    features: ["5分钟快速审批", "利率优惠480bp", "一键对接多银行", "全流程数字化"],
    price: "0费用，省钱透明",
    uniquePoint: "首个AI匹配最优贷款方案的房贷平台"
  },
  targetAudience: {
    primary: ["买房人群(30-45岁)", "换房家庭", "投资客群"],
    secondary: ["理财用户", "高净值个人"],
    painPoints: ["贷款流程繁琐", "利率信息混乱", "不知道最优方案"],
    preferences: ["小红书", "知乎", "楼盘公众号", "微信朋友圈"]
  },
  marketingGoal: {
    objective: "12月转化200+贷款用户，促成贷款额5亿+",
    kpi: ["咨询转化: 20%+", "贷款成交: 200+单", "平均贷款额: ¥250万"],
    budget: "¥30000",
    timeline: "60天"
  }
};

// ============================================
// 场景模板8: 个人品牌/知识付费（影响力变现）
// ============================================
const scenario_knowledge = {
  business: "个人品牌 - 营销教练Lisa",
  campaign: "《30天小红书破万粉丝秘籍》课程秋季班",
  productInfo: {
    name: "小红书增长训练营（30天）",
    features: ["视频课程30节", "社群答疑", "选题模板库", "选题复盘会"],
    price: "¥699-1299",
    uniquePoint: "学员平均30天涨粉5000+，最高50000+"
  },
  targetAudience: {
    primary: ["内容创作者", "自媒体博主", "小红书新手"],
    secondary: ["品牌方账号运营者", "教育从业者"],
    painPoints: ["不知道怎样起号", "内容产出低效", "涨粉缓慢"],
    preferences: ["小红书", "抖音", "微信朋友圈", "微信视频号"]
  },
  marketingGoal: {
    objective: "9月招生200人，10月再招300人，全年续费率60%",
    kpi: ["报名人数: 500+", "完课率: 80%+", "好评率: 4.8+星"],
    budget: "¥5000",
    timeline: "45天"
  }
};

// ============================================
// 使用说明
// ============================================
/**
 * 快速开始步骤：
 * 
 * 1. 选择最接近你业务的场景模板
 * 2. 复制到新文件 my-scenario.json 并修改参数
 * 3. 运行此脚本生成您的多智能体执行方案
 * 
 * 示例命令：
 *   node -e "const s = require('./scenarios.js'); console.log(JSON.stringify(s.scenario_coffee, null, 2))" > my-coffee-campaign.json
 *   node multi-agent-pipeline.js < my-coffee-campaign.json
 * 
 * 或者在浏览器中：
 *   1. 访问 http://localhost:3000 (若已集成后端)
 *   2. 选择模板 → 修改参数 → 点击"生成方案"
 *   3. 自动为你的业务生成完整营销方案
 */

// 导出所有场景
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    scenario_coffee,
    scenario_beauty,
    scenario_edtech,
    scenario_saas,
    scenario_food,
    scenario_fitness,
    scenario_realestate,
    scenario_knowledge,
    
    // 快速获取指定场景
    getScenario(name) {
      const scenarios = {
        'coffee': scenario_coffee,
        'beauty': scenario_beauty,
        'edtech': scenario_edtech,
        'saas': scenario_saas,
        'food': scenario_food,
        'fitness': scenario_fitness,
        'realestate': scenario_realestate,
        'knowledge': scenario_knowledge
      };
      return scenarios[name] || null;
    },
    
    // 列出所有可用场景
    listScenarios() {
      return Object.keys({
        'coffee': true,
        'beauty': true,
        'edtech': true,
        'saas': true,
        'food': true,
        'fitness': true,
        'realestate': true,
        'knowledge': true
      });
    }
  };
}
