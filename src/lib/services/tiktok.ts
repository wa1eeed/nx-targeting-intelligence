import { env } from "@/lib/env";
import { getSettings, updateSettings } from "./settings";

/**
 * TikTok integration (Login Kit + Content Posting API).
 *
 * The app's client key/secret come from env (set in Coolify). Per-account OAuth
 * tokens are obtained via the connect flow and stored in Setting.tiktokSettings.
 * Posting uses PULL_FROM_URL so TikTok fetches media from our public (R2) URLs —
 * the media domain must be verified in the TikTok developer portal.
 */

const AUTHORIZE_URL = "https://www.tiktok.com/v2/auth/authorize/";
const TOKEN_URL = "https://open.tiktokapis.com/v2/oauth/token/";
const API = "https://open.tiktokapis.com/v2";

// Scopes we request. video.publish (direct post) needs TikTok audit approval;
// video.upload (draft to inbox) works for unaudited apps. user.info.stats adds
// account metrics; video.list adds per-post analytics.
export const TIKTOK_SCOPES = [
  "user.info.basic",
  "user.info.profile",
  "user.info.stats",
  "video.list",
  "video.upload",
  "video.publish",
];

export type TiktokConn = {
  openId?: string;
  unionId?: string;
  nickname?: string;
  avatarUrl?: string;
  isVerified?: boolean;
  followerCount?: number;
  followingCount?: number;
  likesCount?: number;
  scope?: string;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number; // epoch ms
  refreshExpiresAt?: number;
  connectedAt?: number;
};

function redirectUri(): string {
  return `${env.appUrl.replace(/\/$/, "")}/api/tiktok/callback`;
}

export async function readConn(): Promise<TiktokConn> {
  const s = await getSettings();
  return ((s.tiktokSettings as TiktokConn) || {}) as TiktokConn;
}

async function writeConn(patch: Partial<TiktokConn>) {
  const cur = await readConn();
  await updateSettings({ tiktokSettings: { ...cur, ...patch } });
}

export async function disconnectTiktok() {
  await updateSettings({ tiktokSettings: {} });
}

/** Public connection/config status for the UI (never returns secrets/tokens). */
export async function getTiktokStatus() {
  const conn = await readConn();
  return {
    configured: !!env.tiktokClientKey && !!env.tiktokClientSecret,
    connected: !!conn.openId && !!conn.accessToken,
    nickname: conn.nickname ?? null,
    avatarUrl: conn.avatarUrl ?? null,
    scope: conn.scope ?? null,
    hasPublish: (conn.scope ?? "").includes("video.publish"),
    hasUpload: (conn.scope ?? "").includes("video.upload"),
    connectedAt: conn.connectedAt ?? null,
    isVerified: conn.isVerified ?? false,
    followerCount: conn.followerCount ?? null,
    followingCount: conn.followingCount ?? null,
    likesCount: conn.likesCount ?? null,
    redirectUri: redirectUri(),
    webhookUrl: `${env.appUrl.replace(/\/$/, "")}/api/webhooks/tiktok`,
    clientKeySet: !!env.tiktokClientKey,
  };
}

export function buildAuthUrl(state: string): string {
  const p = new URLSearchParams({
    client_key: env.tiktokClientKey,
    scope: TIKTOK_SCOPES.join(","),
    response_type: "code",
    redirect_uri: redirectUri(),
    state,
  });
  return `${AUTHORIZE_URL}?${p.toString()}`;
}

async function tokenRequest(body: Record<string, string>) {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "Cache-Control": "no-cache" },
    body: new URLSearchParams(body).toString(),
  });
  return res.json();
}

/** Exchange an auth code for tokens, then fetch + store the profile. */
export async function exchangeCode(code: string): Promise<{ ok: boolean; error?: string }> {
  const data = await tokenRequest({
    client_key: env.tiktokClientKey,
    client_secret: env.tiktokClientSecret,
    code,
    grant_type: "authorization_code",
    redirect_uri: redirectUri(),
  });
  if (!data?.access_token) return { ok: false, error: data?.error_description || data?.error || "token_exchange_failed" };

  const now = Date.now();
  await writeConn({
    openId: data.open_id,
    scope: data.scope,
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: now + (data.expires_in ?? 86400) * 1000,
    refreshExpiresAt: now + (data.refresh_expires_in ?? 31536000) * 1000,
    connectedAt: now,
  });
  await fetchAndStoreProfile().catch(() => {});
  return { ok: true };
}

