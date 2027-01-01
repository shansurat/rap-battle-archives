import { google } from 'googleapis';
import * as path from 'path';
import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

// Load environment variables from .env.local
dotenv.config({ path: path.join(__dirname, '../.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://bersus.rapbattlearchives.site';

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing Supabase credentials in .env.local");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Authenticate using the Service Account JSON key you downloaded
const auth = new google.auth.GoogleAuth({
  keyFile: path.join(__dirname, 'google-service-account.json'),
  scopes: ['https://www.googleapis.com/auth/indexing'],
});

const indexing = google.indexing({
  version: 'v3',
  auth: auth,
});

async function publishUrl(url: string) {
  try {
    const res = await indexing.urlNotifications.publish({
      requestBody: {
        url: url,
        type: 'URL_UPDATED',
      },
    });
    console.log(`✅ Successfully queued: ${url}`);
  } catch (error: any) {
    console.error(`❌ Failed to push ${url}:`, error.message);
  }
}

async function main() {
  console.log("Fetching published battles from Supabase...");
  
  // Fetch up to 200 of the MOST RECENTLY UPDATED battles
  let { data: battles, error } = await supabase
    .from('battles')
    .select('slug, updated_at')
    .eq('status', 'PUBLISHED')
    .order('updated_at', { ascending: false })
    .limit(200);

  if (error || !battles || battles.length === 0) {
    // Fallback if status doesn't exist
    const fallbackRes = await supabase
      .from('battles')
      .select('slug, updated_at')
      .order('updated_at', { ascending: false })
      .limit(200);
    if (fallbackRes.error) {
      console.error("Fatal error fetching battles:", fallbackRes.error.message);
      return;
    }
    battles = fallbackRes.data || [];
  }

  const urls = battles.map((b) => `${baseUrl}/battle/${b.slug}`);
  
  console.log(`Found ${urls.length} URLs to index. Pushing to Google...`);

  // We push them one by one (or you could batch them in chunks of 100)
  for (const url of urls) {
    await publishUrl(url);
    // Add a small delay to avoid hitting rate limits too fast
    await new Promise(resolve => setTimeout(resolve, 200));
  }

  console.log("Done!");
}

main();
