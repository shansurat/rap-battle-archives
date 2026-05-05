const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function run() {
  // First get an emcee ID
  const { data: bp } = await supabase.from('battle_participants').select('emcee_id').limit(1);
  const emceeId = bp?.[0]?.emcee_id;
  console.log('Testing with emcee_id:', emceeId);
  
  // Test the query
  const { data, error } = await supabase
    .from('battles')
    .select('id, slug, status, battle_participants!inner(emcee_id)')
    .eq('battle_participants.emcee_id', emceeId);
  
  console.log('Query result:', JSON.stringify({ data, error }, null, 2));
}
run();
