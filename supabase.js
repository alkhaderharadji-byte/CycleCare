const SUPABASE_URL = "https://cvntrvoxotekrsdkjukk.supabase.co/rest/v1/";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN2bnRydm94b3Rla3JzZGtqdWtrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0NTc4OTQsImV4cCI6MjExMjAzMzg5NH0.I7-4fnA8-nDSjAQJZbBUfQzE7to5A2OVDbvADMjPKrs";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);