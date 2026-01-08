import 'dotenv/config';
import supabase from "./config/database.js";
import axios from 'axios';
import fetchAndSyncContinents from './functions/updatecontinents.js'

async function checkConnection() {
  try {
    const { data, error } = await supabase
      .from('livescores')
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

// async function fetchAndSyncScores() {
//   console.log(`--- Sync Started at ${new Date().toLocaleTimeString()} ---`);
//   try {
//     const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/livescores', {
//     params: {
//         api_token: 'jQE9XDLrl5BhqLNJfRBVjH51yUnb15AvtpmaPqcgklNvhpEpbsWuwEx0UQ5y', 
//         include: 'localTeam,visitorTeam,runs,scoreboards'
//     }
// });
//     const livescores = response.data.data;
    
    
//     if (!livescores || livescores.length === 0) {
//       console.log('No live matches found at the moment.');
//       return;
//     }

//     const formattedData = livescores.map(f => ({
//       id: f.id,
//       league_id: f.league_id,
//       season_id: f.season_id,
//       stage_id: f.stage_id,
//       localteam_id: f.localteam_id,
//       visitorteam_id: f.visitorteam_id,
//       venue_id: f.venue_id,
//       starting_at: f.starting_at,
//       match_type: f.type,
//       status: f.status,
//       note: f.note,
//       live: f.live,
//       total_overs_played: f.total_overs_played,
//       elected: f.elected,
//       super_over: f.super_over,
//       follow_on: f.follow_on,
//       localteam_dl_score: f.localteam_dl_data?.score,
//       localteam_dl_overs: f.localteam_dl_data?.overs,
//       localteam_dl_wickets: f.localteam_dl_data?.wickets_out,
//       visitorteam_dl_score: f.visitorteam_dl_data?.score,
//       visitorteam_dl_overs: f.visitorteam_dl_data?.overs,
//       visitorteam_dl_wickets: f.visitorteam_dl_data?.wickets_out,
//       rpc_overs: f.rpc_overs,
//       rpc_target: f.rpc_target,
//       last_period_id: f.last_period,
//       updated_at: new Date()
//     }));

//     const { error } = await supabase
//       .from('livescores')
//       .upsert(formattedData, { onConflict: 'id' });

//     if (error) throw error;

//     console.log(`Updated ${formattedData.length} matches successfully.`);

//   } catch (error) {
    
//     console.error(' Sync failed:', error.response?.data?.error?.message || error.message);
//   }
// }


// async function fetchAndSyncScores() {
//   console.log(`--- Sync Started at ${new Date().toLocaleTimeString()} ---`);
//   try {
//     const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/livescores', {
//     params: {
//         api_token: 'jQE9XDLrl5BhqLNJfRBVjH51yUnb15AvtpmaPqcgklNvhpEpbsWuwEx0UQ5y', 
//         include: 'localTeam,visitorTeam,runs,scoreboards'
//     }
// });
//     const livescores = response.data.data;
    
    
//     if (!livescores || livescores.length === 0) {
//       console.log('No live matches found at the moment.');
//       return;
//     }

//     const formattedData = livescores.map(f => ({
//       id: f.id,
//       league_id: f.league_id,
//       season_id: f.season_id,
//       stage_id: f.stage_id,
//       localteam_id: f.localteam_id,
//       visitorteam_id: f.visitorteam_id,
//       venue_id: f.venue_id,
//       starting_at: f.starting_at,
//       match_type: f.type,
//       status: f.status,
//       note: f.note,
//       live: f.live,
//       total_overs_played: f.total_overs_played,
//       elected: f.elected,
//       super_over: f.super_over,
//       follow_on: f.follow_on,
//       localteam_dl_score: f.localteam_dl_data?.score,
//       localteam_dl_overs: f.localteam_dl_data?.overs,
//       localteam_dl_wickets: f.localteam_dl_data?.wickets_out,
//       visitorteam_dl_score: f.visitorteam_dl_data?.score,
//       visitorteam_dl_overs: f.visitorteam_dl_data?.overs,
//       visitorteam_dl_wickets: f.visitorteam_dl_data?.wickets_out,
//       rpc_overs: f.rpc_overs,
//       rpc_target: f.rpc_target,
//       last_period_id: f.last_period,
//       updated_at: new Date()
//     }));

//     const { error } = await supabase
//       .from('livescores')
//       .upsert(formattedData, { onConflict: 'id' });

//     if (error) throw error;

//     console.log(`Updated ${formattedData.length} matches successfully.`);

//   } catch (error) {
    
//     console.error(' Sync failed:', error.response?.data?.error?.message || error.message);
//   }
// }



checkConnection();
fetchAndSyncContinents()

// fetchAndSyncCountries();

// fetchAndSyncTeams();

// fetchAndSyncSeasons();
// fetchAndSyncLeagues();
// fetchAndSyncVenues();
// fetchAndSyncRankings();

// setInterval(fetchAndSyncVenues, 5 * 60 * 1000);
// fetchAndSyncScores();
// setInterval(fetchAndSyncScores, 5 * 60 * 1000);