import { generateCleanupScript } from '../features/cleanup/scriptGenerator';
import { detectSupportedOS } from '../features/scanner/scanner';
import type { CleanupScriptRequest } from '../types';

export async function handleGenerateCleanupScript(req: Request): Promise<Response> {
  try {
    const body = (await req.json()) as Partial<CleanupScriptRequest>;
    const selectedIds = Array.isArray(body.selectedIds) ? body.selectedIds : [];
    const recommendations = Array.isArray(body.recommendations)
      ? body.recommendations
      : [];
    const targetOs = body.targetOs || detectSupportedOS();
    const dryRun = Boolean(body.dryRun);

    const response = generateCleanupScript({
      selectedIds,
      recommendations,
      targetOs,
      dryRun,
    });

    return Response.json(response);
  } catch (err: any) {
    return Response.json(
      { error: err?.message || 'Failed to generate cleanup script' },
      { status: 400 }
    );
  }
}
