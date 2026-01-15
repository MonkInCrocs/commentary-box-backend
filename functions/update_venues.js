import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';



export async function fetchAndSyncVenues() {
  console.log(`--- Venue Sync Started at ${new Date().toLocaleTimeString()} ---`);
  try {
    const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/venues', {
      params: { 
        api_token: 'jQE9XDLrl5BhqLNJfRBVjH51yUnb15AvtpmaPqcgklNvhpEpbsWuwEx0UQ5y' 
      }
    });

    const venues = response.data.data;

    if (!venues || venues.length === 0) {
      console.log('⚠️ No venues found in the API.');
      return;
    }

    const formattedData = venues.map(v => ({
      id: v.id,
      country_id: v.country_id, // Added based on your response
      name: v.name,
      city: v.city,
      image_path: v.image_path,
      capacity: v.capacity,
      floodlight: v.floodlight, // Added based on your response
      updated_at: v.updated_at || new Date()
    }));

    const { error } = await supabase
      .from('venues')
      .upsert(formattedData, { onConflict: 'id' });

    if (error) throw error;

    console.log(`✅ Successfully synced ${formattedData.length} venues.`);
  } catch (error) {
    console.error('❌ Venue Sync failed:', error.message);
    throw error; // Essential to stop the sequence if this fails
  }
}