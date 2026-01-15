import axios from "axios";
import 'dotenv/config';
import supabase from "../config/database.js";

async function fetchAndSyncOfficials() {
  console.log(`--- Officials Sync Started at ${new Date().toLocaleTimeString()} ---`);
  try {
    const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/officials', {
    params: {
        api_token: process.env.SPORTMONKS_API_KEY, 
    }
});
    const officials = response.data.data;
    
    
    if (!officials || officials.length === 0) {
      console.log('No officials found at the moment.');
      return;
    }

    
    const formattedData = officials.map(f => {
      let cleanDOB = f.dateofbirth;
    // if (cleanDOB === "0000-00-00" || !cleanDOB) {
    // cleanDOB = null;
    // }
    return{
      id: f.id,
      country_id: f.country_id,
      firstname: f.firstname,
      lastname: f.lastname,
      fullname: f.fullname,
      dateofbirth: f.dateofbirth,
      gender: f.gender,
      
      updated_at: new Date()
  }});

    const { error } = await supabase
      .from('officials')
      .upsert(formattedData, { onConflict: 'id' });

    if (error) throw error;

    console.log(`Updated ${formattedData.length} officials successfully.`);

  } catch (error) {
    
    console.error(' Sync failed:', error.response?.data?.error?.message || error.message);
  }
}

export default fetchAndSyncOfficials;
