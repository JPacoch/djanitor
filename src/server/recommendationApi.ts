import { RECOMMENDATION_RULES } from '../features/recommendations/rules';
import { getLastScanResult } from '../features/scanner/scanner';

export function handleGetRecommendations(): Response {
  const last = getLastScanResult();
  return Response.json({
    recommendations: last?.recommendations || [],
    rulesCount: RECOMMENDATION_RULES.length,
    rules: RECOMMENDATION_RULES.map((r) => ({
      id: r.id,
      category: r.category,
      description: r.description,
      cleanupImpact: r.cleanupImpact,
    })),
  });
}