async function refreshIfNeeded(): Promise<string | null> {
  const conn = await readConn();
  if (!conn.accessToken) return null;
  if (conn.expiresAt && conn.expiresAt - Date.now() > 60_000) return conn.accessToken;
  if (!conn.refreshToken) return conn.accessToken ?? null;

  const data = await tokenRequest({
    client_key: env.tiktokClientKey,
    client_secret: env.tiktokClientSecret,
    grant_type: "refresh_token",
    refresh_token: conn.refreshToken,
  });
  if (!data?.access_token) return conn.accessToken ?? null;
  const now = Date.now();
  await writeConn({
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? conn.refreshToken,
    scope: data.scope ?? conn.scope,
    expiresAt: now + (data.expires_in ?? 86400) * 1000,
    refreshExpiresAt: now + (data.refresh_expires_in ?? 31536000) * 1000,
  });
  return data.access_token;
}

export async function getValidAccessToken(): Promise<string | null> {
  return refreshIfNeeded();
}

async function apiGet(path: string, token: string) {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  return res.json();
}
async function apiPost(path: string, token: string, body: unknown) {
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8" },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function fetchAndStoreProfile() {
  const token = await getValidAccessToken();
  if (!token) return;
  const data = await apiGet(
    "/user/info/?fields=open_id,union_id,avatar_url,display_name,is_verified,follower_count,following_count,likes_count",
    token,
  );
  const u = data?.data?.user;
  if (u)
    await writeConn({
      nickname: u.display_name,
      avatarUrl: u.avatar_url,
      unionId: u.union_id,
      isVerified: !!u.is_verified,
      followerCount: u.follower_count,
      followingCount: u.following_count,
      likesCount: u.likes_count,
    });
}

/** Refresh the stored profile/stats on demand. */
export async function refreshProfile() {
  await fetchAndStoreProfile();
}

/** Query the connected creator's posting capabilities (required before posting). */
export async function queryCreatorInfo(): Promise<{ ok: boolean; info?: any; error?: string }> {
  const token = await getValidAccessToken();
  if (!token) return { ok: false, error: "not_connected" };
  const data = await apiPost("/post/publish/creator_info/query/", token, {});
  if (data?.error && data.error.code !== "ok") return { ok: false, error: data.error.message || data.error.code };
  return { ok: true, info: data?.data };
}

export type PublishOptions = {
  mode: "inbox" | "direct";
  privacyLevel?: string; // e.g. SELF_ONLY | PUBLIC_TO_EVERYONE | MUTUAL_FOLLOW_FRIENDS | FOLLOWER_OF_CREATOR
  disableComment?: boolean;
  disableDuet?: boolean;
  disableStitch?: boolean;
  brandedContent?: boolean; // commercial content: paid partnership
  yourBrand?: boolean; // commercial content: promoting own brand
};

type Media = { type: "image" | "video"; url: string; caption?: string };

/**
 * Publish a post to TikTok. `inbox` sends a draft to the creator's TikTok inbox
 * (works unaudited); `direct` posts to the profile (needs video.publish + audit,
 * otherwise forced to SELF_ONLY). Media is pulled from its URL.
 */
