import axios from "axios";
import 'dotenv/config';
import supabase from "../config/database.js";



async function fetchAndSyncTeams() {
  try {
    const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/teams', {
      params: { api_token: process.env.SPORTMONKS_API_KEY }
    });
    const teams = response.data.data;

    
    const formattedData = teams.map(f => ({
    
      id: f.id,
      name: f.name,
      code: f.code,
      image_path: f.image_path,
      country_id: f.country_id,
      national_team: f.national_team,
      
      updated_at: new Date()
  }));


    // 3. Upsert only the valid teams
    const { error } = await supabase.from('teams').upsert(formattedData, { onConflict: 'id' });
    if (error) throw error;

    console.log(`Successfully synced ${formattedData.length} teams.`);
  } catch (error) {
    console.error('Sync failed:', error.message);
  }
}

export default fetchAndSyncTeams;