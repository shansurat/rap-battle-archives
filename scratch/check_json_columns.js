const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  "https://aylxknwqjoxkmqmysocb.supabase.co", 
  "sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"
);

async function checkTranscriptionColumns() {
  const columns = ['utterances', 'words'];
  console.log('Probing jsonb columns...');
  for (const col of columns) {
    const { error } = await supabase.from('youtube_video_transcriptions').select(col).limit(1);
    if (!error || error.code === 'PGRST116') {
      console.log(`Column exists: ${col}`);
    } else {
      console.log(`Column missing: ${col} (${error.message})`);
    }
  }
}

checkTranscriptionColumns();
