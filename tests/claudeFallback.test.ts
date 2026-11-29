import { describe, expect, it } from 'vitest';
import type { Finding, FixProposal } from '../contract/types';
import {
  CLAUDE_PLAN_MODELS,
  callClaudeStructuredTool,
  getClaudePlanJsonSchema,
  toAnthropicCompatibleSchema
} from '../server/claudeFallback';
import { readPlanWithGemini } from '../server/planReader';
import { phraseFindingsWithGemini } from '../server/findingWriter';
import { phraseProposalsWithGemini } from '../server/fixPhraser';
import { analyzeSitePhotosWithGemini } from '../server/siteStudy';

const SAMPLE_TINY_JPEG =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==';

function makeClaudeToolResponse(toolName: string, input: Record<string, any>) {
  return new Response(
    JSON.stringify({
      id: 'msg_test',
      type: 'message',
      role: 'assistant',
      content: [{ type: 'tool_use', id: 'toolu_1', name: toolName, input }]
    }),
    { status: 200, headers: { 'content-type': 'application/json' } }
  );
}

describe('Anthropic Claude backup helper (zero live API spend)', () => {
  it('converts nullable union arrays to JSON Schema anyOf for Anthropic tool schemas', () => {
    const converted = toAnthropicCompatibleSchema({
      type: 'object',
      properties: {
        widthM: { type: ['number', 'null'] },
        note: { type: ['string', 'null'] }
      }
    });
    expect(converted.type).toBe('object');
    expect(converted.properties.widthM).toEqual({
      anyOf: [{ type: 'number' }, { type: 'null' }]
    });
    expect(converted.properties.note).toEqual({
      anyOf: [{ type: 'string' }, { type: 'null' }]
    });

    const planSchema = getClaudePlanJsonSchema();
    expect(planSchema.type).toBe('object');
    expect(planSchema.properties.floorsCount.type).toBe('integer');
    expect(planSchema.properties.plot.properties.widthM.anyOf).toEqual([
      { type: 'number' },
      { type: 'null' }
    ]);
  });

  it('returns CLAUDE_NOT_CONFIGURED when API key is missing and never calls fetch', async () => {
    let fetchCalls = 0;
    const res = await callClaudeStructuredTool({
      apiKey: '',
      tier: 'fast',
      toolName: 'test_tool',
      toolDescription: 'test',
      inputSchema: { type: 'object', properties: {} },
      content: [{ type: 'text', text: 'hello' }],
      fetchImpl: async () => {
        fetchCalls += 1;
        return new Response('{}', { status: 200 });
      }
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errorCode).toBe('CLAUDE_NOT_CONFIGURED');
    }
    expect(fetchCalls).toBe(0);
  });

  it('falls back across Claude models on 404 and extracts forced tool_use JSON cleanly', async () => {
    const seenModels: string[] = [];
    const seenHeaders: Record<string, string> = {};

    const res = await callClaudeStructuredTool<{ okFlag: boolean }>({
      apiKey: 'sk-ant-mock',
      tier: 'plan',
      toolName: 'submit_test',
      toolDescription: 'Submit test',
      inputSchema: { type: 'object', properties: { okFlag: { type: 'boolean' } }, required: ['okFlag'] },
      content: [{ type: 'text', text: 'Analyze' }],
      fetchImpl: async (_url, init) => {
        const headers = (init?.headers || {}) as Record<string, string>;
        Object.assign(seenHeaders, headers);
        const body = JSON.parse(String(init?.body || '{}'));
        seenModels.push(body.model);

        if (seenModels.length === 1) {
          return new Response(
            JSON.stringify({ error: { type: 'not_found_error', message: 'model not found' } }),
            { status: 404, headers: { 'content-type': 'application/json' } }
          );
        }
        return makeClaudeToolResponse('submit_test', { okFlag: true });
      }
    });

    expect(seenHeaders['x-api-key']).toBe('sk-ant-mock');
    expect(seenHeaders['anthropic-version']).toBe('2023-06-01');
    expect(seenModels).toEqual([CLAUDE_PLAN_MODELS[0], CLAUDE_PLAN_MODELS[1]]);
    expect(res).toEqual({
      ok: true,
      modelUsed: CLAUDE_PLAN_MODELS[1],
      data: { okFlag: true }
    });
  });

  it('stops immediately with CLAUDE_CREDIT_EMPTY when balance is exhausted', async () => {
    let calls = 0;
    const res = await callClaudeStructuredTool({
      apiKey: 'sk-ant-mock',
      tier: 'plan',
      toolName: 'submit_test',
      toolDescription: 'Submit test',
      inputSchema: { type: 'object', properties: {} },
      content: [{ type: 'text', text: 'Analyze' }],
      fetchImpl: async () => {
        calls += 1;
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
    });

    expect(calls).toBe(1);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errorCode).toBe('CLAUDE_CREDIT_EMPTY');
      expect(res.statusCode).toBe(402);
    }
  });

  it('uses Claude fallback across readPlan, findingWriter, fixPhraser, and siteStudy when Gemini key is absent', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (_url: any, init: any) => {
      const parsed = JSON.parse(String(init?.body || '{}'));
      const toolName = parsed?.tool_choice?.name;

      if (toolName === 'submit_floor_plan_data') {
        return makeClaudeToolResponse('submit_floor_plan_data', {
          floorsCount: 1,
          areaContext: 'Kolkata municipal',
          northDirectionDeg: 0,
          northConfidence: 'medium',
          plot: { widthM: 10, depthM: 12, areaSqM: 120, confidence: 'high' },
          buildingOutline: {
            widthM: 8,
            depthM: 9,
            footprintSqM: 72,
            buildingHeightM: 3.2,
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

      if (toolName === 'submit_phrased_findings') {
        return makeClaudeToolResponse('submit_phrased_findings', {
          items: [
            {
              findingId: 'f1',
              plainReason: 'Bedroom 1 is 10.5 sq m, above the 9.5 sq m minimum area.',
              builderQuestion: 'Ask your builder to keep Bedroom 1 at 10.5 sq m.',
              positiveNote: 'Room dimensions meet light and floor space minimums.'
            }
          ]
        });
      }

      if (toolName === 'submit_phrased_proposals') {
        return makeClaudeToolResponse('submit_phrased_proposals', {
          items: [
            {
              proposalId: 'p1',
              title: 'Widen Bedroom 1 window to 1.5 m',
              reason: 'Increasing window width from 1.2 m to 1.5 m improves daylight without structural change.'
            }
          ]
        });
      }

      if (toolName === 'submit_site_photo_hints') {
        return makeClaudeToolResponse('submit_site_photo_hints', {
          hints: ['Tall adjacent building along the east plot edge may reduce morning sun.']
        });
      }

      throw new Error(`Unexpected tool request: ${toolName}`);
    }) as typeof fetch;

    try {
      const planRes = await readPlanWithGemini(
        {
          pages: [{ pageNumber: 1, mimeType: 'image/jpeg', dataUrl: SAMPLE_TINY_JPEG }],
          projectContext: { city: 'Kolkata', floors: 1, plotSizeSqM: 120 }
        },
        '',
        'sk-ant-mock'
      );
      expect(planRes.ok).toBe(true);
      if (planRes.ok) {
        expect(planRes.modelUsed).toBe(CLAUDE_PLAN_MODELS[0]);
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

      const findingsRes = await phraseFindingsWithGemini([sampleFinding], 'en', '', 'sk-ant-mock');
      expect(findingsRes.usedFallback).toBe(false);
      expect(findingsRes.modelUsed).toContain('claude');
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

      const propRes = await phraseProposalsWithGemini([sampleProposal], 'en', '', 'sk-ant-mock');
      expect(propRes.usedFallback).toBe(false);
      expect(propRes.proposals[0].reason).toContain('1.5');

      const siteRes = await analyzeSitePhotosWithGemini(
        [
          {
            photoId: 'ph1',
            slot: 'east_side',
            dataUrl: SAMPLE_TINY_JPEG,
            bytes: 150,
            capturedAt: new Date().toISOString()
          }
        ],
        'en',
        '',
        'sk-ant-mock'
      );
      expect(siteRes.usedAi).toBe(true);
      expect(siteRes.hints[0]).toContain('morning sun');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
