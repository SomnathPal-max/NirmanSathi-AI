import { describe, expect, it } from 'vitest';
import type { Finding, FixProposal } from '../contract/types';
import {
  OLLAMA_CLOUD_BASE_URL,
  OLLAMA_PLAN_MODELS,
  buildOllamaChatUrl,
  callOllamaStructuredChat,
  extractJsonObjectFromText,
  resolveOllamaConfig
} from '../server/ollamaFallback';
import { readPlanWithGemini } from '../server/planReader';
import { phraseFindingsWithGemini } from '../server/findingWriter';
import { phraseProposalsWithGemini } from '../server/fixPhraser';
import { analyzeSitePhotosWithGemini } from '../server/siteStudy';

const SAMPLE_TINY_JPEG =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==';

function makeOllamaResponse(contentObj: Record<string, any>) {
  return new Response(
    JSON.stringify({
      message: {
        role: 'assistant',
        content: JSON.stringify(contentObj)
      },
      done: true
    }),
    { status: 200, headers: { 'content-type': 'application/json' } }
  );
}

describe('Ollama Cloud / custom endpoint 3rd fallback (zero live API calls)', () => {
  it('resolves Ollama Cloud URL automatically for API keys and handles custom URLs', () => {
    expect(resolveOllamaConfig(null)).toBeNull();
    expect(resolveOllamaConfig('')).toBeNull();
    expect(resolveOllamaConfig('ollama-secret')).toEqual({
      baseUrl: OLLAMA_CLOUD_BASE_URL,
      apiKey: 'ollama-secret'
    });
    expect(resolveOllamaConfig('http://127.0.0.1:11434/')).toEqual({
      baseUrl: 'http://127.0.0.1:11434',
      apiKey: null
    });

    expect(buildOllamaChatUrl('https://ollama.com')).toBe('https://ollama.com/api/chat');
    expect(buildOllamaChatUrl('https://ollama.com/api/')).toBe('https://ollama.com/api/chat');
    expect(buildOllamaChatUrl('http://127.0.0.1:11434')).toBe('http://127.0.0.1:11434/api/chat');
  });

  it('extracts JSON from direct text, code fences, or wrapped prose', () => {
    expect(extractJsonObjectFromText('{"a":1}')).toEqual({ a: 1 });
    expect(extractJsonObjectFromText('```json\n{"b":"ok"}\n```')).toEqual({ b: 'ok' });
    expect(extractJsonObjectFromText('Result:\n{"c":true}\nDone')).toEqual({ c: true });
    expect(extractJsonObjectFromText('not json')).toBeNull();
  });

  it('returns OLLAMA_NOT_CONFIGURED when unconfigured without calling fetch', async () => {
    let calls = 0;
    const res = await callOllamaStructuredChat({
      config: null,
      tier: 'plan',
      prompt: 'test',
      schema: { type: 'object', properties: {} },
      fetchImpl: async () => {
        calls += 1;
        return new Response('{}', { status: 200 });
      }
    });
    expect(calls).toBe(0);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errorCode).toBe('OLLAMA_NOT_CONFIGURED');
    }
  });

  it('falls back on 404 model missing and retries HTTP 400 format error using json mode', async () => {
    const requests: Array<{ model: string; format: any; auth?: string; url: string }> = [];
    const res = await callOllamaStructuredChat<{ answer: string }>({
      config: { baseUrl: OLLAMA_CLOUD_BASE_URL, apiKey: 'ollama-cloud-key' },
      tier: 'plan',
      prompt: 'Read dimensions',
      images: ['AA=='],
      schema: { type: 'object', properties: { answer: { type: 'string' } }, required: ['answer'] },
      fetchImpl: async (url, init) => {
        const body = JSON.parse(String(init?.body || '{}'));
        const headers = (init?.headers || {}) as Record<string, string>;
        requests.push({
          url: String(url),
          model: body.model,
          format: body.format,
          auth: headers.authorization
        });

        if (requests.length === 1) {
          return new Response(JSON.stringify({ error: 'model not found' }), { status: 404 });
        }
        if (requests.length === 2 && typeof body.format === 'object') {
          return new Response(JSON.stringify({ error: 'structured format unsupported' }), { status: 400 });
        }
        return makeOllamaResponse({ answer: 'ok' });
      }
    });

    expect(requests[0].url).toBe('https://ollama.com/api/chat');
    expect(requests[0].auth).toBe('Bearer ollama-cloud-key');
    expect(requests[0].model).toBe(OLLAMA_PLAN_MODELS[0]);
    expect(requests[1].model).toBe(OLLAMA_PLAN_MODELS[1]);
    expect(requests[2].format).toBe('json');
    expect(res).toEqual({
      ok: true,
      modelUsed: OLLAMA_PLAN_MODELS[1],
      data: { answer: 'ok' }
    });
  });

  it('falls back to Ollama across all 4 AI endpoints when Claude returns empty credit', async () => {
    const originalFetch = globalThis.fetch;
    const hitUrls: string[] = [];

    globalThis.fetch = (async (url: any, init: any) => {
      const targetUrl = String(url);
      hitUrls.push(targetUrl);

      if (targetUrl.startsWith('https://api.anthropic.com')) {
        return new Response(
          JSON.stringify({
            error: {
              type: 'invalid_request_error',
              message: 'Your credit balance is too low to access the Anthropic API.'
            }
          }),
          { status: 400, headers: { 'content-type': 'application/json' } }
        );
      }

      const body = JSON.parse(String(init?.body || '{}'));
      const hasImages = Array.isArray(body?.messages?.[0]?.images);
      const promptText = String(body?.messages?.[0]?.content || '');

      if (hasImages && promptText.includes('Photo order:')) {
        return makeOllamaResponse({
          hints: ['Neighbours on the west boundary appear close; confirm side clearance.']
        });
      }

      if (hasImages) {
        return makeOllamaResponse({
          floorsCount: 1,
          areaContext: 'Kolkata residential',
          northDirectionDeg: 0,
          northConfidence: 'medium',
          plot: { widthM: 10, depthM: 12, areaSqM: 120, confidence: 'high' },
          buildingOutline: {
            widthM: 8,
            depthM: 9,
            footprintSqM: 72,
            buildingHeightM: 3.1,
            setbacksM: { frontM: 1.5, rearM: 1.5, leftSideM: 1.0, rightSideM: 1.0 },
            confidence: 'high'
          },
          rooms: [
            {
              roomId: 'r1',
              name: 'Bedroom 1',
              roomType: 'bedroom',
              floorNumber: 1,
              widthM: 3.0,
              lengthM: 3.5,
              areaSqM: 10.5,
              ceilingHeightM: 3.0,
              confidence: 'high'
            }
          ],
          doors: [
            {
              doorId: 'd1',
              roomId: 'r1',
              wallSide: 'N',
              widthM: 0.9,
              heightM: 2.1,
              positionRatio: 0.5,
              confidence: 'high'
            }
          ],
          windows: [
            {
              windowId: 'w1',
              roomId: 'r1',
              wallSide: 'E',
              opensTo: 'exterior',
              widthM: 1.2,
              heightM: 1.2,
              sillHeightM: 0.9,
              areaSqM: 1.44,
              positionRatio: 0.5,
              confidence: 'high'
            }
          ],
          stairs: [],
          unknownItems: []
        });
      }

      if (promptText.includes('builderQuestion') || promptText.includes('findingTemplates') || promptText.includes('findings')) {
        return makeOllamaResponse({
          items: [
            {
              findingId: 'f1',
              plainReason: 'Bedroom 1 is 10.5 sq m, which meets the 9.5 sq m rule.',
              builderQuestion: 'Please confirm Bedroom 1 remains 3.0 m wide for 10.5 sq m.',
              positiveNote: 'Good room size.'
            }
          ]
        });
      }

      return makeOllamaResponse({
        items: [
          {
            proposalId: 'p1',
            title: 'Widen window from 1.2 m to 1.5 m',
            reason: 'Expanding the window width from 1.2 m to 1.5 m increases natural light.'
          }
        ]
      });
    }) as typeof fetch;

    try {
      const planRes = await readPlanWithGemini(
        {
          pages: [{ pageNumber: 1, mimeType: 'image/jpeg', dataUrl: SAMPLE_TINY_JPEG }],
          projectContext: { city: 'Kolkata', floors: 1, plotSizeSqM: 120 }
        },
        '',
        'sk-ant-mock',
        'ollama-cloud-key'
      );
      expect(planRes.ok).toBe(true);
      if (planRes.ok) {
        expect(planRes.modelUsed).toBe(OLLAMA_PLAN_MODELS[0]);
        expect(planRes.planData.rooms[0].areaSqM).toBe(10.5);
      }

      const sampleFinding: Finding = {
        findingId: 'f1',
        versionId: 'v1',
        checkName: 'room_size',
        label: 'Looks fine',
        plainReason: 'Bedroom 1 is 10.5 sq m, meeting 9.5 sq m rule.',
        sourceDocument: 'NBC 2016 Part 3',
        sourceClause: 'Clause 12.1',
        builderQuestion: 'Confirm Bedroom 1 width 3.0 m stays 10.5 sq m.',
        numbersUsed: [{ label: 'Bedroom 1 area', value: 10.5, unit: 'sq m' }],
        positiveNote: 'Good room proportion.',
        language: 'en',
        siteHintNotes: []
      };
      const findingsRes = await phraseFindingsWithGemini(
        [sampleFinding],
        'en',
        '',
        'sk-ant-mock',
        'ollama-cloud-key'
      );
      expect(findingsRes.usedFallback).toBe(false);
      expect(findingsRes.findings[0].plainReason).toContain('10.5');

      const sampleProposal: FixProposal = {
        proposalId: 'p1',
        versionId: 'v1',
        findingId: 'f1',
        structuralAskEngineer: false,
        title: 'Widen window from 1.2 m to 1.5 m',
        reason: 'Raises daylight area with 1.5 m width.',
        change: {
          targetType: 'window',
          targetId: 'w1',
          field: 'widthM',
          oldValue: 1.2,
          newValue: 1.5,
          unit: 'm'
        },
        status: 'proposed'
      };
      const propRes = await phraseProposalsWithGemini(
        [sampleProposal],
        'en',
        '',
        'sk-ant-mock',
        'ollama-cloud-key'
      );
      expect(propRes.usedFallback).toBe(false);
      expect(propRes.proposals[0].reason).toContain('1.5');

      const siteRes = await analyzeSitePhotosWithGemini(
        [
          {
            photoId: 'ph1',
            slot: 'west_side',
            dataUrl: SAMPLE_TINY_JPEG,
            bytes: 150,
            capturedAt: new Date().toISOString()
          }
        ],
        'en',
        '',
        'sk-ant-mock',
        'ollama-cloud-key'
      );
      expect(siteRes.usedAi).toBe(true);
      expect(siteRes.hints[0]).toContain('west boundary');
      expect(hitUrls.some((u) => u.startsWith('https://api.anthropic.com'))).toBe(true);
      expect(hitUrls.some((u) => u === 'https://ollama.com/api/chat')).toBe(true);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
