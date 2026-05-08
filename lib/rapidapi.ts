export async function getYoutubeAudioUrl(youtubeId: string): Promise<string> {
  const apiKey = process.env.RAPIDAPI_KEY;
  const apiHost = "youtube-info-download-api.p.rapidapi.com";

  if (!apiKey) {
    throw new Error("RAPIDAPI_KEY is not configured in environment variables.");
  }

  // Construct the URL exactly as per the developer's snippet
  const videoUrl = `https://www.youtube.com/watch?v=${youtubeId}`;
  const apiUrl = `https://${apiHost}/ajax/download.php?format=mp3&add_info=0&url=${encodeURIComponent(videoUrl)}&audio_quality=128&allow_extended_duration=false&no_merge=false&audio_language=en`;
  
  const response = await fetch(apiUrl, {
    method: 'GET',
    headers: {
      'x-rapidapi-key': apiKey,
      'x-rapidapi-host': apiHost,
      'Content-Type': 'application/json'
    }
  });

  if (!response.ok) {
    throw new Error(`RapidAPI request failed with status ${response.status}`);
  }

  // Some of these APIs return plain text JSON that needs parsing
  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    console.error("Failed to parse RapidAPI response:", text);
    throw new Error("RapidAPI returned an invalid JSON response.");
  }

  // This specific API (youtube-info-download-api) usually returns a 'link' or 'url' field
  // and a status of 'success' or 'ok'
  let audioLink = data.link || data.url || data.download_url;
  
  // If the audio isn't ready yet, poll the progress_url for up to 2 minutes
  if (!audioLink && data.progress_url) {
    const startTime = Date.now();
    const pollInterval = 3000; // 3 seconds
    const timeout = 120000; // 2 minutes

    while (Date.now() - startTime < timeout) {
      await new Promise(resolve => setTimeout(resolve, pollInterval));
      
      try {
        const progressResponse = await fetch(data.progress_url, {
          headers: {
            'x-rapidapi-key': apiKey,
            'x-rapidapi-host': apiHost,
          }
        });

        if (progressResponse.ok) {
          const progressData = await progressResponse.json();
          
          // Check if we have the link now
          if (progressData.success && progressData.content) {
            audioLink = progressData.content;
            break;
          }
          
          // If the API says it failed, throw immediately
          if (progressData.success === false) {
            throw new Error(`RapidAPI processing failed: ${progressData.message || "Unknown error"}`);
          }
        }
      } catch (err: any) {
        console.warn("RapidAPI polling error:", err.message);
        // Continue polling unless it's a fatal error
      }
    }
  }

  if (!audioLink) {
    throw new Error(`RapidAPI did not return an audio link (timed out). Last Response: ${text}`);
  }

  return audioLink;
}
