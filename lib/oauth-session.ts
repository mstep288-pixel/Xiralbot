import crypto from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import { isRealApiKey } from './agent-orchestrator';

export type SocialProvider = 'instagram' | 'tiktok';

export interface ConnectedAccount {
  provider: SocialProvider;
  accessToken: string;
  providerUserId: string;
  username: string;
  displayName?: string;
  connectedAt: number;
}

export interface SocialSessionData {
  instagram?: ConnectedAccount;
  tiktok?: ConnectedAccount;
}

export interface ProviderOAuthConfig {
  provider: SocialProvider;
  configured: boolean;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  authorizeUrl: string;
  scopes: string[];
  missingEnvVars: string[];
}

export const OAUTH_SESSION_COOKIE = 'monid_social_sid';
export const OAUTH_STATE_COOKIE = 'monid_oauth_state';

const globalForAuth = globalThis as unknown as {
  __monidOauthSecret?: Buffer;
  __monidSocialSessions?: Map<string, SocialSessionData>;
};

function getSigningSecret(): Buffer {
  const envSecret = process.env.OAUTH_SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return crypto.createHash('sha256').update(envSecret).digest();
  }
  if (!globalForAuth.__monidOauthSecret) {
    globalForAuth.__monidOauthSecret = crypto.randomBytes(32);
  }
  return globalForAuth.__monidOauthSecret;
}

function getSessionStore(): Map<string, SocialSessionData> {
  if (!globalForAuth.__monidSocialSessions) {
    globalForAuth.__monidSocialSessions = new Map<string, SocialSessionData>();
  }
  return globalForAuth.__monidSocialSessions;
}

export function isSocialProvider(value: unknown): value is SocialProvider {
  return value === 'instagram' || value === 'tiktok';
}

export function getAppBaseUrl(): string {
  const raw = process.env.APP_URL?.trim();
  if (raw && !raw.startsWith('MY_') && (raw.startsWith('https://') || raw.startsWith('http://'))) {
    return raw.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

export function getOAuthCallbackUrl(provider: SocialProvider): string {
  return `${getAppBaseUrl()}/api/oauth/callback/${provider}`;
}

export function getProviderConfig(provider: SocialProvider): ProviderOAuthConfig {
  const redirectUri = getOAuthCallbackUrl(provider);

  if (provider === 'instagram') {
    const clientId = process.env.INSTAGRAM_CLIENT_ID?.trim() ?? '';
    const clientSecret = process.env.INSTAGRAM_CLIENT_SECRET?.trim() ?? '';
    const missingEnvVars: string[] = [];
    if (!isRealApiKey(clientId)) missingEnvVars.push('INSTAGRAM_CLIENT_ID');
    if (!isRealApiKey(clientSecret)) missingEnvVars.push('INSTAGRAM_CLIENT_SECRET');
    return {
      provider,
      configured: missingEnvVars.length === 0,
      clientId,
      clientSecret,
      redirectUri,
      authorizeUrl: 'https://www.instagram.com/oauth/authorize',
      scopes: ['instagram_business_basic', 'instagram_business_manage_messages'],
      missingEnvVars,
    };
  }

  const clientId = process.env.TIKTOK_CLIENT_KEY?.trim() ?? '';
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET?.trim() ?? '';
  const missingEnvVars: string[] = [];
  if (!isRealApiKey(clientId)) missingEnvVars.push('TIKTOK_CLIENT_KEY');
  if (!isRealApiKey(clientSecret)) missingEnvVars.push('TIKTOK_CLIENT_SECRET');
  return {
    provider,
    configured: missingEnvVars.length === 0,
    clientId,
    clientSecret,
    redirectUri,
    authorizeUrl: 'https://www.tiktok.com/v2/auth/authorize/',
    scopes: ['user.info.basic'],
    missingEnvVars,
  };
}

export function buildOAuthAuthorizeUrl(provider: SocialProvider, state: string): string {
  const cfg = getProviderConfig(provider);
  if (provider === 'instagram') {
    const params = new URLSearchParams({
      enable_fb_login: '0',
      force_authentication: '1',
      client_id: cfg.clientId,
      redirect_uri: cfg.redirectUri,
      response_type: 'code',
      scope: cfg.scopes.join(','),
      state,
    });
    return `${cfg.authorizeUrl}?${params.toString()}`;
  }

  const params = new URLSearchParams({
    client_key: cfg.clientId,
    scope: cfg.scopes.join(','),
    response_type: 'code',
    redirect_uri: cfg.redirectUri,
    state,
  });
  return `${cfg.authorizeUrl}?${params.toString()}`;
}

export function signSessionValue(rawId: string): string {
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(rawId).digest('hex');
  return `${rawId}.${sig}`;
}

export function verifySignedValue(signed: string | undefined): string | null {
  if (!signed) return null;
  const dotIdx = signed.lastIndexOf('.');
  if (dotIdx <= 0) return null;
  const rawId = signed.slice(0, dotIdx);
  const sig = signed.slice(dotIdx + 1);
  const expected = crypto.createHmac('sha256', getSigningSecret()).update(rawId).digest('hex');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  return rawId;
}

export function getOrCreateSession(req: NextRequest): { sid: string; data: SocialSessionData; isNew: boolean } {
  const store = getSessionStore();
  const cookieVal = req.cookies.get(OAUTH_SESSION_COOKIE)?.value;
  const verifiedSid = verifySignedValue(cookieVal);
  if (verifiedSid) {
    const existing = store.get(verifiedSid);
    if (existing) {
      return { sid: verifiedSid, data: existing, isNew: false };
    }
    const created: SocialSessionData = {};
    store.set(verifiedSid, created);
    return { sid: verifiedSid, data: created, isNew: false };
  }
  const sid = crypto.randomBytes(24).toString('hex');
  const created: SocialSessionData = {};
  store.set(sid, created);
  return { sid, data: created, isNew: true };
}

export function readSessionFromRequest(req: NextRequest): { sid: string; data: SocialSessionData } | null {
  const cookieVal = req.cookies.get(OAUTH_SESSION_COOKIE)?.value;
  const verifiedSid = verifySignedValue(cookieVal);
  if (!verifiedSid) return null;
  const data = getSessionStore().get(verifiedSid);
  if (!data) return null;
  return { sid: verifiedSid, data };
}

export function saveAccountToSession(sid: string, account: ConnectedAccount): void {
  const store = getSessionStore();
  const current = store.get(sid) ?? {};
  current[account.provider] = account;
  store.set(sid, current);
}

export function removeAccountFromSession(sid: string, provider: SocialProvider): void {
  const store = getSessionStore();
  const current = store.get(sid);
  if (!current) return;
  delete current[provider];
  store.set(sid, current);
}

export function appendIframeCookie(
  res: NextResponse,
  name: string,
  value: string,
  maxAgeSeconds: number,
): void {
  const encoded = encodeURIComponent(value);
  const cookieParts = [
    `${name}=${encoded}`,
    'Path=/',
    `Max-Age=${maxAgeSeconds}`,
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ];
  res.headers.append('Set-Cookie', cookieParts.join('; '));
}

export function verifyMutationRequestOrigin(req: NextRequest): boolean {
  const customHeader = req.headers.get('x-requested-with');
  if (customHeader === 'MonidClaw') return true;

  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  if (!origin || !host) return false;
  try {
    const originHost = new URL(origin).host;
    return originHost === host;
  } catch {
    return false;
  }
}
