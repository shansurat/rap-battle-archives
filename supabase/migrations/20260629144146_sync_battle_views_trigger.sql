-- Function to handle updates/inserts/deletes on youtube_videos
CREATE OR REPLACE FUNCTION calculate_battle_views()
RETURNS TRIGGER AS $$
DECLARE
  v_video_id UUID;
  v_battle_id UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_video_id := OLD.id;
  ELSE
    v_video_id := NEW.id;
  END IF;

  FOR v_battle_id IN 
    SELECT DISTINCT battle_id 
    FROM battle_youtube_parts 
    WHERE youtube_video_id = v_video_id
  LOOP
    UPDATE battles 
    SET view_count = (
      SELECT COALESCE(SUM(v.view_count), 0)
      FROM battle_youtube_parts p
      JOIN youtube_videos v ON p.youtube_video_id = v.id
      WHERE p.battle_id = v_battle_id
    )
    WHERE id = v_battle_id;
  END LOOP;
  
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_sync_battle_views_on_yt_video ON youtube_videos;
CREATE TRIGGER trigger_sync_battle_views_on_yt_video
AFTER INSERT OR UPDATE OF view_count OR DELETE ON youtube_videos
FOR EACH ROW
EXECUTE FUNCTION calculate_battle_views();

-- Function to handle updates/inserts/deletes on battle_youtube_parts
CREATE OR REPLACE FUNCTION calculate_battle_views_from_parts()
RETURNS TRIGGER AS $$
DECLARE
  v_battle_id UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_battle_id := OLD.battle_id;
  ELSE
    v_battle_id := NEW.battle_id;
  END IF;

  UPDATE battles 
  SET view_count = (
    SELECT COALESCE(SUM(v.view_count), 0)
    FROM battle_youtube_parts p
    JOIN youtube_videos v ON p.youtube_video_id = v.id
    WHERE p.battle_id = v_battle_id
  )
  WHERE id = v_battle_id;
  
  IF TG_OP = 'UPDATE' AND OLD.battle_id != NEW.battle_id THEN
    -- If the battle_id changed, we need to update the old battle too
    UPDATE battles 
    SET view_count = (
      SELECT COALESCE(SUM(v.view_count), 0)
      FROM battle_youtube_parts p
      JOIN youtube_videos v ON p.youtube_video_id = v.id
      WHERE p.battle_id = OLD.battle_id
    )
    WHERE id = OLD.battle_id;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_sync_battle_views_on_parts ON battle_youtube_parts;
CREATE TRIGGER trigger_sync_battle_views_on_parts
AFTER INSERT OR UPDATE OF battle_id, youtube_video_id OR DELETE ON battle_youtube_parts
FOR EACH ROW
EXECUTE FUNCTION calculate_battle_views_from_parts();