export async function publishToTiktok(post: {
  caption: string;
  hashtags?: string[];
  kind: string;
  media: Media[];
}, opts: PublishOptions): Promise<{ ok: boolean; publishId?: string; error?: string }> {
  const token = await getValidAccessToken();
  if (!token) return { ok: false, error: "not_connected" };

  const title = [post.caption, (post.hashtags || []).join(" ")].filter(Boolean).join(" ").slice(0, 2200);
  const images = post.media.filter((m) => m.type === "image").map((m) => m.url);
  const video = post.media.find((m) => m.type === "video");
  const isPhoto = post.kind !== "video" && images.length > 0;

  const commercial =
    opts.brandedContent || opts.yourBrand
      ? { brand_content_toggle: !!opts.brandedContent, brand_organic_toggle: !!opts.yourBrand }
      : {};

  let path: string;
  let body: any;

  if (isPhoto) {
    // Photo / slideshow
    body = {
      media_type: "PHOTO",
      post_mode: opts.mode === "direct" ? "DIRECT_POST" : "MEDIA_UPLOAD",
      post_info: {
        title: post.caption.slice(0, 90),
        description: title,
        ...(opts.mode === "direct"
          ? {
              privacy_level: opts.privacyLevel || "SELF_ONLY",
              disable_comment: !!opts.disableComment,
              ...commercial,
            }
          : {}),
      },
      source_info: {
        source: "PULL_FROM_URL",
        photo_images: images,
        photo_cover_index: 0,
      },
    };
    path = "/post/publish/content/init/";
  } else if (video) {
    const source_info = { source: "PULL_FROM_URL", video_url: video.url };
    if (opts.mode === "direct") {
      body = {
        post_info: {
          title,
          privacy_level: opts.privacyLevel || "SELF_ONLY",
          disable_comment: !!opts.disableComment,
          disable_duet: !!opts.disableDuet,
          disable_stitch: !!opts.disableStitch,
          ...commercial,
        },
        source_info,
      };
      path = "/post/publish/video/init/";
    } else {
      body = { source_info };
      path = "/post/publish/inbox/video/init/";
    }
  } else {
    return { ok: false, error: "no_media" };
  }

  const data = await apiPost(path, token, body);
  if (data?.error && data.error.code !== "ok") {
    return { ok: false, error: data.error.message || data.error.code };
  }
  return { ok: true, publishId: data?.data?.publish_id };
}

/** List the connected creator's own public videos with engagement stats
 *  (Display API, scope video.list). Closes the measurement loop for posts. */
export async function listTiktokVideos(cursor?: number): Promise<{
  ok: boolean;
  videos?: any[];
  cursor?: number;
  hasMore?: boolean;
  error?: string;
}> {
  const token = await getValidAccessToken();
  if (!token) return { ok: false, error: "not_connected" };
  const fields = "id,title,cover_image_url,share_url,embed_link,view_count,like_count,comment_count,share_count,create_time";
  const res = await fetch(`${API}/video/list/?fields=${encodeURIComponent(fields)}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8" },
    body: JSON.stringify({ max_count: 20, ...(cursor ? { cursor } : {}) }),
  });
  const data = await res.json();
  if (data?.error && data.error.code !== "ok") return { ok: false, error: data.error.message || data.error.code };
  return { ok: true, videos: data?.data?.videos ?? [], cursor: data?.data?.cursor, hasMore: data?.data?.has_more };
}

export async function fetchPublishStatus(publishId: string): Promise<{ ok: boolean; status?: string; data?: any; error?: string }> {
  const token = await getValidAccessToken();
  if (!token) return { ok: false, error: "not_connected" };
  const data = await apiPost("/post/publish/status/fetch/", token, { publish_id: publishId });
  if (data?.error && data.error.code !== "ok") return { ok: false, error: data.error.message || data.error.code };
  return { ok: true, status: data?.data?.status, data: data?.data };
}

/**
 * Publish any posts whose scheduled time is due. Called by the internal cron
 * worker (TikTok's API has no native scheduling).
 */
export async function runDueTiktokPublishes(): Promise<{ published: number; failed: number }> {
  const { getDueScheduledPosts, recordTiktokPublish, markSocialFailed } = await import("./social");
  const prisma = (await import("@/lib/prisma")).prisma;
  const due = await getDueScheduledPosts();
  let published = 0;
  let failed = 0;
  for (const p of due) {
    const cfg = (p.publishConfig as any) || {};
    const res = await publishToTiktok(
      { caption: p.caption, hashtags: (p.hashtags as string[]) ?? [], kind: p.kind, media: (p.media as any) ?? [] },
      {
        mode: cfg.mode === "direct" ? "direct" : "inbox",
        privacyLevel: cfg.privacyLevel || "SELF_ONLY",
        disableComment: !!cfg.disableComment,
        disableDuet: !!cfg.disableDuet,
        disableStitch: !!cfg.disableStitch,
        yourBrand: !!cfg.yourBrand,
        brandedContent: !!cfg.brandedContent,
      },
    ).catch(() => ({ ok: false as const, error: "exception" }));
    if (res.ok && res.publishId) {
      await recordTiktokPublish(p.id, res.publishId).catch(() => {});
      published++;
    } else {
      await markSocialFailed(p.id, String((res as any).error ?? "publish_failed")).catch(() => {});
      failed++;
    }
  }
  return { published, failed };
}
