import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';




async function fetchAndSyncPlayers() {
  console.log(`--- Sync Started at ${new Date().toLocaleTimeString()} ---`);
  try {
    const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/players', {
    params: {
        api_token: 'jQE9XDLrl5BhqLNJfRBVjH51yUnb15AvtpmaPqcgklNvhpEpbsWuwEx0UQ5y', 
        include: 'career'
    }
});
    const players = response.data.data;
    
    
    
    if (!players || players.length === 0) {
      console.log('No Players found at the moment.');
      return;
    }

    const formattedData = players.map(f => ({
    
      id: f.id,
      country_id: f.country_id,
      firstname: f.firstname,
      lastname: f.lastname,
      fullname: f.fullname,
      image_path: f.image_path,
      dateofbirth: f.dateofbirth,
      gender: f.gender,
      
      position_id: f.position?.id,
      bowlingstyle: f.bowlingstyle,
      battingstyle: f.battingstyle,
      updated_at: new Date()
  }));
const formattedCareers = players.flatMap(p => {
    // If the player has no career data, return an empty array
    if (!p.career || !Array.isArray(p.career)) return [];

    // Map each career entry into its own row
    return p.career.map(c => ({
        player_id: p.id,
        // season_id: c.season_id,
        type: c.type,
        
        // Reach into the nested objects correctly
        matches: c.batting?.matches || 0,
        runs_scored: c.batting?.runs_scored || 0,
        highest_inning_score: c.batting?.highest_inning_score || 0,
        strike_rate: c.batting?.strike_rate || 0,
        average: c.batting?.average || 0,
        hundreds: c.batting?.hundreds || 0,
        
        economy: c.bowling?.economy || 0,
        wickets: c.bowling?.wickets || 0,
        
        updated_at: new Date()
    }));
});

    const { error } = await supabase
      .from('players')
      .upsert(formattedData, { onConflict: 'id' });

    await supabase.from('player_careers').upsert(formattedCareers)


    if (error) throw error;

    console.log(`Updated ${formattedData.length} players successfully.`);

  } catch (error) {
    
    console.error(' Sync failed:', error.response?.data?.error?.message || error.message);
  }
}


export default fetchAndSyncPlayers;