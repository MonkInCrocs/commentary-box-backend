import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';


export async function fetchAndSyncStages() {
  console.log(`--- Stages Sync Started at ${new Date().toLocaleTimeString()} ---`);
  try {
    const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/stages', {
      params: { 
        api_token: 'jQE9XDLrl5BhqLNJfRBVjH51yUnb15AvtpmaPqcgklNvhpEpbsWuwEx0UQ5y' 
      }
    });

    const stages = response.data.data;

    if (!stages || stages.length === 0) {
      console.log('⚠️ No stages found in the API response.');
      return;
    }

    const formattedData = stages.map(s => ({
      id: s.id,
      league_id: s.league_id,
      season_id: s.season_id,
      name: s.name,
      code: s.code,
      type: s.type,
      standings: s.standings,
      updated_at: s.updated_at || new Date()
    }));

    const { error } = await supabase
      .from('stages')
      .upsert(formattedData, { onConflict: 'id' });

    if (error) throw error;

    console.log(`✅ Successfully synced ${formattedData.length} stages.`);
  } catch (error) {
    console.error('❌ Stages Sync failed:', error.response?.data?.message || error.message);
  }
}