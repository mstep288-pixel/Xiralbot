import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { ALLOWED_MODELS, isAllowedModel, isRealApiKey } from '@/lib/agent-orchestrator';
import {
  buildCreatorDossier,
  buildTailoredDmPrompt,
  generateFallbackTailoredDm,
} from '@/lib/dm-service';
import type { ExtractedComment, ExtractedMedia, ExtractedProfile } from '@/lib/media-extractor';

const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const profile = body?.profile as ExtractedProfile | undefined;
    if (!profile || typeof profile.handle !== 'string' || !profile.handle.trim()) {
      return NextResponse.json({ error: 'Creator profile is required.' }, { status: 400 });
    }

    const videos = Array.isArray(body?.videos) ? (body.videos as ExtractedMedia[]) : [];
    const comments = Array.isArray(body?.comments) ? (body.comments as ExtractedComment[]) : [];
    const goal = typeof body?.goal === 'string' ? body.goal.slice(0, 300) : undefined;
    const model = isAllowedModel(body?.model) ? body.model : ALLOWED_MODELS[0];

    const dossier = buildCreatorDossier(profile, videos, comments);
    const prompt = buildTailoredDmPrompt(dossier, goal);

    const groqApiKey = process.env.GROQ_API_KEY?.trim();
    const geminiApiKey = process.env.GEMINI_API_KEY?.trim();

    if (isRealApiKey(groqApiKey)) {
      try {
        const resp = await fetch(GROQ_CHAT_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${groqApiKey}`,
          },
          body: JSON.stringify({
            model,
            messages: [
              {
                role: 'system',
                content:
                  'You write crisp, natural, hyper-personalized creator outreach DMs. Return ONLY the DM text.',
              },
              { role: 'user', content: prompt },
            ],
            temperature: 0.4,
            max_completion_tokens: 220,
          }),
          signal: AbortSignal.timeout(15000),
        });
        if (resp.ok) {
          const data = await resp.json();
          const text = data?.choices?.[0]?.message?.content?.trim();
          if (text) {
            return NextResponse.json({
              draft: text.replace(/^["']|["']$/g, ''),
              model,
              dossier,
            });
          }
        }
      } catch {
        // Fall through to Gemini / deterministic draft
      }
    }

    if (isRealApiKey(geminiApiKey)) {
      try {
        const ai = new GoogleGenAI({ apiKey: geminiApiKey });
        const gemResp = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: prompt,
          config: {
            systemInstruction:
              'You write crisp, natural, hyper-personalized creator outreach DMs. Return ONLY the DM text.',
          },
        });
        const text = gemResp.text?.trim();
        if (text) {
          return NextResponse.json({
            draft: text.replace(/^["']|["']$/g, ''),
            model: 'gemini-2.5-flash',
            dossier,
          });
        }
      } catch {
        // Fall through to deterministic draft
      }
    }

    return NextResponse.json({
      draft: generateFallbackTailoredDm(dossier, goal),
      model: 'template',
      dossier,
    });
  } catch {
    return NextResponse.json({ error: 'Unable to draft personalized DM.' }, { status: 500 });
  }
}
