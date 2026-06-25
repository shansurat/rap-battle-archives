import { NextResponse } from 'next/server';
import xml2js from 'xml2js';
import { createAdminClient } from '@/lib/supabase/admin';

import { isValidBattleVideo } from '@/lib/video-validation';

// 1. Handle Google's Verification Challenge (GET)
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const challenge = searchParams.get('hub.challenge');

  if (challenge) {
    return new NextResponse(challenge, { status: 200 });
  }

  return new NextResponse('Missing challenge', { status: 400 });
}

// 2. Handle Incoming Video Uploads (POST)
export async function POST(request: Request) {
  try {
    const rawXml = await request.text();
    
    // Parse XML to JS Object
    const parser = new xml2js.Parser({ explicitArray: false });
    const result = await parser.parseStringPromise(rawXml);
    
    const entry = result?.feed?.entry;
    
    if (entry) {
      const videoId = entry['yt:videoId'];
      const title = entry.title;
      const publishedAt = entry.published || entry.updated;

      console.log(`[WebSub] New Video Event: ${title} (${videoId})`);
      
      if (videoId && title && isValidBattleVideo(title)) {
        console.log(`[WebSub] Valid Battle Video detected. Saving to Supabase...`);
        const supabase = createAdminClient();

        // Check if it already exists to prevent duplicates without relying on unique constraint
        const { data: existing } = await supabase
          .from('youtube_videos')
          .select('id')
          .eq('youtube_id', videoId)
          .single();

        if (!existing) {
          const payload = {
            youtube_id: videoId,
            youtube_title: title,
            youtube_description: null, // Full description not available in basic WebSub payload
            published_at: publishedAt,
            status: 'active',
            view_count: 0,
          };

          const { error } = await supabase
            .from('youtube_videos')
            .insert([payload]);

          if (error) {
            console.error('[WebSub] Supabase Insert Error:', error.message);
          } else {
            console.log(`[WebSub] Successfully saved ${videoId} to Supabase.`);
          }
        } else {
          console.log(`[WebSub] Video ${videoId} already exists in Supabase. Skipped.`);
        }
      } else {
        console.log(`[WebSub] Skipped ${videoId} (Not a valid battle video)`);
      }
    }

    // Always acknowledge receipt to PubSubHubbub
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error('Parsing error:', error);
    return new NextResponse('Internal Error', { status: 500 });
  }
}
