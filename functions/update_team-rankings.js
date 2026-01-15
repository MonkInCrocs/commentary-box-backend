import axios from "axios";
import 'dotenv/config';
import supabase from "../config/database.js";

async function fetchAndSyncteamr() {
  console.log(`--- Ranking Team Sync Started at ${new Date().toLocaleTimeString()} ---`);
  try {
    const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/team-rankings', {
    params: {
        api_token: process.env.SPORTMONKS_API_KEY, 
    }
});
    const rankings = response.data.data;
    
    
    if (!rankings || rankings.length === 0) {
      console.log('No rankings found at the moment.');
      return;
    }

// 1. Flatten the data from all ranking blocks safely
const rawTeams = rankings.flatMap(block => 
    (block.team || []).map(t => ({
        id: t.id,
        name: t.name,
        code: t.code,
        image_path: t.image_path,
        national_team: t.national_team,
        updated_at: new Date()
    }))
);

// 2. DEDUPLICATE: Keep only one entry per unique ID
const uniqueTeams = Array.from(
    new Map(rawTeams.map(item => [item.id, item])).values()
);

// 3. UPSERT ONLY UNIQUE DATA
if (uniqueTeams.length > 0) {
    const { error } = await supabase
        .from('team_r')
        .upsert(uniqueTeams, { onConflict: 'id' });

    if (error) throw error;
    console.log(`Successfully synced ${uniqueTeams.length} unique teams.`);
}

  } catch (error) {
    
    console.error(' Sync failed:', error.response?.data?.error?.message || error.message);
  }
}

export default fetchAndSyncteamr;
