import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';


async function fetchAndSyncRankings() {
  console.log(`--- Sync Started at ${new Date().toLocaleTimeString()} ---`);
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

    const formattedData = rankings.map(r => ({
      id: r.id,
      format_type: r.type,
      team_id: r.team_id,
      gender: r.gender,
      position: r.position,
      matches: r.matches,
      points: r.points,
      rating: r.rating,

      updated_at: new Date()
    }));

    const { error } = await supabase
      .from('team_rankings')
      .upsert(formattedData, { onConflict: 'id' });

    if (error) throw error;

    console.log(`Updated ${formattedData.length} matches successfully.`);

  } catch (error) {
    
    console.error(' Sync failed:', error.response?.data?.error?.message || error.message);
  }
}

export default fetchAndSyncRankings;
