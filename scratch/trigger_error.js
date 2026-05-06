const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  "https://aylxknwqjoxkmqmysocb.supabase.co", 
  "sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"
);

async function triggerError() {
  const { error } = await supabase.from('youtube_video_transcriptions').select('non_existent_column_trigger');
  console.log('Error message:', error?.message);
}

triggerError();
