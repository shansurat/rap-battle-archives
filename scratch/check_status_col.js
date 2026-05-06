const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  "https://aylxknwqjoxkmqmysocb.supabase.co", 
  "sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"
);

async function checkAllColumns() {
  const { data, error } = await supabase.from('youtube_video_transcriptions').select('*').limit(1);
  if (data && data.length > 0) {
    console.log('All Columns:', Object.keys(data[0]));
  } else {
    // If no data, try to find column names from a describe-like query if possible
    // Or just try to select common status names
    const statusNames = ['status', 'state', 'processing_status', 'error_message'];
    for (const name of statusNames) {
      const { error } = await supabase.from('youtube_video_transcriptions').select(name).limit(1);
      if (!error || error.code === 'PGRST116') {
        console.log(`Column found: ${name}`);
      }
    }
  }
}

checkAllColumns();
