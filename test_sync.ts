import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function test() {
  const { data: videos, error } = await supabase.from("youtube_videos").select("id, youtube_id").limit(2);
  console.log("Videos to test:", videos);
  
  if (videos && videos.length > 0) {
    const video = videos[0];
    
    // hit youtube API
    const apiKey = process.env.YOUTUBE_API_KEY;
    const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&id=${video.youtube_id}&key=${apiKey}`;
    
    const response = await fetch(url);
    const data = await response.json();
    
    console.log("YouTube Data:", JSON.stringify(data.items[0].statistics, null, 2));
    
    const updatePayload = {
      id: video.id,
      view_count: parseInt(data.items[0].statistics.viewCount, 10),
      youtube_title: data.items[0].snippet.title,
    };
    
    console.log("Upserting payload:", updatePayload);
    const { data: updateRes, error: updateErr } = await supabase.from("youtube_videos").upsert([updatePayload]).select();
    
    console.log("Update Error:", updateErr);
    console.log("Updated Data:", updateRes);
  }
}

test();
