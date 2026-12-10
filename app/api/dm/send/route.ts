import { NextRequest, NextResponse } from 'next/server';
import {
  buildInstagramDirectUrl,
  buildTikTokProfileUrl,
  validateDmRequest,
} from '@/lib/dm-service';
import { readSessionFromRequest, verifyMutationRequestOrigin } from '@/lib/oauth-session';

export async function POST(req: NextRequest) {
  if (!verifyMutationRequestOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = validateDmRequest(body);
  if (!parsed.valid || !parsed.platform || !parsed.recipientHandle || !parsed.message) {
    return NextResponse.json({ error: parsed.error || 'Invalid DM payload' }, { status: 400 });
  }

  const session = readSessionFromRequest(req);

  if (parsed.platform === 'instagram') {
    const igAccount = session?.data.instagram;
    if (!igAccount) {
      return NextResponse.json(
        {
          status: 'auth_required',
          platform: 'instagram',
          error: 'Connect your Instagram account via OAuth to send via Instagram Messaging API.',
          deepLink: buildInstagramDirectUrl(parsed.recipientHandle),
        },
        { status: 401 },
      );
    }

    if (!parsed.recipientId) {
      return NextResponse.json({
        status: 'needs_recipient_id',
        platform: 'instagram',
        senderUsername: igAccount.username,
        deepLink: buildInstagramDirectUrl(parsed.recipientHandle),
        note: `Signed in as @${igAccount.username}. Enter the recipient's Instagram scoped user ID (IGSID) for automated API delivery, or open Instagram Direct with your tailored DM copied.`,
      });
    }

    try {
      const igResp = await fetch('https://graph.instagram.com/v21.0/me/messages', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${igAccount.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          recipient: { id: parsed.recipientId },
          message: { text: parsed.message },
        }),
        signal: AbortSignal.timeout(15000),
      });
      const igJson = (await igResp.json().catch(() => ({}))) as {
        message_id?: string;
        recipient_id?: string;
        error?: { message?: string };
      };
      if (!igResp.ok) {
        return NextResponse.json(
          {
            status: 'provider_error',
            platform: 'instagram',
            error: igJson.error?.message || 'Instagram Messaging API rejected delivery.',
            deepLink: buildInstagramDirectUrl(parsed.recipientHandle),
          },
          { status: 400 },
        );
      }

      return NextResponse.json({
        status: 'sent',
        platform: 'instagram',
        senderUsername: igAccount.username,
        messageId: igJson.message_id,
        recipientId: igJson.recipient_id ?? parsed.recipientId,
      });
    } catch {
      return NextResponse.json(
        { error: 'Network error while calling Instagram Messaging API.' },
        { status: 502 },
      );
    }
  }

  // TikTok platform: verify OAuth connection if present and return safe deep-link + copy payload
  const ttAccount = session?.data.tiktok;
  return NextResponse.json({
    status: ttAccount ? 'ready_with_session' : 'ready_handoff',
    platform: 'tiktok',
    senderUsername: ttAccount?.username ?? null,
    deepLink: buildTikTokProfileUrl(parsed.recipientHandle),
    note: ttAccount
      ? `Connected as ${ttAccount.username}. TikTok restricts automated third-party DM sending, so your tailored DM is ready to paste directly on @${parsed.recipientHandle}'s profile.`
      : `Your tailored DM is ready for @${parsed.recipientHandle}. Open their TikTok profile or connect TikTok Login Kit.`,
  });
}
