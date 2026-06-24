-- Set up the webhook trigger for youtube_videos table

-- Create the trigger function
CREATE OR REPLACE FUNCTION public.handle_youtube_video_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- We use pg_net to send a POST request asynchronously.
  -- Important: {{WEBHOOK_URL}} should be replaced with your actual production URL when deploying,
  -- or http://host.docker.internal:3000/api/videos/auto-link if testing locally in Supabase docker.
  PERFORM net.http_post(
    url := '{{WEBHOOK_URL}}',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.webhook_secret', true)
    ),
    body := jsonb_build_object(
      'type', 'INSERT',
      'table', 'youtube_videos',
      'schema', 'public',
      'record', row_to_json(NEW),
      'old_record', null
    )
  );
  
  RETURN NEW;
END;
$$;

-- Create the trigger on the youtube_videos table
DROP TRIGGER IF EXISTS on_youtube_video_created ON public.youtube_videos;
CREATE TRIGGER on_youtube_video_created
  AFTER INSERT ON public.youtube_videos
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_youtube_video_insert();

-- Note: The webhook URL and Secret need to be managed via Supabase Vault or settings.
-- For local testing, you may hardcode the url to 'http://host.docker.internal:3000/api/videos/auto-link'
-- and the Authorization header to 'Bearer your_cron_secret' in the function above directly 
-- if you don't want to use current_setting.
