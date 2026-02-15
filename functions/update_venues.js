import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';

export async function fetchAndSyncVenues() {
  console.log(`--- Venue Sync Started at ${new Date().toLocaleTimeString()} ---`);
  
  try {
    // 1. Fetch Countries First (To get the names)
    console.log("Fetching country list...");
    const countryResponse = await axios.get('https://cricket.sportmonks.com/api/v2.0/countries', {
      params: { 
        api_token: process.env.SPORTMONKS_API_KEY, // Use env var for security
      }
    });

    // Create a fast lookup map: { 98: "Australia", 2: "Poland", ... }
    const countryMap = {};
    if (countryResponse.data && countryResponse.data.data) {
        countryResponse.data.data.forEach(c => {
            countryMap[c.id] = c.name;
        });
    }

    // 2. Fetch Venues
    console.log("Fetching venues...");
    const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/venues', {
      params: { 
        api_token: process.env.SPORTMONKS_API_KEY 
      }
    });

    const venues = response.data.data;

    if (!venues || venues.length === 0) {
      console.log('⚠️ No venues found in the API.');
      return;
    }

    // 3. Map Data and Attach Country Name
    const formattedData = venues.map(v => ({
      id: v.id,
      name: v.name,
      city: v.city,
      image: v.image_path, // Mapping 'image_path' to your DB column 'image'
      capacity: v.capacity,
      country: countryMap[v.country_id] || null // <--- Lookup the name here
    }));

    // 4. Save to Database
    const { error } = await supabase
      .from('venues')
      .upsert(formattedData, { onConflict: 'id' });

    if (error) throw error;

    console.log(`✅ Successfully synced ${formattedData.length} venues with country names.`);
    
  } catch (error) {
    console.error('❌ Venue Sync failed:', error.message);
    throw error;
  }
}