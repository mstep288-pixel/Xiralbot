import { NextRequest, NextResponse } from 'next/server';
import {
  getProviderConfig,
  isSocialProvider,
  readSessionFromRequest,
  removeAccountFromSession,
  verifyMutationRequestOrigin,
} from '@/lib/oauth-session';

export async function GET(req: NextRequest) {
  const session = readSessionFromRequest(req);
  const igConfig = getProviderConfig('instagram');
  const ttConfig = getProviderConfig('tiktok');

  const igAccount = session?.data.instagram;
  const ttAccount = session?.data.tiktok;

  return NextResponse.json({
    instagram: {
      configured: igConfig.configured,
      redirectUri: igConfig.redirectUri,
      missingEnvVars: igConfig.missingEnvVars,
      connected: Boolean(igAccount),
      username: igAccount?.username ?? null,
      displayName: igAccount?.displayName ?? null,
    },
    tiktok: {
      configured: ttConfig.configured,
      redirectUri: ttConfig.redirectUri,
      missingEnvVars: ttConfig.missingEnvVars,
      connected: Boolean(ttAccount),
      username: ttAccount?.username ?? null,
      displayName: ttAccount?.displayName ?? null,
    },
  });
}

export async function POST(req: NextRequest) {
  if (!verifyMutationRequestOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const provider = body?.provider;
  if (!isSocialProvider(provider)) {
    return NextResponse.json({ error: 'Provider must be instagram or tiktok.' }, { status: 400 });
  }

  const session = readSessionFromRequest(req);
  if (session) {
    removeAccountFromSession(session.sid, provider);
  }

  return NextResponse.json({ ok: true, provider });
}
