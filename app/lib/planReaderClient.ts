import type { PlanData, PlanFileRecord } from '../../contract/types';

export type PlanReaderModelChoice =
  | 'gemini-3.8-flash'
  | 'gemini-4-hydrogen'
  | 'gemini-3.5-flash-lite';

export interface ReadPlanApiSuccess {
  ok: true;
  modelUsed: PlanReaderModelChoice;
  planData: PlanData;
  rawTextLength: number;
}

export interface ReadPlanApiFailure {
  ok: false;
  errorCode: string;
  message: string;
  details?: string[];
}

function makeApiError(msg: string, code: string, status: number, details?: string[]): Error {
  const err = new Error(msg) as Error & { code?: string; status?: number; details?: string[] };
  err.code = code;
  err.status = status;
  err.details = details;
  return err;
}

async function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Starts an async /api/read-plan/jobs task and polls every 2.5s so slow Gemini reads
 * (up to ~100s+) never trip Render Free Web Service HTTP proxy request timeouts.
 */
export async function requestPlanReading(params: {
  pages: PlanFileRecord[];
  city?: string;
  uploadLocation?: string | null;
  builderNotes?: string;
  floorsExpected?: number;
  plotSizeSqMExpected?: number | null;
  model?: PlanReaderModelChoice;
  signal?: AbortSignal;
}): Promise<ReadPlanApiSuccess> {
  const res = await fetch('/api/read-plan/jobs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: params.signal,
    body: JSON.stringify({
      pages: params.pages.map((p) => ({
        pageNumber: p.pageNumber,
        mimeType: p.mimeType,
        dataUrl: p.dataUrl
      })),
      city: params.city,
      uploadLocation: params.uploadLocation,
      builderNotes: params.builderNotes,
      floorsExpected: params.floorsExpected,
      plotSizeSqMExpected: params.plotSizeSqMExpected,
      model: params.model
    })
  });

  const startData = (await res.json()) as
    | { ok: true; jobId: string; status: string }
    | ReadPlanApiFailure;

  if (!res.ok || !startData.ok) {
    const fail = startData as ReadPlanApiFailure;
    throw makeApiError(fail.message || `HTTP ${res.status}`, fail.errorCode || 'HTTP_ERROR', res.status, fail.details);
  }

  const deadline = Date.now() + 180_000;
  while (Date.now() < deadline) {
    await sleepWithAbort(2500, params.signal);
    const pollRes = await fetch(`/api/read-plan/jobs/${encodeURIComponent(startData.jobId)}`, {
      signal: params.signal
    });
    const pollData = (await pollRes.json()) as
      | { ok: true; status: 'running' }
      | (ReadPlanApiSuccess & { status?: string })
      | ReadPlanApiFailure;

    if (!pollRes.ok || !pollData.ok) {
      const fail = pollData as ReadPlanApiFailure;
      throw makeApiError(
        fail.message || `HTTP ${pollRes.status}`,
        fail.errorCode || 'HTTP_ERROR',
        pollRes.status,
        fail.details
      );
    }

    if ('planData' in pollData && pollData.planData) {
      return pollData;
    }
  }

  throw makeApiError('The AI helper is taking too long. Try again in a moment.', 'TIMEOUT', 504);
}
