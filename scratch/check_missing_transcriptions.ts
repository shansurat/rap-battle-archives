import { createClient } from '@supabase/supabase-js';

const NEXT_PUBLIC_SUPABASE_URL = "https://aylxknwqjoxkmqmysocb.supabase.co";
const SUPABASE_SERVICE_ROLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF5bHhrbndxam94a21xbXlzb2NiIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MTkyMzYyMCwiZXhwIjoyMDg3NDk5NjIwfQ.uwQefSQ4l95NGJx-9qIVESSvzIlg0QtSSDl16Y_1nbI";

const supabase = createClient(
  NEXT_PUBLIC_SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY
);

async function checkCounts() {
  console.log('Fetching data from Supabase...');
  
  const { count: vCount, error: vErr } = await supabase.from('youtube_videos').select('*', { count: 'exact', head: true });
  const { count: tCount, error: tErr } = await supabase.from('youtube_video_transcriptions').select('*', { count: 'exact', head: true });
  
  console.log('Videos:', vCount, vErr?.message || '');
  console.log('Transcriptions:', tCount, tErr?.message || '');

  // Let's find videos without transcriptions using the same logic as the action
  const { data: existing } = await supabase.from('youtube_video_transcriptions').select('video_id');
  const existingIds = (existing || []).map(e => e.video_id);
  
  const { data: missing } = await supabase.from('youtube_videos').select('id, youtube_id').not('id', 'in', `(${existingIds.join(',')})`);
  
  console.log('Missing count via "not in" query:', missing?.length);
}

checkCounts();
