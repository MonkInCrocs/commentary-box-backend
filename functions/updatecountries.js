import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';


async function fetchAndSyncCountries() {
  console.log(`--- Country Sync Started at ${new Date().toLocaleTimeString()} ---`);
  try {
    // 1. Updated Endpoint to /countries
    const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/countries', {
      params: {
        api_token: process.env.SPORTMONKS_API_KEY, 
      }
    });

    const countries = response.data.data;

    if (!countries || countries.length === 0) {
      console.log('No countries found at the moment.');
      return;
    }

    // 2. Map fields to match your Country schema
    const formattedData = countries.map(c => ({
      id: c.id,
      continent_id: c.continent_id,
      name: c.name,
      image_path: c.image_path,
      // You can keep the original updated_at or use current time if null
      updated_at: c.updated_at || new Date() 
    }));

    // 3. Update the Supabase table name to 'countries'
    const { error } = await supabase
      .from('countries')
      .upsert(formattedData, { onConflict: 'id' });

    if (error) throw error;

    console.log(`Successfully synced ${formattedData.length} countries.`);

  } catch (error) {
    console.error('Sync failed:', error.response?.data?.error?.message || error.message);
  }
}


export default fetchAndSyncCountries;

