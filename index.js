import 'dotenv/config';
import supabase from "./config/database.js";
import axios from 'axios';
import syncLiveMatches from './functions/update_live.js';
import syncBattingStats from './functions/update_batting.js';
import syncBowlingStats from './functions/update_bowling.js';



const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function checkConnection() {
  try {
    const { error } = await supabase
      .from('live_matches')
      .select('*')
      .limit(1);

    if (error) {
      console.error('Connection Error:', error.message);
      return false;
    }
    console.log('✅ Supabase Connected Successfully!');
    return true;
  } catch (err) {
    console.error('❌ Unexpected Connection Error:', err.message);
    return false;
  }
}

async function start() {
  console.log('🚀 Starting Long-Running Sync Service...');
  const connected = await checkConnection();
  if (!connected) {
    console.error('🛑 Failed to connect to Supabase. Exiting...');
    process.exit(1);
  }

  while (true) {
    try {
      await runSync();
      console.log(`😴 Waiting 60 seconds for next cycle...`);
      await sleep(60000); // 1 minute interval
    } catch (error) {
      console.error("🔥 Global Error in Sync Loop:", error.message);

      // Backoff on rate limit or other serious errors
      if (error.message?.includes('429') || error.response?.status === 429) {
        console.warn('⚠️ Rate limit detected. Backing off for 5 minutes...');
        await sleep(300000);
      } else {
        await sleep(10000); // Small delay on other errors to avoid tight loops
      }
    }
  }
}

async function runSync() {
  try {
    const syncStartTime = new Date().toISOString();
    console.log(`\n--- 🔄 Sync Cycle Started: ${new Date().toLocaleTimeString()} ---`);

    await syncLiveMatches(syncStartTime);
    await syncBattingStats();
    await syncBowlingStats();

    console.log(`✅ Sync Cycle Completed Successfully.`);
  } catch (error) {
    console.error("❌ Critical Error in runSync:", error.message);
    throw error; // Re-throw to be handled by the main loop backoff
  }
}

start();

// syncUpcomingMatches();

// setInterval(syncUpcomingMatches, 900000);

