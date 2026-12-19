import { NextResponse } from 'next/server';
import { buildWeeklyReviewPrompt } from '@/agent/prompts';
import { generateAiRecommendation } from '@/agent/run-agent';
import { getCurrentUserId } from '@/lib/current-user';
import { handleRoute, parseSearchParams } from '@/lib/http';
import { aiProductivityService } from '@/services/ai-productivity.service';
import { weeklyReviewQuerySchema } from '@/validation/ai-productivity.schema';

export const GET = handleRoute(async (request) => {
  const userId = await getCurrentUserId(request);
  const query = weeklyReviewQuerySchema.parse(parseSearchParams(request));
  const data = await aiProductivityService.buildWeeklyReviewData(userId, query.weekStart);

  let summary: string | null = null;
  if (query.includeAi) {
    const prompt = buildWeeklyReviewPrompt(data);
    summary = await generateAiRecommendation(prompt);
  }

  return NextResponse.json(
    {
      facts: data,
      summary,
    },
    { status: 200 },
  );
});
