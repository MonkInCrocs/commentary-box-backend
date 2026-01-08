import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';




async function fetchAndSyncContinents() {
  console.log(`--- Sync Started at ${new Date().toLocaleTimeString()} ---`);
  try {
    const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/continents', {
    params: {
        api_token: process.env.SPORTMONKS_API_KEY, 
    }
});
    const continents = response.data.data;
    
    
    if (!continents || continents.length === 0) {
      console.log('No continents found at the moment.');
      return;
    }

    const formattedData = continents.map(f => ({
      id: f.id,
      
      name: f.name,
      
      updated_at: new Date()
    }));

    const { error } = await supabase
      .from('continents')
      .upsert(formattedData, { onConflict: 'id' });

    if (error) throw error;

    console.log(`Updated ${formattedData.length} continents successfully.`);

  } catch (error) {
    
    console.error(' Sync failed:', error.response?.data?.error?.message || error.message);
  }
}


export default fetchAndSyncContinents;