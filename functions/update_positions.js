import axios from "axios";
import 'dotenv/config';
import supabase from "../config/database.js";





async function fetchAndSyncPositions() {
  console.log(`--- Positions Sync Started at ${new Date().toLocaleTimeString()} ---`);
  try {
    const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/positions', {
    params: {
        api_token: process.env.SPORTMONKS_API_KEY, 
    }
});
    const positions = response.data.data;
    
    
    if (!positions || positions.length === 0) {
      console.log('No positions found at the moment.');
      return;
    }

    const formattedData = positions.map(f => ({
      id: f.id,
      name: f.name,
      
      updated_at: new Date()
    }));

    const { error } = await supabase
      .from('positions')
      .upsert(formattedData, { onConflict: 'id' });

    if (error) throw error;

    console.log(`Updated ${formattedData.length} positions successfully.`);

  } catch (error) {
    
    console.error(' Sync failed:', error.response?.data?.error?.message || error.message);
  }
}


export default fetchAndSyncPositions;