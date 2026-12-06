
const SUPABASE_URL = "https://bsgshmxhtbgulakfoivn.supabase.co/rest/v1/";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJzZ3NobXhodGJndWxha2ZvaXZuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1ODc1MzcsImV4cCI6MjExMjE2MzUzN30.CT9gPEP7rtmWJGN4dUb_zRMqbh65yQluxbD35IfaTrY";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);
