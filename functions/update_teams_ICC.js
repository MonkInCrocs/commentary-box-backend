import axios from "axios";
import 'dotenv/config';
import supabase from "../config/database.js";

async function fetchAndSyncICCTeams() {
  console.log(`--- ICC Team Sync Started at ${new Date().toLocaleTimeString()} ---`);
  try {
    const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/seasons', {
      params: {
        api_token: process.env.SPORTMONKS_API_KEY,
        include: "teams"
      }
    });

    const allseasons = response.data.data;

    if (!allseasons || allseasons.length === 0) {
      console.log('No teams found in the response.');
      return;
    }

    
const iplTeams = allseasons
    .filter(s => s.id === 1770 && s.league_id === 17) // Filter for the specific IPL season
    .flatMap(s => (s.teams || []).map(t => ({ // Reach into the teams array
        league_id: s.league_id,
        id: t.id,
        name: t.name,
        national_team: t.national_team,
        team_flag: t.image_path,
        team_code: t.code,
        created_at: new Date()
    })));


    if (iplTeams.length === 0) {
      console.log('No IPL teams found with the specified filters.');
      return;
    }

    // Deduplicate in case the API returns duplicatess
    const uniqueIPLTeams = Array.from(
      new Map(iplTeams.map(item => [item.id, item])).values()
    );

    console.table(uniqueIPLTeams.slice(0,30))

    const { error } = await supabase
      .from('teams')
      .upsert(uniqueIPLTeams, { onConflict: 'id' });

    if (error) throw error;

    console.log(`Successfully synced ${uniqueIPLTeams.length} ICC teams.`);

  } catch (error) {
    console.error('Sync failed:', error.response?.data?.error?.message || error.message);
  }
}

export default fetchAndSyncICCTeams;