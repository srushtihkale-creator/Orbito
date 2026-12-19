import { NextResponse } from 'next/server';
import { buildDailyPlannerPrompt } from '@/agent/prompts';
import { generateAiRecommendation } from '@/agent/run-agent';
import { getCurrentUserId } from '@/lib/current-user';
import { handleRoute, parseSearchParams } from '@/lib/http';
import { aiProductivityService } from '@/services/ai-productivity.service';
import { dailyPlannerQuerySchema } from '@/validation/ai-productivity.schema';

export const GET = handleRoute(async (request) => {
  const userId = await getCurrentUserId(request);
  const query = dailyPlannerQuerySchema.parse(parseSearchParams(request));
  const data = await aiProductivityService.buildDailyPlannerData(userId, query.maxItems);

  let recommendation: string | null = null;
  if (query.includeAi) {
    const prompt = buildDailyPlannerPrompt(data);
    recommendation = await generateAiRecommendation(prompt);
  }

  return NextResponse.json(
    {
      facts: data,
      recommendation,
      mode: 'recommendation-only',
    },
    { status: 200 },
  );
});
