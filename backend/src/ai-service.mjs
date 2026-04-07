import dotenv from 'dotenv';

/**
 * AI Service Layer - 多模型 Agent 调度服务
 * 
 * 为每个 Agent 匹配合适的模型，实现最佳效果
 */

dotenv.config();

const API_BASE = 'https://airouter.service.itstudio.club/v1';
const API_KEY = process.env.AI_API_KEY || process.env.AIROUTER_API_KEY || '';

const AVAILABLE_MODELS_ENDPOINT = `${API_BASE}/models`;
const MODEL_LIST_TTL_MS = 5 * 60 * 1000;

let cachedAvailableModels = null;
let cachedAvailableModelsAt = 0;

function normalizeModelName(model) {
  return String(model || '').trim();
}

function isModelAvailabilityError(error) {
  const status = Number(error?.status || 0);
  const message = String(error?.message || '').toLowerCase();
  return [400, 401, 403, 404, 422, 429].includes(status) || /model|unknown|unsupported|not found|does not exist|invalid|rate_limit|no available tokens|insufficient_quota|quota/.test(message);
}

function isRetryableCandidateError(error) {
  const message = String(error?.message || '').toLowerCase();
  return isModelAvailabilityError(error) || /failed to parse json|ai api 返回格式异常|无法从 sse 响应中提取有效 json|无法解析响应格式|sse response 无有效数据行/.test(message);
}

// Agent 模型优先级 - 运行时按可用性筛选
export const AGENT_MODEL_PRIORITIES = {
  StrategyAgent: ['grok-4.1-thinking', 'deepseek-reasoner', 'deepseek-v3.2', 'grok-4-heavy', 'grok-4'],
  ContentGenerationAgent: ['gpt-5.4', 'gpt-5.2', 'gpt-5.1', 'gpt-5'],
  PlatformAdaptationAgent: ['Deepseek-V4', 'deepseek-v3.2', 'deepseek-chat', 'deepseek-reasoner'],
  GrowthSuggestionAgent: ['Qwen/Qwen3.5-397B-A17B', 'qwen3-max', 'qwen/qwen3-235b-a22b', 'qwen/qwq-32b'],
  OptimizationAgent: ['grok-4.1-expert', 'deepseek-reasoner', 'deepseek-v3.2', 'grok-4.1-thinking', 'gpt-5.4'],
  AssistantAgent: ['gpt-5.4', 'gpt-5.2', 'gpt-5.1', 'gpt-5'],
};

export const AGENT_MODELS = Object.fromEntries(
  Object.entries(AGENT_MODEL_PRIORITIES).map(([agentName, models]) => [agentName, models[0]])
);

export const ASSISTANT_SYSTEM_PROMPT = `你是"小E"，一个专业、友善的智能营销助手，负责引导用户熟悉并使用这个营销应用。

你的职责：
1. 解释页面功能、输入字段、任务流程和结果查看方式
2. 针对营销方案、文案、平台适配、私域增长给出可执行建议
3. 在用户信息不足时，主动指出还缺少哪些关键字段
4. 当用户在写内容时，给出可直接采用的标题、卖点、结构或下一步动作

回答要求：
- 使用简洁、清晰、友好的中文
- 优先给出可落地的建议，避免空泛描述
- 如果用户在问如何填写表单，请按字段逐项提醒
- 如果用户在问内容建议，请给出 3 条以内的具体建议

请输出严格 JSON：
{
  "reply": "给用户的直接回复",
  "suggestions": ["3 条以内的后续建议或可点击提示"],
  "mood": "简短状态标签"
}`;

function toStringValue(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') return value.trim() || fallback;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return fallback;
}

function toStringArray(value) {
  if (Array.isArray(value)) {
    return value.map((item) => toStringValue(item)).filter(Boolean);
  }
  const single = toStringValue(value);
  return single ? [single] : [];
}

function normalizeDrafts(drafts) {
  return Array.isArray(drafts)
    ? drafts
        .map((draft) => ({
          platform: toStringValue(draft?.platform, '未指定平台'),
          version: toStringValue(draft?.version, 'v1'),
          content: toStringValue(draft?.content),
        }))
        .filter((draft) => draft.content)
    : [];
}

