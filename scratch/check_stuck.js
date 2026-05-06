const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  "https://aylxknwqjoxkmqmysocb.supabase.co", 
  "sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"
);

async function checkStuckJobs() {
  const { data, error } = await supabase
    .from('youtube_video_transcriptions')
    .select('video_id, created_at, full_text')
    .eq('full_text', '');
  
  if (data && data.length > 0) {
    console.log('Stuck Jobs (full_text is empty):');
    data.forEach(job => {
      console.log(`- Video ID: ${job.video_id}, Started: ${job.created_at}`);
    });
  } else {
    console.log('No stuck jobs found with empty full_text.');
  }
}

checkStuckJobs();
