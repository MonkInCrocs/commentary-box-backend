import 'dotenv/config';
import supabase from "./config/database.js";
import axios from 'axios';
import syncLiveMatches from './functions/update_live.js';
import syncBattingStats from './functions/update_batting.js';
import syncBowlingStats from './functions/update_bowling.js';



async function checkConnection() {
  try {
    const { data, error } = await supabase
      .from('live_matches')
      .select('*')
      .limit(1);

    if (error) {
      console.error('Connection Error:', error.message);
      return;
    }
    console.log(' Supabase Connected Successfully!');
  } catch (err) {
    console.error(' Unexpected Connection Error:', err.message);
  }
}



checkConnection();




runSync();
async function runSync() {
    try {
        const syncStartTime = new Date().toISOString();        
        console.log(`\n--- Sync Cycle: ${new Date().toLocaleTimeString()} ---`);
        
        
        await syncLiveMatches(syncStartTime);
        
        
        await syncBattingStats();

        await syncBowlingStats();
        
    } catch (error) {
        console.error("Critical Error in Sync Cycle:", error);
    }
}

// syncUpcomingMatches();

// setInterval(syncUpcomingMatches, 900000);

