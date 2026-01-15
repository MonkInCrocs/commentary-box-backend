import 'dotenv/config';
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZnY2ZtcG1nZmNkdG9yeGN3YnJ2Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NzYxNzI2MCwiZXhwIjoyMDgzMTkzMjYwfQ.aEAKKUderbddUy5UkoFwRQ_o8xDtuT-qBe_WALq1imI';


const supabase = createClient(supabaseUrl, supabaseKey)

export default supabase