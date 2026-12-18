-- Add optional 1-to-1 bound profile URL for rel="me" cross-platform verification
ALTER TABLE handles ADD COLUMN profile_url TEXT;
