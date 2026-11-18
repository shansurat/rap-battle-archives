import { splitBattleSides } from "./utils/battle-slug";
import { isValidBattleVideo } from "./video-validation";

export async function getBatchYoutubeVideoDetails(youtubeIds: string[]) {
  const apiKey = process.env.YOUTUBE_API_KEY;

  if (!apiKey) {
    throw new Error("YOUTUBE_API_KEY is not configured in environment variables.");
  }

  if (youtubeIds.length === 0) return [];
  if (youtubeIds.length > 50) {
    throw new Error("YouTube API supports a maximum of 50 IDs per batch request.");
  }

  const idsParam = youtubeIds.join(",");
  const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&id=${idsParam}&key=${apiKey}`;

  const response = await fetch(url, { cache: 'no-store' });
  
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(`YouTube API batch request failed: ${errorData.error?.message || response.statusText}`);
  }

  const data = await response.json();
  
  return (data.items || []).map((item: any) => ({
    youtubeId: item.id,
    channelId: item.snippet?.channelId || null,
    title: item.snippet?.title || "",
    description: item.snippet?.description || "",
    publishedAt: item.snippet?.publishedAt || null,
    liveBroadcastContent: (item.snippet?.liveBroadcastContent || "none") as "none" | "upcoming" | "live",
    viewCount: parseInt(item.statistics?.viewCount || "0", 10) || 0,
    durationSeconds: item.contentDetails?.duration ? parseISO8601Duration(item.contentDetails.duration) : 0,
    thumbnails: item.snippet?.thumbnails || {},
  }));
}

export async function getYoutubeVideoDetails(youtubeId: string) {
  const items = await getBatchYoutubeVideoDetails([youtubeId]);
  
  if (items.length === 0) {
    throw new Error("Video not found on YouTube.");
  }

  return items[0];
}

function parseISO8601Duration(duration: string): number {
  const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const hours = parseInt(match[1] || "0", 10);
  const minutes = parseInt(match[2] || "0", 10);
  const seconds = parseInt(match[3] || "0", 10);
  return hours * 3600 + minutes * 60 + seconds;
}


export async function getNewChannelVideos(channelId: string, stopDateStr: string) {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    throw new Error("YOUTUBE_API_KEY is not configured in environment variables.");
  }

  // Derive Uploads playlist ID from Channel ID
  // Example: UCBdHwFIE4AJWSa3Wxdu7bAQ -> UUBdHwFIE4AJWSa3Wxdu7bAQ
  const uploadsPlaylistId = 'UU' + channelId.substring(2);
  const stopDate = new Date(stopDateStr);
  
  const newVideos: any[] = [];
  let nextPageToken = "";
  let reachedStopDate = false;

  while (!reachedStopDate) {
    const url = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId=${uploadsPlaylistId}&maxResults=50&key=${apiKey}${nextPageToken ? `&pageToken=${nextPageToken}` : ''}`;
    
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`YouTube API playlistItems request failed: ${errorData.error?.message || response.statusText}`);
    }

    const data = await response.json();
    const items = data.items || [];

    if (items.length === 0) break;

    for (const item of items) {
      const publishedAt = new Date(item.snippet.publishedAt);
      
      if (publishedAt <= stopDate) {
        reachedStopDate = true;
        break;
      }
      
      newVideos.push({
        youtubeId: item.snippet.resourceId.videoId,
        title: item.snippet.title,
      });
    }

    nextPageToken = data.nextPageToken;
    if (!nextPageToken) break;
  }

  return newVideos;
}

export async function getYoutubeChannelDetails(channelIdOrHandle: string) {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    throw new Error("YOUTUBE_API_KEY is not configured in environment variables.");
  }

  let clean = channelIdOrHandle.trim().replace(/\/+$/, "");
  
  if (clean.includes("youtube.com") || clean.includes("youtu.be")) {
    const channelIdMatch = clean.match(/\/channel\/(UC[a-zA-Z0-9_-]{22})/);
    const handleMatch = clean.match(/\/(@[a-zA-Z0-9_-]+)/);
    
    if (channelIdMatch) {
      clean = channelIdMatch[1];
    } else if (handleMatch) {
      clean = handleMatch[1];
    } else {
      try {
        const urlObj = new URL(clean.startsWith("http") ? clean : `https://${clean}`);
        const pathSegments = urlObj.pathname.split("/").filter(Boolean);
        if (pathSegments.length > 0) {
          const lastSegment = pathSegments[pathSegments.length - 1];
          if (lastSegment.startsWith("@")) {
            clean = lastSegment;
          } else if (lastSegment.startsWith("UC") && lastSegment.length === 24) {
            clean = lastSegment;
          } else {
            clean = lastSegment;
          }
        }
      } catch (e) {
        // Fallback to last segment of path manually if URL parsing fails
        const parts = clean.split("/");
        clean = parts[parts.length - 1];
      }
    }
  }

  let url = "";
  if (clean.startsWith("@")) {
    url = `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&forHandle=${encodeURIComponent(clean)}&key=${apiKey}`;
  } else if (clean.length === 24 && clean.startsWith("UC")) {
    url = `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&id=${clean}&key=${apiKey}`;
  } else {
    // If not UC and doesn't start with @, assume it's a handle and prepend @
    const handle = `@${clean}`;
    url = `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&forHandle=${encodeURIComponent(handle)}&key=${apiKey}`;
  }

  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(`YouTube API channel request failed: ${errorData.error?.message || response.statusText}`);
  }

  const data = await response.json();
  const items = data.items || [];
  if (items.length === 0) {
    throw new Error("Channel not found on YouTube.");
  }

  const item = items[0];
  return {
    channelId: item.id,
    title: item.snippet.title,
    handle: item.snippet.customUrl || null,
    description: item.snippet.description || null,
    publishedAt: item.snippet.publishedAt || null,
    thumbnailUrl: item.snippet.thumbnails?.high?.url || item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url || null,
    viewCount: item.statistics?.viewCount ? parseInt(item.statistics.viewCount, 10) : 0,
    subscriberCount: item.statistics?.subscriberCount ? parseInt(item.statistics.subscriberCount, 10) : 0,
    videoCount: item.statistics?.videoCount ? parseInt(item.statistics.videoCount, 10) : 0,
  };
}

export async function countChannelBattleVideos(channelId: string): Promise<number> {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    throw new Error("YOUTUBE_API_KEY is not configured in environment variables.");
  }

  // Derive Uploads playlist ID from Channel ID
  const uploadsPlaylistId = 'UU' + channelId.substring(2);
  
  let battleCount = 0;
  let nextPageToken = "";
  let hasMore = true;

  while (hasMore) {
    const url = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId=${uploadsPlaylistId}&maxResults=50&key=${apiKey}${nextPageToken ? `&pageToken=${nextPageToken}` : ''}`;
    
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`YouTube API playlistItems request failed: ${errorData.error?.message || response.statusText}`);
    }

    const data = await response.json();
    const items = data.items || [];

    if (items.length === 0) break;

    for (const item of items) {
      const title = item.snippet?.title || "";
      if (isValidBattleVideo(title) && splitBattleSides(title).length >= 2) {
        battleCount++;
      }
    }

    nextPageToken = data.nextPageToken;
    if (!nextPageToken) {
      hasMore = false;
    }
  }

  return battleCount;
}

