import 'dotenv/config';
import supabase from "./config/database.js";
import axios from 'axios';
import fetchAndSyncContinents from './functions/updatecontinents.js'
import { fetchAndSyncStages } from './functions/update_stages.js';
import { fetchAndSyncVenues } from './functions/update_venues.js';
import fetchAndSyncPlayers from './functions/update_players.js';
import fetchAndSyncSeasons from './functions/update_seasons.js';
import fetchAndSyncOfficials from './functions/update_officials.js';
import fetchAndSyncPositions from './functions/update_positions.js';
import fetchAndSyncTRankings from './functions/update_team-rankings_ODI.js';
import fetchAndSyncTeams from './functions/update_teams.js';
import fetchAndSyncCountries from './functions/updatecountries.js';
import fetchAndSyncTRankings_test from './functions/update_team-rankings_TEST.js';
import fetchAndSyncTRankings_t20i from './functions/update_team-rankings_T20I.js';
import fetchAndSyncteamr from './functions/update_team-rankings.js';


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

export async function fetchAndSyncFixtures() {
  console.log(`--- Fixture Sync Started at ${new Date().toLocaleTimeString()} ---`);
  try {
    // 1. Updated Endpoint to /fixtures
    const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/fixtures', {
      params: {
        api_token: 'jQE9XDLrl5BhqLNJfRBVjH51yUnb15AvtpmaPqcgklNvhpEpbsWuwEx0UQ5y',
      }
    });

    const fixtures = response.data.data;

    if (!fixtures || fixtures.length === 0) {
      console.log('No fixtures found at the moment.');
      return;
    }

    // 2. Map fields based on the Fixture resource structure
    const formattedData = fixtures.map(f => ({
      id: f.id,
      league_id: f.league_id,
      season_id: f.season_id,
      stage_id: f.stage_id,
      round: f.round,
      localteam_id: f.localteam_id,
      visitorteam_id: f.visitorteam_id,
      starting_at: f.starting_at,
      match_type: f.type, // Maps 'type' from API to match_type
      live: f.live,
      status: f.status,
      last_period: f.last_period,
      note: f.note,
      venue_id: f.venue_id,
      toss_won_team_id: f.toss_won_team_id,
      winner_team_id: f.winner_team_id,
      draw_noresult: f.draw_noresult,
      first_umpire_id: f.first_umpire_id,
      second_umpire_id: f.second_umpire_id,
      tv_umpire_id: f.tv_umpire_id,
      referee_id: f.referee_id,
      man_of_match_id: f.man_of_match_id,
      man_of_series_id: f.man_of_series_id,
      total_overs_played: f.total_overs_played,
      elected: f.elected,
      super_over: f.super_over,
      follow_on: f.follow_on,
      // // Nested DL data mapping
      // localteam_dl_score: f.localteam_dl_data?.score,
      // localteam_dl_overs: f.localteam_dl_data?.overs,
      // localteam_dl_wickets: f.localteam_dl_data?.wickets_out,
      // visitorteam_dl_score: f.visitorteam_dl_data?.score,
      // visitorteam_dl_overs: f.visitorteam_dl_data?.overs,
      // visitorteam_dl_wickets: f.visitorteam_dl_data?.wickets_out,
      // rpc_overs: f.rpc_overs,
      // rpc_target: f.rpc_target,
      updated_at: new Date()
    }));

    // Object.entries(formattedData).forEach(([key, value]) => {
    //     if (typeof value === 'number' && !Number.isInteger(value)) {
    //         console.log(`🔍 DEBUG: Found decimal "${value}" in field "${key}" for fixture ID ${f.id}`);
    //     }
    // });

    // return formattedData;
    // 3. Upsert to your 'fixtures' table
    const { error } = await supabase
      .from('fixtures')
      .upsert(formattedData, { onConflict: 'id' });

    if (error) throw error;

    console.log(`Successfully synced ${formattedData.length} fixtures.`);

  } catch (error) {
    console.error('Fixture Sync failed:', error.response?.data?.error?.message || error.message);
  }
}



async function fetchAndSyncScores() {
  console.log(`--- Sync Started at ${new Date().toLocaleTimeString()} ---`);
  try {
    const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/livescores', {
    params: {
        api_token: 'jQE9XDLrl5BhqLNJfRBVjH51yUnb15AvtpmaPqcgklNvhpEpbsWuwEx0UQ5y', 
        // include: 'localTeam,visitorTeam,runs,scoreboards'
    }
});
    const livescores = response.data.data;
    
    
    if (!livescores || livescores.length === 0) {
      console.log('No live matches found at the moment.');
      return;
    }

    const formattedData = livescores.map(f => ({
      id: f.id,
      league_id: f.league_id,
      season_id: f.season_id,
      stage_id: f.stage_id,
      localteam_id: f.localteam_id,
      visitorteam_id: f.visitorteam_id,
      venue_id: f.venue_id,
      starting_at: f.starting_at,
      match_type: f.type,
      status: f.status,
      note: f.note,
      live: f.live,
      total_overs_played: f.total_overs_played,
      elected: f.elected,
      super_over: f.super_over,
      follow_on: f.follow_on,
      localteam_dl_score: f.localteam_dl_data?.score,
      localteam_dl_overs: f.localteam_dl_data?.overs,
      localteam_dl_wickets: f.localteam_dl_data?.wickets_out,
      visitorteam_dl_score: f.visitorteam_dl_data?.score,
      visitorteam_dl_overs: f.visitorteam_dl_data?.overs,
      visitorteam_dl_wickets: f.visitorteam_dl_data?.wickets_out,
      rpc_overs: f.rpc_overs,
      rpc_target: f.rpc_target,
      last_period_id: f.last_period,
      updated_at: new Date()
    }));
    

    const { error } = await supabase
      .from('livescores')
      .upsert(formattedData, { onConflict: 'id' });

    if (error) throw error;

    console.log(`Updated ${formattedData.length} matches successfully.`);

  } catch (error) {
    
    console.error(' Sync failed:', error.response?.data?.error?.message || error.message);
  }
}



checkConnection();
fetchAndSyncPlayers();

