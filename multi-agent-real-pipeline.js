#!/usr/bin/env node

/**
 * 营销内容多智能体协同系统 - 真实模型版本
 * 
 * 这个版本真正集成了 backend ai-service 中的 AI 服务，
 * 让5个智能体通过不同的模型真正各司其职
 * 
 * 执行方式:
 *   npm install axios  # 首先安装依赖
 *   node multi-agent-real-pipeline.js
 * 
 * 系统流程：
 * 输入营销信息 → 策略体 → 内容体 → 平台体 → 增长体 → 优化体 → 完整方案
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import fetch from 'node-fetch';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ============================================
// 配置
// ============================================

const API_BASE = 'http://localhost:12347'; // 后端服务地址
const RETRY_ATTEMPTS = 3;
const RETRY_DELAY = 2000; // 毫秒

// 智能体配置 - 这些对应 backend 中的实际模型
const AGENTS_CONFIG = {
  StrategyAgent: { name: '策略智能体', model: 'deepseek-reasoner', purpose: '深度推理与策略规划' },
  ContentAgent: { name: '内容生成智能体', model: 'gpt-5.4', purpose: '高质量创意文案生成' },
  PlatformAgent: { name: '平台适配智能体', model: 'Deepseek-V4', purpose: '多平台内容适配' },
  GrowthAgent: { name: '私域增长智能体', model: 'Qwen/Qwen3.5-397B-A17B', purpose: '中文商业洞察' },
  OptimizationAgent: { name: '优化智能体', model: 'deepseek-reasoner', purpose: '数据分析与优化' },
};

// 测试场景
const testScenario = {
  merchant: '精品咖啡馆CoffeeLab',
  goods: '限量冰拿铁',
  campaign: '冰咖啡夏季推广',
  audience: '白领(25-35岁)、咖啡爱好者、小资群体',
  goal: '扩大新客获取，提升夏季销量，目标3000元预算，7天内拉新500+',
  note: '采用日本高山水，12小时冷萃工艺，无糖健康配方，限量策略制造稀缺感',
};

// ============================================
// 日志和工具函数
// ============================================

function log(stage, message, data = null) {
  const timestamp = new Date().toLocaleTimeString('zh-CN');
  console.log(`\n[${timestamp}] 📍 ${stage}`);
  console.log(`   ${message}`);
  if (data) {
    console.log(`   💾 数据:`, JSON.stringify(data, null, 2).substring(0, 500));
  }
}

function logError(stage, error) {
  const timestamp = new Date().toLocaleTimeString('zh-CN');
  console.error(`\n[${timestamp}] ❌ ${stage}`);
  console.error(`   错误: ${error.message || error}`);
}

async function retryCall(fn, retries = RETRY_ATTEMPTS) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt < retries) {
        console.log(`   ⏳ 重试中... (${attempt}/${retries})`);
        await new Promise(r => setTimeout(r, RETRY_DELAY));
      } else {
        throw error;
      }
    }
  }
}

// ============================================
// API 调用函数
// ============================================

async function callBackendAgent(agentType, input) {
  const agentConfig = AGENTS_CONFIG[agentType];
  
  return retryCall(async () => {
    const response = await fetch(`${API_BASE}/api/agents/${agentType.toLowerCase()}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });

    if (!response.ok) {
      const errorData = await response.text();
      throw new Error(`API Error ${response.status}: ${errorData}`);
    }

    return await response.json();
  });
}

// ============================================
// 5个智能体实现
// ============================================

async function runStrategyAgent(scenario) {
  const config = AGENTS_CONFIG.StrategyAgent;
  log(
    config.name,
    `🎯 调用模型: ${config.model} | 职能: ${config.purpose}`
  );

  try {
    const response = await callBackendAgent('StrategyAgent', {
      merchant: scenario.merchant,
      goods: scenario.goods,
      campaign: scenario.campaign,
      audience: scenario.audience,
      goal: scenario.goal,
      note: scenario.note,
    });

    if (!response.success) {
      throw new Error(response.error || '策略规划失败');
    }

    const result = response.result;
    
    log(config.name, '✅ 策略规划完成，输出已传递给内容生成智能体', {
      goal_breakdown: result.goal_breakdown,
      selling_points: result.selling_points,
    });

    return result;
  } catch (error) {
    logError(config.name, error);
    throw error;
  }
}

async function runContentAgent(strategyOutput, scenario) {
  const config = AGENTS_CONFIG.ContentAgent;
  log(
    config.name,
    `✍️  调用模型: ${config.model} | 职能: ${config.purpose}`
  );

  try {
    const response = await callBackendAgent('ContentAgent', {
      goods: scenario.goods,
      selling_points: strategyOutput.selling_points || [],
      style: '多风格混合',
      note: '生成4个版本：专业/生活/幽默/紧急感',
    });

    if (!response.success) {
      throw new Error(response.error || '内容生成失败');
    }

    const result = response.result;
    
    log(config.name, '✅ 生成了4个版本文案，输出已传递给平台适配智能体', {
      versions: Object.keys(result.versions || {}),
    });

    return result;
  } catch (error) {
    logError(config.name, error);
    throw error;
  }
}

async function runPlatformAgent(contentOutput, scenario) {
  const config = AGENTS_CONFIG.PlatformAgent;
  log(
    config.name,
    `📱 调用模型: ${config.model} | 职能: ${config.purpose}`
  );

  try {
    const response = await callBackendAgent('PlatformAgent', {
      platforms: ['微博', '抖音', '小红书', '公众号', '朋友圈'],
      goods: scenario.goods,
      selling_points: contentOutput.selling_points || [],
      base: contentOutput.versions,
    });

    if (!response.success) {
      throw new Error(response.error || '平台适配失败');
    }

    const result = response.result;
    
    log(config.name, '✅ 完成5个平台的内容适配，输出已传递给私域增长智能体', {
      platformCount: result.drafts ? result.drafts.length : 0,
    });

    return result;
  } catch (error) {
    logError(config.name, error);
    throw error;
  }
}

async function runGrowthAgent(platformOutput, scenario) {
  const config = AGENTS_CONFIG.GrowthAgent;
  log(
    config.name,
    `🚀 调用模型: ${config.model} | 职能: ${config.purpose}`
  );

  try {
    const response = await callBackendAgent('GrowthAgent', {
      goal: scenario.goal,
      cadence: ['预热阶段(D-1)', '发布阶段(D0)', '互动阶段(D1-3)', '转化阶段(D4-7)', '复购阶段(D8+)'],
      goods: scenario.goods,
      selling_points: scenario.note,
      budget: '¥3000',
      timeline: '7天',
    });

    if (!response.success) {
      throw new Error(response.error || '增长建议失败');
    }

    const result = response.result;
    
    log(config.name, '✅ 完成运营方案设计，输出已传递给优化智能体', {
      suggestionCount: result.suggestions ? result.suggestions.length : 0,
      nextSteps: result.next_steps,
    });

    return result;
  } catch (error) {
    logError(config.name, error);
    throw error;
  }
}

async function runOptimizationAgent(allOutputs) {
  const config = AGENTS_CONFIG.OptimizationAgent;
  log(
    config.name,
    `📊 调用模型: ${config.model} | 职能: ${config.purpose}`
  );

  try {
    // 构建历史反馈数据供分析
    const historicalData = {
      strategy_summary: allOutputs.strategy?.strategy_summary || '无历史策略',
      content_versions: Object.keys(allOutputs.content?.versions || {}),
      platforms_covered: allOutputs.platform?.drafts?.length || 0,
      growth_suggestions: allOutputs.growth?.suggestions?.length || 0,
    };

    const response = await callBackendAgent('OptimizationAgent', {
      historical_data: historicalData,
      note: '分析前序智能体的输出，给出A/B测试建议和优化方向',
    });

    if (!response.success) {
      throw new Error(response.error || '优化分析失败');
    }

    const result = response.result;
    
    log(config.name, '✅ 完成反馈体系设计，整个流程闭环！', {
      abTests: result.ab_hypotheses ? result.ab_hypotheses.length : 0,
      tips: result.tips,
    });

    return result;
  } catch (error) {
    logError(config.name, error);
    throw error;
  }
}

// ============================================
// 主程序
// ============================================

async function runMultiAgentPipeline() {
  console.log('\n');
  console.log('╔════════════════════════════════════════════════════════╗');
  console.log('║   营销内容多智能体协同系统 - 真实模型版本 v1.0          ║');
  console.log('╚════════════════════════════════════════════════════════╝');

  console.log('\n📋 测试场景:');
  console.log(`   商家: ${testScenario.merchant}`);
  console.log(`   产品: ${testScenario.goods}`);
  console.log(`   活动: ${testScenario.campaign}`);
  console.log(`   目标: ${testScenario.goal}`);

  console.log('\n🤖 智能体说明（每个调用不同的模型）:');
  Object.values(AGENTS_CONFIG).forEach((agent, i) => {
    console.log(`   ${i + 1}. ${agent.name} → 模型: ${agent.model}`);
  });

  const agentOutputs = {
    strategy: null,
    content: null,
    platform: null,
    growth: null,
    optimization: null,
  };

  try {
    // 阶段1: 策略规划
    console.log('\n\n━━━━━━━━━━━━━━━━ 第1阶段：策略规划 ━━━━━━━━━━━━━━━━');
    agentOutputs.strategy = await runStrategyAgent(testScenario);

    // 阶段2和4并行执行：内容生成与私域增长互不依赖，先并行跑起来减少等待时间
    console.log('\n\n━━━━━━━━━━━━━━━━ 第2阶段：内容生成 + 私域增长 并行执行 ━━━━━━━━━━━━━━━━');
    const [contentOutput, growthOutput] = await Promise.all([
      runContentAgent(agentOutputs.strategy, testScenario),
      runGrowthAgent(agentOutputs.strategy, testScenario),
    ]);
    agentOutputs.content = contentOutput;
    agentOutputs.growth = growthOutput;

    // 阶段3: 平台适配
    console.log('\n\n━━━━━━━━━━━━━━━━ 第3阶段：平台适配 ━━━━━━━━━━━━━━━━');
    agentOutputs.platform = await runPlatformAgent(agentOutputs.content, testScenario);

    // 阶段5: 优化反馈
    console.log('\n\n━━━━━━━━━━━━━━━━ 第5阶段：优化与迭代 ━━━━━━━━━━━━━━━━');
    agentOutputs.optimization = await runOptimizationAgent(agentOutputs);

    // 保存完整报告
    const completePipeline = {
      scenario: testScenario,
      executionTime: new Date().toISOString(),
      agents: AGENTS_CONFIG,
      outputs: agentOutputs,
      summary: {
        totalPhases: 5,
        totalAgents: 5,
        allSuccessful: true,
        status: '✅ 全部完成',
      },
    };

    const reportPath = path.join(__dirname, 'multi-agent-real-execution-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(completePipeline, null, 2));

    // 输出最终总结
    console.log('\n\n╔════════════════════════════════════════════════════════╗');
    console.log('║                 ✅ 多智能体协同完成！                  ║');
    console.log('╚════════════════════════════════════════════════════════╝');

    console.log('\n📊 最终执行摘要:');
    console.log(`   ✓ 策略阶段: 调用 ${AGENTS_CONFIG.StrategyAgent.model}`);
    console.log(`   ✓ 内容阶段: 调用 ${AGENTS_CONFIG.ContentAgent.model}`);
    console.log(`   ✓ 适配阶段: 调用 ${AGENTS_CONFIG.PlatformAgent.model}`);
    console.log(`   ✓ 增长阶段: 调用 ${AGENTS_CONFIG.GrowthAgent.model}`);
    console.log(`   ✓ 优化阶段: 调用 ${AGENTS_CONFIG.OptimizationAgent.model}`);

    console.log(`\n💾 完整报告已保存: ${reportPath}`);
    console.log('\n✨ 顶级亮点：');
    console.log('   • 每个智能体都调用了专业的 AI 模型');
    console.log('   • 不同模型根据角色需求精细配置');
    console.log('   • 实现了真正的多角色协同工作');
    console.log('   • 完整的数据传递链路');

  } catch (error) {
    console.error('\n❌ 管道执行失败:', error.message);
    console.error('\n排查步骤：');
    console.error('   1. 确保后端服务正在运行: npm run dev (在 backend 目录)');
    console.error('   2. 确保地址正确: API_BASE =', API_BASE);
    console.error('   3. 检查 .env 中的 AI_API_KEY 是否配置');
    console.error('   4. 检查网络连接和 API 服务可用性');
    process.exit(1);
  }
}

// 运行主程序
runMultiAgentPipeline();
