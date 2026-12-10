import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  OAUTH_STATE_COOKIE,
  appendIframeCookie,
  buildOAuthAuthorizeUrl,
  getProviderConfig,
  isSocialProvider,
  signSessionValue,
} from '@/lib/oauth-session';

export async function GET(req: NextRequest) {
  const provider = req.nextUrl.searchParams.get('provider');
  if (!isSocialProvider(provider)) {
    return NextResponse.json({ error: 'Provider must be instagram or tiktok.' }, { status: 400 });
  }

  const config = getProviderConfig(provider);
  if (!config.configured) {
    return NextResponse.json({
      configured: false,
      provider,
      redirectUri: config.redirectUri,
      missingEnvVars: config.missingEnvVars,
    });
  }

  const state = crypto.randomBytes(20).toString('hex');
  const signedState = signSessionValue(`${provider}:${state}`);
  const authorizeUrl = buildOAuthAuthorizeUrl(provider, state);

  const res = NextResponse.json({
    configured: true,
    provider,
    url: authorizeUrl,
    redirectUri: config.redirectUri,
  });

  appendIframeCookie(res, OAUTH_STATE_COOKIE, signedState, 600);
  return res;
}
