const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  "https://aylxknwqjoxkmqmysocb.supabase.co", 
  "sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"
);

async function checkYoutubeVideos() {
  const { data, error } = await supabase.from('youtube_videos').select('*').limit(1);
  if (data && data.length > 0) {
    console.log('Columns:', Object.keys(data[0]));
  } else {
    console.log('No data found in youtube_videos');
  }
}

checkYoutubeVideos();
