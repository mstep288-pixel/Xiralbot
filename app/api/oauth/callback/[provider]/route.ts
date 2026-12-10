import { NextRequest, NextResponse } from 'next/server';
import {
  OAUTH_SESSION_COOKIE,
  OAUTH_STATE_COOKIE,
  appendIframeCookie,
  getOrCreateSession,
  getProviderConfig,
  isSocialProvider,
  saveAccountToSession,
  signSessionValue,
  verifySignedValue,
  type SocialProvider,
} from '@/lib/oauth-session';

function buildPopupResultHtml(ok: boolean, provider: SocialProvider, message: string): string {
  const safeEventType = ok ? 'OAUTH_AUTH_SUCCESS' : 'OAUTH_AUTH_ERROR';
  const safeText = message.replace(/[<>&"']/g, '');
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Monid Claw OAuth</title>
    <style>
      body { background: #09090B; color: #FAFAFA; font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
      .card { border: 1px solid #27272A; background: #111114; border-radius: 12px; padding: 20px 24px; max-width: 360px; text-align: center; }
      p { margin: 0; font-size: 14px; color: #D4D4D8; }
    </style>
  </head>
  <body>
    <div class="card">
      <p>${safeText}</p>
    </div>
    <script>
      if (window.opener) {
        window.opener.postMessage({ type: "${safeEventType}", provider: "${provider}" }, "*");
        window.close();
      }
    </script>
  </body>
</html>`;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> },
) {
  const { provider } = await context.params;
  if (!isSocialProvider(provider)) {
    return new NextResponse('Unsupported OAuth provider.', { status: 400 });
  }

  const code = req.nextUrl.searchParams.get('code')?.trim();
  const state = req.nextUrl.searchParams.get('state')?.trim();
  const oauthError = req.nextUrl.searchParams.get('error');

  if (oauthError || !code || !state) {
    return new NextResponse(
      buildPopupResultHtml(false, provider, 'Authorization was cancelled or missing parameters.'),
      { status: 400, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    );
  }

  const stateCookie = req.cookies.get(OAUTH_STATE_COOKIE)?.value;
  const verifiedState = verifySignedValue(stateCookie);
  if (!verifiedState || verifiedState !== `${provider}:${state}`) {
    return new NextResponse(
      buildPopupResultHtml(false, provider, 'OAuth state validation failed. Please retry.'),
      { status: 400, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    );
  }

  const config = getProviderConfig(provider);
  if (!config.configured) {
    return new NextResponse(
      buildPopupResultHtml(false, provider, 'OAuth client credentials are not configured.'),
      { status: 500, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    );
  }

  try {
    if (provider === 'instagram') {
      const tokenResp = await fetch('https://api.instagram.com/oauth/access_token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: config.clientId,
          client_secret: config.clientSecret,
          grant_type: 'authorization_code',
          redirect_uri: config.redirectUri,
          code,
        }),
      });
      const tokenJson = (await tokenResp.json()) as {
        access_token?: string;
        user_id?: string | number;
        error_message?: string;
      };
      if (!tokenResp.ok || !tokenJson.access_token) {
        return new NextResponse(
          buildPopupResultHtml(false, provider, 'Instagram token exchange failed.'),
          { status: 400, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
        );
      }

      const meResp = await fetch(
        `https://graph.instagram.com/v21.0/me?fields=user_id,username,name&access_token=${encodeURIComponent(tokenJson.access_token)}`,
      );
      const meJson = (await meResp.json().catch(() => ({}))) as {
        user_id?: string;
        id?: string;
        username?: string;
        name?: string;
      };

      const { sid } = getOrCreateSession(req);
      saveAccountToSession(sid, {
        provider: 'instagram',
        accessToken: tokenJson.access_token,
        providerUserId: String(meJson.user_id ?? meJson.id ?? tokenJson.user_id ?? 'ig_user'),
        username: meJson.username ?? 'instagram_account',
        displayName: meJson.name,
        connectedAt: Date.now(),
      });

      const res = new NextResponse(
        buildPopupResultHtml(true, 'instagram', 'Instagram connected. Closing window...'),
        { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
      );
      appendIframeCookie(res, OAUTH_SESSION_COOKIE, signSessionValue(sid), 60 * 60 * 24 * 7);
      appendIframeCookie(res, OAUTH_STATE_COOKIE, '', 0);
      return res;
    }

    // TikTok OAuth v2 token exchange
    const ttResp = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_key: config.clientId,
        client_secret: config.clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: config.redirectUri,
      }),
    });
    const ttJson = (await ttResp.json()) as {
      access_token?: string;
      open_id?: string;
    };
    if (!ttResp.ok || !ttJson.access_token) {
      return new NextResponse(
        buildPopupResultHtml(false, 'tiktok', 'TikTok token exchange failed.'),
        { status: 400, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
      );
    }

    const userResp = await fetch(
      'https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name',
      {
        headers: { Authorization: `Bearer ${ttJson.access_token}` },
      },
    );
    const userJson = (await userResp.json().catch(() => ({}))) as {
      data?: { user?: { open_id?: string; display_name?: string } };
    };
    const ttUser = userJson.data?.user;

    const { sid } = getOrCreateSession(req);
    saveAccountToSession(sid, {
      provider: 'tiktok',
      accessToken: ttJson.access_token,
      providerUserId: ttUser?.open_id ?? ttJson.open_id ?? 'tiktok_user',
      username: ttUser?.display_name ?? 'tiktok_account',
      displayName: ttUser?.display_name,
      connectedAt: Date.now(),
    });

    const res = new NextResponse(
      buildPopupResultHtml(true, 'tiktok', 'TikTok connected. Closing window...'),
      { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    );
    appendIframeCookie(res, OAUTH_SESSION_COOKIE, signSessionValue(sid), 60 * 60 * 24 * 7);
    appendIframeCookie(res, OAUTH_STATE_COOKIE, '', 0);
    return res;
  } catch {
    return new NextResponse(
      buildPopupResultHtml(false, provider, 'Unable to complete OAuth connection.'),
      { status: 500, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    );
  }
}
