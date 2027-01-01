import { createAdminClient } from "@/lib/supabase/admin";

const PUBSUBHUBBUB_URL = "https://pubsubhubbub.appspot.com/subscribe";
const FALLBACK_PRODUCTION_URL = "https://bersus.rapbattlearchives.site";
const FALLBACK_FLIPTOP_CHANNEL_ID = "UCBdHwFIE4AJWSa3Wxdu7bAQ";

export interface WebSubSyncResult {
  ok: boolean;
  channelId: string;
  channelTitle?: string;
  mode: "subscribe" | "unsubscribe";
  status: number;
  error?: string;
}

/**
 * Resolves the public WebSub callback URL (never localhost so Google's hub can verify it).
 */
export function getWebSubCallbackUrl(): string {
  const websubBaseUrl = process.env.WEBSUB_CALLBACK_BASE_URL?.trim();
  if (
    websubBaseUrl &&
    !websubBaseUrl.includes("localhost") &&
    !websubBaseUrl.includes("127.0.0.1")
  ) {
    const normalized = websubBaseUrl.startsWith("http")
      ? websubBaseUrl
      : `https://${websubBaseUrl}`;
    return `${normalized.replace(/\/+$/, "")}/api/videos/listener`;
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (siteUrl && !siteUrl.includes("localhost") && !siteUrl.includes("127.0.0.1")) {
    return `${siteUrl.replace(/\/+$/, "")}/api/videos/listener`;
  }

  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd && !vercelProd.includes("localhost")) {
    const normalized = vercelProd.startsWith("http") ? vercelProd : `https://${vercelProd}`;
    return `${normalized.replace(/\/+$/, "")}/api/videos/listener`;
  }

  return `${FALLBACK_PRODUCTION_URL}/api/videos/listener`;
}

/**
 * Subscribes or unsubscribes a YouTube channel on Google's PubSubHubbub hub.
 */
export async function syncChannelWebSubSubscription(
  channelId: string,
  mode: "subscribe" | "unsubscribe",
  channelTitle?: string
): Promise<WebSubSyncResult> {
  const cleanChannelId = (channelId || "").trim();
  if (!cleanChannelId) {
    return {
      ok: false,
      channelId: cleanChannelId,
      channelTitle,
      mode,
      status: 400,
      error: "Channel ID is required.",
    };
  }

  const callbackUrl = getWebSubCallbackUrl();
  const topicUrl = `https://www.youtube.com/xml/feeds/videos.xml?channel_id=${encodeURIComponent(cleanChannelId)}`;

  const body = new URLSearchParams({
    "hub.callback": callbackUrl,
    "hub.topic": topicUrl,
    "hub.verify": "async",
    "hub.mode": mode,
  });

  try {
    const response = await fetch(PUBSUBHUBBUB_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
      cache: "no-store",
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => response.statusText);
      return {
        ok: false,
        channelId: cleanChannelId,
        channelTitle,
        mode,
        status: response.status,
        error: errorText || `Hub responded with HTTP ${response.status}`,
      };
    }

    return {
      ok: true,
      channelId: cleanChannelId,
      channelTitle,
      mode,
      status: response.status,
    };
  } catch (err: any) {
    return {
      ok: false,
      channelId: cleanChannelId,
      channelTitle,
      mode,
      status: 0,
      error: err?.message || "Network error contacting PubSubHubbub hub.",
    };
  }
}

/**
 * Renews WebSub subscriptions for all active channels with `auto_discover = true`.
 */
export async function renewAllActiveWebSubSubscriptions(): Promise<{
  callbackUrl: string;
  total: number;
  succeeded: number;
  failed: number;
  results: WebSubSyncResult[];
}> {
  const supabase = createAdminClient();
  const callbackUrl = getWebSubCallbackUrl();

  const { data: channels, error } = await supabase
    .from("youtube_channels")
    .select("channel_id, channel_title")
    .eq("status", "active")
    .eq("auto_discover", true);

  if (error) {
    throw new Error(`Failed to fetch channels for WebSub renewal: ${error.message}`);
  }

  const targets: Array<{ channel_id: string; channel_title: string }> =
    channels && channels.length > 0
      ? channels
      : [{ channel_id: FALLBACK_FLIPTOP_CHANNEL_ID, channel_title: "FlipTop" }];

  const results = await Promise.all(
    targets.map((ch) =>
      syncChannelWebSubSubscription(ch.channel_id, "subscribe", ch.channel_title)
    )
  );

  const succeeded = results.filter((r) => r.ok).length;
  const failed = results.length - succeeded;

  return {
    callbackUrl,
    total: results.length,
    succeeded,
    failed,
    results,
  };
}
