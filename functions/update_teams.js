import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';



async function fetchAndSyncTeams() {
  try {
    const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/teams', {
      params: { api_token: process.env.SPORTMONKS_API_KEY }
    });
    const teams = response.data.data;

    // 1. Get all Country IDs currently in your Supabase table
    const { data: existingCountries } = await supabase.from('countries').select('id');
    const countryIdSet = new Set(existingCountries.map(c => c.id));

    // 2. Filter out teams whose country_id is missing from your DB
    const validTeams = [];
    const missingIds = new Set();

    teams.forEach(t => {
      if (countryIdSet.has(t.country_id)) {
        validTeams.push({
          id: t.id,
          name: t.name,
          country_id: t.country_id,
          national_team: t.national_team,
          updated_at: t.updated_at
        });
      } else {
        missingIds.add(t.country_id);
      }
    });

    if (missingIds.size > 0) {
      console.warn(`⚠️ Warning: Found teams with Country IDs not in your DB: ${Array.from(missingIds).join(', ')}`);
      console.log("These teams will be skipped to prevent foreign key errors.");
    }

    // 3. Upsert only the valid teams
    const { error } = await supabase.from('teams').upsert(validTeams, { onConflict: 'id' });
    if (error) throw error;

    console.log(`Successfully synced ${validTeams.length} teams.`);
  } catch (error) {
    console.error('Sync failed:', error.message);
  }
}

export default fetchAndSyncTeams;