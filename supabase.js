
const SUPABASE_URL = "https://iljakcihtcwnxprirocm.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlsamFrY2lodGN3bnhwcmlyb2NtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1MDUzOTYsImV4cCI6MjExMjA4MTM5Nn0.NWGN3vBB1F2CYVgwoZiXkdEdDiVHtlYY_l5OtKzqqFs";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);
