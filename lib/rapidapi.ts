export async function getYoutubeAudioUrl(youtubeId: string): Promise<string> {
  const apiKey = process.env.RAPIDAPI_KEY;
  const apiHost = "youtube-mp36.p.rapidapi.com";

  if (!apiKey) {
    throw new Error("RAPIDAPI_KEY is not configured in environment variables.");
  }

  const apiUrl = `https://${apiHost}/dl?id=${youtubeId}`;
  const options = {
    method: 'GET',
    headers: {
      'x-rapidapi-key': apiKey,
      'x-rapidapi-host': apiHost,
      'Content-Type': 'application/json'
    }
  };

  const startTime = Date.now();
  const pollInterval = 2000; // 2 seconds
  const timeout = 120000; // 2 minutes

  while (Date.now() - startTime < timeout) {
    const response = await fetch(apiUrl, options);

    if (!response.ok) {
      throw new Error(`RapidAPI request failed with status ${response.status}`);
    }

    const data = await response.json();

    if (data.status === 'ok' && data.link) {
      return data.link;
    }

    if (data.status === 'fail') {
      throw new Error(`RapidAPI conversion failed: ${data.msg || "Unknown error"}`);
    }

    // If status is 'processing' or anything else, wait and poll again
    await new Promise(resolve => setTimeout(resolve, pollInterval));
  }

  throw new Error("RapidAPI did not return an audio link (timed out).");
}

