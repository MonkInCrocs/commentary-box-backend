import 'dotenv/config';
import supabase from "./config/database.js";
import axios from 'axios';
import syncLiveMatches from './functions/update_live.js';
import syncBattingStats from './functions/update_batting.js';
import syncBowlingStats from './functions/update_bowling.js';
import fetchAndSyncLeagues from './functions/updateleagues.js';
import fetchAndSyncSeasons from './functions/update_seasons.js';
import fetchAndSyncICCTeams from './functions/update_teams_ICC.js';
import fetchAndSyncIPLTeams from './functions/update_teams_IPL.js';
import fetchAndSyncICCPlayers from './functions/update_players_ICC.js';
import fetchAndSyncIPLPlayers from './functions/update_players.js';
import { fetchAndSyncVenues } from './functions/update_venues.js';
import syncPreviousMatches from './functions/update_previous_matches.js';
import syncUpcomingMatches from './functions/update_upcoming_matches.js';
import syncMenT20IRankings from './functions/update_team-rankings.js';

import syncLeagueStandings from './functions/update_standings.js';
import syncMenRankings from './functions/update_team-rankings.js';
process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error.message);
});

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function checkConnection(retries = 5) {
  for (let i = 0; i < retries; i++) {
    try {
      const { error } = await supabase
        .from('live_matches')
        .select('*')
        .limit(1);

      if (!error) {
        console.log('✅ Supabase Connected Successfully!');
        return true;
      }
      console.error(`⚠️ Connection Attempt ${i + 1} Failed:`, error.message);
    } catch (err) {
      console.error(`⚠️ Connection Attempt ${i + 1} Error:`, err.message);
    }
    if (i < retries - 1) {
      const delay = 5000 * (i + 1);
      console.log(`🔄 Retrying in ${delay / 1000} seconds...`);
      await sleep(delay);
    }
  }
  return false;
}

async function runSync() {
  try {
    const syncStartTime = new Date().toISOString();
    console.log(`\n--- 🔄 Sync Cycle Started: ${new Date().toLocaleTimeString()} ---`);

    // Execute active sync functions
    await syncLiveMatches(syncStartTime);
    await syncBattingStats();
    await syncBowlingStats();
    await syncUpcomingMatches();
    await syncPreviousMatches();
    await syncMenRankings();

    console.log(`✅ Sync Cycle Completed Successfully.`);
  } catch (error) {
    console.error("❌ Error in Sync Cycle:", error.message);
    throw error;
  }
}

async function start() {
  console.log('🚀 Starting Long-Running Sync Service...');

  // Initial connection check with retries
  const connected = await checkConnection();
  if (!connected) {
    console.error('🛑 Failed to connect to Supabase after multiple attempts. Exiting...');
    process.exit(1);
  }

  // Main sync loop
  while (true) {
    try {
      await runSync();
      console.log(`😴 Waiting 60 seconds for next cycle...`);
      await sleep(60000);
    } catch (error) {
      console.error("🔥 Global Error in Sync Loop:", error.message);

      // Backoff on rate limit or other serious errors
      if (error.message?.includes('429') || (error.response && error.response.status === 429)) {
        console.warn('⚠️ Rate limit detected. Backing off for 5 minutes...');
        await sleep(300000);
      } else {
        await sleep(10000);
      }
    }
  }
}

// Start the service
start();