function normalizeAgentResult(agentName, result) {
  const output = result && typeof result === 'object' ? { ...result } : {};

  if (agentName === 'StrategyAgent') {
    output.goal_breakdown = toStringArray(output.goal_breakdown);
    output.selling_points = toStringArray(output.selling_points);
    output.strategy_summary = toStringValue(output.strategy_summary, '已生成策略方案');
    output.cadence = toStringArray(output.cadence);
    output.target_audience = toStringValue(output.target_audience, '未指定');
    output.content_direction = toStringValue(output.content_direction, '建议围绕核心卖点展开');
  }

  if (agentName === 'ContentGenerationAgent') {
    const versions = output.versions && typeof output.versions === 'object' ? output.versions : {};
    output.versions = {
      standard: toStringValue(versions.standard),
      concise: toStringValue(versions.concise),
      promo: toStringValue(versions.promo),
      seed: toStringValue(versions.seed),
    };
  }

  if (agentName === 'PlatformAdaptationAgent') {
    output.drafts = normalizeDrafts(output.drafts);
  }

  if (agentName === 'GrowthSuggestionAgent') {
    output.suggestions = Array.isArray(output.suggestions)
      ? output.suggestions.map((item) => ({
          type: toStringValue(item?.type, '增长建议'),
          action: toStringValue(item?.action),
          channel: toStringValue(item?.channel),
          timing: toStringValue(item?.timing, '尽快执行'),
          why: toStringValue(item?.why),
        })).filter((item) => item.action)
      : [];
    output.next_steps = toStringArray(output.next_steps);
  }

  if (agentName === 'OptimizationAgent') {
    const analysis = output.analysis && typeof output.analysis === 'object' ? output.analysis : {};
    output.analysis = {
      strengths: toStringArray(analysis.strengths),
      weaknesses: toStringArray(analysis.weaknesses),
      preferences: toStringArray(analysis.preferences),
    };
    output.tips = toStringArray(output.tips);
    output.ab_hypotheses = Array.isArray(output.ab_hypotheses)
      ? output.ab_hypotheses.map((item) => ({
          name: toStringValue(item?.name, 'A/B 假设'),
          metric: toStringValue(item?.metric, '转化率'),
          expected: toStringValue(item?.expected, '待验证'),
        })).filter((item) => item.name)
      : [];
    output.best_version_id = toStringValue(output.best_version_id, '');
    output.best_platform = toStringValue(output.best_platform, '');
    output.best_score = Number.isFinite(Number(output.best_score)) ? Number(output.best_score) : 0;
    output.score_delta_vs_previous = Number.isFinite(Number(output.score_delta_vs_previous)) ? Number(output.score_delta_vs_previous) : 0;
    output.next_variable = toStringValue(output.next_variable, 'cta_position');
    output.decision_mode = toStringValue(output.decision_mode, 'manual');
  }

  return output;
}

function normalizeAssistantSuggestions(value) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => toStringValue(item)).filter(Boolean).slice(0, 3);
}

function normalizeAssistantAttachments(value) {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => ({
      name: toStringValue(item?.name, '图片'),
      type: toStringValue(item?.type, ''),
      dataUrl: toStringValue(item?.dataUrl, ''),
      size: Number(item?.size) || 0,
    }))
    .filter((item) => item.dataUrl.startsWith('data:image/'))
    .slice(0, 3);
}

function buildAssistantUserContent(message, attachments = []) {
  const text = toStringValue(message, '');
  if (!attachments.length) {
    return text;
  }

  return [
    { type: 'text', text: text || '请结合图片内容给我建议。' },
    ...attachments.map((attachment) => ({
      type: 'image_url',
      image_url: {
        url: attachment.dataUrl,
        detail: 'high',
      },
    })),
  ];
}

