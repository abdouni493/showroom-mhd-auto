
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL ?? 'https://sriqzwthzagasaexzjtp.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY ?? 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNyaXF6d3RoemFnYXNhZXh6anRwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE4Nzk2OTIsImV4cCI6MjA4NzQ1NTY5Mn0.7ocI0RqLkS6ngC2l2ZTWGFRzlIFLL9xw8cQtMm-s4DI';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
