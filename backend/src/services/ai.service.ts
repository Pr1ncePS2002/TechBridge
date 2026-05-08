import crypto from 'node:crypto';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { AppError } from '../utils/AppError';
import { withCachedJson } from './cache.service';

/**
 * Context-injection chatbot. Strategy:
 *   1. Fetch a compact summary of the user's last 30 days + current month
 *      totals and YoY delta. Capped at ~100 transactions to keep the
 *      prompt small (Gemini Flash's free tier doesn't bill us, but
 *      smaller prompts respond faster and stay well under the per-minute
 *      token quota).
 *   2. Build a system prompt that tells the model exactly what data it
 *      has and what it should *not* do (invent numbers, exceed 150 words).
 *   3. Call Gemini's REST endpoint directly. The official SDK is fine
 *      but adds a 4MB+ dep tree for one POST.
 *   4. Cache the answer for 5 min keyed on (userId + question + today)
 *      so re-asking the same question doesn't burn quota.
 */

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

interface CompactTransaction {
  type: 'INCOME' | 'EXPENSE';
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
  note: string;
}

interface UserContext {
  name: string;
  currency: string;
  thisMonth: { income: number; expense: number; net: number };
  byCategory: Array<{ category: string; amount: number }>;
  recent: CompactTransaction[];
}

async function buildContext(userId: string, userName: string): Promise<UserContext> {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [recent, monthGrouped, monthByCat] = await Promise.all([
    prisma.transaction.findMany({
      where: { userId, deletedAt: null, date: { gte: thirtyDaysAgo } },
      include: { category: { select: { name: true } } },
      orderBy: { date: 'desc' },
      take: 100,
    }),
    prisma.transaction.groupBy({
      by: ['type'],
      where: { userId, deletedAt: null, date: { gte: monthStart } },
      _sum: { amount: true },
    }),
    prisma.transaction.groupBy({
      by: ['categoryId'],
      where: { userId, deletedAt: null, type: 'EXPENSE', date: { gte: monthStart } },
      _sum: { amount: true },
    }),
  ]);

  const income = Number(monthGrouped.find((g) => g.type === 'INCOME')?._sum.amount ?? 0);
  const expense = Number(monthGrouped.find((g) => g.type === 'EXPENSE')?._sum.amount ?? 0);

  const catIds = monthByCat.map((m) => m.categoryId);
  const catRows = await prisma.category.findMany({
    where: { id: { in: catIds } },
    select: { id: true, name: true },
  });
  const catName = new Map(catRows.map((c) => [c.id, c.name]));

  return {
    name: userName,
    currency: 'USD',
    thisMonth: {
      income: Math.round(income * 100) / 100,
      expense: Math.round(expense * 100) / 100,
      net: Math.round((income - expense) * 100) / 100,
    },
    byCategory: monthByCat
      .map((m) => ({
        category: catName.get(m.categoryId) ?? 'Unknown',
        amount: Math.round(Number(m._sum.amount ?? 0) * 100) / 100,
      }))
      .sort((a, b) => b.amount - a.amount),
    recent: recent.map((t) => ({
      type: t.type,
      amount: Number(t.amount),
      category: t.category.name,
      date: t.date.toISOString().slice(0, 10),
      note: t.description,
    })),
  };
}

const SYSTEM_PROMPT = (ctx: UserContext) => `You are a friendly personal finance assistant for ${ctx.name}.
Their data (USD):
- This month so far: income $${ctx.thisMonth.income}, expense $${ctx.thisMonth.expense}, net $${ctx.thisMonth.net}.
- This month by category: ${
  ctx.byCategory.length === 0 ? '(no expenses yet)' : ctx.byCategory.map((c) => `${c.category} $${c.amount}`).join(', ')
}.
- Last 30 days of transactions: ${JSON.stringify(ctx.recent)}.

Rules:
- Answer in under 150 words. Be specific with numbers when relevant.
- Never invent figures. If the data above doesn't answer the question, say so.
- Friendly but factual; no disclaimers about being an AI.`;

interface GeminiResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    finishReason?: string;
  }>;
  promptFeedback?: { blockReason?: string };
}

async function callGemini(systemPrompt: string, userMessage: string): Promise<string> {
  const url = `${GEMINI_BASE}/${env.GEMINI_MODEL}:generateContent?key=${env.GEMINI_API_KEY}`;

  // 8s timeout — Gemini Flash usually answers in <2s; if it's stuck we'd
  // rather show a 'try again' than block the request indefinitely
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8_000);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        // gemini's "system instructions" channel — separates background
        // rules from the user's question, harder for prompt injection
        // to override the rules
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userMessage }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 400 },
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      logger.warn({ status: res.status, body: text.slice(0, 200) }, 'gemini non-2xx');
      if (res.status === 429) throw AppError.tooMany('AI service quota exceeded');
      throw new AppError(503, 'AI_UNAVAILABLE', 'AI service temporarily unavailable');
    }

    const json = (await res.json()) as GeminiResponse;
    if (json.promptFeedback?.blockReason) {
      throw AppError.badRequest('Your question was blocked by the AI safety filter');
    }
    const answer = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!answer) throw new AppError(503, 'AI_EMPTY_RESPONSE', 'No answer from AI');
    return answer;
  } catch (err) {
    if (err instanceof AppError) throw err;
    if ((err as Error).name === 'AbortError') {
      throw new AppError(504, 'AI_TIMEOUT', 'AI took too long to answer');
    }
    logger.error({ err }, 'gemini call failed');
    throw new AppError(503, 'AI_UNAVAILABLE', 'AI service temporarily unavailable');
  } finally {
    clearTimeout(t);
  }
}

const cacheKey = (userId: string, message: string) => {
  const today = new Date().toISOString().slice(0, 10);
  const hash = crypto.createHash('sha256').update(`${userId}|${today}|${message}`).digest('hex').slice(0, 24);
  return `ai:chat:${userId}:${hash}`;
};

export async function chat(
  userId: string,
  userName: string,
  message: string,
): Promise<{ answer: string; cached: boolean }> {
  if (!env.GEMINI_API_KEY) {
    throw new AppError(501, 'AI_NOT_CONFIGURED', 'AI features are not configured on this server');
  }

  // 5min cache — same question within the day shouldn't burn quota
  const key = cacheKey(userId, message);
  let cached = true;
  const answer = await withCachedJson(key, 5 * 60, async () => {
    cached = false;
    const ctx = await buildContext(userId, userName);
    return callGemini(SYSTEM_PROMPT(ctx), message);
  });

  return { answer, cached };
}
