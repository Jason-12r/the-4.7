import express from 'express';
import cors from 'cors';
import { nanoid } from 'nanoid';
import { z } from 'zod';
import dotenv from 'dotenv';
import { openDb, migrate } from './db.mjs';
import { authMiddleware, hashPassword, signToken, verifyPassword, verifyToken, getOAuthConfig, handleGitHubCallback, handleQQMailCallback } from './auth.mjs';
import { runStrategyAgent, runContentAgent, runPlatformAgent, runGrowthAgent, runOptimizationAgent, runAssistantChat } from './ai-service.mjs';

// 加载环境变量
dotenv.config();

const PORT = Number(process.env.PORT || 12347);
const app = express();
const db = openDb();
migrate(db);

const LOOP_SIGNAL_ACTIONS = new Set([
  'feedback',
  'favorite_draft',
  'share_job',
  'export_job_json',
  'generate_growth_plan',
  'open_platform_preview',
  'apply_recommendations',
  'share_favorite',
  'triage',
  'complaint',
  'unsubscribe',
  'cancel_subscription',
  'report_spam',
  'negative_feedback',
]);

const OPTIMIZATION_OBJECTIVE = {
  primary_metric: 'conversion_rate',
  secondary_metrics: ['favorite_rate', 'private_domain_rate'],
  guardrails: ['complaint_rate', 'unsubscribe_rate'],
};

const EXPERIMENT_STATUS = {
  RUNNING: 'RUNNING',
  COMPLETED: 'COMPLETED',
  PAUSED: 'PAUSED',
};

