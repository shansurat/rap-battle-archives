import { createClient } from '@supabase/supabase-js';

const NEXT_PUBLIC_SUPABASE_URL = "https://aylxknwqjoxkmqmysocb.supabase.co";
const SUPABASE_SERVICE_ROLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF5bHhrbndxam94a21xbXlzb2NiIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MTkyMzYyMCwiZXhwIjoyMDg3NDk5NjIwfQ.uwQefSQ4l95NGJx-9qIVESSvzIlg0QtSSDl16Y_1nbI";

const supabase = createClient(
  NEXT_PUBLIC_SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY
);

async function testJoin() {
  console.log('Testing LEFT JOIN with count: none...');
  
  // Try to find videos without transcriptions using a join
  const { data, error, count } = await supabase
    .from('youtube_videos')
    .select('id, youtube_id, youtube_video_transcriptions!left(id)', { count: 'none' })
    .is('youtube_video_transcriptions', null)
    .limit(10);
  
  if (error) {
    console.error('Join failed:', error.message);
  } else {
    console.log('Join results:', data?.length);
    console.log('Sample missing:', data);
  }
}

testJoin();
