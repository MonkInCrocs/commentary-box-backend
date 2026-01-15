import axios from "axios";
import 'dotenv/config';
import supabase from "../config/database.js";

async function fetchAndSyncTRankings() {
  console.log(`--- Team Rankings Sync Started at ${new Date().toLocaleTimeString()} ---`);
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

  const ODIdata_men = rankings
    
    .filter(f => f.type === "ODI" && f.gender === "men" ) 
    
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

    const ODIdata_women = rankings
    
    .filter(f => f.type === "ODI" && f.gender === "women" ) 
    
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


  const { error: womenError } = await supabase.from('odi_rankings_women').upsert(ODIdata_women);
if (womenError) console.error("Women's Sync Error:", womenError.message);
console.log(`Updated ${ODIdata_women.length} team-rankings successfully.`);
const { error: menError } = await supabase.from('odi_rankings_men').upsert(ODIdata_men);
if (menError) console.error("Men's Sync Error:", menError.message);

    console.log(`Updated ${ODIdata_men.length} team-rankings successfully.`);
    

  } catch (error) {
    
    console.error(' Sync failed:', error.response?.data?.error?.message || error.message);
  }
}

export default fetchAndSyncTRankings;