function safeJsonParse(value, fallback = null) {
  if (value === null || value === undefined || value === '') return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function getOptionalUser(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;

  try {
    const decoded = verifyToken(header.slice(7));
    return db
      .prepare('SELECT id, email, username, created_at FROM users WHERE id = ?')
      .get(decoded.sub) || null;
  } catch {
    return null;
  }
}

function normalizeWhitespace(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function normalizePlatformName(value) {
  const raw = normalizeWhitespace(value);
  if (!raw) return '';
  const compact = raw.toLowerCase().replace(/\s+/g, '');
  if (compact.includes('xiaohongshu') || compact.includes('rednote') || compact.includes('小红书')) return '小红书';
  if (compact.includes('朋友圈') || compact.includes('moments') || compact.includes('wechatmoments')) return '朋友圈';
  if (compact.includes('视频号')) return '视频号';
  if (compact.includes('抖音') || compact.includes('douyin') || compact.includes('shorts') || compact.includes('reels') || compact.includes('短视频') || compact.includes('视频')) return '视频';
  if (compact.includes('社群') || compact.includes('群聊') || compact.includes('群发') || compact.includes('community')) return '社群';
  if (compact.includes('公众号') || compact.includes('wechat') || compact.includes('weixin')) return '公众号';
  return raw;
}

function normalizeMetricValue(value, fallback = 0) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getUserContentStorageSnapshot(userId) {
  const jobs = db
    .prepare('SELECT name, input_json, output_json FROM jobs WHERE user_id = ? ORDER BY created_at DESC')
    .all(userId);
  const favorites = db
    .prepare('SELECT title, excerpt, content_html FROM favorites WHERE user_id = ? ORDER BY created_at DESC')
    .all(userId);

  const assets = [
    ...jobs.map((item) => ({ type: 'job', ...item })),
    ...favorites.map((item) => ({ type: 'favorite', ...item })),
  ];
  const bytesUsed = assets.reduce((total, item) => total + Buffer.byteLength(JSON.stringify(item), 'utf8'), 0);

  return {
    bytesUsed,
    itemCount: assets.length,
    breakdown: {
      jobs: jobs.length,
      favorites: favorites.length,
    },
    updated_at: new Date().toISOString(),
  };
}

function buildFeedbackSignature(summary = {}) {
  const counts = summary.counts || {};
  return [
    summary.lastAction || 'none',
    summary.upCount || 0,
    summary.downCount || 0,
    summary.totalSignals || 0,
    counts.feedback || 0,
    counts.share_job || 0,
    counts.export_job_json || 0,
    counts.favorite_draft || 0,
  ].join('|');
}

function buildProfileRecommendationsForUser(userId) {
  const ev = db
    .prepare('SELECT name, meta_json FROM analytics_events WHERE user_id = ? ORDER BY created_at DESC LIMIT 200')
    .all(userId);
  const platformHits = new Map();
  for (const e of ev) {
    try {
      const meta = JSON.parse(e.meta_json || '{}');
      const p = meta.platform_used || meta.platform || meta.target_platform;
      if (p) platformHits.set(p, (platformHits.get(p) || 0) + 1);
    } catch {
      // ignore
    }
  }
  const topPlatform = Array.from(platformHits.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || '小红书';

  const merchantProfileRow = db
    .prepare('SELECT profile_json FROM merchant_profiles WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1')
    .get(userId);
  const merchantProfile = safeJsonParse(merchantProfileRow?.profile_json, {}) || {};

  const lastJob = db
    .prepare('SELECT input_json FROM jobs WHERE user_id = ? ORDER BY created_at DESC LIMIT 1')
    .get(userId);
  const lastInput = lastJob?.input_json ? JSON.parse(lastJob.input_json) : {};

  return {
    defaults: {
      goal: lastInput.goal || merchantProfile?.history?.slice(-1)[0]?.objective?.goal || '拉新',
      style: lastInput.style || merchantProfile?.preferences?.tone || '自然',
      audience: lastInput.audience || merchantProfile?.preferences?.audience || '年轻白领',
      platforms: Array.isArray(lastInput.platforms) && lastInput.platforms.length
        ? lastInput.platforms
        : merchantProfile?.preferences?.platform_mix?.length
          ? merchantProfile.preferences.platform_mix
          : [topPlatform, '朋友圈'],
    },
    reasons: [
      `基于最近使用行为：最常使用的平台为“${topPlatform}”。`,
      merchantProfile?.learning?.best_version_id
        ? `基于商家长期画像：最近最佳版本为 ${merchantProfile.learning.best_version_id}。`
        : '基于最近一次任务输入：未使用目标/风格/人群以降低重复填写成本',
    ],
    merchantProfile,
    lastInput,
    topPlatform,
  };
}

function buildAssistantContextForUser(userId) {
  const recommendations = buildProfileRecommendationsForUser(userId);
  return {
    recommendations: {
      defaults: recommendations.defaults,
      reasons: recommendations.reasons,
    },
    merchantProfile: recommendations.merchantProfile,
    lastInput: recommendations.lastInput,
    topPlatform: recommendations.topPlatform,
  };
}

function resolveMerchantKey(input = {}) {
  const explicit = normalizeWhitespace(input.merchant_id || input.merchantKey || input.merchant_key || '');
  if (explicit) return explicit;
  const merchant = normalizeWhitespace(input.merchant || input.merchant_name || input.brand || '');
  if (merchant) return merchant;
  return 'default-merchant';
}

function inferPrimaryMetric(input = {}) {
  const explicit = normalizeWhitespace(input.primary_metric || input.primaryMetric || '');
  if (explicit) return explicit;
  return OPTIMIZATION_OBJECTIVE.primary_metric;
}

function extractChannelList(input = {}, drafts = []) {
  const inputPlatforms = Array.isArray(input.platforms) ? input.platforms.map((item) => normalizePlatformName(item)) : [];
  const draftPlatforms = Array.isArray(drafts) ? drafts.map((draft) => normalizePlatformName(draft?.platform)) : [];
  return uniqueStrings([...inputPlatforms, ...draftPlatforms]);
}

function scoreDraftVariant(draft, { goal = '', feedbackSummary = {}, input = {}, channel = '' } = {}) {
  const content = normalizeWhitespace(draft?.content);
  const platform = normalizePlatformName(channel || draft?.platform);
  const lower = content.toLowerCase();
  const reasons = [];
  let score = 48;

  if (!content) {
    return { score: 0, reasons: ['内容为空'] };
  }

  if (/(回复|私信|加群|领取|咨询|预约|下单|点击|扫码|关注|转发|进群)/.test(content)) {
    score += 18;
    reasons.push('包含明确 CTA');
  }
  if (/(限时|优惠|折扣|满减|赠送|秒杀|福利|券|特价|立减|活动)/.test(content)) {
    score += 12;
    reasons.push('具备价格/促销锚点');
  }
  if (/(好评|推荐|种草|口碑|分享|热卖|爆款|人气|真实)/.test(content)) {
    score += 8;
    reasons.push('有社会证明');
  }
  if (/(痛点|问题|解决|方案|效果|对比|原因|收益|价值)/.test(content)) {
    score += 6;
    reasons.push('问题-方案结构清晰');
  }

  if (platform === '小红书' && /#[^#\s]+/.test(content)) {
    score += 6;
    reasons.push('标签利于搜索与收藏');
  }
  if (platform === '视频' && /(镜头|口播|脚本|BGM|前三秒|画面)/.test(content)) {
    score += 6;
    reasons.push('具备视频化表达');
  }
  if (platform === '朋友圈' && /(熟人|分享|轻松|真实|日常|体验)/.test(content)) {
    score += 4;
    reasons.push('朋友圈语境自然');
  }

  const length = content.length;
  if (length >= 50 && length <= 160) {
    score += 8;
    reasons.push('长度适中');
  } else if (length > 220) {
    score -= 6;
    reasons.push('过长，阅读负担偏高');
  } else if (length < 30) {
    score -= 4;
    reasons.push('过短，信息不够完整');
  }

  if (normalizeWhitespace(goal).includes('转化') && /(优惠|福利|限时|领取|咨询)/.test(content)) {
    score += 6;
    reasons.push('匹配转化目标');
  }

  if (feedbackSummary.downCount > feedbackSummary.upCount && /(简短|直接|先给结果|先给利益点)/.test(content)) {
    score += 4;
    reasons.push('对负反馈做了收敛');
  }

  if (/^#/.test(content) || /【.+】/.test(content)) {
    score += 3;
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  return {
    score,
    reasons,
    text: content,
    platform,
    version_id: normalizeWhitespace(draft?.version || draft?.version_id || platform || 'v1') || 'v1',
  };
}

function inferNextVariable(bestDraftScore, feedbackSummary = {}, input = {}) {
  const channel = normalizePlatformName(bestDraftScore?.platform || '');
  const reasons = bestDraftScore?.reasons || [];
  if (!reasons.some((item) => item.includes('CTA'))) return 'cta_position';
  if (!reasons.some((item) => item.includes('价格'))) return normalizeWhitespace(input.goal || '').includes('转化') ? 'price_anchor' : 'offer_strength';
  if (!reasons.some((item) => item.includes('社会证明'))) return 'social_proof';
  if (feedbackSummary.downCount > feedbackSummary.upCount) return 'hook_strength';
  if (channel === '小红书') return 'search_keywords';
  if (channel === '视频') return 'opening_hook';
  return 'message_density';
}

function scoreOptimizationOutcome({ input = {}, output = {}, feedbackSummary = {}, previousOutput = {} } = {}) {
  const drafts = Array.isArray(output.drafts) ? output.drafts : [];
  const channels = extractChannelList(input, drafts);
  const draftScores = drafts.map((draft) => scoreDraftVariant(draft, { goal: input.goal, feedbackSummary, input, channel: draft?.platform }));
  const orderedScores = draftScores.sort((a, b) => b.score - a.score);
  const best = orderedScores[0] || {
    score: 0,
    reasons: ['无可评分草稿'],
    version_id: 'v1',
    platform: channels[0] || '多平台',
    text: '',
  };
  const previousDecision = previousOutput.loop?.decision || {};
  const previousBestScore = normalizeMetricValue(previousDecision.best_score, 0) || normalizeMetricValue(previousDecision.score, 0);
  const scoreDelta = Math.round((best.score - previousBestScore) * 10) / 10;
  const feedbackSignature = buildFeedbackSignature(feedbackSummary);
  const previousSignature = String(previousOutput.loop?.feedback_signature || '').trim();
  const signalCount = Number(feedbackSummary.totalSignals || 0);
  const signalStrength = Number(feedbackSummary.upCount || 0) + Number(feedbackSummary.downCount || 0);
  const thresholdMet = signalCount >= 2 && signalStrength >= 2;
  const significantChange = !previousSignature || previousSignature !== feedbackSignature;
  const autoRegenerate = thresholdMet && significantChange && Number(previousOutput.loop?.regen_count || 0) < 3;
  const nextVariable = inferNextVariable(best, feedbackSummary, input);

  return {
    objective: OPTIMIZATION_OBJECTIVE,
    best_version_id: best.version_id,
    best_platform: best.platform,
    best_score: best.score,
    score_delta_vs_previous: scoreDelta,
    should_keep: scoreDelta >= 5 || (!previousSignature && best.score >= 65),
    decision_mode: autoRegenerate ? 'auto' : 'manual',
    can_auto_regenerate: autoRegenerate,
    next_variable,
    reasons: best.reasons,
    version_scores: orderedScores,
    feedback_signature: feedbackSignature,
    threshold: {
      signal_count: signalCount,
      signal_strength: signalStrength,
      significant_change: significantChange,
    },
    compare_with_previous: previousBestScore ? {
      previous_best_score: previousBestScore,
      delta: scoreDelta,
    } : null,
  };
}

function buildExperimentPayload({ jobId, sourceJobId = null, userId, input = {}, output = {}, feedbackSummary = {}, decision = {} }) {
  const drafts = Array.isArray(output.drafts) ? output.drafts : [];
  const channels = extractChannelList(input, drafts);
  const variants = drafts.map((draft) => ({
    version_id: normalizeWhitespace(draft?.version || draft?.version_id || 'v1') || 'v1',
    channel: normalizePlatformName(draft?.platform) || channels[0] || '多平台',
    audience: normalizeWhitespace(input.audience || input.target_audience || '未指定'),
    action: 'content_publish',
    content: normalizeWhitespace(draft?.content),
    score: decision.version_scores?.find((item) => item.version_id === (normalizeWhitespace(draft?.version || draft?.version_id || 'v1') || 'v1') && item.platform === normalizePlatformName(draft?.platform))?.score ?? null,
  }));

  return {
    id: `ex_${nanoid(12)}`,
    user_id: userId,
    job_id: jobId,
    source_job_id: sourceJobId || null,
    merchant_key: resolveMerchantKey(input),
    goal: normalizeWhitespace(input.goal || input.campaign || '营销优化'),
    primary_metric: inferPrimaryMetric(input),
    secondary_metrics_json: JSON.stringify(OPTIMIZATION_OBJECTIVE.secondary_metrics),
    guardrails_json: JSON.stringify(OPTIMIZATION_OBJECTIVE.guardrails),
    variants_json: JSON.stringify(variants),
    status: decision.can_auto_regenerate ? EXPERIMENT_STATUS.RUNNING : EXPERIMENT_STATUS.COMPLETED,
    winner_version_id: decision.best_version_id || null,
    decision_json: JSON.stringify({
      ...decision,
      feedback_summary: feedbackSummary,
      source_job_id: sourceJobId || null,
    }),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

function upsertMerchantProfileFromJob({ jobId, userId, input = {}, output = {}, decision = {}, feedbackSummary = {}, experiment = null }) {
  const merchantKey = resolveMerchantKey(input);
  const drafts = Array.isArray(output.drafts) ? output.drafts : [];
  const draftPlatforms = extractDraftPlatforms(drafts);
  const existingRow = db.prepare('SELECT profile_json FROM merchant_profiles WHERE user_id = ? AND merchant_id = ?').get(userId, merchantKey);
  const existingProfile = safeJsonParse(existingRow?.profile_json, {}) || {};
  const strategy = output.stages?.strategy?.output || {};
  const growth = output.stages?.growth?.output || {};
  const topDraft = drafts.find((draft) => normalizeWhitespace(draft?.content)) || drafts[0] || null;
  const profile = {
    merchant_key: merchantKey,
    preferences: {
      tone: normalizeWhitespace(input.style || existingProfile?.preferences?.tone || '自然'),
      price_anchor: /\b(\d+\.?\d*)\s*[元¥]/.test(String(input.note || '')) ? String(input.note).match(/\b(\d+\.?\d*)\s*[元¥]/)?.[0] : existingProfile?.preferences?.price_anchor || '中位价格带',
      cta: decision.reasons?.includes('包含明确 CTA') ? '强 CTA' : existingProfile?.preferences?.cta || '低门槛咨询',
      platform_mix: uniqueStrings([...draftPlatforms, ...(Array.isArray(input.platforms) ? input.platforms : [])]),
      publish_window: Array.isArray(strategy.cadence) && strategy.cadence.length ? strategy.cadence[0] : existingProfile?.preferences?.publish_window || '午间/晚间',
      best_hook: snippet(topDraft?.content || output.stages?.optimization?.output?.tips?.[0] || '', 40),
    },
    learning: {
      last_job_id: jobId,
      last_experiment_id: experiment?.id || existingProfile?.learning?.last_experiment_id || null,
      last_score: decision.best_score || existingProfile?.learning?.last_score || 0,
      best_version_id: decision.best_version_id || existingProfile?.learning?.best_version_id || null,
      best_platform: decision.best_platform || existingProfile?.learning?.best_platform || null,
      next_variable: decision.next_variable || existingProfile?.learning?.next_variable || null,
      keep_recommendation: !!decision.should_keep,
      score_delta_vs_previous: decision.score_delta_vs_previous || 0,
    },
    history: [
      ...(Array.isArray(existingProfile?.history) ? existingProfile.history : []),
      {
        job_id: jobId,
        experiment_id: experiment?.id || null,
        score: decision.best_score || 0,
        delta: decision.score_delta_vs_previous || 0,
        primary_metric: experiment?.primary_metric || OPTIMIZATION_OBJECTIVE.primary_metric,
        objective: decision.objective || OPTIMIZATION_OBJECTIVE,
        created_at: new Date().toISOString(),
      },
    ].slice(-20),
    last_growth_actions: Array.isArray(growth.suggestions) ? growth.suggestions.map((item) => item?.action).filter(Boolean).slice(0, 5) : [],
    updated_at: new Date().toISOString(),
  };

  db.prepare(
    `INSERT INTO merchant_profiles (id, user_id, merchant_id, profile_json, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, merchant_id) DO UPDATE SET
       profile_json = excluded.profile_json,
       updated_at = excluded.updated_at`
  ).run(`mp_${nanoid(12)}`, userId, merchantKey, JSON.stringify(profile), profile.updated_at);

  return profile;
}

function persistExperimentRecord(experiment) {
  db.prepare(
    `INSERT INTO experiments (
       id, user_id, job_id, source_job_id, merchant_key, goal, primary_metric,
       secondary_metrics_json, guardrails_json, variants_json, status, winner_version_id,
       decision_json, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(job_id) DO UPDATE SET
       source_job_id = excluded.source_job_id,
       merchant_key = excluded.merchant_key,
       goal = excluded.goal,
       primary_metric = excluded.primary_metric,
       secondary_metrics_json = excluded.secondary_metrics_json,
       guardrails_json = excluded.guardrails_json,
       variants_json = excluded.variants_json,
       status = excluded.status,
       winner_version_id = excluded.winner_version_id,
       decision_json = excluded.decision_json,
       updated_at = excluded.updated_at`
  ).run(
    experiment.id,
    experiment.user_id,
    experiment.job_id,
    experiment.source_job_id,
    experiment.merchant_key,
    experiment.goal,
    experiment.primary_metric,
    experiment.secondary_metrics_json,
    experiment.guardrails_json,
    experiment.variants_json,
    experiment.status,
    experiment.winner_version_id,
    experiment.decision_json,
    experiment.created_at,
    experiment.updated_at
  );
  return experiment;
}

function buildExperimentDecisionPayload({ input = {}, output = {}, feedbackSummary = {}, previousOutput = {} } = {}) {
  const decision = scoreOptimizationOutcome({ input, output, feedbackSummary, previousOutput });
  const bestVersion = decision.version_scores[0] || null;
  const previousBestScore = decision.compare_with_previous?.previous_best_score || 0;
  const winner = decision.best_version_id
    ? decision.version_scores.find((item) => item.version_id === decision.best_version_id) || null
    : null;
  const outcome = {
    ...decision,
    best_version: winner,
    previous_best_score: previousBestScore,
    improvement_from_previous: decision.compare_with_previous?.delta || 0,
    keep_reason: decision.should_keep ? '本轮结果优于上一版，建议保留' : '本轮结果尚不足以替换上一版',
    next_variable: decision.next_variable,
    best_version_summary: winner ? {
      version_id: winner.version_id,
      platform: winner.platform,
      score: winner.score,
      reasons: winner.reasons,
    } : null,
  };
  return outcome;
}

function buildSeedExperimentDecision() {
  return {
    objective: OPTIMIZATION_OBJECTIVE,
    best_version_id: null,
    best_platform: null,
    best_score: 0,
    score_delta_vs_previous: 0,
    should_keep: false,
    decision_mode: 'manual',
    can_auto_regenerate: false,
    next_variable: 'cta_position',
    reasons: [],
    version_scores: [],
    feedback_signature: '',
    threshold: {
      signal_count: 0,
      signal_strength: 0,
      significant_change: false,
    },
    compare_with_previous: null,
    best_version: null,
    previous_best_score: 0,
    improvement_from_previous: 0,
    keep_reason: '等待真实反馈后再做判断',
    best_version_summary: null,
  };
}

function uniqueStrings(values) {
  return Array.from(new Set((values || []).map((value) => normalizeWhitespace(value)).filter(Boolean)));
}

function snippet(text, maxLength) {
  const plain = normalizeWhitespace(text);
  if (!plain) return '';
  return plain.length > maxLength ? `${plain.slice(0, maxLength)}…` : plain;
}

function extractDraftPlatforms(drafts) {
  return uniqueStrings((drafts || []).map((draft) => normalizePlatformName(draft?.platform)));
}

function pickRepresentativeDraft(drafts, platform) {
  const normalizedPlatform = normalizePlatformName(platform);
  const candidates = (drafts || []).filter((draft) => normalizePlatformName(draft?.platform) === normalizedPlatform);
  return candidates.find((draft) => normalizeWhitespace(draft?.content)) || candidates[0] || null;
}

function analyzeDrafts(drafts) {
  const texts = (drafts || []).map((draft) => normalizeWhitespace(draft?.content)).filter(Boolean);
  const joined = texts.join('\n');
  const totalLength = texts.reduce((sum, text) => sum + text.length, 0);
  const averageLength = texts.length ? Math.round(totalLength / texts.length) : 0;
  return {
    averageLength,
    hasHashtags: /#[^#\s]+/.test(joined),
    hasCTA: /(回复|私信|加群|领取|咨询|预约|下单|点击|扫码|关注|转发|进群)/.test(joined),
    hasPromotion: /(限时|优惠|折扣|满减|赠送|秒杀|福利|券|特价|立减|活动)/.test(joined),
    hasSocialProof: /(好评|推荐|种草|口碑|分享|热卖|爆款|人气|真实)/.test(joined),
    hasVideo: /(00:\d+|画面|台词|镜头|脚本|短视频|BGM|口播)/.test(joined),
    primaryMessage: snippet(texts[0] || joined, 80),
  };
}

function buildCadence(platforms, analysis) {
  const steps = [];
  const platformSet = new Set(platforms);

  if (platformSet.has('小红书')) steps.push('首发发布', '24小时二次优化', 'D+2私信承接');
  if (platformSet.has('朋友圈')) steps.push('午间首发', '晚间二次触达', 'D+1熟人扩散');
  if (platformSet.has('视频')) steps.push('前三秒强钩子', '首发2小时评论置顶', 'D+1复盘补发');
  if (platformSet.has('社群')) steps.push('群公告首发', '2小时内答疑', 'D+1复购唤醒');
  if (platformSet.has('公众号')) steps.push('标题预热', '正文承接转化', '次日社群复投');
  if (platformSet.has('视频号')) steps.push('视频号同步分发', '直播/私信承接', 'D+1复盘优化');

  if (platforms.length > 1) {
    steps.unshift(`按 ${platforms.join(' → ')} 的顺序做接力分发`);
  }
  if (analysis.hasPromotion) {
    steps.push('把优惠信息前置到首屏或评论区置顶');
  }

  return uniqueStrings(steps).slice(0, 4);
}

function buildGrowthActions({ platforms, drafts, analysis, goods, sellingPoints, topDraft }) {
  const actions = [];
  const draftByPlatform = new Map();
  for (const platform of platforms) {
    const draft = pickRepresentativeDraft(drafts, platform);
    if (draft) draftByPlatform.set(platform, draft);
  }

  const topSellingPoint = normalizeWhitespace(sellingPoints?.[0]) || analysis.primaryMessage || normalizeWhitespace(goods) || '核心卖点';

  if (platforms.length > 1) {
    actions.push({
      type: '跨平台接力',
      channel: '全渠道',
      action: `统一主卖点“${topSellingPoint}”，按 ${platforms.join(' → ')} 的顺序接力分发`,
      why: '避免不同平台说法分散，让同一个内容母版覆盖更多触点',
      status: 'TODO',
    });
  }

  for (const platform of platforms) {
    const draft = draftByPlatform.get(platform) || topDraft || drafts[0] || null;
    const draftSummary = snippet(draft?.content || '', 28) || topSellingPoint;

    if (platform === '小红书') {
      actions.push({
        type: '种草引流',
        channel: '小红书',
        action: `把“${draftSummary}”放在标题和首段，末尾加评论区口令承接收藏与私信`,
        why: '小红书更适合用搜索和收藏承接高意向用户',
        status: 'TODO',
      });
      actions.push({
        type: '私信转化',
        channel: '私域',
        action: '整理 3 个高频问题的标准回复，统一用私信或置顶评论承接',
        why: '减少用户犹豫，缩短从种草到成交的路径',
        status: 'TODO',
      });
      continue;
    }

    if (platform === '朋友圈') {
      actions.push({
        type: '熟人触达',
        channel: '朋友圈',
        action: `用“${draftSummary}”做一条轻分享文案，结尾补一个低门槛咨询入口`,
        why: '朋友圈适合用熟人语境建立信任，再把有兴趣的人导向私聊',
        status: 'TODO',
      });
      continue;
    }

    if (platform === '视频') {
      actions.push({
        type: '短视频承接',
        channel: '视频平台',
        action: '把结果点放在前三秒，评论区置顶领取入口或咨询口令',
        why: '视频内容需要先抓住注意力，再快速导向下一步动作',
        status: 'TODO',
      });
      actions.push({
        type: '二次分发',
        channel: '视频号/抖音',
        action: `把“${draftSummary}”压缩成 15~30 秒口播版，补一条更短的转化版`,
        why: '短视频场景更适合把同一卖点做成不同长度的版本',
        status: 'TODO',
      });
      continue;
    }

    if (platform === '社群') {
      actions.push({
        type: '社群承接',
        channel: '社群',
        action: '将最强转化版本拆成群公告、FAQ 和复购提醒三段内容',
        why: '社群需要先答疑再促单，适合分阶段推进',
        status: 'TODO',
      });
      continue;
    }

    if (platform === '公众号') {
      actions.push({
        type: '长文承接',
        channel: '公众号',
        action: `用“${draftSummary}”做标题或导语，再补案例/参数/对比，最后给出明确 CTA`,
        why: '公众号适合承接更完整的决策信息，强化解释和信任',
        status: 'TODO',
      });
      continue;
    }

    actions.push({
      type: '补充触达',
      channel: platform,
      action: `围绕“${draftSummary}”补一条 ${platform} 适配版内容，并保留统一的咨询入口`,
      why: '保持主卖点一致，便于后续复用和追踪转化',
      status: 'TODO',
    });
  }

  if (analysis.hasPromotion) {
    actions.push({
      type: '优惠前置',
      channel: '私域',
      action: '把优惠/领取信息放到首屏、评论区置顶和私信自动回复里',
      why: '促销信息应该尽量前置，减少用户阅读成本',
      status: 'TODO',
    });
  } else if (analysis.hasCTA) {
    actions.push({
      type: '转化补位',
      channel: '私域',
      action: '保留一个低门槛的咨询入口，例如关键词回复、表单预约或群内问答',
      why: '即使没有强促销，也要让用户有明确的下一步动作',
      status: 'TODO',
    });
  } else {
    actions.push({
      type: '转化补位',
      channel: '私域',
      action: '补一个明确的咨询入口，并把卖点拆成 1 句利益点 + 1 句证据',
      why: '当前文案偏展示型，需要补足承接和行动路径',
      status: 'TODO',
    });
  }

  return actions.slice(0, 5);
}

function estimateUplift(platforms, analysis, actionCount) {
  let score = 7.2 + platforms.length * 1.4 + actionCount * 0.6;
  if (analysis.hasCTA) score += 1.2;
  if (analysis.hasPromotion) score += 1.6;
  if (analysis.hasHashtags) score += 0.6;
  if (analysis.hasVideo) score += 0.8;
  if (analysis.hasSocialProof) score += 0.5;
  return Math.max(6, Math.min(18, Math.round(score * 10) / 10));
}

function buildGrowthPlanFromJobRecord(jobId, input = {}, output = {}) {
  const drafts = Array.isArray(output.drafts) ? output.drafts.filter((draft) => draft && typeof draft === 'object') : [];
  const stageGrowth = output.stages?.growth?.output || {};
  const stageStrategy = output.stages?.strategy?.output || {};
  const inputPlatforms = Array.isArray(input.platforms) ? input.platforms.map((platform) => normalizePlatformName(platform)).filter(Boolean) : [];
  const draftPlatforms = extractDraftPlatforms(drafts);
  const platforms = uniqueStrings([...inputPlatforms, ...draftPlatforms]);
  if (!platforms.length) platforms.push('多平台');

  const analysis = analyzeDrafts(drafts);
  const sellingPoints = Array.isArray(stageStrategy.selling_points) ? stageStrategy.selling_points : [];
  const topDraft = drafts.find((draft) => normalizeWhitespace(draft?.content)) || drafts[0] || null;
  const goal = normalizeWhitespace(input.goal) || (platforms.includes('社群') ? '私域沉淀' : analysis.hasPromotion ? '促转化' : '拉新');
  const cadence = buildCadence(platforms, analysis);
  const actions = buildGrowthActions({ platforms, drafts, analysis, goods: input.goods, sellingPoints, topDraft });
  const hookPlatform = platforms[0] || '多平台';
  const hookSource = topDraft ? snippet(topDraft.content, 56) : analysis.primaryMessage;
  const hook = (() => {
    if (hookPlatform === '小红书') {
      return `把“${hookSource || '核心卖点'}”放在标题和首段，结尾用评论区口令承接私信。`;
    }
    if (hookPlatform === '朋友圈') {
      return `用“${hookSource || '核心卖点'}”做熟人语境分享，结尾补一个低门槛咨询入口。`;
    }
    if (hookPlatform === '视频') {
      return '把结果点放在前三秒，评论区置顶领取入口或咨询口令。';
    }
    if (hookPlatform === '社群') {
      return '把内容拆成群公告、FAQ 和复购提醒三段，先答疑再促单。';
    }
    if (hookPlatform === '公众号') {
      return `用“${hookSource || '核心卖点'}”做导语，再补案例和证据，最后给出明确 CTA。`;
    }
    return `围绕“${hookSource || '核心卖点'}”统一口径，在最适合的平台先完成首轮承接。`;
  })();

  const contentInsights = [
    `已识别 ${drafts.length} 条草稿，平均长度约 ${analysis.averageLength} 字。`,
    analysis.hasCTA ? '文案里已经有明确转化口令，适合直接做承接动作。' : '文案转化口令偏弱，建议补充领取、咨询或私信入口。',
    platforms.length > 1 ? `平台组合为 ${platforms.join(' / ')}，适合按接力分发而不是单点发布。` : `当前聚焦 ${platforms[0]}，建议围绕单平台最优表达做深挖。`,
  ];
  if (analysis.hasPromotion) contentInsights.push('内容包含促销语义，优惠信息应前置到首屏或评论区置顶。');
  if (analysis.hasHashtags) contentInsights.push('草稿里有标签信号，适合继续放大搜索与收藏。');

  const estimatedUplift = estimateUplift(platforms, analysis, actions.length);
  const sourceSuggestions = Array.isArray(stageGrowth.suggestions) ? stageGrowth.suggestions : [];

  return {
    job_id: jobId,
    title: `经营协同建议 · ${normalizeWhitespace(input.goods) || platforms[0] || '生成结果'}`,
    goal,
    platforms,
    primary_platform: platforms[0],
    cadence,
    hook,
    summary: `${platforms.join(' / ')} 组合下，建议围绕“${analysis.primaryMessage || hookSource || '核心卖点'}”做接力分发与私域承接。`,
    content_insights: contentInsights,
    actions,
    source_suggestions: sourceSuggestions,
    estimated_uplift: estimatedUplift,
    created_at: new Date().toISOString(),
  };
}

function collectJobFeedbackSummary(jobId, userId) {
  const rows = db
    .prepare(
      `SELECT name, path, platform, status, meta_json, created_at
       FROM analytics_events
       WHERE user_id = ?
       ORDER BY created_at ASC`
    )
    .all(userId);

  const signals = [];
  for (const row of rows) {
    const meta = safeJsonParse(row.meta_json, {}) || {};
    const metaJobId = String(meta.job_id || meta.source_job_id || meta.regen_job_id || meta.target_job_id || '').trim();
    if (metaJobId !== jobId) continue;

    const action = String(meta.action || meta.event_action || row.name || '').trim();
    if (!action) continue;
    if (!LOOP_SIGNAL_ACTIONS.has(action)) continue;

    const metricValue = normalizeMetricValue(meta.metric_value ?? meta.metricValue, 0);
    const timestamp = String(meta.timestamp || row.created_at || new Date().toISOString()).trim();

    signals.push({
      action,
      job_id: metaJobId || null,
      source_job_id: String(meta.source_job_id || '').trim() || null,
      version_id: String(meta.version_id || meta.version || '').trim() || null,
      channel: String(meta.channel || row.platform || '').trim() || null,
      audience: String(meta.audience || '').trim() || null,
      metric_value: metricValue,
      duration: normalizeMetricValue(meta.duration ?? meta.duration_seconds, 0),
      cost: normalizeMetricValue(meta.cost, 0),
      value: meta.value || meta.result || '',
      reason: meta.reason || meta.note || '',
      created_at: timestamp,
      path: row.path,
      platform: row.platform,
      status: row.status,
      meta,
    });
  }

  const counts = {};
  let lastSignalAt = null;
  let lastAction = null;
  let lastFeedback = null;
  let upCount = 0;
  let downCount = 0;

  for (const signal of signals) {
    counts[signal.action] = (counts[signal.action] || 0) + 1;
    lastSignalAt = signal.created_at;
    lastAction = signal.action;
    if (signal.action === 'feedback') {
      lastFeedback = {
        value: signal.value || '',
        reason: signal.reason || '',
        created_at: signal.created_at,
      };
      if (signal.value === 'up') upCount += 1;
      if (signal.value === 'down') downCount += 1;
    }
    if (['complaint', 'unsubscribe', 'cancel_subscription', 'report_spam', 'negative_feedback'].includes(signal.action)) {
      downCount += 1;
    }
  }

  const totalMetricValue = signals.reduce((sum, signal) => sum + (Number.isFinite(signal.metric_value) ? signal.metric_value : 0), 0);
  const feedbackSignature = buildFeedbackSignature({
    totalSignals: signals.length,
    lastAction,
    upCount,
    downCount,
    counts,
  });

  return {
    totalSignals: signals.length,
    counts,
    upCount,
    downCount,
    lastSignalAt,
    lastAction,
    lastFeedback,
    totalMetricValue,
    feedbackSignature,
    signals: signals.slice(-20),
  };
}

function buildLoopState({ jobId, jobStatus, input = {}, output = {}, feedbackSummary = null }) {
  const regen = input.regeneration || {};
  const persisted = output.loop || {};
  const summary = feedbackSummary || { totalSignals: 0, counts: {}, signals: [] };
  const regenCount = Number(regen.regen_count ?? persisted.regen_count ?? 0);
  const sourceJobId = String(regen.source_job_id || persisted.source_job_id || '').trim();
  const lastProcessedSignalAt = regen.last_signal_at || persisted.last_signal_at || null;
  const previousSignature = String(persisted.feedback_signature || regen.feedback_signature || '').trim();
  const currentSignature = summary.feedbackSignature || buildFeedbackSignature(summary);
  const hasSignals = Number(summary.totalSignals || 0) > 0;
  const hasNewSignal = !!summary.lastSignalAt && (!lastProcessedSignalAt || summary.lastSignalAt > lastProcessedSignalAt);
  const thresholdMet = Number(summary.totalSignals || 0) >= 2;
  const significantChange = !!currentSignature && currentSignature !== previousSignature;

  let phase = 'feedback';
  if (sourceJobId && String(jobStatus || '').toLowerCase() === 'running') {
    phase = 'regen';
  } else if (sourceJobId) {
    phase = 'verify';
  } else if (hasSignals && hasNewSignal) {
    phase = 'optimize';
  }

  const canRegenerate = hasSignals && hasNewSignal && thresholdMet && significantChange && regenCount < 3;
  let blockReason = '';
  if (!hasSignals) {
    blockReason = '请先产生收藏、导出、分享或反馈等新信号，再执行闭环反向优化。';
  } else if (!thresholdMet) {
    blockReason = '当前反馈信号还不够稳定，至少需要两条有效信号后再进入自动迭代。';
  } else if (!hasNewSignal && regenCount > 0) {
    blockReason = '当前反馈已被上一轮优化使用过，等待新的反馈信号后再生成，避免无限循环。';
  } else if (!significantChange && regenCount > 0) {
    blockReason = '新反馈与上一轮信号模式过于接近，暂不自动重跑，避免重复迭代。';
  } else if (regenCount >= 3) {
    blockReason = '当前任务已达到最大迭代次数，已自动停止继续回环。';
  }

  return {
    job_id: jobId,
    source_job_id: sourceJobId || null,
    regen_count: regenCount,
    phase,
    status_label: phase === 'regen' ? '再生成中' : phase === 'verify' ? '待验证' : phase === 'optimize' ? '待反向优化' : '等待反馈',
    last_signal_at: summary.lastSignalAt || null,
    last_processed_signal_at: lastProcessedSignalAt || null,
    last_action: summary.lastAction || null,
    last_feedback: summary.lastFeedback || null,
    total_signals: summary.totalSignals || 0,
    counts: summary.counts || {},
    up_count: summary.upCount || 0,
    down_count: summary.downCount || 0,
    total_metric_value: summary.totalMetricValue || 0,
    feedback_signature: currentSignature,
    objective: persisted.objective || input.objective || OPTIMIZATION_OBJECTIVE,
    best_score: normalizeMetricValue(persisted.best_score || persisted.decision?.best_score, 0),
    best_version_id: persisted.best_version_id || persisted.decision?.best_version_id || null,
    decision_mode: persisted.decision_mode || persisted.decision?.decision_mode || 'manual',
    next_variable: persisted.decision?.next_variable || persisted.next_variable || null,
    experiment_id: persisted.experiment_id || persisted.decision?.experiment_id || null,
    signals: summary.signals || [],
    can_regenerate: canRegenerate,
    block_reason: blockReason,
    feedback_summary: summary,
    decision: persisted.decision || null,
  };
}

function buildLineageSnapshot(row) {
  const input = safeJsonParse(row.input_json, {}) || {};
  const output = safeJsonParse(row.output_json, {}) || {};
  const loop = output.loop || {};
  const decision = loop.decision || {};
  const drafts = Array.isArray(output.drafts) ? output.drafts : [];
  const stages = output.stages || {};
  const topDraft = String(drafts[0]?.content || '').trim();
  const optimizationTips = Array.isArray(stages.optimization?.output?.tips) ? stages.optimization.output.tips : [];
  const growthSuggestions = Array.isArray(stages.growth?.output?.suggestions) ? stages.growth.output.suggestions : [];
  const platforms = Array.from(new Set(drafts.map((draft) => String(draft.platform || '').trim()).filter(Boolean)));
  const feedbackSummary = loop.feedback_summary || input.feedback_context || {};
  const focusLabels = [];

  if (topDraft) focusLabels.push(platforms.length > 1 ? '多平台内容' : '文案输出');
  if (optimizationTips.length) focusLabels.push('反向优化');
  if (growthSuggestions.length) focusLabels.push('私域建议');
  if (Number(feedbackSummary.totalSignals || 0) > 0 || input.regeneration) focusLabels.push('反馈驱动');
  if (!focusLabels.length) focusLabels.push('结构化输入');

  const summarySource = topDraft || optimizationTips[0] || growthSuggestions[0]?.action || input.note || input.goal || row.name || '';

  return {
    id: row.id,
    name: row.name,
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
    iteration: Number(loop.regen_count || 0) + 1,
    summary: String(summarySource).slice(0, 72),
    focus_labels: focusLabels,
    draft_count: drafts.length,
    platform_count: platforms.length,
    tip_count: optimizationTips.length,
    suggestion_count: growthSuggestions.length,
    signal_count: Number(feedbackSummary.totalSignals || 0),
    best_score: Number(loop.best_score || decision.best_score || 0),
    decision_mode: String(loop.decision_mode || decision.decision_mode || 'manual'),
    next_variable: String(loop.decision?.next_variable || decision.next_variable || ''),
    experiment_id: String(loop.experiment_id || input.experiment_id || '').trim() || null,
    source_job_id: String(loop.source_job_id || input.regeneration?.source_job_id || '').trim() || null,
  };
}

function describeLineageChange(current, previous) {
  if (!previous) return ['起始轮次'];

  const notes = [];
  if (current.summary && previous.summary && current.summary !== previous.summary) {
    notes.push(`摘要转向「${previous.summary.slice(0, 12)}」→「${current.summary.slice(0, 12)}」`);
  }
  if (current.platform_count !== previous.platform_count) {
    notes.push(`平台 ${previous.platform_count}→${current.platform_count}`);
  }
  if (current.tip_count !== previous.tip_count) {
    notes.push(`优化建议 ${previous.tip_count}→${current.tip_count}`);
  }
  if (current.suggestion_count !== previous.suggestion_count) {
    notes.push(`私域建议 ${previous.suggestion_count}→${current.suggestion_count}`);
  }
  if (current.signal_count !== previous.signal_count) {
    notes.push(`信号 ${previous.signal_count}→${current.signal_count}`);
  }
  if (current.best_score !== previous.best_score) {
    const delta = Math.round((current.best_score - previous.best_score) * 10) / 10;
    notes.push(`得分 ${previous.best_score}→${current.best_score}${delta ? ` (${delta >= 0 ? '+' : ''}${delta})` : ''}`);
  }
  if (current.decision_mode !== previous.decision_mode) {
    notes.push(`决策模式 ${previous.decision_mode}→${current.decision_mode}`);
  }
  if (current.next_variable && current.next_variable !== previous.next_variable) {
    notes.push(`下一变量 ${previous.next_variable || '无'}→${current.next_variable}`);
  }
  if (!notes.length) {
    notes.push('延续上一轮方向');
  }
  return notes.slice(0, 3);
}

function summarizeStageStats(output = {}) {
  const stages = output.stages || {};
  const drafts = Array.isArray(output.drafts) ? output.drafts : [];
  const strategy = stages.strategy?.output || {};
  const content = stages.content_generation?.output || {};
  const platform = stages.platform_adaptation?.output || {};
  const growth = stages.growth?.output || {};
  const optimization = stages.optimization?.output || {};
  return {
    strategy: {
      selling_points: Array.isArray(strategy.selling_points) ? strategy.selling_points.length : 0,
      cadence: Array.isArray(strategy.cadence) ? strategy.cadence.length : 0,
      keywords: Array.isArray(strategy.keywords) ? strategy.keywords.length : 0,
    },
    content: {
      versions: Object.keys(content.versions || {}).length,
      drafts: drafts.length,
    },
    platform: {
      platforms: Array.isArray(platform.platforms) ? platform.platforms.length : drafts.length,
      drafts: drafts.length,
    },
    growth: {
      suggestions: Array.isArray(growth.suggestions) ? growth.suggestions.length : 0,
      next_steps: Array.isArray(growth.next_steps) ? growth.next_steps.length : 0,
    },
    optimization: {
      tips: Array.isArray(optimization.tips) ? optimization.tips.length : 0,
      ab_hypotheses: Array.isArray(optimization.ab_hypotheses) ? optimization.ab_hypotheses.length : 0,
    },
  };
}

function compareStageStats(currentStats, previousStats) {
  const labelMap = {
    strategy: {
      selling_points: '卖点数',
      cadence: '节奏数',
      keywords: '关键词',
    },
    content: {
      versions: '版本数',
      drafts: '草稿数',
    },
    platform: {
      platforms: '平台数',
      drafts: '草稿数',
    },
    growth: {
      suggestions: '建议数',
      next_steps: '后续步骤',
    },
    optimization: {
      tips: '优化建议',
      ab_hypotheses: 'A/B 假设',
    },
  };
  const orderMap = {
    strategy: ['selling_points', 'cadence', 'keywords'],
    content: ['versions', 'drafts'],
    platform: ['platforms', 'drafts'],
    growth: ['suggestions', 'next_steps'],
    optimization: ['tips', 'ab_hypotheses'],
  };

  if (!previousStats) {
    return [
      { key: 'strategy', label: '策略', summary: '起始轮次', delta: [], current: currentStats.strategy || {}, previous: {} },
      { key: 'content', label: '内容', summary: '起始轮次', delta: [], current: currentStats.content || {}, previous: {} },
      { key: 'platform', label: '平台', summary: '起始轮次', delta: [], current: currentStats.platform || {}, previous: {} },
      { key: 'growth', label: '私域', summary: '起始轮次', delta: [], current: currentStats.growth || {}, previous: {} },
      { key: 'optimization', label: '优化', summary: '起始轮次', delta: [], current: currentStats.optimization || {}, previous: {} },
    ];
  }

  const stages = [
    ['strategy', '策略'],
    ['content', '内容'],
    ['platform', '平台'],
    ['growth', '私域'],
    ['optimization', '优化'],
  ];

  return stages.map(([key, label]) => {
    const current = currentStats[key] || {};
    const previous = previousStats[key] || {};
    const delta = [];
    const orderedFields = orderMap[key] || Object.keys(current);
    orderedFields.forEach((field) => {
      if (!(field in current) && !(field in previous)) return;
      const currentValue = Number(current[field] || 0);
      const previousValue = Number(previous[field] || 0);
      if (currentValue !== previousValue) {
        delta.push(`${labelMap[key]?.[field] || field} ${previousValue}→${currentValue}`);
      }
    });
    return {
      key,
      label,
      summary: delta.length ? delta.join(' · ') : '延续上一轮方向',
      delta,
      current,
      previous,
    };
  });
}

function getJobLineage(jobId, userId) {
  const current = db
    .prepare('SELECT id, name, status, input_json, output_json, created_at, updated_at FROM jobs WHERE id = ? AND user_id = ?')
    .get(jobId, userId);
  if (!current) return null;
  const currentSnapshot = buildLineageSnapshot(current);
  const currentInput = safeJsonParse(current.input_json, {}) || {};
  const currentOutput = safeJsonParse(current.output_json, {}) || {};
  const currentRegeneration = currentInput.regeneration || currentOutput.loop || {};
  const parentId = String(currentRegeneration.source_job_id || currentOutput.loop?.source_job_id || '').trim() || null;
  const ancestors = [];
  const ancestorRows = [];
  const visited = new Set([jobId]);
  let cursorId = parentId;
  let depth = 0;
  while (cursorId && depth < 8 && !visited.has(cursorId)) {
    visited.add(cursorId);
    const ancestor = db
      .prepare('SELECT id, name, status, created_at, updated_at, input_json, output_json FROM jobs WHERE id = ? AND user_id = ?')
      .get(cursorId, userId);
    if (!ancestor) break;
    ancestorRows.unshift(ancestor);
    const ancestorInput = safeJsonParse(ancestor.input_json, {}) || {};
    const ancestorOutput = safeJsonParse(ancestor.output_json, {}) || {};
    const ancestorRegen = ancestorInput.regeneration || ancestorOutput.loop || {};
    cursorId = String(ancestorRegen.source_job_id || ancestorOutput.loop?.source_job_id || '').trim() || null;
    depth += 1;
  }

  const currentStageStats = summarizeStageStats(currentOutput);
  const parentOutput = parentId
    ? safeJsonParse(db.prepare('SELECT output_json FROM jobs WHERE id = ? AND user_id = ?').get(parentId, userId)?.output_json, {}) || {}
    : null;
  const parentStageStats = parentOutput ? summarizeStageStats(parentOutput) : null;

  const ancestorNodes = ancestorRows.map((row, index) => {
    const snapshot = buildLineageSnapshot(row);
    const previous = index < ancestorRows.length - 1 ? buildLineageSnapshot(ancestorRows[index + 1]) : currentSnapshot;
    const changeItems = describeLineageChange(snapshot, previous);
    return {
      ...snapshot,
      change_summary: changeItems.join(' · '),
      change_items: changeItems,
    };
  });

  const childRows = db
    .prepare(
      `SELECT id, name, status, created_at, updated_at, input_json
       FROM jobs
       WHERE user_id = ?
         AND id != ?
         AND input_json LIKE ?
       ORDER BY created_at ASC`
    )
    .all(userId, jobId, `%"source_job_id":"${jobId}"%`);

  return {
    job_id: jobId,
    stage_comparison: compareStageStats(currentStageStats, parentStageStats),
    ancestors: ancestorNodes,
    parent: parentId
      ? (() => {
          const parentRow = db.prepare('SELECT id, name, status, created_at, updated_at, input_json, output_json FROM jobs WHERE id = ? AND user_id = ?').get(parentId, userId);
          if (!parentRow) {
            return {
              id: parentId,
              name: parentId,
              status: 'unknown',
              created_at: null,
              updated_at: null,
              iteration: currentSnapshot.iteration,
              summary: '',
              focus_labels: [],
              draft_count: 0,
              platform_count: 0,
              tip_count: 0,
              suggestion_count: 0,
              signal_count: 0,
              change_summary: '上一轮任务不存在',
              change_items: ['上一轮任务不存在'],
            };
          }
          const parentSnapshot = buildLineageSnapshot(parentRow);
          const changeItems = describeLineageChange(currentSnapshot, parentSnapshot);
          return {
            ...parentSnapshot,
            change_summary: changeItems.join(' · '),
            change_items: changeItems,
          };
        })()
      : null,
    children: childRows.map((row) => {
      const childSnapshot = buildLineageSnapshot(row);
      const changeItems = describeLineageChange(childSnapshot, currentSnapshot);
      return {
        ...childSnapshot,
        change_summary: changeItems.join(' · '),
        change_items: changeItems,
      };
    }),
  };
}

app.use(
  cors({
    origin: [/^http:\/\/localhost:\d+$/, /^http:\/\/127\.0\.0\.1:\d+$/],
    credentials: true,
  })
);
app.use(express.json({ limit: '20mb' }));

function toCsv(rows, columns) {
  const header = columns.map((c) => c.header).join(',');
  const lines = rows.map((r) =>
    columns
      .map((c) => {
        const raw = typeof c.value === 'function' ? c.value(r) : r[c.value];
        const s = raw === null || raw === undefined ? '' : String(raw);
        const escaped = s.replace(/"/g, '""');
        return /[",\n]/.test(escaped) ? `"${escaped}"` : escaped;
      })
      .join(',')
  );
  return [header, ...lines].join('\n');
}

function clampInt(v, { min, max, fallback }) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function estimateTokens(text) {
  // crude estimate: ~4 chars/token for zh+en mix; keep deterministic
  const len = (text || '').length;
  return Math.max(1, Math.round(len / 4));
}

function diffLines(base, draft) {
  const a = (base || '').replace(/\r\n/g, '\n').split('\n');
  const b = (draft || '').replace(/\r\n/g, '\n').split('\n');
  const max = Math.max(a.length, b.length);
  const out = [];
  let lineNo = 1;
  for (let i = 0; i < max; i++) {
    const left = a[i];
    const right = b[i];
    if (left === right) {
      if (left !== undefined) out.push({ type: 'context', line: lineNo++, text: left });
      continue;
    }
    if (left !== undefined) out.push({ type: 'removed', line: lineNo, text: left });
    if (right !== undefined) out.push({ type: 'added', line: lineNo, text: right });
    lineNo++;
  }
  // compact: keep head/tail if huge
  if (out.length > 120) {
    return [
      ...out.slice(0, 50),
      { type: 'ellipsis', line: null, text: '...' },
      ...out.slice(-50),
    ];
  }
  return out;
}

// Demo bootstrap so前端默认账号可用
const DEMO_USER = { id: 'usr_demo', username: 'demo', email: 'demo@stitch.local', password: 'demo123456' };
function ensureDemoUser() {
  const row = db.prepare('SELECT id FROM users WHERE id = ?').get(DEMO_USER.id);
  if (row) return;
  const now = new Date().toISOString();
  db.prepare('INSERT INTO users (id, email, username, password_hash, created_at) VALUES (?, ?, ?, ?, ?)').run(
    DEMO_USER.id,
    DEMO_USER.email,
    DEMO_USER.username,
    hashPassword(DEMO_USER.password),
    now
  );
}
ensureDemoUser();

app.get('/health', (_req, res) => res.json({ ok: true }));

// --- OAuth --- 
app.get('/api/auth/config', (_req, res) => {
  return res.json(getOAuthConfig());
});

app.get('/api/auth/callback/github', async (req, res) => {
  const { code, state } = req.query;
  if (!code) return res.status(400).json({ error: 'MISSING_CODE' });
  
  try {
    const result = await handleGitHubCallback(code, db);
    // 返回一个 HTML 页面，用于关闭窗口并通知父窗口登录成功
    return res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>GitHub 登录成功</title>
        <script>
          // 通知父窗口登录成功
          window.opener.postMessage({
            type: 'OAUTH_SUCCESS',
            token: '${result.token}',
            user: ${JSON.stringify(result.user)}
          }, '*');
          // 关闭当前窗口
          window.close();
        </script>
      </head>
      <body>
        <h1>登录成功，正在关闭窗口...</h1>
      </body>
      </html>
    `);
  } catch (error) {
    return res.status(500).json({ error: 'OAUTH_FAILED', message: error.message });
  }
});

app.get('/api/auth/callback/qqmail', async (req, res) => {
  const { code, state } = req.query;
  if (!code) return res.status(400).json({ error: 'MISSING_CODE' });
  
  try {
    const result = await handleQQMailCallback(code, db);
    // 返回一个 HTML 页面，用于关闭窗口并通知父窗口登录成功
    return res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>QQ邮箱 登录成功</title>
        <script>
          // 通知父窗口登录成功
          window.opener.postMessage({
            type: 'OAUTH_SUCCESS',
            token: '${result.token}',
            user: ${JSON.stringify(result.user)}
          }, '*');
          // 关闭当前窗口
          window.close();
        </script>
      </head>
      <body>
        <h1>登录成功，正在关闭窗口...</h1>
      </body>
      </html>
    `);
  } catch (error) {
    return res.status(500).json({ error: 'OAUTH_FAILED', message: error.message });
  }
});

// --- Auth ---
app.post('/api/auth/register', (req, res) => {
  const schema = z.object({
    email: z.string().email().optional(),
    username: z.string().min(2).max(50),
    password: z.string().min(6).max(200),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });
  const { email, username, password } = parsed.data;

  const existing = db
    .prepare('SELECT id FROM users WHERE username = ? OR email = ?')
    .get(username, email || null);
  if (existing) return res.status(409).json({ error: 'USER_EXISTS' });

  const now = new Date().toISOString();
  const userId = `usr_${nanoid(10)}`;
  const password_hash = hashPassword(password);
  db.prepare(
    'INSERT INTO users (id, email, username, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(userId, email || null, username, password_hash, now);

  const token = signToken({ sub: userId });
  return res.json({ token, user: { id: userId, email: email || null, username, created_at: now } });
});

app.post('/api/auth/login', (req, res) => {
  const schema = z.object({
    identifier: z.string().min(2),
    password: z.string().min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });
  const { identifier, password } = parsed.data;

  const user = db
    .prepare('SELECT id, email, username, password_hash, created_at FROM users WHERE username = ? OR email = ?')
    .get(identifier, identifier);
  if (!user) return res.status(401).json({ error: 'INVALID_CREDENTIALS' });
  if (!verifyPassword(password, user.password_hash)) return res.status(401).json({ error: 'INVALID_CREDENTIALS' });

  const token = signToken({ sub: user.id });
  // best-effort analytics
  try {
    db.prepare(
      'INSERT INTO analytics_events (id, user_id, name, path, platform, status, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(`ev_${nanoid(12)}`, user.id, 'auth_login', '/api/auth/login', 'Web', 'SUCCESS', JSON.stringify({ identifier }), new Date().toISOString());
  } catch {
    // ignore
  }
  return res.json({ token, user: { id: user.id, email: user.email, username: user.username, created_at: user.created_at } });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const schema = z.object({
    identifier: z.string().min(2).max(200),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });
  const { identifier } = parsed.data;

  const user = db
    .prepare('SELECT id FROM users WHERE username = ? OR email = ?')
    .get(identifier, identifier);

  const now = new Date();
  const created_at = now.toISOString();
  const expires_at = new Date(now.getTime() + 30 * 60 * 1000).toISOString();
  const token = `rst_${nanoid(20)}`;
  const id = `pr_${nanoid(12)}`;
  db.prepare(
    'INSERT INTO password_resets (id, user_id, identifier, token, status, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(id, user?.id || null, identifier, token, 'CREATED', created_at, expires_at);

  // No email sending in demo; return token so UI can show actionable result
  return res.json({ ok: true, reset: { id, token, expires_at } });
});

// Public docs/legal content (kept server-side for strict separation)
app.get('/api/legal/terms', (_req, res) => {
  return res.json({
    title: '服务条款',
    updated_at: '2026-03-17',
    content:
      '本系统为演示环境。您在此生成的数据仅用于本地演示与功能验证。\n\n- 禁止用于生产环境\n- 不保证可用性与数据持久\n- 如需商用请联系管理员\n',
  });
});

app.get('/api/legal/privacy', (_req, res) => {
  return res.json({
    title: '隐私政策',
    updated_at: '2026-03-17',
    content:
      '本系统仅在本地数据库中保存必要数据（账号、任务、模板、埋点事件等）以支持功能。\n\n- 不会向第三方上传\n- 可通过删除 data/app.sqlite 清空\n',
  });
});

// --- Authed routes ---
const requireAuth = authMiddleware(db);

app.get('/api/me', requireAuth, (req, res) => res.json({ user: req.user }));

app.get('/api/docs', requireAuth, (_req, res) => {
  return res.json({
    title: '文档中心',
    updated_at: '2026-03-17',
    sections: [
      {
        id: 'quickstart',
        heading: '快速开始',
        body: '1) 登录 demo/demo123456\n2) 工作台创建新任务\n3) 结果验证/查看 编辑/导出\n4) 成果库收藏与分类\n',
      },
      {
        id: 'api',
        heading: 'API 说明（可选）',
        body:
          '- /api/jobs: 创建与查询任务\n- /api/favorites: 收藏 CRUD\n- /api/templates: Prompt 模板与克隆\n- /api/analytics/*: 埋点与分析\n',
      },
      {
        id: 'data',
        heading: '数据与重置',
        body: '数据默认存储在 backend/data/app.sqlite。执行 seed 可重置演示数据。',
      },
    ],
  });
});

app.get('/api/notifications', requireAuth, (req, res) => {
  // Derive notifications from analytics events for deterministic demo behavior
  const rows = db
    .prepare(
      'SELECT id, name, path, status, meta_json, created_at FROM analytics_events WHERE user_id = ? ORDER BY created_at DESC LIMIT 20'
    )
    .all(req.user.id);
  const items = rows.map((r) => {
    let meta = {};
    try {
      meta = JSON.parse(r.meta_json || '{}');
    } catch {
      meta = {};
    }
    const title = r.name === 'auth_login' ? '鐧诲綍鎴愬姛' : r.name === 'page_view' ? '椤甸潰璁块棶' : '鐢ㄦ埛鎿嶄綔';
    const body = `${r.name} 路 ${r.status} 路 ${r.path}`;
    return { id: r.id, title, body, meta, created_at: r.created_at };
  });
  return res.json({ items });
});

// Templates + versions
app.get('/api/templates', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM templates ORDER BY updated_at DESC').all();
  return res.json({ templates: rows });
});

app.post('/api/templates', requireAuth, (req, res) => {
  const schema = z.object({
    name: z.string().min(1).max(200),
    description: z.string().min(0).max(500),
    content: z.string().min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });
  const now = new Date().toISOString();
  const id = `tpl_${nanoid(10)}`;
  db.prepare('INSERT INTO templates (id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
    .run(id, parsed.data.name, parsed.data.description, now, now);
  db.prepare('INSERT INTO template_versions (id, template_id, version, content, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(`tver_${nanoid(10)}`, id, 'v1.0.0', parsed.data.content, now);
  return res.json({ id });
});

app.get('/api/templates/:id/versions', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT id, template_id, version, content, created_at FROM template_versions WHERE template_id = ? ORDER BY created_at DESC')
    .all(req.params.id);
  return res.json({ versions: rows });
});

app.post('/api/abtests/run', requireAuth, (req, res) => {
  const schema = z.object({
    template_id: z.string().min(1),
    base_version_id: z.string().optional(),
    base_version_label: z.string().min(1).max(40).default('v2.3.0'),
    draft_version_label: z.string().min(1).max(40).default('v2.4.0-draft'),
    draft_content: z.string().min(1),
    models: z.array(z.string().min(1).max(80)).min(1).max(5),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });

  const tpl = db.prepare('SELECT id FROM templates WHERE id = ?').get(parsed.data.template_id);
  if (!tpl) return res.status(404).json({ error: 'NOT_FOUND' });

  let baseContent = '';
  let baseVersionId = parsed.data.base_version_id || null;
  if (baseVersionId) {
    const row = db
      .prepare('SELECT content FROM template_versions WHERE id = ? AND template_id = ?')
      .get(baseVersionId, parsed.data.template_id);
    if (!row) return res.status(404).json({ error: 'BASE_VERSION_NOT_FOUND' });
    baseContent = row.content;
  } else {
    const row = db
      .prepare('SELECT id, content FROM template_versions WHERE template_id = ? ORDER BY created_at DESC LIMIT 1')
      .get(parsed.data.template_id);
    baseVersionId = row?.id || null;
    baseContent = row?.content || '';
  }

  const started = Date.now();
  const results = parsed.data.models.map((m, idx) => {
    const tweak =
      idx === 0 ? '(更结构化) ' : idx === 1 ? '(更自然语气) ' : '(更简洁要点) ';
    const output = `${tweak}\n${parsed.data.draft_content}`.slice(0, 12000);
    const tokens = estimateTokens(output);
    const ms = 650 + idx * 180;
    return { model: m, tokens, elapsed_ms: ms, output };
  });
  const elapsed = Date.now() - started;
  const avgTokens = Math.round(results.reduce((a, b) => a + b.tokens, 0) / results.length);
  const etaSeconds = Math.max(1, Math.round(results.reduce((a, b) => a + b.elapsed_ms, 0) / results.length / 1000));

  const diff = diffLines(baseContent, parsed.data.draft_content);

  const id = `abt_${nanoid(10)}`;
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO ab_tests (id, user_id, template_id, base_version_id, base_version_label, draft_version_label, models_json, results_json, diff_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(
    id,
    req.user.id,
    parsed.data.template_id,
    baseVersionId,
    parsed.data.base_version_label,
    parsed.data.draft_version_label,
    JSON.stringify(parsed.data.models),
    JSON.stringify(results),
    JSON.stringify(diff),
    now
  );

  return res.json({
    id,
    base_version_label: parsed.data.base_version_label,
    draft_version_label: parsed.data.draft_version_label,
    avg_tokens: avgTokens,
    eta_seconds: etaSeconds,
    results,
    diff,
    total_elapsed_ms: elapsed,
  });
});

app.post('/api/templates/:id/versions', requireAuth, (req, res) => {
  const schema = z.object({
    version: z.string().min(1).max(40),
    content: z.string().min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });
  const now = new Date().toISOString();
  const tpl = db.prepare('SELECT id FROM templates WHERE id = ?').get(req.params.id);
  if (!tpl) return res.status(404).json({ error: 'NOT_FOUND' });
  db.prepare('INSERT INTO template_versions (id, template_id, version, content, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(`tver_${nanoid(10)}`, req.params.id, parsed.data.version, parsed.data.content, now);
  db.prepare('UPDATE templates SET updated_at = ? WHERE id = ?').run(now, req.params.id);
  return res.json({ ok: true });
});

// Jobs/tasks
app.get('/api/jobs', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT id, name, status, created_at, updated_at FROM jobs WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.user.id);
  return res.json({ jobs: rows });
});

app.get('/api/jobs/archive', requireAuth, (req, res) => {
  const q = (req.query.q || '').toString().trim();
  const status = (req.query.status || '').toString().trim(); // completed | cancelled | closed | all
  const start = (req.query.start || '').toString().trim(); // ISO or yyyy-mm-dd
  const end = (req.query.end || '').toString().trim();
  const page = clampInt(req.query.page, { min: 1, max: 9999, fallback: 1 });
  const pageSize = clampInt(req.query.pageSize, { min: 1, max: 100, fallback: 20 });
  const offset = (page - 1) * pageSize;

  const params = [req.user.id];
  let where = 'WHERE user_id = ?';
  if (q) {
    where += ' AND (id LIKE ? OR name LIKE ?)';
    params.push(`%${q}%`, `%${q}%`);
  }
  if (status && status !== 'all') {
    where += ' AND status = ?';
    params.push(status);
  }
  if (start) {
    where += ' AND updated_at >= ?';
    params.push(start.length === 10 ? `${start}T00:00:00.000Z` : start);
  }
  if (end) {
    where += ' AND updated_at <= ?';
    params.push(end.length === 10 ? `${end}T23:59:59.999Z` : end);
  }

  const total = db.prepare(`SELECT COUNT(*) as cnt FROM jobs ${where}`).get(...params).cnt;
  const rows = db
    .prepare(
      `SELECT id, name, status, updated_at
       FROM jobs
       ${where}
       ORDER BY updated_at DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, offset);

  // derive fields required by _8 page without changing DB schema
  const owner = req.user.username || 'demo';
  const priorities = ['紧急', '高', '中', '低'];
  const priorityColors = {
    '紧急': { bg: 'red', text: 'red-400', border: 'red-500/20' },
    '高': { bg: 'yellow', text: 'yellow-400', border: 'yellow-500/20' },
    '中': { bg: 'slate', text: 'slate-400', border: 'slate-500/20' },
    '低': { bg: 'green', text: 'green-400', border: 'green-500/20' },
  };
  const mapped = rows.map((r) => {
    const h = Array.from(r.id).reduce((a, ch) => a + ch.charCodeAt(0), 0);
    const pr = priorities[h % priorities.length];
    return {
      id: r.id,
      task_no: `#${r.id.replace(/^job_/, 'TASK-').toUpperCase()}`,
      title: r.name,
      owner,
      owner_initial: owner.slice(0, 1).toUpperCase(),
      priority: pr,
      priority_style: priorityColors[pr],
      completed_at: r.updated_at,
      status: r.status,
    };
  });

  return res.json({ page, pageSize, total, items: mapped });
});

app.get('/api/jobs/archive.csv', requireAuth, (req, res) => {
  const q = (req.query.q || '').toString().trim();
  const status = (req.query.status || '').toString().trim();
  const start = (req.query.start || '').toString().trim();
  const end = (req.query.end || '').toString().trim();

  const params = [req.user.id];
  let where = 'WHERE user_id = ?';
  if (q) {
    where += ' AND (id LIKE ? OR name LIKE ?)';
    params.push(`%${q}%`, `%${q}%`);
  }
  if (status && status !== 'all') {
    where += ' AND status = ?';
    params.push(status);
  }
  if (start) {
    where += ' AND updated_at >= ?';
    params.push(start.length === 10 ? `${start}T00:00:00.000Z` : start);
  }
  if (end) {
    where += ' AND updated_at <= ?';
    params.push(end.length === 10 ? `${end}T23:59:59.999Z` : end);
  }

  const rows = db.prepare(`SELECT id, name, status, updated_at FROM jobs ${where} ORDER BY updated_at DESC LIMIT 2000`).all(...params);
  const csv = toCsv(rows, [
    { header: 'task_id', value: 'id' },
    { header: 'title', value: 'name' },
    { header: 'status', value: 'status' },
    { header: 'completed_at', value: 'updated_at' },
  ]);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="jobs-archive.csv"');
  return res.send(csv);
});

app.get('/api/dashboard/overview', requireAuth, (req, res) => {
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const startIso = start.toISOString();

  const generatedToday = db
    .prepare("SELECT COUNT(*) as cnt FROM jobs WHERE user_id = ? AND created_at >= ?")
    .get(req.user.id, startIso).cnt;

  const totalJobs = db.prepare('SELECT COUNT(*) as cnt FROM jobs WHERE user_id = ?').get(req.user.id).cnt;

  // Distribution totals from jobs input.platforms (best effort)
  const jobInputs = db
    .prepare('SELECT input_json FROM jobs WHERE user_id = ? ORDER BY created_at DESC LIMIT 500')
    .all(req.user.id);
  const platformCounts = new Map();
  for (const r of jobInputs) {
    try {
      const input = JSON.parse(r.input_json);
      const platforms = Array.isArray(input.platforms) ? input.platforms : [];
      for (const p of platforms) {
        const key = String(p);
        platformCounts.set(key, (platformCounts.get(key) || 0) + 1);
      }
    } catch {
      // ignore
    }
  }
  const dist = Array.from(platformCounts.entries())
    .map(([platform, cnt]) => ({ platform, cnt }))
    .sort((a, b) => b.cnt - a.cnt);

  const recentJobs = db
    .prepare('SELECT id, name, status, created_at FROM jobs WHERE user_id = ? ORDER BY created_at DESC LIMIT 10')
    .all(req.user.id);

  // Average "engagement" proxy from analytics summary (24h)
  const summary24h = db
    .prepare(`SELECT COUNT(*) as total, COUNT(DISTINCT COALESCE(user_id,'anon')) as uv FROM analytics_events WHERE created_at >= datetime('now','-1 day') AND ${REAL_ANALYTICS_USER_FILTER}`)
    .get();
  const avgEngagement = summary24h.uv ? Math.round(summary24h.total / summary24h.uv) : 0;

  // AI conversion efficiency proxy: completed jobs / total jobs
  const completed = db.prepare("SELECT COUNT(*) as cnt FROM jobs WHERE user_id = ? AND status = 'completed'").get(req.user.id).cnt;
  const efficiency = totalJobs ? completed / totalJobs : 0;

  return res.json({
    generatedToday,
    totalDistributed: totalJobs, // proxy; can be replaced by real delivery logs later
    avgEngagement,
    efficiency, // 0..1
    distribution: dist,
    recentJobs,
  });
});

app.get('/api/dashboard/storage', requireAuth, (req, res) => {
  return res.json(getUserContentStorageSnapshot(req.user.id));
});

app.get('/api/dashboard/trend', requireAuth, (req, res) => {
  const days = clampInt(req.query.days, { min: 1, max: 90, fallback: 7 });
  const since = new Date();
  since.setDate(since.getDate() - (days - 1));
  since.setHours(0, 0, 0, 0);
  const sinceIso = since.toISOString();

  const rows = db
    .prepare(
      `SELECT substr(created_at, 1, 10) as day, COUNT(*) as cnt
       FROM jobs
       WHERE user_id = ? AND created_at >= ?
       GROUP BY day
       ORDER BY day ASC`
    )
    .all(req.user.id, sinceIso);

  const map = new Map(rows.map((r) => [r.day, r.cnt]));
  const series = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(since);
    d.setDate(since.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    series.push({ day: key, cnt: map.get(key) || 0 });
  }
  return res.json({ days, series });
});

app.get('/api/search', requireAuth, (req, res) => {
  const q = (req.query.q || '').toString().trim();
  if (!q) return res.json({ q: '', results: { jobs: [], templates: [], favorites: [], merchants: [], products: [] } });
  const like = `%${q}%`;

  const jobs = db
    .prepare('SELECT id, name, status, created_at FROM jobs WHERE user_id = ? AND name LIKE ? ORDER BY created_at DESC LIMIT 10')
    .all(req.user.id, like);
  const templates = db
    .prepare('SELECT id, name, description, updated_at FROM templates WHERE name LIKE ? OR description LIKE ? ORDER BY updated_at DESC LIMIT 10')
    .all(like, like);
  const favorites = db
    .prepare('SELECT id, title, author, created_at FROM favorites WHERE user_id = ? AND (title LIKE ? OR author LIKE ?) ORDER BY created_at DESC LIMIT 10')
    .all(req.user.id, like, like);
  const merchants = db
    .prepare('SELECT id, name, tier, status FROM merchants WHERE name LIKE ? ORDER BY updated_at DESC LIMIT 10')
    .all(like);
  const products = db
    .prepare('SELECT id, name, category, brand FROM products WHERE name LIKE ? OR category LIKE ? OR brand LIKE ? ORDER BY updated_at DESC LIMIT 10')
    .all(like, like, like);

  return res.json({ q, results: { jobs, templates, favorites, merchants, products } });
});

app.post('/api/jobs', requireAuth, (req, res) => {
  const schema = z.object({
    name: z.string().min(1).max(200),
    input: z.record(z.any()),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });
  const now = new Date().toISOString();
  const id = `job_${nanoid(10)}`;
  db.prepare(
    'INSERT INTO jobs (id, user_id, name, status, input_json, output_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(id, req.user.id, parsed.data.name, 'running', JSON.stringify(parsed.data.input), null, now, now);

  // Multi-agent pipeline (deterministic demo, but fully persisted + queryable)
  const input = parsed.data.input || {};
  const merchant = String(input.merchant || '').trim();
  const goods = String(input.goods || '').trim();
  const campaign = String(input.campaign || '').trim();
  const style = String(input.style || '').trim();
  const audience = String(input.audience || '').trim();
  const goal = String(input.goal || '').trim();
  const platforms = Array.isArray(input.platforms) ? input.platforms.map((x) => String(x)) : [];
  const note = String(input.note || '').trim();
  const feedbackContext = input.feedback_context || null;
  const sourceJobId = String(input.regeneration?.source_job_id || input.source_job_id || '').trim() || null;
  const seedExperiment = persistExperimentRecord(buildExperimentPayload({
    jobId: id,
    sourceJobId,
    userId: req.user.id,
    input,
    output: { drafts: [] },
    feedbackSummary: feedbackContext || {},
    decision: buildSeedExperimentDecision(),
  }));
  
  // Immediately respond to client with job info
  res.json({ id, experiment_id: seedExperiment.id, name: parsed.data.name, status: 'running', created_at: now });

  const startedAt = Date.now();
  // Async AI-powered Multi-agent pipeline with real AI

  // 实时追加日志到任务
  const appendLogToJob = (logLine) => {
    const row = db.prepare('SELECT output_json FROM jobs WHERE id = ?').get(id);
    let output = {};
    if (row && row.output_json) {
      output = JSON.parse(row.output_json);
    }
    if (!Array.isArray(output.logs)) {
      output.logs = [];
    }
    const timestamp = new Date().toISOString();
    output.logs.push(`[${timestamp}] ${logLine}`);
    db.prepare('UPDATE jobs SET output_json = ?, updated_at = ? WHERE id = ?')
      .run(JSON.stringify(output), new Date().toISOString(), id);
  };

  const recordAgentRun = (agent, inputJson, outputJson, status) => {
    const t0 = startedAt;
    const t1 = Date.now();
    db.prepare(
      'INSERT INTO agent_runs (id, user_id, job_id, agent, input_json, output_json, started_at, finished_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      'ar_' + nanoid(12),
      req.user.id,
      id,
      agent,
      JSON.stringify(inputJson || {}),
      JSON.stringify(outputJson || {}),
      new Date(t0).toISOString(),
      new Date(t1).toISOString(),
      status
    );
  };

  (async () => {
    try {
      appendLogToJob('🚀 开始多智能体协同流程...');

      // 1. Strategy Agent
      let strategy;
      const strat_start = Date.now();
      try {
        db.prepare('UPDATE jobs SET status = ?, updated_at = ? WHERE id = ?')
          .run('RUNNING_STRATEGY', new Date().toISOString(), id);
        appendLogToJob('📍 阶段 1/5: 启动 StrategyAgent (策略规划智能体)...');
        const strategyInput = { merchant, goods, campaign, audience, goal, note };
        const strategyResult = await runStrategyAgent(strategyInput);
        if (strategyResult.success) {
          appendLogToJob(`   ✅ 完成: 提炼出 ${(strategyResult.result?.selling_points || []).length} 个核心卖点`);
        } else {
          appendLogToJob(`   ⚠️  降级: AI 调用失败，使用默认策略 (${strategyResult.error?.substring(0, 50)}...)`);
        }
        recordAgentRun('StrategyAgent', strategyInput, strategyResult.result || strategyResult, strategyResult.success ? 'SUCCESS' : 'ERROR');
        const strat_end = Date.now();
        strategy = {
          started_at: new Date(strat_start).toISOString(),
          finished_at: new Date(strat_end).toISOString(),
          output: strategyResult.success ? strategyResult.result : {
            goal_breakdown: [goal || '拉新', '促活', '转化'].slice(0, 3),
            selling_points: ['聚焦' + (goods || '新品') + '亮点', '结合' + (audience || '目标人群') + '痛点'],
            strategy_summary: '本次以' + (goal || '拉新') + '为目标',
            cadence: ['预热（D-3）', '发布（D-0）', '复购（D+3）'],
          }
        };
      } catch (err) {
        appendLogToJob(`   ❌ 错误: StrategyAgent 异常 - ${err.message?.substring(0, 60)}`);
        const strat_end = Date.now();
        strategy = {
          started_at: new Date(strat_start).toISOString(),
          finished_at: new Date(strat_end).toISOString(),
          output: {
            goal_breakdown: [goal || '拉新', '促活', '转化'].slice(0, 3),
            selling_points: ['聚焦' + (goods || '新品') + '亮点'],
            strategy_summary: '本次以' + (goal || '拉新') + '为目标',
            cadence: ['预热（D-3）', '发布（D-0）'],
          }
        };
      }

      // 2. Content Generation Agent and 4. Growth Suggestion Agent can run in parallel
      appendLogToJob('📍 阶段 2/5: 启动 ContentGenerationAgent (内容生成智能体)...');
      appendLogToJob('📍 阶段 4/5: 并行启动 GrowthSuggestionAgent (私域增长智能体)...');

      const contentPromise = (async () => {
        let content;
        const content_start = Date.now();
        try {
          db.prepare('UPDATE jobs SET status = ?, updated_at = ? WHERE id = ?')
            .run('RUNNING_CONTENT', new Date().toISOString(), id);
          const contentInput = { style, note, selling_points: strategy.output.selling_points, goods };
          const contentResult = await runContentAgent(contentInput);
          if (contentResult.success) {
            appendLogToJob(`   ✅ 完成: 生成 ${Object.keys(contentResult.result?.versions || {}).length} 个文案版本`);
          } else {
            appendLogToJob(`   ⚠️  降级: 使用默认文案 (${contentResult.error?.substring(0, 50)}...)`);
          }
          recordAgentRun('ContentGenerationAgent', contentInput, contentResult.result || contentResult, contentResult.success ? 'SUCCESS' : 'ERROR');
          const content_end = Date.now();
          content = {
            started_at: new Date(content_start).toISOString(),
            finished_at: new Date(content_end).toISOString(),
            output: contentResult.success ? contentResult.result : {
              versions: {
                standard: (goods || '新品') + ' - 核心卖点：' + ((strategy.output.selling_points || []).join(', ')),
                concise: (goods || '新品') + ' | ' + ((strategy.output.selling_points || [])[0] || '新品热卖中'),
                promo: '限时活动：' + (campaign || '本周福利') + ' - 手慢无！',
                seed: '最近大家都在问' + (goods || '这个新品') + '怎么样...',
              }
            }
          };
        } catch (err) {
          appendLogToJob(`   ❌ 错误: ContentGenerationAgent 异常 - ${err.message?.substring(0, 60)}`);
          const content_end = Date.now();
          content = {
            started_at: new Date(content_start).toISOString(),
            finished_at: new Date(content_end).toISOString(),
            output: {
              versions: {
                standard: (goods || '新品') + ' 热卖中',
                concise: '新品推荐',
                promo: '限时优惠',
                seed: '用户好评',
              }
            }
          };
        }
        return content;
      })();

      const growthPromise = (async () => {
        let growth;
        const growth_start = Date.now();
        try {
          db.prepare('UPDATE jobs SET status = ?, updated_at = ? WHERE id = ?')
            .run('RUNNING_GROWTH', new Date().toISOString(), id);
          const growthInput = { goal, cadence: strategy.output.cadence, goods, selling_points: strategy.output.selling_points };
          const growthResult = await runGrowthAgent(growthInput);
          if (growthResult.success) {
            appendLogToJob(`   ✅ 完成: 生成 ${(growthResult.result?.suggestions || []).length} 条增长建议`);
          } else {
            appendLogToJob(`   ⚠️  降级: 使用默认增长建议 (${growthResult.error?.substring(0, 50)}...)`);
          }
          recordAgentRun('GrowthSuggestionAgent', growthInput, growthResult.result || growthResult, growthResult.success ? 'SUCCESS' : 'ERROR');
          const growth_end = Date.now();
          growth = {
            started_at: new Date(growth_start).toISOString(),
            finished_at: new Date(growth_end).toISOString(),
            output: growthResult.success ? growthResult.result : {
              suggestions: [
                { type: '拉新', action: '内容结尾加私信领取福利', why: '提高触达', channel: '小红书 抖音' },
                { type: '促活', action: '社群每日福利推送', why: '激活用户', channel: '社群' },
                { type: '复购', action: '活动后3天复购提醒', why: '提升复购率', channel: '好友/朋友圈' },
              ],
              next_steps: ['生成社群话术', '生成触达模板']
            }
          };
        } catch (err) {
          appendLogToJob(`   ❌ 错误: GrowthSuggestionAgent 异常 - ${err.message?.substring(0, 60)}`);
          const growth_end = Date.now();
          growth = {
            started_at: new Date(growth_start).toISOString(),
            finished_at: new Date(growth_end).toISOString(),
            output: {
              suggestions: [
                { type: '拉新', action: '分享推荐', why: '扩大影响', channel: '微信' },
              ],
              next_steps: ['优化文案']
            }
          };
        }
        return growth;
      })();

      const [content, growth] = await Promise.all([contentPromise, growthPromise]);

      // 3. Platform Adaptation Agent
      let adapt;
      const adapt_start = Date.now();
      try {
        db.prepare('UPDATE jobs SET status = ?, updated_at = ? WHERE id = ?')
          .run('RUNNING_PLATFORM', new Date().toISOString(), id);
        appendLogToJob('📍 阶段 3/5: 启动 PlatformAdaptationAgent (平台适配智能体)...');
        const adaptInput = { platforms, base: content.output.versions, goods, selling_points: strategy.output.selling_points };
        const adaptResult = await runPlatformAgent(adaptInput);
        if (adaptResult.success) {
          appendLogToJob(`   ✅ 完成: 适配 ${(adaptResult.result?.drafts || []).length} 个平台`);
        } else {
          appendLogToJob(`   ⚠️  降级: 使用默认平台适配 (${adaptResult.error?.substring(0, 50)}...)`);
        }
        recordAgentRun('PlatformAdaptationAgent', adaptInput, adaptResult.result || adaptResult, adaptResult.success ? 'SUCCESS' : 'ERROR');
        const adapt_end = Date.now();
        adapt = {
          started_at: new Date(adapt_start).toISOString(),
          finished_at: new Date(adapt_end).toISOString(),
          output: adaptResult.success ? adaptResult.result : {
            drafts: platforms.length > 0 
              ? (() => {
                  const versions = ['standard', 'concise', 'promo', 'seed'];
                  const labels = ['官方口吻', '促销版', '强促销版', '种草版'];
                  const result = [];
                  versions.forEach((ver, idx) => {
                    platforms.forEach(p => {
                      result.push({
                        platform: p,
                        version: `${ver}-${p}`,
                        content: '【' + (goods || '新品') + '】' + (labels[idx] || '') + ' - ' + ((strategy.output.selling_points || [])[0] || '推荐')
                      });
                    });
                  });
                  return result;
                })()
              : [
                  { platform: '多平台', version: 'standard', content: (goods || '新品') + ' - 官方介绍' },
                  { platform: '多平台', version: 'concise', content: (goods || '新品') + ' - 促销信息' },
                  { platform: '多平台', version: 'promo', content: (goods || '新品') + ' - 限时优惠' },
                  { platform: '多平台', version: 'seed', content: (goods || '新品') + ' - 用户推荐' }
                ]
          }
        };
      } catch (err) {
        appendLogToJob(`   ❌ 错误: PlatformAdaptationAgent 异常 - ${err.message?.substring(0, 60)}`);
        const adapt_end = Date.now();
        adapt = {
          started_at: new Date(adapt_start).toISOString(),
          finished_at: new Date(adapt_end).toISOString(),
          output: {
            drafts: [{
              platform: '多平台',
              version: 'v1',
              content: goods || '新品'
            }]
          }
        };
      }

      // 5. Optimization Agent
      let optimize;
      const optim_start = Date.now();
      try {
        db.prepare('UPDATE jobs SET status = ?, updated_at = ? WHERE id = ?')
          .run('RUNNING_OPTIMIZATION', new Date().toISOString(), id);
        appendLogToJob('📍 阶段 5/5: 启动 OptimizationAgent (优化智能体)...');
        const optimizeInput = {
          signals: Array.isArray(feedbackContext?.signals) && feedbackContext.signals.length
            ? feedbackContext.signals.map((signal) => signal.action || signal.name || 'feedback')
            : ['copy', 'export', 'feedback'],
          history_hint: feedbackContext || 'cold_start',
          feedback_context: feedbackContext,
          job_id: id,
          user_id: req.user.id,
        };
        const optimizeResult = await runOptimizationAgent(optimizeInput);
        if (optimizeResult.success) {
          appendLogToJob(`   ✅ 完成: 生成优化建议`);
        } else {
          appendLogToJob(`   ⚠️  降级: 使用默认优化建议 (${optimizeResult.error?.substring(0, 50)}...)`);
        }
        recordAgentRun('OptimizationAgent', optimizeInput, optimizeResult.result || optimizeResult, optimizeResult.success ? 'SUCCESS' : 'ERROR');
        const optim_end = Date.now();
        optimize = {
          started_at: new Date(optim_start).toISOString(),
          finished_at: new Date(optim_end).toISOString(),
          output: optimizeResult.success ? optimizeResult.result : {
            tips: ['建议标题突出卖点', '福利信息前置可提升转化'],
            ab_hypotheses: [
              { name: '福利前置', metric: '转化率', expected: '+5%' },
            ]
          }
        };
      } catch (err) {
        appendLogToJob(`   ❌ 错误: OptimizationAgent 异常 - ${err.message?.substring(0, 60)}`);
        const optim_end = Date.now();
        optimize = {
          started_at: new Date(optim_start).toISOString(),
          finished_at: new Date(optim_end).toISOString(),
          output: {
            tips: ['优化内容质量'],
            ab_hypotheses: []
          }
        };
      }

      // 收集最终输出
      const existingJobRow = db.prepare('SELECT output_json FROM jobs WHERE id = ?').get(id);
      const existingOutput = existingJobRow && existingJobRow.output_json ? JSON.parse(existingJobRow.output_json) : {};
      const existingLogs = Array.isArray(existingOutput.logs) ? existingOutput.logs : [];
      const feedbackSummary = collectJobFeedbackSummary(id, req.user.id);
      const loop = buildLoopState({
        jobId: id,
        jobStatus: 'completed',
        input,
        output: existingOutput,
        feedbackSummary,
      });

      const drafts = (adapt.output.drafts || []);
      appendLogToJob(`\n📊 执行完成统计:`);
      appendLogToJob(`   ✓ 生成平台数: ${drafts.length}`);
      appendLogToJob(`   ✓ 增长建议数: ${(growth.output.suggestions || []).length}`);
      appendLogToJob(`   ✓ 优化建议数: ${(optimize.output.tips || []).length}`);
      appendLogToJob(`🎉 所有 Agent 执行完成，总耗时 ${Date.now() - startedAt}ms`);
      
      const output = {
        drafts: drafts,
        logs: existingLogs,
        stages: {
          strategy: {
            started_at: strategy.started_at,
            finished_at: strategy.finished_at,
            output: strategy.output
          },
          content_generation: {
            started_at: content.started_at,
            finished_at: content.finished_at,
            output: content.output.versions
          },
          platform_adaptation: {
            started_at: adapt.started_at,
            finished_at: adapt.finished_at,
            output: { platforms: drafts.map(d => d.platform) }
          },
          growth: {
            started_at: growth.started_at,
            finished_at: growth.finished_at,
            output: growth.output
          },
          optimization: {
            started_at: optimize.started_at,
            finished_at: optimize.finished_at,
            output: optimize.output
          }
        },
        loop,
      };

      const finalDecision = buildExperimentDecisionPayload({
        input,
        output,
        feedbackSummary,
        previousOutput: existingOutput,
      });
      const experiment = persistExperimentRecord(buildExperimentPayload({
        jobId: id,
        sourceJobId,
        userId: req.user.id,
        input,
        output,
        feedbackSummary,
        decision: finalDecision,
      }));
      const enrichedLoop = {
        ...loop,
        experiment_id: experiment.id,
        objective: finalDecision.objective,
        decision: finalDecision,
        best_version_id: finalDecision.best_version_id,
        best_score: finalDecision.best_score,
        score_delta_vs_previous: finalDecision.score_delta_vs_previous,
        decision_mode: finalDecision.decision_mode,
        feedback_signature: finalDecision.feedback_signature,
      };
      output.loop = enrichedLoop;
      upsertMerchantProfileFromJob({
        jobId: id,
        userId: req.user.id,
        input,
        output,
        decision: finalDecision,
        feedbackSummary,
        experiment,
      });

      db.prepare('UPDATE jobs SET status = ?, output_json = ?, updated_at = ? WHERE id = ?')
        .run('completed', JSON.stringify(output), new Date().toISOString(), id);

    } catch (err) {
      console.error('[pipeline] Error:', err);
      appendLogToJob(`❌ 管道执行失败: ${err.message || err}`);
      db.prepare('UPDATE jobs SET status = ?, updated_at = ? WHERE id = ?')
        .run('error', new Date().toISOString(), id);
    }
  })();
});

app.get('/api/jobs/:id', requireAuth, (req, res) => {
  const row = db
    .prepare('SELECT * FROM jobs WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!row) return res.status(404).json({ error: 'NOT_FOUND' });
  const input = safeJsonParse(row.input_json, {}) || {};
  const output = safeJsonParse(row.output_json, {}) || {};
  const feedbackSummary = collectJobFeedbackSummary(row.id, req.user.id);
  const loop = buildLoopState({
    jobId: row.id,
    jobStatus: row.status,
    input,
    output,
    feedbackSummary,
  });
  const experimentRow = db
    .prepare('SELECT * FROM experiments WHERE job_id = ? AND user_id = ?')
    .get(row.id, req.user.id);
  const lineage = getJobLineage(row.id, req.user.id);
  return res.json({
    job: {
      ...row,
      input,
      output,
      feedback_summary: feedbackSummary,
      loop,
      experiment: experimentRow ? {
        ...experimentRow,
        secondary_metrics: safeJsonParse(experimentRow.secondary_metrics_json, []) || [],
        guardrails: safeJsonParse(experimentRow.guardrails_json, []) || [],
        variants: safeJsonParse(experimentRow.variants_json, []) || [],
        decision: safeJsonParse(experimentRow.decision_json, {}) || {},
      } : null,
      lineage,
    },
  });
});

app.get('/api/jobs/:id/stages', requireAuth, (req, res) => {
  const row = db
    .prepare('SELECT output_json FROM jobs WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!row) return res.status(404).json({ error: 'NOT_FOUND' });
  const out = row.output_json ? JSON.parse(row.output_json) : null;
  return res.json({ stages: out?.stages || {}, drafts: out?.drafts || [] });
});

app.post('/api/jobs/:id/feedback', requireAuth, (req, res) => {
  const schema = z.object({
    value: z.enum(['up', 'down']),
    reason: z.string().max(2000).optional().default(''),
    dimension: z.enum(['copy', 'platform', 'growth', 'visual']).optional().default('copy'),
    loop_phase: z.string().min(1).max(40).optional().default('feedback'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });

  const jobRow = db
    .prepare('SELECT id, status, input_json, output_json FROM jobs WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!jobRow) return res.status(404).json({ error: 'NOT_FOUND' });

  const now = new Date().toISOString();
  const eventId = `ev_${nanoid(12)}`;
  const jobInput = safeJsonParse(jobRow.input_json, {}) || {};
  const output = safeJsonParse(jobRow.output_json, {}) || {};
  const feedbackSummary = collectJobFeedbackSummary(req.params.id, req.user.id);
  const jobLoop = output.loop || {};
  const nextOutput = {
    ...output,
    loop: {
      ...(output.loop || {}),
      feedback_summary: feedbackSummary,
      last_signal_at: feedbackSummary.lastSignalAt || output.loop?.last_signal_at || null,
      last_action: feedbackSummary.lastAction || output.loop?.last_action || null,
      last_feedback: feedbackSummary.lastFeedback || output.loop?.last_feedback || null,
      total_signals: feedbackSummary.totalSignals || output.loop?.total_signals || 0,
      counts: feedbackSummary.counts || output.loop?.counts || {},
    },
    feedback_history: feedbackSummary.signals || [],
    feedback_summary: feedbackSummary,
  };
  db.prepare('UPDATE jobs SET output_json = ?, updated_at = ? WHERE id = ? AND user_id = ?')
    .run(JSON.stringify(nextOutput), now, req.params.id, req.user.id);
  const firstDraft = Array.isArray(output.drafts) ? output.drafts[0] : null;
  const standardizedEvent = {
    event_id: eventId,
    name: 'action',
    output: nextOutput,
    job_id: req.params.id,
    source_job_id: String(jobLoop.source_job_id || jobInput.regeneration?.source_job_id || req.params.id).trim() || req.params.id,
    channel: 'Web',
    audience: String(jobInput.audience || jobInput.target_audience || '').trim() || null,
    version_id: String(firstDraft?.version || firstDraft?.version_id || jobLoop.best_version_id || '').trim() || null,
    metric_value: parsed.data.value === 'up' ? 1 : -1,
    timestamp: now,
    duration: 0,
    cost: 0,
    path: `/api/jobs/${req.params.id}/feedback`,
    platform: 'Web',
    status: 'SUCCESS',
    meta: {
      action: 'feedback',
      value: parsed.data.value,
      reason: parsed.data.reason,
      dimension: parsed.data.dimension,
      job_id: req.params.id,
      source_job_id: String(jobLoop.source_job_id || jobInput.regeneration?.source_job_id || req.params.id).trim() || req.params.id,
      version_id: String(firstDraft?.version || firstDraft?.version_id || jobLoop.best_version_id || '').trim() || null,
      channel: 'Web',
      audience: String(jobInput.audience || jobInput.target_audience || '').trim() || null,
      metric_value: parsed.data.value === 'up' ? 1 : -1,
      timestamp: now,
      duration: 0,
      cost: 0,
      loop_phase: parsed.data.loop_phase,
    },
  };
  db.prepare(
    'INSERT INTO analytics_events (id, user_id, name, path, platform, status, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(
    eventId,
    req.user.id,
    standardizedEvent.name,
    standardizedEvent.path,
    standardizedEvent.platform,
    standardizedEvent.status,
    JSON.stringify(standardizedEvent),
    standardizedEvent.timestamp
  );

  const input = jobInput;
  const currentOutput = output;
  const loop = buildLoopState({
    jobId: req.params.id,
    jobStatus: jobRow.status,
    input,
    output: currentOutput,
    feedbackSummary,
  });

  return res.json({ ok: true, feedback_summary: feedbackSummary, loop });
});

app.get('/api/experiments', requireAuth, (req, res) => {
  const jobId = (req.query.job_id || '').toString().trim();
  const merchantKey = (req.query.merchant_key || '').toString().trim();
  const limit = clampInt(req.query.limit, { min: 1, max: 100, fallback: 20 });

  const params = [req.user.id];
  let where = 'WHERE user_id = ?';
  if (jobId) {
    where += ' AND job_id = ?';
    params.push(jobId);
  }
  if (merchantKey) {
    where += ' AND merchant_key = ?';
    params.push(merchantKey);
  }

  const rows = db
    .prepare(`SELECT * FROM experiments ${where} ORDER BY updated_at DESC LIMIT ?`)
    .all(...params, limit);

  const items = rows.map((row) => ({
    ...row,
    secondary_metrics: safeJsonParse(row.secondary_metrics_json, []) || [],
    guardrails: safeJsonParse(row.guardrails_json, []) || [],
    variants: safeJsonParse(row.variants_json, []) || [],
    decision: safeJsonParse(row.decision_json, {}) || {},
  }));

  return res.json({ items, total: items.length });
});

app.get('/api/experiments/:id', requireAuth, (req, res) => {
  const row = db
    .prepare('SELECT * FROM experiments WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!row) return res.status(404).json({ error: 'NOT_FOUND' });
  return res.json({
    experiment: {
      ...row,
      secondary_metrics: safeJsonParse(row.secondary_metrics_json, []) || [],
      guardrails: safeJsonParse(row.guardrails_json, []) || [],
      variants: safeJsonParse(row.variants_json, []) || [],
      decision: safeJsonParse(row.decision_json, {}) || {},
    },
  });
});

app.get('/api/experiments/:id/compare', requireAuth, (req, res) => {
  const row = db
    .prepare('SELECT * FROM experiments WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!row) return res.status(404).json({ error: 'NOT_FOUND' });

  const currentDecision = safeJsonParse(row.decision_json, {}) || {};
  let previousRow = null;
  if (row.source_job_id) {
    previousRow = db
      .prepare('SELECT * FROM experiments WHERE job_id = ? AND user_id = ? ORDER BY updated_at DESC LIMIT 1')
      .get(row.source_job_id, req.user.id);
  }
  if (!previousRow) {
    previousRow = db
      .prepare('SELECT * FROM experiments WHERE merchant_key = ? AND user_id = ? AND id != ? ORDER BY updated_at DESC LIMIT 1')
      .get(row.merchant_key, req.user.id, row.id);
  }

  const previousDecision = previousRow ? safeJsonParse(previousRow.decision_json, {}) || {} : {};
  const comparison = {
    current: {
      experiment_id: row.id,
      job_id: row.job_id,
      version_id: currentDecision.best_version_id || row.winner_version_id || null,
      platform: currentDecision.best_platform || null,
      score: normalizeMetricValue(currentDecision.best_score || 0, 0),
      keep: !!currentDecision.should_keep,
      next_variable: currentDecision.next_variable || null,
      decision_mode: currentDecision.decision_mode || 'manual',
    },
    previous: previousRow ? {
      experiment_id: previousRow.id,
      job_id: previousRow.job_id,
      version_id: previousDecision.best_version_id || previousRow.winner_version_id || null,
      platform: previousDecision.best_platform || null,
      score: normalizeMetricValue(previousDecision.best_score || 0, 0),
      keep: !!previousDecision.should_keep,
      next_variable: previousDecision.next_variable || null,
      decision_mode: previousDecision.decision_mode || 'manual',
    } : null,
    delta_score: previousRow ? Math.round((normalizeMetricValue(currentDecision.best_score || 0, 0) - normalizeMetricValue(previousDecision.best_score || 0, 0)) * 10) / 10 : normalizeMetricValue(currentDecision.best_score || 0, 0),
    keep_reason: currentDecision.keep_reason || (currentDecision.should_keep ? '本轮更优' : '当前结果不足以保留'),
    next_variable: currentDecision.next_variable || null,
    objective: currentDecision.objective || OPTIMIZATION_OBJECTIVE,
    threshold: currentDecision.threshold || null,
  };

  return res.json({ comparison });
});

app.get('/api/merchant-profile', requireAuth, (req, res) => {
  const merchantKey = (req.query.merchant_key || '').toString().trim();
  const params = [req.user.id];
  let where = 'WHERE user_id = ?';
  if (merchantKey) {
    where += ' AND merchant_id = ?';
    params.push(merchantKey);
  }
  const row = db
    .prepare(`SELECT * FROM merchant_profiles ${where} ORDER BY updated_at DESC LIMIT 1`)
    .get(...params);
  if (!row) return res.json({ profile: null });
  return res.json({
    profile: {
      ...row,
      profile: safeJsonParse(row.profile_json, {}) || {},
    },
  });
});

app.get('/api/enterprise/snapshot', requireAuth, (req, res) => {
  const merchantKey = (req.query.merchant_key || '').toString().trim();
  const limit = clamp(parseInt(req.query.limit || '3', 10) || 3, 1, 10);

  const profileParams = [req.user.id];
  let profileWhere = 'WHERE user_id = ?';
  if (merchantKey) {
    profileWhere += ' AND merchant_id = ?';
    profileParams.push(merchantKey);
  }
  const profileRow = db
    .prepare(`SELECT * FROM merchant_profiles ${profileWhere} ORDER BY updated_at DESC LIMIT 1`)
    .get(...profileParams);

  const experimentParams = [req.user.id];
  let experimentWhere = 'WHERE user_id = ?';
  if (merchantKey) {
    experimentWhere += ' AND merchant_key = ?';
    experimentParams.push(merchantKey);
  }
  const experimentRows = db
    .prepare(`SELECT * FROM experiments ${experimentWhere} ORDER BY updated_at DESC LIMIT ?`)
    .all(...experimentParams, limit);

  return res.json({
    profile: profileRow ? {
      ...profileRow,
      profile: safeJsonParse(profileRow.profile_json, {}) || {},
    } : null,
    experiments: experimentRows.map((row) => ({
      ...row,
      variants: safeJsonParse(row.variants_json, []) || [],
      decision: safeJsonParse(row.decision_json, {}) || {},
      secondary_metrics: safeJsonParse(row.secondary_metrics_json, []) || [],
      guardrails: safeJsonParse(row.guardrails_json, {}) || {},
    })),
  });
});

app.get('/api/agent-runs', requireAuth, (req, res) => {
  const job_id = (req.query.job_id || '').toString().trim();
  if (!job_id) return res.status(400).json({ error: 'VALIDATION', details: { job_id: 'required' } });
  const rows = db
    .prepare(
      'SELECT id, agent, input_json, output_json, started_at, finished_at, status FROM agent_runs WHERE user_id = ? AND job_id = ? ORDER BY started_at ASC'
    )
    .all(req.user.id, job_id);
  const items = rows.map((r) => ({
    id: r.id,
    agent: r.agent,
    input: JSON.parse(r.input_json || '{}'),
    output: JSON.parse(r.output_json || '{}'),
    started_at: r.started_at,
    finished_at: r.finished_at,
    status: r.status,
  }));
  return res.json({ items });
});

app.post('/api/growth/plans/from-job', requireAuth, (req, res) => {
  const schema = z.object({
    job_id: z.string().min(1),
    merchant_id: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });
  const job = db.prepare('SELECT output_json, input_json FROM jobs WHERE id = ? AND user_id = ?').get(parsed.data.job_id, req.user.id);
  if (!job) return res.status(404).json({ error: 'NOT_FOUND' });
  const out = job.output_json ? JSON.parse(job.output_json) : {};
  const input = job.input_json ? JSON.parse(job.input_json) : {};
  const plan = buildGrowthPlanFromJobRecord(parsed.data.job_id, input, out);

  const now = new Date().toISOString();
  const id = `gp_${nanoid(10)}`;
  const title = plan.title;
  db.prepare(
    'INSERT INTO growth_plans (id, user_id, merchant_id, job_id, title, plan_json, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(id, req.user.id, parsed.data.merchant_id || null, parsed.data.job_id, title, JSON.stringify(plan), 'DRAFT', now, now);
  return res.json({ id, title, plan });
});

app.get('/api/profile/recommendations', requireAuth, (_req, res) => {
  return res.json({ recommendations: buildProfileRecommendationsForUser(_req.user.id) });
});

app.post('/api/assistant/chat', (req, res) => {
  const schema = z.object({
    message: z.string().min(1).max(8000),
    history: z.array(
      z.object({
        role: z.enum(['system', 'user', 'assistant']),
        content: z.string().min(0).max(8000),
      })
    ).optional(),
    attachments: z.array(
      z.object({
        name: z.string().min(1).max(240).optional(),
        type: z.string().min(0).max(120).optional(),
        dataUrl: z.string().min(1).max(2000000),
        size: z.number().nonnegative().optional(),
      })
    ).max(3).optional(),
    context: z.record(z.any()).optional(),
    page: z.string().min(0).max(120).optional(),
    scene: z.string().min(0).max(120).optional(),
    petMood: z.string().min(0).max(120).optional(),
    forceRefresh: z.boolean().optional(),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });

  const user = getOptionalUser(req);
  const assistantContext = user ? buildAssistantContextForUser(user.id) : null;
  const history = Array.isArray(parsed.data.history) ? parsed.data.history : [];
  const attachments = Array.isArray(parsed.data.attachments) ? parsed.data.attachments : [];
  const context = {
    ...(parsed.data.context || {}),
    recommendations: assistantContext?.recommendations || null,
    merchantProfile: assistantContext?.merchantProfile || null,
    lastInput: assistantContext?.lastInput || null,
    topPlatform: assistantContext?.topPlatform || null,
    authenticated: !!user,
    userName: user?.username || null,
  };

  runAssistantChat({
    message: parsed.data.message,
    history,
    context,
    page: parsed.data.page || 'assistant',
    scene: parsed.data.scene || 'assistant',
    petMood: parsed.data.petMood || '开心工作中',
    userName: user?.username || '访客',
    forceRefresh: parsed.data.forceRefresh,
    attachments,
  })
    .then((result) => {
      if (!result.success) {
        return res.status(502).json({ error: 'AI_ERROR', message: result.error });
      }

      return res.json({
        reply: result.result.reply,
        suggestions: result.result.suggestions,
        mood: result.result.mood,
        model: result.model,
      });
    })
    .catch((error) => {
      return res.status(500).json({ error: 'AI_ERROR', message: error.message });
    });
});

app.put('/api/jobs/:id/output', requireAuth, (req, res) => {
  const schema = z.object({
    output: z.object({
      drafts: z.array(
        z.object({
          platform: z.string().min(1),
          version: z.string().min(1),
          tokens: z.number().optional(),
          content: z.string().min(0),
        })
      ).optional(),
      logs: z.array(z.string()).optional(),
      stages: z.record(z.any()).optional(),
      loop: z.record(z.any()).optional(),
      feedback_summary: z.record(z.any()).optional(),
    }).passthrough(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });
  const row = db
    .prepare('SELECT id FROM jobs WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!row) return res.status(404).json({ error: 'NOT_FOUND' });
  const existingRow = db
    .prepare('SELECT output_json FROM jobs WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  const existingOutput = existingRow?.output_json ? JSON.parse(existingRow.output_json) : {};
  const nextOutput = {
    ...existingOutput,
    ...parsed.data.output,
    drafts: Array.isArray(parsed.data.output.drafts) ? parsed.data.output.drafts : existingOutput.drafts || [],
    logs: Array.isArray(parsed.data.output.logs) ? parsed.data.output.logs : existingOutput.logs || [],
  };
  if (existingOutput.stages || parsed.data.output.stages) {
    nextOutput.stages = {
      ...(existingOutput.stages || {}),
      ...(parsed.data.output.stages || {}),
    };
  }
  if (existingOutput.loop || parsed.data.output.loop) {
    nextOutput.loop = {
      ...(existingOutput.loop || {}),
      ...(parsed.data.output.loop || {}),
    };
  }
  if (existingOutput.feedback_summary || parsed.data.output.feedback_summary) {
    nextOutput.feedback_summary = {
      ...(existingOutput.feedback_summary || {}),
      ...(parsed.data.output.feedback_summary || {}),
    };
  }
  db.prepare('UPDATE jobs SET output_json = ?, updated_at = ? WHERE id = ? AND user_id = ?')
    .run(JSON.stringify(nextOutput), new Date().toISOString(), req.params.id, req.user.id);
  return res.json({ ok: true });
});

app.post('/api/jobs/:id/regenerate', requireAuth, (req, res) => {
  const row = db
    .prepare('SELECT id, name, status, input_json, output_json FROM jobs WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!row) return res.status(404).json({ error: 'NOT_FOUND' });
  const input = safeJsonParse(row.input_json, {}) || {};
  const output = safeJsonParse(row.output_json, {}) || {};
  const feedbackSummary = collectJobFeedbackSummary(row.id, req.user.id);
  const loopState = buildLoopState({
    jobId: row.id,
    jobStatus: row.status,
    input,
    output,
    feedbackSummary,
  });

  if (!loopState.can_regenerate) {
    return res.status(409).json({
      error: !feedbackSummary.totalSignals ? 'NO_FEEDBACK' : loopState.regen_count >= 3 ? 'REGEN_LIMIT' : 'NO_NEW_SIGNAL',
      message: loopState.block_reason,
      loop: loopState,
    });
  }

  const now = new Date().toISOString();
  const newId = `job_${nanoid(10)}`;
  const regenInput = {
    ...input,
    feedback_context: feedbackSummary,
    regeneration: {
      source_job_id: row.id,
      source_job_name: row.name,
      regen_count: loopState.regen_count + 1,
      last_signal_at: feedbackSummary.lastSignalAt,
      last_action: feedbackSummary.lastAction,
      feedback_summary: feedbackSummary,
    },
  };
  const regenSeedExperiment = persistExperimentRecord(buildExperimentPayload({
    jobId: newId,
    sourceJobId: row.id,
    userId: req.user.id,
    input: regenInput,
    output: { drafts: [] },
    feedbackSummary,
    decision: buildSeedExperimentDecision(),
  }));
  db.prepare(
    'INSERT INTO jobs (id, user_id, name, status, input_json, output_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(newId, req.user.id, `${row.name} (regen)`, 'running', JSON.stringify(regenInput), null, now, now);

  res.json({ id: newId, experiment_id: regenSeedExperiment.id, source_job_id: row.id, loop: loopState, lineage: getJobLineage(newId, req.user.id) });

  const updateJobOutput = (jobId, nextOutput) => {
    db.prepare('UPDATE jobs SET output_json = ?, updated_at = ? WHERE id = ?')
      .run(JSON.stringify(nextOutput), new Date().toISOString(), jobId);
  };

  const appendLogToJob = (jobId, logLine) => {
    const currentRow = db.prepare('SELECT output_json FROM jobs WHERE id = ?').get(jobId);
    const currentOutput = safeJsonParse(currentRow?.output_json, {}) || {};
    const logs = Array.isArray(currentOutput.logs) ? currentOutput.logs : [];
    logs.push(`[${new Date().toISOString()}] ${logLine}`);
    updateJobOutput(jobId, { ...currentOutput, logs });
  };

  (async () => {
    try {
      appendLogToJob(newId, '🔁 开始反向优化流程：使用最近反馈重建内容。');

      const originalStrategy = safeJsonParse(output?.stages?.strategy?.output, {}) || {};
      const originalGrowth = safeJsonParse(output?.stages?.growth?.output, {}) || {};
      const originalDrafts = Array.isArray(output?.drafts) ? output.drafts : [];
      const sellingPoints = Array.isArray(originalStrategy.selling_points) ? [...originalStrategy.selling_points] : [];
      const feedbackTips = [
        ...(feedbackSummary.lastFeedback?.reason ? [feedbackSummary.lastFeedback.reason] : []),
        ...(Array.isArray(output?.stages?.optimization?.output?.tips) ? output.stages.optimization.output.tips : []),
      ]
        .map((item) => String(item).trim())
        .filter(Boolean);
      const refinedSellingPoints = Array.from(new Set([...sellingPoints, ...feedbackTips])).slice(0, 8);
      const feedbackNote = feedbackSummary.lastFeedback
        ? `最近反馈：${feedbackSummary.lastFeedback.value === 'down' ? '需要改进' : '评价较好'}${feedbackSummary.lastFeedback.reason ? `；原因：${feedbackSummary.lastFeedback.reason}` : ''}`
        : '最近反馈：无显式反馈，基于收藏/导出/分享等信号进行保守优化。';

      db.prepare('UPDATE jobs SET status = ?, updated_at = ? WHERE id = ?')
        .run('RUNNING_OPTIMIZATION', new Date().toISOString(), newId);
      appendLogToJob(newId, '📍 阶段 1/4: 反向优化智能体正在分析反馈信号...');
      const optimizeInput = {
        job_id: row.id,
        user_id: req.user.id,
        feedback_context: feedbackSummary,
        previous_output: output,
        regeneration: regenInput.regeneration,
        signals: feedbackSummary.signals.map((signal) => signal.action),
        history_hint: feedbackSummary,
      };
      const optimizeResult = await runOptimizationAgent(optimizeInput);
      const optimizeOutput = optimizeResult.success
        ? optimizeResult.result
        : {
            analysis: {
              strengths: feedbackSummary.upCount ? ['已有正向反馈信号'] : [],
              weaknesses: feedbackSummary.downCount ? ['存在负向反馈信号，需收敛表达'] : ['缺少足够新反馈信号'],
              preferences: ['保留原始策略，同时微调表达密度'],
            },
            tips: ['缩短开头，先给利益点。', '把用户反馈中的重点问题前置。'],
            ab_hypotheses: [{ name: '反馈前置', metric: '点击率', expected: '+5%' }],
          };
      appendLogToJob(newId, optimizeResult.success ? '   ✅ 完成: 反馈分析已生成' : `   ⚠️  降级: 使用默认优化建议 (${optimizeResult.error?.substring(0, 50)}...)`);

      db.prepare('UPDATE jobs SET status = ?, updated_at = ? WHERE id = ?')
        .run('RUNNING_CONTENT', new Date().toISOString(), newId);
      appendLogToJob(newId, '📍 阶段 2/4: 基于反馈优化内容版本...');
      const contentInput = {
        goods: String(input.goods || '').trim(),
        style: String(input.style || '').trim(),
        note: `${String(input.note || '').trim()}\n${feedbackNote}`.trim(),
        selling_points: refinedSellingPoints.length ? refinedSellingPoints : sellingPoints,
      };
      const contentResult = await runContentAgent(contentInput);
      const contentOutput = contentResult.success
        ? contentResult.result
        : {
            versions: {
              standard: originalDrafts[0]?.content || `${String(input.goods || '新品')} 标准版内容`,
              concise: originalDrafts[1]?.content || `${String(input.goods || '新品')} 精简版内容`,
              promo: originalDrafts[2]?.content || `${String(input.goods || '新品')} 促销版内容`,
              seed: originalDrafts[3]?.content || `${String(input.goods || '新品')} 种草版内容`,
            },
          };
      appendLogToJob(newId, contentResult.success ? '   ✅ 完成: 内容已按反馈方向重写' : `   ⚠️  降级: 使用原草稿回退 (${contentResult.error?.substring(0, 50)}...)`);

      db.prepare('UPDATE jobs SET status = ?, updated_at = ? WHERE id = ?')
        .run('RUNNING_PLATFORM', new Date().toISOString(), newId);
      appendLogToJob(newId, '📍 阶段 3/4: 重新进行多平台适配...');
      const platforms = Array.isArray(input.platforms) && input.platforms.length
        ? input.platforms
        : Array.from(new Set(originalDrafts.map((draft) => draft.platform).filter(Boolean)));
      const platformInput = {
        platforms: platforms.length ? platforms : ['小红书', '朋友圈', '抖音'],
        base: contentOutput.versions,
        goods: String(input.goods || '').trim(),
        selling_points: refinedSellingPoints.length ? refinedSellingPoints : sellingPoints,
      };
      const platformResult = await runPlatformAgent(platformInput);
      const drafts = platformResult.success && Array.isArray(platformResult.result?.drafts) && platformResult.result.drafts.length
        ? platformResult.result.drafts
        : (platformInput.platforms || []).map((platform, idx) => ({
            platform,
            version: `regen-${idx + 1}`,
            content: contentOutput.versions?.standard || `${String(input.goods || '新品')} 的反馈优化版内容`,
          }));
      appendLogToJob(newId, platformResult.success ? '   ✅ 完成: 平台版本已更新' : `   ⚠️  降级: 使用简化平台版本 (${platformResult.error?.substring(0, 50)}...)`);

      db.prepare('UPDATE jobs SET status = ?, updated_at = ? WHERE id = ?')
        .run('RUNNING_GROWTH', new Date().toISOString(), newId);
      appendLogToJob(newId, '📍 阶段 4/4: 生成闭环私域行动建议...');
      const growthInput = {
        goal: String(input.goal || '').trim(),
        cadence: Array.isArray(originalStrategy.cadence) && originalStrategy.cadence.length ? originalStrategy.cadence : ['预热', '发布', '复购'],
        goods: String(input.goods || '').trim(),
        selling_points: refinedSellingPoints.length ? refinedSellingPoints : sellingPoints,
        feedback_context: feedbackSummary,
        previous_growth: originalGrowth,
      };
      const growthResult = await runGrowthAgent(growthInput);
      const growthOutput = growthResult.success
        ? growthResult.result
        : {
            suggestions: [
              { type: '复购', action: '结合反馈再触达一次用户', channel: '私域', timing: 'D+1', why: '稳定承接二次转化' },
            ],
            next_steps: ['将反馈问题前置到下一轮素材中'],
          };
      appendLogToJob(newId, growthResult.success ? '   ✅ 完成: 私域建议已同步反馈信号' : `   ⚠️  降级: 使用默认私域建议 (${growthResult.error?.substring(0, 50)}...)`);

      const finalOptimization = {
        ...optimizeOutput,
        feedback_summary: feedbackSummary,
        revision: {
          source_job_id: row.id,
          regen_count: loopState.regen_count + 1,
          used_last_signal_at: feedbackSummary.lastSignalAt || null,
        },
      };

      const finalLoop = {
        ...loopState,
        source_job_id: row.id,
        regen_count: loopState.regen_count + 1,
        phase: 'verify',
        status_label: '待验证',
        last_processed_signal_at: feedbackSummary.lastSignalAt || null,
        feedback_summary: feedbackSummary,
      };

      const persistedRow = db.prepare('SELECT output_json FROM jobs WHERE id = ?').get(newId);
      const persistedOutput = safeJsonParse(persistedRow?.output_json, {}) || {};
      const persistedLogs = Array.isArray(persistedOutput.logs) ? persistedOutput.logs : [];

      const finalOutput = {
        drafts,
        logs: persistedLogs.length
          ? persistedLogs
          : [
              `[${now}] [regen] INFO: Re-running pipeline with feedback context...`,
              `[${new Date().toISOString()}] [regen] SUCCESS: Reverse-optimized drafts generated.`,
            ],
        stages: {
          strategy: {
            started_at: now,
            finished_at: new Date().toISOString(),
            output: originalStrategy,
          },
          content_generation: {
            started_at: now,
            finished_at: new Date().toISOString(),
            output: contentOutput.versions,
          },
          platform_adaptation: {
            started_at: now,
            finished_at: new Date().toISOString(),
            output: { platforms: drafts.map((draft) => draft.platform) },
          },
          growth: {
            started_at: now,
            finished_at: new Date().toISOString(),
            output: growthOutput,
          },
          optimization: {
            started_at: now,
            finished_at: new Date().toISOString(),
            output: finalOptimization,
          },
        },
        loop: finalLoop,
      };

      const finalDecision = buildExperimentDecisionPayload({
        input: regenInput,
        output: finalOutput,
        feedbackSummary,
        previousOutput: output,
      });
      const experiment = persistExperimentRecord(buildExperimentPayload({
        jobId: newId,
        sourceJobId: row.id,
        userId: req.user.id,
        input: regenInput,
        output: finalOutput,
        feedbackSummary,
        decision: finalDecision,
      }));
      finalOutput.loop = {
        ...finalLoop,
        experiment_id: experiment.id,
        objective: finalDecision.objective,
        decision: finalDecision,
        best_version_id: finalDecision.best_version_id,
        best_score: finalDecision.best_score,
        score_delta_vs_previous: finalDecision.score_delta_vs_previous,
        decision_mode: finalDecision.decision_mode,
        feedback_signature: finalDecision.feedback_signature,
      };
      upsertMerchantProfileFromJob({
        jobId: newId,
        userId: req.user.id,
        input: regenInput,
        output: finalOutput,
        decision: finalDecision,
        feedbackSummary,
        experiment,
      });

      db.prepare('UPDATE jobs SET status = ?, output_json = ?, updated_at = ? WHERE id = ?')
        .run('completed', JSON.stringify(finalOutput), new Date().toISOString(), newId);
    } catch (err) {
      console.error('[regen] Error:', err);
      appendLogToJob(newId, `❌ 反向优化失败: ${err.message || err}`);
      db.prepare('UPDATE jobs SET status = ?, updated_at = ? WHERE id = ?')
        .run('error', new Date().toISOString(), newId);
    }
  })();
});

// Merchants/products
app.get('/api/merchants', requireAuth, (_req, res) => {
  const q = (_req.query.q || '').toString().trim();
  const tier = (_req.query.tier || '').toString().trim(); // matches merchants.tier
  const status = (_req.query.status || '').toString().trim(); // ACTIVE | RISK | DISABLED | ...
  const page = clampInt(_req.query.page, { min: 1, max: 9999, fallback: 1 });
  const pageSize = clampInt(_req.query.pageSize, { min: 1, max: 100, fallback: 10 });
  const offset = (page - 1) * pageSize;

  const params = [];
  let where = 'WHERE 1=1';
  if (q) {
    where += ' AND name LIKE ?';
    params.push(`%${q}%`);
  }
  if (tier && tier !== '全部类别') {
    where += ' AND tier = ?';
    params.push(tier);
  }
  if (status && status !== '全部状态') {
    where += ' AND status = ?';
    params.push(status);
  }
  const total = db.prepare(`SELECT COUNT(*) as cnt FROM merchants ${where}`).get(...params).cnt;
  const rows = db
    .prepare(
      `SELECT id, name, tier, status, score, logo_url, updated_at
       FROM merchants ${where}
       ORDER BY updated_at DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, offset);
  return res.json({ page, pageSize, total, merchants: rows });
});

app.get('/api/merchants/:id', requireAuth, (req, res) => {
  const row = db.prepare('SELECT * FROM merchants WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'NOT_FOUND' });
  return res.json({ merchant: row });
});

app.post('/api/merchants', requireAuth, (req, res) => {
  const schema = z.object({
    name: z.string().min(1).max(200),
    tier: z.string().min(1).max(80),
    status: z.string().min(1).max(40).default('ACTIVE'),
    score: z.number().min(0).max(5).default(4.5),
    story: z.string().min(0).max(5000).default(''),
    subtitle: z.string().max(200).optional(),
    contact_name: z.string().max(120).optional(),
    phone: z.string().max(80).optional(),
    address: z.string().max(300).optional(),
    logo_url: z.string().max(2000).optional(),
    cover_urls: z.array(z.string()).max(10).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });
  const now = new Date().toISOString();
  const id = `mch_${nanoid(10)}`;
  db.prepare(
    'INSERT INTO merchants (id, name, tier, status, score, story, subtitle, contact_name, phone, address, logo_url, cover_urls_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(
    id,
    parsed.data.name,
    parsed.data.tier,
    parsed.data.status,
    parsed.data.score,
    parsed.data.story,
    parsed.data.subtitle || '',
    parsed.data.contact_name || '',
    parsed.data.phone || '',
    parsed.data.address || '',
    parsed.data.logo_url || '',
    JSON.stringify(parsed.data.cover_urls || []),
    now,
    now
  );
  return res.json({ id });
});

app.put('/api/merchants/:id', requireAuth, (req, res) => {
  const schema = z.object({
    story: z.string().min(0).max(5000),
    score: z.number().min(0).max(5),
    status: z.string().min(1).max(40),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });
  const now = new Date().toISOString();
  const info = db.prepare('UPDATE merchants SET story = ?, score = ?, status = ?, updated_at = ? WHERE id = ?')
    .run(parsed.data.story, parsed.data.score, parsed.data.status, now, req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'NOT_FOUND' });
  return res.json({ ok: true });
});

app.put('/api/merchants/:id/details', requireAuth, (req, res) => {
  const schema = z.object({
    subtitle: z.string().max(200).optional(),
    contact_name: z.string().max(120).optional(),
    phone: z.string().max(80).optional(),
    address: z.string().max(300).optional(),
    logo_url: z.string().max(2000).optional(),
    cover_urls: z.array(z.string()).max(10).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });
  const existing = db.prepare('SELECT * FROM merchants WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'NOT_FOUND' });
  const now = new Date().toISOString();
  const cover = parsed.data.cover_urls ? JSON.stringify(parsed.data.cover_urls) : existing.cover_urls_json || '[]';
  const info = db.prepare(
    `UPDATE merchants
     SET subtitle = ?, contact_name = ?, phone = ?, address = ?, logo_url = ?, cover_urls_json = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    parsed.data.subtitle ?? existing.subtitle ?? '',
    parsed.data.contact_name ?? existing.contact_name ?? '',
    parsed.data.phone ?? existing.phone ?? '',
    parsed.data.address ?? existing.address ?? '',
    parsed.data.logo_url ?? existing.logo_url ?? '',
    cover,
    now,
    req.params.id
  );
  if (info.changes === 0) return res.status(404).json({ error: 'NOT_FOUND' });
  return res.json({ ok: true });
});

app.delete('/api/merchants/:id', requireAuth, (req, res) => {
  const info = db.prepare('DELETE FROM merchants WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'NOT_FOUND' });
  return res.json({ ok: true });
});

app.get('/api/merchants.csv', requireAuth, (req, res) => {
  const q = (req.query.q || '').toString().trim();
  const tier = (req.query.tier || '').toString().trim();
  const status = (req.query.status || '').toString().trim();

  const params = [];
  let where = 'WHERE 1=1';
  if (q) {
    where += ' AND name LIKE ?';
    params.push(`%${q}%`);
  }
  if (tier && tier !== '全部类别') {
    where += ' AND tier = ?';
    params.push(tier);
  }
  if (status && status !== '全部状态') {
    where += ' AND status = ?';
    params.push(status);
  }
  const rows = db
    .prepare(`SELECT id, name, tier, status, score, logo_url, updated_at FROM merchants ${where} ORDER BY updated_at DESC LIMIT 5000`)
    .all(...params);
  const csv = toCsv(rows, [
    { header: 'id', value: 'id' },
    { header: 'name', value: 'name' },
    { header: 'tier', value: 'tier' },
    { header: 'status', value: 'status' },
    { header: 'score', value: 'score' },
    { header: 'logo_url', value: 'logo_url' },
    { header: 'updated_at', value: 'updated_at' },
  ]);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="merchants.csv"');
  return res.send(csv);
});

app.get('/api/products', requireAuth, (req, res) => {
  const merchantId = req.query.merchant_id?.toString();
  const q = (req.query.q || '').toString().trim();
  const params = [];
  let where = 'WHERE 1=1';
  if (merchantId) {
    where += ' AND merchant_id = ?';
    params.push(merchantId);
  }
  if (q) {
    where += ' AND (name LIKE ? OR category LIKE ? OR brand LIKE ? OR id LIKE ?)';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  }
  const rows = db.prepare(`SELECT * FROM products ${where} ORDER BY updated_at DESC`).all(...params);
  return res.json({
    products: rows.map((p) => ({
      ...p,
      specs: JSON.parse(p.specs_json),
      image_urls: JSON.parse(p.image_urls_json || '[]'),
    })),
  });
});

app.post('/api/products', requireAuth, (req, res) => {
  const schema = z.object({
    merchant_id: z.string().min(1),
    name: z.string().min(1).max(200),
    category: z.string().min(1).max(200),
    price: z.number().nonnegative(),
    list_price: z.number().nonnegative(),
    stock: z.number().int().nonnegative(),
    brand: z.string().min(1).max(200),
    description: z.string().min(0).max(5000),
    specs: z.record(z.any()).default({}),
    image_urls: z.array(z.string().max(1000000)).max(12).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });
  const now = new Date().toISOString();
  const id = `prd_${nanoid(10)}`;
  db.prepare(
    `INSERT INTO products
     (id, merchant_id, name, category, price, list_price, stock, brand, description, specs_json, image_urls_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    parsed.data.merchant_id,
    parsed.data.name,
    parsed.data.category,
    parsed.data.price,
    parsed.data.list_price,
    parsed.data.stock,
    parsed.data.brand,
    parsed.data.description,
    JSON.stringify(parsed.data.specs || {}),
    JSON.stringify(parsed.data.image_urls || []),
    now,
    now
  );
  return res.json({ id });
});

app.get('/api/products/:id', requireAuth, (req, res) => {
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'NOT_FOUND' });
  return res.json({
    product: {
      ...row,
      specs: JSON.parse(row.specs_json),
      image_urls: JSON.parse(row.image_urls_json || '[]'),
    },
  });
});

app.put('/api/products/:id', requireAuth, (req, res) => {
  const schema = z.object({
    name: z.string().min(1).max(200),
    category: z.string().min(1).max(200),
    price: z.number().nonnegative(),
    list_price: z.number().nonnegative(),
    stock: z.number().int().nonnegative(),
    brand: z.string().min(1).max(200),
    description: z.string().min(0).max(5000),
    specs: z.record(z.any()),
    image_urls: z.array(z.string().max(1000000)).max(12).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });
  const now = new Date().toISOString();
  const existing = db.prepare('SELECT image_urls_json FROM products WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'NOT_FOUND' });
  const imageUrlsJson = parsed.data.image_urls ? JSON.stringify(parsed.data.image_urls) : existing.image_urls_json || '[]';
  const info = db.prepare(
    `UPDATE products
     SET name = ?, category = ?, price = ?, list_price = ?, stock = ?, brand = ?, description = ?, specs_json = ?, image_urls_json = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    parsed.data.name,
    parsed.data.category,
    parsed.data.price,
    parsed.data.list_price,
    parsed.data.stock,
    parsed.data.brand,
    parsed.data.description,
    JSON.stringify(parsed.data.specs),
    imageUrlsJson,
    now,
    req.params.id
  );
  if (info.changes === 0) return res.status(404).json({ error: 'NOT_FOUND' });
  return res.json({ ok: true });
});

app.put('/api/products/:id/media', requireAuth, (req, res) => {
  const schema = z.object({
    image_urls: z.array(z.string().max(1000000)).max(12),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });
  const info = db.prepare('UPDATE products SET image_urls_json = ?, updated_at = ? WHERE id = ?')
    .run(JSON.stringify(parsed.data.image_urls), new Date().toISOString(), req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'NOT_FOUND' });
  return res.json({ ok: true });
});

app.delete('/api/products/:id', requireAuth, (req, res) => {
  const info = db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'NOT_FOUND' });
  return res.json({ ok: true });
});

app.get('/api/products/stats', requireAuth, (_req, res) => {
  const total = db.prepare('SELECT COUNT(*) as cnt FROM products').get().cnt;
  const lowStock = db.prepare('SELECT COUNT(*) as cnt FROM products WHERE stock <= 20').get().cnt;
  const pending = db.prepare("SELECT COUNT(*) as cnt FROM products WHERE stock BETWEEN 21 AND 50").get().cnt;
  const todaySales = db
    .prepare(`SELECT COUNT(*) as cnt FROM analytics_events WHERE name = 'action' AND meta_json LIKE '%purchase%' AND created_at >= datetime('now','-1 day') AND ${REAL_ANALYTICS_USER_FILTER}`)
    .get().cnt;
  return res.json({
    onSale: total,
    lowStock,
    pendingReview: pending,
    todaySalesAmount: 52400 + todaySales * 100, // deterministic demo baseline + events
  });
});

app.get('/api/products.csv', requireAuth, (req, res) => {
  const q = (req.query.q || '').toString().trim();
  const params = [];
  let where = 'WHERE 1 = 1';
  if (q) {
    where += ' AND (name LIKE ? OR category LIKE ? OR brand LIKE ?)';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const rows = db
    .prepare(
      `SELECT id, merchant_id, name, category, price, list_price, stock, brand, updated_at
       FROM products
       ${where}
       ORDER BY updated_at DESC
       LIMIT 5000`
    )
    .all(...params);
  const csv = toCsv(rows, [
    { header: 'product_id', value: 'id' },
    { header: 'merchant_id', value: 'merchant_id' },
    { header: 'name', value: 'name' },
    { header: 'category', value: 'category' },
    { header: 'price', value: 'price' },
    { header: 'list_price', value: 'list_price' },
    { header: 'stock', value: 'stock' },
    { header: 'brand', value: 'brand' },
    { header: 'updated_at', value: 'updated_at' },
  ]);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="products.csv"');
  return res.send(csv);
});

// Favorites
app.get('/api/favorites', requireAuth, (req, res) => {
  const q = (req.query.q || '').toString().trim();
  const category = (req.query.category || '').toString().trim();
  const limit = Math.min(Number(req.query.limit || 100), 500);
  const params = [req.user.id];
  let where = 'WHERE user_id = ?';
  if (category && category !== '全部内容') {
    where += ' AND category = ?';
    params.push(category);
  }
  if (q) {
    where += ' AND (title LIKE ? OR author LIKE ? OR tags LIKE ?)';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const rows = db
    .prepare(
      `SELECT id, category, title, author, published_at, tags, excerpt, source_url, created_at
       FROM favorites
       ${where}
       ORDER BY created_at DESC
       LIMIT ?`
    )
    .all(...params, limit);
  return res.json({ favorites: rows.map(r => ({ ...r, tags: r.tags.split(',').filter(Boolean) })) });
});

app.get('/api/favorites/:id', requireAuth, (req, res) => {
  const row = db.prepare('SELECT * FROM favorites WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!row) return res.status(404).json({ error: 'NOT_FOUND' });
  return res.json({ favorite: { ...row, tags: row.tags.split(',').filter(Boolean) } });
});

app.post('/api/favorites', requireAuth, (req, res) => {
  const schema = z.object({
    category: z.string().min(1).max(80).optional(),
    title: z.string().min(1).max(200),
    author: z.string().min(1).max(200),
    published_at: z.string().min(1).max(50),
    tags: z.array(z.string().min(1).max(50)),
    excerpt: z.string().min(0).max(1000),
    content_html: z.string().min(1),
    source_url: z.string().url(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });
  const id = `fav_${nanoid(10)}`;
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO favorites (id, user_id, category, title, author, published_at, tags, excerpt, content_html, source_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(
    id,
    req.user.id,
    parsed.data.category || '全部内容',
    parsed.data.title,
    parsed.data.author,
    parsed.data.published_at,
    parsed.data.tags.join(','),
    parsed.data.excerpt,
    parsed.data.content_html,
    parsed.data.source_url,
    now
  );
  return res.json({ id });
});

app.post('/api/favorites/from-job-draft', requireAuth, (req, res) => {
  const schema = z.object({
    job_id: z.string().min(1),
    idx: z.number().int().min(0).max(20).default(0),
    category: z.string().min(1).max(40).default('常用内容'),
    draft: z.object({
      platform: z.string().min(1).max(80).optional(),
      version: z.string().min(1).max(80).optional(),
      content: z.string().min(0).max(10000).optional(),
    }).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });
  const row = db.prepare('SELECT name, output_json FROM jobs WHERE id = ? AND user_id = ?').get(parsed.data.job_id, req.user.id);
  if (!row) return res.status(404).json({ error: 'NOT_FOUND' });
  const out = row.output_json ? JSON.parse(row.output_json) : {};
  const drafts = out.drafts || [];
  const d = parsed.data.draft?.content
    ? parsed.data.draft
    : drafts[parsed.data.idx] || drafts[0];
  if (!d) return res.status(400).json({ error: 'NO_DRAFT' });
  const now = new Date().toISOString();
  const id = `fav_${nanoid(10)}`;
  const title = `${row.name} 路 ${d.platform || '内容'} 路 ${d.version || 'draft'}`;
  const content_html = `<h3>${title}</h3><p>${String(d.content || '').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br/>')}</p>`;
  const excerpt = String(d.content || '').slice(0, 120);
  db.prepare(
    'INSERT INTO favorites (id, user_id, category, title, author, published_at, tags, excerpt, content_html, source_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(
    id,
    req.user.id,
    parsed.data.category,
    title,
    req.user.username || 'system',
    now.slice(0, 10),
    JSON.stringify([d.platform, 'job_draft']),
    excerpt,
    content_html,
    `stitch://job/${parsed.data.job_id}?idx=${parsed.data.idx}`,
    now
  );
  return res.json({ id });
});

app.put('/api/favorites/:id', requireAuth, (req, res) => {
  const schema = z.object({
    category: z.string().min(1).max(80),
    title: z.string().min(1).max(200),
    author: z.string().min(1).max(200),
    published_at: z.string().min(1).max(50),
    tags: z.array(z.string().min(1).max(50)),
    excerpt: z.string().min(0).max(1000),
    content_html: z.string().min(1),
    source_url: z.string().url(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });
  const info = db.prepare(
    `UPDATE favorites
     SET category = ?, title = ?, author = ?, published_at = ?, tags = ?, excerpt = ?, content_html = ?, source_url = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    parsed.data.category,
    parsed.data.title,
    parsed.data.author,
    parsed.data.published_at,
    parsed.data.tags.join(','),
    parsed.data.excerpt,
    parsed.data.content_html,
    parsed.data.source_url,
    req.params.id,
    req.user.id
  );
  if (info.changes === 0) return res.status(404).json({ error: 'NOT_FOUND' });
  return res.json({ ok: true });
});

app.delete('/api/favorites/:id', requireAuth, (req, res) => {
  const info = db.prepare('DELETE FROM favorites WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  if (info.changes === 0) return res.status(404).json({ error: 'NOT_FOUND' });
  return res.json({ ok: true });
});

app.post('/api/favorites/bulk-delete', requireAuth, (req, res) => {
  const schema = z.object({ ids: z.array(z.string().min(1)).min(1).max(200) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });
  const stmt = db.prepare('DELETE FROM favorites WHERE id = ? AND user_id = ?');
  const tx = db.transaction((ids) => {
    let deleted = 0;
    for (const id of ids) {
      const info = stmt.run(id, req.user.id);
      deleted += info.changes;
    }
    return deleted;
  });
  const deleted = tx(parsed.data.ids);
  return res.json({ ok: true, deleted });
});

// Settings
app.get('/api/settings', requireAuth, (req, res) => {
  const row = db.prepare('SELECT json, updated_at FROM settings WHERE user_id = ?').get(req.user.id);
  if (!row) return res.json({ settings: null });
  return res.json({ settings: JSON.parse(row.json), updated_at: row.updated_at });
});

app.put('/api/settings', requireAuth, (req, res) => {
  const schema = z.record(z.any());
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION' });
  const now = new Date().toISOString();
  const existing = db.prepare('SELECT id FROM settings WHERE user_id = ?').get(req.user.id);
  if (!existing) {
    db.prepare('INSERT INTO settings (id, user_id, json, updated_at) VALUES (?, ?, ?, ?)')
      .run(`set_${nanoid(10)}`, req.user.id, JSON.stringify(parsed.data), now);
  } else {
    db.prepare('UPDATE settings SET json = ?, updated_at = ? WHERE user_id = ?')
      .run(JSON.stringify(parsed.data), now, req.user.id);
  }
  return res.json({ ok: true });
});

// Campaigns
app.get('/api/campaigns', requireAuth, (_req, res) => {
  const rows = db.prepare('SELECT id, name, status, created_at, updated_at FROM campaigns ORDER BY updated_at DESC').all();
  return res.json({ campaigns: rows });
});

app.post('/api/campaigns', requireAuth, (req, res) => {
  const schema = z.object({
    name: z.string().min(1).max(200),
    status: z.string().min(1).max(40),
    config: z.record(z.any()),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });
  const now = new Date().toISOString();
  const id = `cmp_${nanoid(10)}`;
  db.prepare('INSERT INTO campaigns (id, name, status, config_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, parsed.data.name, parsed.data.status, JSON.stringify(parsed.data.config), now, now);
  return res.json({ id });
});

app.get('/api/campaigns/:id', requireAuth, (req, res) => {
  const row = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'NOT_FOUND' });
  return res.json({ campaign: { ...row, config: JSON.parse(row.config_json) } });
});

app.put('/api/campaigns/:id', requireAuth, (req, res) => {
  const schema = z.object({
    name: z.string().min(1).max(200),
    status: z.string().min(1).max(40),
    config: z.record(z.any()),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION', details: parsed.error.flatten() });
  const now = new Date().toISOString();
  const info = db.prepare('UPDATE campaigns SET name = ?, status = ?, config_json = ?, updated_at = ? WHERE id = ?')
    .run(parsed.data.name, parsed.data.status, JSON.stringify(parsed.data.config), now, req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'NOT_FOUND' });
  return res.json({ ok: true });
});

app.post('/api/campaigns/:id/publish', requireAuth, (req, res) => {
  const now = new Date().toISOString();
  const info = db.prepare('UPDATE campaigns SET status = ?, updated_at = ? WHERE id = ?')
    .run('PENDING_REVIEW', now, req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'NOT_FOUND' });
  return res.json({ ok: true });
});

app.get('/api/campaigns/:id/export.json', requireAuth, (req, res) => {
  const row = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'NOT_FOUND' });
  const payload = { ...row, config: JSON.parse(row.config_json) };
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${row.id}.json"`);
  return res.send(JSON.stringify(payload, null, 2));
});

// Analytics
const REAL_ANALYTICS_USER_FILTER = "COALESCE(user_id, 'anon') <> 'usr_demo'";
app.post('/api/analytics/events', (req, res) => {
  const schema = z.object({
    name: z.string().min(1).max(200),
    path: z.string().min(1).max(500),
    platform: z.string().min(1).max(80).optional(),
    channel: z.string().max(80).optional(),
    audience: z.string().max(200).optional(),
    version_id: z.string().max(120).optional(),
    action: z.string().max(120).optional(),
    job_id: z.string().max(120).optional(),
    source_job_id: z.string().max(120).optional(),
    metric_value: z.union([z.number(), z.string()]).optional(),
    timestamp: z.string().optional(),
    duration: z.union([z.number(), z.string()]).optional(),
    cost: z.union([z.number(), z.string()]).optional(),
    status: z.string().min(1).max(40),
    meta: z.record(z.any()).optional(),
    user_id: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'VALIDATION' });
  const id = `ev_${nanoid(12)}`;
  const now = new Date().toISOString();
  const payload = parsed.data;
  const parsedTimestamp = payload.timestamp ? Date.parse(payload.timestamp) : NaN;
  const timestamp = Number.isFinite(parsedTimestamp) ? new Date(parsedTimestamp).toISOString() : now;
  const channel = normalizeWhitespace(payload.channel || payload.platform || payload.meta?.channel || payload.meta?.platform || 'Web') || 'Web';
  const action = normalizeWhitespace(payload.action || payload.meta?.action || payload.name || 'action') || 'action';
  const standardizedEvent = {
    event_id: id,
    name: payload.name,
    action,
    job_id: normalizeWhitespace(payload.job_id || payload.meta?.job_id || '') || null,
    source_job_id: normalizeWhitespace(payload.source_job_id || payload.meta?.source_job_id || '') || null,
    channel,
    audience: normalizeWhitespace(payload.audience || payload.meta?.audience || '') || null,
    version_id: normalizeWhitespace(payload.version_id || payload.meta?.version_id || payload.meta?.version || '') || null,
    metric_value: normalizeMetricValue(payload.metric_value ?? payload.meta?.metric_value ?? payload.meta?.metricValue, 0),
    timestamp,
    duration: normalizeMetricValue(payload.duration ?? payload.meta?.duration ?? payload.meta?.duration_seconds, 0),
    cost: normalizeMetricValue(payload.cost ?? payload.meta?.cost, 0),
    path: payload.path,
    platform: channel,
    status: payload.status,
    meta: payload.meta || {},
  };
  db.prepare(
    'INSERT INTO analytics_events (id, user_id, name, path, platform, status, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(
    id,
    payload.user_id || null,
    payload.name,
    payload.path,
    channel,
    payload.status,
    JSON.stringify(standardizedEvent),
    timestamp
  );
  return res.json({ id, event: standardizedEvent });
});

app.get('/api/analytics/summary', requireAuth, (_req, res) => {
  const last24h = db
    .prepare(`SELECT COUNT(*) as cnt FROM analytics_events WHERE created_at >= datetime('now','-1 day') AND ${REAL_ANALYTICS_USER_FILTER}`)
    .get();
  const uv = db
    .prepare(`SELECT COUNT(DISTINCT COALESCE(user_id, 'anon')) as cnt FROM analytics_events WHERE created_at >= datetime('now','-1 day') AND ${REAL_ANALYTICS_USER_FILTER}`)
    .get();
  const failed = db
    .prepare(`SELECT COUNT(*) as cnt FROM analytics_events WHERE status = 'FAILED' AND created_at >= datetime('now','-1 day') AND ${REAL_ANALYTICS_USER_FILTER}`)
    .get();
  const active5m = db
    .prepare(`SELECT COUNT(DISTINCT COALESCE(user_id, 'anon')) as cnt FROM analytics_events WHERE created_at >= datetime('now','-5 minutes') AND ${REAL_ANALYTICS_USER_FILTER}`)
    .get();
  const latest = db
    .prepare(`SELECT MAX(created_at) as latest_at FROM analytics_events WHERE ${REAL_ANALYTICS_USER_FILTER}`)
    .get();
  return res.json({
    totalEvents24h: last24h.cnt,
    uv24h: uv.cnt,
    failed24h: failed.cnt,
    activeUsers5m: active5m.cnt,
    latestEventAt: latest.latest_at || null,
  });
});

app.get('/api/analytics/events', requireAuth, (req, res) => {
  const limit = Math.min(Number(req.query.limit || 50), 500);
  const rows = db
    .prepare(
      `SELECT id, name, path, platform, status, meta_json, created_at, COALESCE(user_id, 'anon') as user_id
       FROM analytics_events
       WHERE ${REAL_ANALYTICS_USER_FILTER}
       ORDER BY created_at DESC
       LIMIT ?`
    )
    .all(limit);
  return res.json({
    events: rows.map((r) => ({ ...r, meta: JSON.parse(r.meta_json) })),
  });
});

app.get('/api/analytics/insights', requireAuth, (req, res) => {
  const days = clampInt(req.query.days, { min: 1, max: 90, fallback: 7 });
  const sinceExpr = `-${days} day`;

  const total = db
    .prepare(`SELECT COUNT(*) as total, COUNT(DISTINCT COALESCE(user_id,'anon')) as uv FROM analytics_events WHERE created_at >= datetime('now', ?) AND ${REAL_ANALYTICS_USER_FILTER}`)
    .get(sinceExpr);

  const failed = db
    .prepare(`SELECT COUNT(*) as cnt FROM analytics_events WHERE status = 'FAILED' AND created_at >= datetime('now', ?) AND ${REAL_ANALYTICS_USER_FILTER}`)
    .get(sinceExpr).cnt;

  const platformRows = db
    .prepare(`SELECT platform, COUNT(*) as cnt FROM analytics_events WHERE created_at >= datetime('now', ?) AND ${REAL_ANALYTICS_USER_FILTER} GROUP BY platform ORDER BY cnt DESC`)
    .all(sinceExpr);
  const platformTotal = platformRows.reduce((a, b) => a + b.cnt, 0) || 1;
  const platformDistribution = platformRows.slice(0, 5).map((r) => ({
    platform: r.platform,
    pct: Math.round((r.cnt / platformTotal) * 100),
  }));

  // Trend: events per day
  const trend = db
    .prepare(
      `SELECT substr(created_at, 1, 10) as day, COUNT(*) as cnt
       FROM analytics_events
       WHERE created_at >= datetime('now', ?) AND ${REAL_ANALYTICS_USER_FILTER}
       GROUP BY day
       ORDER BY day ASC`
    )
    .all(sinceExpr);

  // conversion proxy: activated / base
  const base = db
    .prepare(
      `SELECT COUNT(DISTINCT COALESCE(user_id,'anon')) as cnt
       FROM analytics_events
       WHERE created_at >= datetime('now', ?) AND ${REAL_ANALYTICS_USER_FILTER}
         AND name = 'page_view'`
    )
    .get(sinceExpr).cnt;
  const activated = db
    .prepare(
      `SELECT COUNT(DISTINCT COALESCE(user_id,'anon')) as cnt
       FROM analytics_events
       WHERE created_at >= datetime('now', ?) AND ${REAL_ANALYTICS_USER_FILTER}
         AND name = 'auth_login'`
    )
    .get(sinceExpr).cnt;
  const conversionRate = base ? activated / base : 0;

  // avg "stay seconds" proxy from meta.duration_seconds if present; else heuristic
  const durRows = db
    .prepare(
      `SELECT meta_json FROM analytics_events
       WHERE created_at >= datetime('now', ?) AND ${REAL_ANALYTICS_USER_FILTER}
       LIMIT 1000`
    )
    .all(sinceExpr);
  let durSum = 0;
  let durCnt = 0;
  for (const r of durRows) {
    try {
      const m = JSON.parse(r.meta_json);
      const d = Number(m.duration_seconds);
      if (Number.isFinite(d) && d >= 0) {
        durSum += d;
        durCnt += 1;
      }
    } catch {
      // ignore
    }
  }
  const avgStaySeconds = durCnt ? Math.round(durSum / durCnt) : Math.min(600, Math.max(30, Math.round(total.total / (total.uv || 1)) * 30));

  return res.json({
    days,
    uv: total.uv,
    totalEvents: total.total,
    avgStaySeconds,
    conversionRate,
    alerts: failed,
    platformDistribution,
    trend,
  });
});

app.get('/api/analytics/visits', requireAuth, (req, res) => {
  const q = (req.query.q || '').toString().trim();
  const page = clampInt(req.query.page, { min: 1, max: 9999, fallback: 1 });
  const pageSize = clampInt(req.query.pageSize, { min: 1, max: 100, fallback: 3 });
  const offset = (page - 1) * pageSize;

  const params = [];
  let where = `WHERE name = 'page_view' AND ${REAL_ANALYTICS_USER_FILTER}`;
  if (q) {
    where += ' AND (meta_json LIKE ? OR path LIKE ? OR COALESCE(user_id, "anon") LIKE ?)';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const total = db.prepare(`SELECT COUNT(*) as cnt FROM analytics_events ${where}`).get(...params).cnt;
  const rows = db
    .prepare(
      `SELECT COALESCE(user_id,'anon') as user_id, path, platform, status, meta_json, created_at
       FROM analytics_events
       ${where}
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, offset);

  const items = rows.map((r) => {
    let geo = '涓浗 涓婃捣';
    let stay = 30;
    let action = '浏览中';
    try {
      const m = JSON.parse(r.meta_json);
      if (m.geo) geo = m.geo;
      if (Number.isFinite(Number(m.stay_seconds))) stay = Number(m.stay_seconds);
      if (m.action_label) action = m.action_label;
    } catch {
      // ignore
    }
    // Map status to action tags (page design expects chinese tags)
    const tag =
      r.status === 'FAILED' ? { label: '异常', color: 'red' } : action === '已处理' ? { label: '已处理', color: 'green' } : action === '咨询' ? { label: '咨询', color: 'blue' } : { label: '浏览中', color: 'yellow' };
    return {
      visitorId: `#${String(r.user_id).replace(/^usr_/, 'USR-').toUpperCase()}`,
      geo,
      path: r.path,
      time: r.created_at,
      staySeconds: stay,
      tag,
    };
  });

  return res.json({ page, pageSize, total, items });
});

app.get('/api/analytics/visits.csv', requireAuth, (req, res) => {
  const q = (req.query.q || '').toString().trim();
  const params = [];
  let where = `WHERE name = 'page_view' AND ${REAL_ANALYTICS_USER_FILTER}`;
  if (q) {
    where += ' AND (meta_json LIKE ? OR path LIKE ? OR COALESCE(user_id, \"anon\") LIKE ?)';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const rows = db
    .prepare(
      `SELECT COALESCE(user_id,'anon') as user_id, path, platform, status, meta_json, created_at
       FROM analytics_events
       ${where}
       ORDER BY created_at DESC
       LIMIT 5000`
    )
    .all(...params);
  const csv = toCsv(rows, [
    { header: 'visitor_id', value: (r) => `#${String(r.user_id).replace(/^usr_/, 'USR-').toUpperCase()}` },
    { header: 'path', value: 'path' },
    { header: 'platform', value: 'platform' },
    { header: 'status', value: 'status' },
    { header: 'created_at', value: 'created_at' },
  ]);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="visits.csv"');
  return res.send(csv);
});

app.get('/api/analytics/funnel', requireAuth, (req, res) => {
  const windowDays = Math.max(1, Math.min(Number(req.query.days || 7), 90));
  // Simple funnel based on page_view + named actions (demo)
  const base = db
    .prepare(
      `SELECT COUNT(DISTINCT COALESCE(user_id,'anon')) as cnt
       FROM analytics_events
       WHERE created_at >= datetime('now', ?) AND ${REAL_ANALYTICS_USER_FILTER}
         AND (name = 'page_view' AND path LIKE '%/pages/_2/%')`
    )
    .get(`-${windowDays} day`).cnt;
  const clickRegister = db
    .prepare(
      `SELECT COUNT(DISTINCT COALESCE(user_id,'anon')) as cnt
       FROM analytics_events
       WHERE created_at >= datetime('now', ?) AND ${REAL_ANALYTICS_USER_FILTER}
         AND name = 'action' AND meta_json LIKE '%register%'`
    )
    .get(`-${windowDays} day`).cnt;
  const fillForm = db
    .prepare(
      `SELECT COUNT(DISTINCT COALESCE(user_id,'anon')) as cnt
       FROM analytics_events
       WHERE created_at >= datetime('now', ?) AND ${REAL_ANALYTICS_USER_FILTER}
         AND name = 'action' AND meta_json LIKE '%fill_form%'`
    )
    .get(`-${windowDays} day`).cnt;
  const activated = db
    .prepare(
      `SELECT COUNT(DISTINCT COALESCE(user_id,'anon')) as cnt
       FROM analytics_events
       WHERE created_at >= datetime('now', ?) AND ${REAL_ANALYTICS_USER_FILTER}
         AND name = 'auth_login'`
    )
    .get(`-${windowDays} day`).cnt;

  return res.json({
    windowDays,
    steps: [
      { key: 'enter_home', label: '进入首页', uv: base },
      { key: 'click_register', label: '点击注册', uv: clickRegister },
      { key: 'fill_form', label: '填写表单', uv: fillForm },
      { key: 'activated', label: '验证成功', uv: activated },
    ],
  });
});

// 404 for API
app.use('/api', (_req, res) => res.status(404).json({ error: 'NOT_FOUND' }));

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`[backend] listening on http://localhost:${PORT}`);
});
