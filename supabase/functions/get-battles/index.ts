// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2";
import {
  SUPABASE_PAGE_SIZE,
  fetchBattlesArchiveData,
  formatBattleTitle,
  mapBattlesArchive,
} from "./mapper.ts";

export { SUPABASE_PAGE_SIZE, formatBattleTitle };

Deno.serve(async (req) => {
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  };

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      authHeader ? { global: { headers: { Authorization: authHeader } } } : undefined
    );

    const dataset = await fetchBattlesArchiveData(supabase);
    const mappedData = mapBattlesArchive(dataset);

    return new Response(JSON.stringify(mappedData), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const errCode = error?.code ?? null;
    const errMessage = error?.message || "Unexpected error loading battles archive";
    const status = errCode === "57014" ? 504 : 500;

    console.error("get-battles error:", {
      code: errCode,
      message: errMessage,
      details: error?.details ?? null,
      hint: error?.hint ?? null,
    });

    return new Response(
      JSON.stringify({ error: errMessage, code: errCode }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status,
      }
    );
  }
});
