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
    title: item.snippet.title,
    description: item.snippet.description,
    publishedAt: item.snippet.publishedAt,
    viewCount: parseInt(item.statistics.viewCount, 10),
    durationSeconds: parseISO8601Duration(item.contentDetails.duration),
    thumbnails: item.snippet.thumbnails,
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
  
  let newVideos: any[] = [];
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
