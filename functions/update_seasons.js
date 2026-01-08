import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';



async function fetchAndSyncSeasons() {
  console.log(`--- Season Sync Started at ${new Date().toLocaleTimeString()} ---`);
  try {
    // 1. Updated Endpoint to /seasons
    const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/seasons', {
      params: {
        api_token: process.env.SPORTMONKS_API_KEY, 
      }
    });

    const seasons = response.data.data;

    if (!seasons || seasons.length === 0) {
      console.log('No seasons found.');
      return;
    }

    // 2. Map fields based on the Season resource structure
    const formattedData = seasons.map(s => ({
      id: s.id,
      league_id: s.league_id,
      name: s.name,
      code: s.code,
      updated_at: s.updated_at
    }));

    // 3. Update the Supabase table name to 'seasons'
    const { error } = await supabase
      .from('seasons')
      .upsert(formattedData, { onConflict: 'id' });

    if (error) throw error;

    console.log(`Successfully synced ${formattedData.length} seasons.`);

  } catch (error) {
    console.error('Season Sync failed:', error.response?.data?.error?.message || error.message);
  }
}


export default fetchAndSyncSeasons;