import axios from "axios";
import 'dotenv/config';
import supabase from "../config/database.js";

async function fetchAndSyncIPLTeams() {
  console.log(`--- IPL Team Sync Started at ${new Date().toLocaleTimeString()} ---`);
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
    .filter(s => s.id === 1795 && s.league_id === 1) // Filter for the specific IPL season
    .flatMap(s => (s.teams || []).map(t => ({ // Reach into the teams array
        id: t.id,
        league_id: s.league_id,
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

    console.table(uniqueIPLTeams.slice(0,20))

    const { error } = await supabase
      .from('teams')
      .upsert(uniqueIPLTeams, { onConflict: 'id' });

    if (error) throw error;

    console.log(`Successfully synced ${uniqueIPLTeams.length} IPL teams.`);

  } catch (error) {
    console.error('Sync failed:', error.response?.data?.error?.message || error.message);
  }
}

export default fetchAndSyncIPLTeams;