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




// runLiveSync();

// setInterval(runLiveSync, 60000);
// async function runLiveSync() {
//     try {
//         const syncStartTime = new Date().toISOString();        
//         console.log(`\n--- Sync Cycle: ${new Date().toLocaleTimeString()} ---`);
        
        
//         await syncLiveMatches(syncStartTime);
        
        
//         await syncBattingStats();

//         await syncBowlingStats();
//     } catch (error) {
//         console.error("Critical Error in Sync Cycle:", error);
//     }
// }

// DailySync();
// setInterval(DailySync, 86400000);

// async function DailySync()
// {
  

//   await fetchAndSyncVenues();

//   await fetchAndSyncLeagues();

//   await fetchAndSyncSeasons();

//   await fetchAndSyncICCTeams();

//   await fetchAndSyncIPLTeams();

//   await fetchAndSyncICCPlayers();

//   await fetchAndSyncIPLPlayers();

//   await syncPreviousMatches();

//   await syncUpcomingMatches();

//   await syncMenRankings();

//   await console.log('Daily Sync Completed Successfully');
// }



syncMenRankings();