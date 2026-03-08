-- Supabase Database Schema for Classroom Poll App

-- 1. Create a table for options
CREATE TABLE public.options (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    votes INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Create a table for global app settings (to control voting state)
CREATE TABLE public.settings (
    id VARCHAR PRIMARY KEY DEFAULT 'global',
    is_voting_open BOOLEAN DEFAULT true,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert initial settings row
INSERT INTO public.settings (id, is_voting_open) VALUES ('global', true);

-- 3. Set up Realtime for tables
-- This allows our application to listen to database changes immediately
ALTER PUBLICATION supabase_realtime ADD TABLE public.options;
ALTER PUBLICATION supabase_realtime ADD TABLE public.settings;

-- 4. Enable Row Level Security (RLS)
ALTER TABLE public.options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

-- 5. Create basic RLS policies for public access (Anon key)
-- Allow anyone to read options
CREATE POLICY "Allow public read access on options"
ON public.options FOR SELECT
TO anon
USING (true);

-- Allow anyone to update options (for voting)
CREATE POLICY "Allow public update access on options"
ON public.options FOR UPDATE
TO anon
USING (true)
WITH CHECK (true);

-- Allow public insert/delete access (for admin setup without Auth for simplicity)
-- Note: In a real production app, Admin actions should be protected behind Auth.
-- But since this is a quick project, we'll allow public insert/delete.
CREATE POLICY "Allow public insert access on options"
ON public.options FOR INSERT
TO anon
WITH CHECK (true);

CREATE POLICY "Allow public delete access on options"
ON public.options FOR DELETE
TO anon
USING (true);

-- Settings table permissions
CREATE POLICY "Allow public access on settings"
ON public.settings FOR ALL
TO anon
USING (true);
