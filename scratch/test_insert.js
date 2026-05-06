const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  "https://aylxknwqjoxkmqmysocb.supabase.co", 
  "sb_publishable_5pr9fSNpg7NBQUhM7E7z5Q_nWIvb9dG"
);

async function testInsert() {
  console.log('Attempting test insert into youtube_video_transcriptions...');
  // We don't have a valid video_id yet, but we can try to see what error we get
  // Or just try to select * and see if we get an empty array but with columns if we are lucky
  // Wait, I'll use a known video_id
  const { data: videos } = await supabase.from('youtube_videos').select('id').limit(1);
  const videoId = videos?.[0]?.id;
  
  if (!videoId) {
    console.log('No video found to test with.');
    return;
  }

  const { error } = await supabase.from('youtube_video_transcriptions').insert([{ video_id: videoId, assembly_id: 'test' }]);
  if (error) {
    console.log('Insert error:', error.message);
  } else {
    console.log('Insert successful!');
    // Now select it back
    const { data } = await supabase.from('youtube_video_transcriptions').select('*').eq('assembly_id', 'test');
    if (data && data.length > 0) {
      console.log('Keys:', Object.keys(data[0]));
    }
    // Cleanup
    await supabase.from('youtube_video_transcriptions').delete().eq('assembly_id', 'test');
  }
}

testInsert();
