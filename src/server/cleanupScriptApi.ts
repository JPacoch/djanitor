import { generateCleanupScript } from '../features/cleanup/scriptGenerator';
import { detectSupportedOS } from '../features/scanner/scanner';
import type { CleanupScriptRequest } from '../types';

export async function handleGenerateCleanupScript(req: Request): Promise<Response> {
  try {
    const body = (await req.json()) as Partial<CleanupScriptRequest>;
    const response = generateCleanupScript({
      selectedIds: Array.isArray(body.selectedIds) ? body.selectedIds : [],
      recommendations: Array.isArray(body.recommendations) ? body.recommendations : [],
      targetOs: body.targetOs || detectSupportedOS(),
      dryRun: Boolean(body.dryRun),
    });

    return Response.json(response);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to generate cleanup script';
    return Response.json({ error: message }, { status: 400 });
  }
}
