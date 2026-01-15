import axios from "axios";
import 'dotenv/config';
import supabase from "../config/database.js";

async function fetchAndSyncTRankings_t20i() {
  console.log(`--- T20I Rankings Sync Started at ${new Date().toLocaleTimeString()} ---`);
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

  const T20Idata_men = rankings
    
    .filter(f => f.type === "T20I" && f.gender === "men" ) 
    
    .flatMap(block => {
        return block.team.map(t => {
            return {
            
                team_id: t.id,
                position: t.ranking?.position || 0,
                matches: t.ranking?.matches || 0,
                points: t.ranking?.points || 0,
                rating: t.ranking?.rating || 0,
                updated_at: new Date()
            };
        });
    });

    

    const { error } = await supabase   
      .from('t20i_rankings')
      .upsert(T20Idata_men);

    if (error) throw error;

    console.log(`Updated ${T20Idata_men.length} team-rankings successfully.`);
    

  } catch (error) {
    
    console.error(' Sync failed:', error.response?.data?.error?.message || error.message);
  }
}

export default fetchAndSyncTRankings_t20i;