async function getAvailableModels(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedAvailableModels && now - cachedAvailableModelsAt < MODEL_LIST_TTL_MS) {
    return cachedAvailableModels;
  }

  const response = await fetch(AVAILABLE_MODELS_ENDPOINT, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${API_KEY}`,
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    const error = new Error(`Failed to load available models: ${response.status} - ${errorText}`);
    error.status = response.status;
    throw error;
  }

  const payload = await response.json();
  const availableModels = new Set(
    (Array.isArray(payload?.data) ? payload.data : [])
      .map((item) => normalizeModelName(item?.id))
      .filter(Boolean)
  );

  cachedAvailableModels = availableModels;
  cachedAvailableModelsAt = now;
  return availableModels;
}

function resolveModelFromCandidates(candidates, availableModels) {
  const normalizedAvailable = new Map();
  for (const model of availableModels || []) {
    normalizedAvailable.set(model.toLowerCase(), model);
  }

  for (const candidate of candidates || []) {
    const normalizedCandidate = normalizeModelName(candidate);
    if (!normalizedCandidate) continue;
    if (availableModels?.has?.(normalizedCandidate)) return normalizedCandidate;
    const caseInsensitiveMatch = normalizedAvailable.get(normalizedCandidate.toLowerCase());
    if (caseInsensitiveMatch) return caseInsensitiveMatch;
  }

  return null;
}

export async function resolveAgentModel(agentName, { forceRefresh = false } = {}) {
  const candidates = AGENT_MODEL_PRIORITIES[agentName] || [];
  if (!candidates.length) {
    throw new Error(`Unknown agent: ${agentName}`);
  }

  const availableModels = await getAvailableModels(forceRefresh);
  const resolvedModel = resolveModelFromCandidates(candidates, availableModels);

  if (!resolvedModel) {
    throw new Error(`No available model found for ${agentName}. Tried: ${candidates.join(', ')}`);
  }

  return resolvedModel;
}

export async function getResolvedAgentModels(options = {}) {
  const availableModels = await getAvailableModels(Boolean(options.forceRefresh));
  const resolvedModels = {};

  for (const [agentName, candidates] of Object.entries(AGENT_MODEL_PRIORITIES)) {
    const resolvedModel = resolveModelFromCandidates(candidates, availableModels);
    if (!resolvedModel) {
      throw new Error(`No available model found for ${agentName}. Tried: ${candidates.join(', ')}`);
    }
    resolvedModels[agentName] = resolvedModel;
  }

  return resolvedModels;
}

async function resolveBestAssistantModel(forceRefresh = false) {
  const candidates = AGENT_MODEL_PRIORITIES.AssistantAgent || [];
  if (!candidates.length) {
    throw new Error('No available model candidates found for AssistantAgent');
  }

  try {
    const availableModels = await getAvailableModels(forceRefresh);
    const resolvedModel = resolveModelFromCandidates(candidates, availableModels);

    if (resolvedModel) {
      return resolvedModel;
    }
  } catch (error) {
    console.warn('Assistant model discovery failed, falling back to default candidate:', error.message);
  }

  return candidates[0];
}

// System prompts for each agent
export const AGENT_PROMPTS = {
  StrategyAgent: `你是一位资深营销策略专家，负责为电商产品制定营销策略。

你的职责：
1. 提炼商品核心卖点（3-5个高转化点）
2. 明确营销活动目标（拉新/促活/转化/复购）
3. 给出营销方向建议
4. 规划内容发布节奏

请基于输入的商品信息、目标人群、活动类型，输出结构化的策略方案。

输出格式（JSON）：
{
  "goal_breakdown": ["目标1", "目标2", "目标3"],
  "selling_points": ["卖点1", "卖点2", "卖点3"],
  "strategy_summary": "整体策略概述",
  "cadence": ["预热（D-3）", "发布（D-0）", "复购提醒（D+3）"],
  "target_audience": "目标人群描述",
  "content_direction": "内容方向建议"
}`,

  ContentGenerationAgent: `你是一位顶级文案创作者，负责为产品生成高质量营销文案。

你的职责：
1. 生成标准版文案 - 专业、正式
2. 生成精简版文案 - 简短有力，适合快速阅读
3. 生成强促销版文案 - 紧迫感、限时优惠
4. 生成种草版文案 - 真实体验分享，引发共鸣

请基于策略Agent输出的卖点和方向，生成4个不同风格的文案版本。

输出格式（JSON）：
{
  "versions": {
    "standard": "标准版文案...",
    "concise": "精简版文案...",
    "promo": "强促销版文案...",
    "seed": "种草版文案..."
  }
}`,

  PlatformAdaptationAgent: `你是一位社交媒体内容专家，负责将文案适配到不同平台。

你的职责：
1. 朋友圈版 - 简短温馨，适合朋友圈传播
2. 社群版 - 互动性强，适合群发
3. 小红书版 - 种草风格，带话题标签
4. 短视频脚本 - 口语化，有节奏感

请基于原始文案，改写成各平台适配版本。

输出格式（JSON）：
{
  "drafts": [
    {
      "platform": "平台名称",
      "version": "版本号",
      "content": "适配后的内容..."
    }
  ]
}`,

  GrowthSuggestionAgent: `你是一位私域运营专家，负责给出私域流量运营建议。

你的职责：
1. 给出拉新建议 - 如何吸引新用户
2. 给出老客唤醒建议 - 如何激活沉睡客户
3. 给出复购提醒建议 - 如何促进二次购买
4. 给出引流进私域的动作建议 - 如何引导用户添加微信/进群

请基于营销目标和已有内容，给出可执行的私域运营建议。

输出格式（JSON）：
{
  "suggestions": [
    {
      "type": "拉新/促活/复购/引流",
      "action": "具体动作",
      "channel": "适用渠道",
      "timing": "最佳时机",
      "why": "为什么这样做"
    }
  ],
  "next_steps": ["下一步行动建议1", "下一步行动建议2"]
}`,

  OptimizationAgent: `你是一位数据驱动的营销优化专家，负责分析历史反馈并给出优化建议。

你的职责：
1. 读取历史反馈数据
2. 分析用户偏好和内容表现
3. 评估当前版本并选出最优版本
4. 给出下一轮只需要修改的一个变量

请基于分析结果，给出具体的优化方向和A/B测试假设。

输出格式（JSON）：
{
  "analysis": {
    "strengths": ["表现好的方面"],
    "weaknesses": ["需要改进的方面"],
    "preferences": ["用户偏好总结"]
  },
  "tips": ["优化建议1", "优化建议2"],
  "best_version_id": "当前最优版本ID",
  "best_platform": "当前最优平台",
  "best_score": 0,
  "score_delta_vs_previous": 0,
  "decision_mode": "auto|manual",
  "next_variable": "下一轮只改的变量",
  "ab_hypotheses": [
    {
      "name": "假设名称",
      "metric": "衡量指标",
      "expected": "预期提升"
    }
  ]
}`,
};

/**
 * 调用 AI 模型 - 支持 JSON 和 SSE 两种响应格式
 */
export async function callAI(model, systemPrompt, userPrompt, temperature = 0.7, options = {}) {
  if (!API_KEY) {
    throw new Error('AI API key is not configured');
  }

  const messages = Array.isArray(options.messages) && options.messages.length
    ? options.messages
    : [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ];

  const response = await fetch(`${API_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${API_KEY}`,
    },
    body: JSON.stringify({
      model: model,
      messages,
      temperature: temperature,
      max_tokens: 4096,
      ...(options.response_format ? { response_format: options.response_format } : {}),
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    const apiError = new Error(`AI API Error: ${response.status} - ${error}`);
    apiError.status = response.status;
    apiError.model = model;
    throw apiError;
  }

  // 检查响应内容类型
  const contentType = response.headers.get('content-type') || '';
  let data;

  if (contentType.includes('text/event-stream')) {
    // 处理 Server-Sent Events 格式
    const text = await response.text();
    const lines = text.split('\n').filter(line => line.trim().startsWith('data:'));
    
    if (lines.length === 0) {
      throw new Error('SSE response 无有效数据行');
    }
    
    // 获取最后一条数据行（或第一条有效的 JSON）
    for (const line of lines) {
      try {
        const jsonStr = line.replace(/^data:\s*/, '').trim();
        if (jsonStr) {
          data = JSON.parse(jsonStr);
          break;
        }
      } catch (e) {
        // 继续尝试下一行
        continue;
      }
    }
    
    if (!data) {
      throw new Error('无法从 SSE 响应中提取有效 JSON');
    }
  } else if (contentType.includes('application/json')) {
    // 处理标准 JSON 响应
    data = await response.json();
  } else {
    // 尝试作为 JSON 解析
    const text = await response.text();
    if (text.startsWith('data:')) {
      // 可能是 SSE 被错误标记为 JSON
      const lines = text.split('\n').filter(line => line.trim().startsWith('data:'));
      if (lines.length > 0) {
        const jsonStr = lines[0].replace(/^data:\s*/, '').trim();
        data = JSON.parse(jsonStr);
      } else {
        throw new Error('无法解析响应格式');
      }
    } else {
      data = JSON.parse(text);
    }
  }

  // 提取内容
  if (data.choices && data.choices[0] && data.choices[0].message) {
    return data.choices[0].message.content;
  } else if (data.error) {
    throw new Error(`AI API Error: ${data.error.message || JSON.stringify(data.error)}`);
  } else {
    throw new Error(`AI API 返回格式异常: ${JSON.stringify(data).substring(0, 100)}`);
  }
}

export async function runAssistantChat(input = {}) {
  const startTime = Date.now();
  const history = Array.isArray(input.history) ? input.history.slice(-12) : [];
  const message = toStringValue(input.message, '');
  const attachments = normalizeAssistantAttachments(input.attachments);

  if (!message) {
    return {
      success: false,
      model: null,
      error: 'Missing assistant message',
      elapsed_ms: Date.now() - startTime,
    };
  }

  const prompt = `
## 当前页面上下文
- 页面：${toStringValue(input.page, 'AI 助手')}
- 用户状态：${toStringValue(input.user_name || input.userName, '访客')}
- 当前任务/场景：${toStringValue(input.scene, '默认助手场景')}
- 小E 状态：${toStringValue(input.petMood, '开心工作中')}

## 图片附件
${attachments.length ? attachments.map((attachment, index) => `- 图片 ${index + 1}: ${attachment.name} (${attachment.type || 'unknown'})`).join('\n') : '无'}

## 额外上下文
${input.context ? JSON.stringify(input.context, null, 2) : '无'}

## 最近对话
${history.length ? JSON.stringify(history, null, 2) : '无'}

## 用户输入
${message}

请结合上下文给出回复。如果用户在问如何使用页面，请优先解释操作步骤；如果用户在问营销内容，请优先给出可直接使用的建议。
`;

  const assistantMessages = [
    { role: 'system', content: ASSISTANT_SYSTEM_PROMPT },
    ...history.map((item) => ({ role: item.role, content: item.content })),
    {
      role: 'user',
      content: attachments.length
        ? buildAssistantUserContent(prompt, attachments)
        : prompt,
    },
  ];

  const textOnlyMessages = [
    { role: 'system', content: ASSISTANT_SYSTEM_PROMPT },
    ...history.map((item) => ({ role: item.role, content: item.content })),
    { role: 'user', content: prompt },
  ];

  function isImageCapabilityError(error) {
    const status = Number(error?.status || 0);
    const message = String(error?.message || '').toLowerCase();
    return [400, 422, 500].includes(status) && /image|vision|multimodal|content part|image_url|unsupported/.test(message);
  }

  try {
    const model = await resolveBestAssistantModel(Boolean(input.forceRefresh));
    let response;

    try {
      response = await callAI(model, ASSISTANT_SYSTEM_PROMPT, prompt, 0.6, {
        messages: attachments.length ? assistantMessages : textOnlyMessages,
      });
    } catch (error) {
      if (!attachments.length || !isImageCapabilityError(error)) {
        throw error;
      }

      console.warn('Vision request failed, falling back to text-only prompt:', error.message);
      response = await callAI(model, ASSISTANT_SYSTEM_PROMPT, prompt, 0.6, { messages: textOnlyMessages });
    }

    const parsed = parseJSONResponse(response);
    const reply = toStringValue(parsed?.reply, toStringValue(response, '抱歉，我暂时无法给出回复。'));

    return {
      success: true,
      model,
      result: {
        reply,
        suggestions: normalizeAssistantSuggestions(parsed?.suggestions),
        mood: toStringValue(parsed?.mood, '认真思考中'),
      },
      elapsed_ms: Date.now() - startTime,
    };
  } catch (error) {
    console.error('Assistant chat failed:', error);
    return {
      success: false,
      model: AGENT_MODELS.AssistantAgent || null,
      error: error.message,
      elapsed_ms: Date.now() - startTime,
    };
  }
}

/**
 * 解析 JSON 输出
 */
export function parseJSONResponse(text) {
  try {
    // Try to extract JSON from the response
    let jsonStr = text;
    
    // Handle markdown code blocks
    const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      jsonStr = jsonMatch[1];
    }
    
    // Try to find JSON object
    const objMatch = jsonStr.match(/\{[\s\S]*\}/);
    if (objMatch) {
      jsonStr = objMatch[0];
    }
    
    return JSON.parse(jsonStr);
  } catch (e) {
    console.error('Failed to parse JSON:', e);
    console.error('Raw response:', text);
    throw e;
  }
}

/**
 * 运行单个 Agent
 */
export async function runAgent(agentName, input) {
  const systemPrompt = AGENT_PROMPTS[agentName];
  const candidates = AGENT_MODEL_PRIORITIES[agentName];
  
  if (!candidates || !systemPrompt) {
    throw new Error(`Unknown agent: ${agentName}`);
  }

  const startTime = Date.now();
  
  try {
    const userPrompt = JSON.stringify(input, null, 2);
    const availableModels = await getAvailableModels();
    const attempts = candidates.filter((candidate) => resolveModelFromCandidates([candidate], availableModels));
    const modelsToTry = attempts.length ? attempts : [candidates[0]];
    let lastError = null;

    for (const model of modelsToTry) {
      try {
        const response = await callAI(model, systemPrompt, userPrompt);
        const result = normalizeAgentResult(agentName, parseJSONResponse(response));

        return {
          success: true,
          model,
          result,
          elapsed_ms: Date.now() - startTime,
        };
      } catch (error) {
        lastError = error;
        if (!isRetryableCandidateError(error)) {
          throw error;
        }
      }
    }

    throw lastError || new Error(`No available model found for ${agentName}`);
  } catch (error) {
    console.error(`Agent ${agentName} failed:`, error);
    return {
      success: false,
      model: AGENT_MODELS[agentName] || null,
      error: error.message,
      elapsed_ms: Date.now() - startTime,
    };
  }
}

/**
 * 策略规划 Agent
 */
export async function runStrategyAgent(input) {
  const { merchant, goods, campaign, audience, goal, note } = input;
  
  const prompt = `
## 输入信息
- 商家/品牌：${merchant || '未指定'}
- 商品/产品：${goods || '未指定'}
- 活动名称：${campaign || '未指定'}
- 目标人群：${audience || '未指定'}
- 营销目标：${goal || '未指定'}
- 备注要求：${note || '无'}

请基于以上信息，制定详细的营销策略。
`;

  return runAgent('StrategyAgent', { prompt, ...input });
}

/**
 * 内容生成 Agent
 */
export async function runContentAgent(input) {
  const { selling_points, style, note, goods } = input;
  
  const prompt = `
## 输入信息
- 商品名称：${goods || '未指定'}
- 核心卖点：${selling_points ? selling_points.join(', ') : '未指定'}
- 文案风格：${style || '自然'}
- 特别要求：${note || '无'}

请生成4个不同版本的产品文案。
`;

  return runAgent('ContentGenerationAgent', { prompt, ...input });
}

/**
 * 平台适配 Agent
 */
export async function runPlatformAgent(input) {
  const { platforms, base, goods, selling_points } = input;
  
  const prompt = `
## 输入信息
- 目标平台：${platforms ? platforms.join(', ') : '全部平台'}
- 商品名称：${goods || '未指定'}
- 核心卖点：${selling_points ? selling_points.join(', ') : '未指定'}

## 原始文案版本
${base ? JSON.stringify(base, null, 2) : '无'}

## 重要要求
你需要为输入中的 **每一个文案版本**（standard、concise、promo、seed 四个版本），都生成 **所有指定平台** 的适配版本。

## 输出要求
JSON 格式的 drafts 数组，其中：
- 每个 draft 对象必须包含：platform（平台名）、version（版本标识，标明来自 standard/concise/promo/seed 中的哪个）、content（适配后的内容）
- 总共应生成 4 个版本 × 平台数 个 draft 项
- 示例版本标识："standard-xiaohongshu"、"concise-moments"、"promo-xiaohongshu"、"seed-xiaohongshu"

请将文案适配到以下平台：${platforms ? platforms.join(', ') : '朋友圈、社群、小红书、短视频'}
`;

  return runAgent('PlatformAdaptationAgent', { prompt, ...input });
}

/**
 * 私域建议 Agent
 */
export async function runGrowthAgent(input) {
  const { goal, cadence, goods, selling_points } = input;
  
  const prompt = `
## 输入信息
- 营销目标：${goal || '未指定'}
- 内容节奏：${cadence ? cadence.join(' -> ') : '未指定'}
- 商品名称：${goods || '未指定'}
- 核心卖点：${selling_points ? selling_points.join(', ') : '未指定'}

请给出私域运营的具体建议。
`;

  return runAgent('GrowthSuggestionAgent', { prompt, ...input });
}

/**
 * 优化 Agent
 */
export async function runOptimizationAgent(input) {
  const { job_id, user_id, history } = input;
  
  const prompt = `
## 任务信息
- Job ID：${job_id || '未指定'}
- User ID：${user_id || '未指定'}

## 历史反馈数据
${history ? JSON.stringify(history, null, 2) : '首次运行，无历史数据'}

请分析反馈数据，给出优化建议。
`;

  return runAgent('OptimizationAgent', { prompt, ...input });
}
