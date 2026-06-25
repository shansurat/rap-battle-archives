-- Migration to change battles.winner from text to text[] array

-- 1. Alter the column type to text array
ALTER TABLE battles
  ALTER COLUMN winner TYPE text[] 
  USING CASE 
    WHEN winner IS NOT NULL AND winner != '' THEN ARRAY[winner] 
    ELSE NULL 
  END;
