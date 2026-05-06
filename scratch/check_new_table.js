const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  "https://aylxknwqjoxkmqmysocb.supabase.co", 
  "sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"
);

async function checkNewTable() {
  console.log('Checking youtube_video_transcriptions table...');
  const { data, error } = await supabase.from('youtube_video_transcriptions').select('*').limit(1);
  if (error) {
    if (error.code === 'PGRST116') {
      console.log('Table exists but is empty.');
    } else {
      console.log('Error:', error.message);
    }
  } else {
    console.log('Keys:', Object.keys(data[0] || {}));
  }
}

checkNewTable();
