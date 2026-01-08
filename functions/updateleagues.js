import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';



async function fetchAndSyncLeagues() {
  console.log(`--- League Sync Started at ${new Date().toLocaleTimeString()} ---`);
  try {
    // 1. Updated Endpoint to /leagues
    const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/leagues', {
      params: {
        api_token: process.env.SPORTMONKS_API_KEY, 
      }
    });

    const leagues = response.data.data;

    if (!leagues || leagues.length === 0) {
      console.log('No leagues found.');
      return;
    }

    // 2. Map fields based on the League resource structure
    const formattedData = leagues.map(l => ({
      id: l.id,
      season_id: l.season_id,
      country_id: l.country_id,
      name: l.name,
      code: l.code,
      image_path: l.image_path,
      type: l.type,
      updated_at: l.updated_at // Uses the ISO string provided by the API
    }));

    // 3. Update the Supabase table name to 'leagues'
    const { error } = await supabase
      .from('leagues')
      .upsert(formattedData, { onConflict: 'id' });

    if (error) throw error;

    console.log(`Successfully synced ${formattedData.length} leagues.`);

  } catch (error) {
    console.error('League Sync failed:', error.response?.data?.error?.message || error.message);
  }
}

export default fetchAndSyncLeagues;