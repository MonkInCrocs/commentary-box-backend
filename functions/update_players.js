import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';

async function fetchAndSyncIPLPlayers() {
  console.log(`--- IPL Player Sync Started at ${new Date().toLocaleTimeString()} ---`);
  try {
    const leagueRes = await axios.get('https://cricket.sportmonks.com/api/v2.0/leagues/1', {
      params: { api_token: process.env.SPORTMONKS_API_KEY }
    });
    const iplSeasonID = leagueRes.data.data.season_id;

    const teamsRes = await axios.get('https://cricket.sportmonks.com/api/v2.0/teams', {
      params: {
        api_token: process.env.SPORTMONKS_API_KEY,
        include: 'squad'
      }
    });

    const allTeams = Array.isArray(teamsRes.data.data) ? teamsRes.data.data : [teamsRes.data.data];
    const playerBatches = [];

    for (const team of allTeams) {
      const squad = team.squad?.filter(m => m.squad?.season_id === iplSeasonID) || [];
      
      for (const member of squad) {
        console.log(`🔍 Syncing stats for: ${member.fullname}`);
        
        try {
          const playerDetail = await axios.get(`https://cricket.sportmonks.com/api/v2.0/players/${member.id}`, {
            params: {
              api_token: process.env.SPORTMONKS_API_KEY,
              include: 'career'
            }
          });

          const p = playerDetail.data.data;
          const career = p.career || [];

          // Helper to find the most recent season entry for a format
          const getRecentStats = (format) => {
            return career
              .filter(c => c.type === format)
              .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))[0];
          };

          const t20 = getRecentStats('T20');
          const t20i = getRecentStats('T20I');
          const odi = getRecentStats('ODI');

          playerBatches.push({
            id: p.id,
            name: p.fullname,
            photo: p.image_path,
            batting_style: p.battingstyle,
            bowling_style: p.bowlingstyle,
            ipl_team_id: team.id,
            created_at: new Date().toISOString(),

            // T20 Stats (League/Domestic)
            t20_matches_played: t20?.batting?.matches || 0,
            t20_runs: t20?.batting?.runs_scored || 0,
            t20_wickets: t20?.bowling?.wickets || 0,
            t20_average: t20?.batting?.average || 0,
            t20_strike_rate: t20?.batting?.strike_rate || 0,
            t20_fifties: t20?.batting?.fifties || 0,
            t20_hundreds: t20?.batting?.hundreds || 0,

            // T20I Stats (International)
            t20i_matches_played: t20i?.batting?.matches || 0,
            t20i_runs: t20i?.batting?.runs_scored || 0,
            t20i_wickets: t20i?.bowling?.wickets || 0,
            t20i_average: t20i?.batting?.average || 0,
            t20i_strike_rate: t20i?.batting?.strike_rate || 0,
            t20i_fifties: t20i?.batting?.fifties || 0,
            t20i_hundreds: t20i?.batting?.hundreds || 0,

            // ODI Stats
            odi_matches_played: odi?.batting?.matches || 0,
            odi_runs: odi?.batting?.runs_scored || 0,
            odi_wickets: odi?.bowling?.wickets || 0,
            odi_average: odi?.batting?.average || 0,
            odi_strike_rate: odi?.batting?.strike_rate || 0,
            odi_fifties: odi?.batting?.fifties || 0,
            odi_hundreds: odi?.batting?.hundreds || 0
          });
        } catch (err) {
          console.error(`⚠️ Error with player ${member.id}:`, err.message);
        }
      }
    }

    if (playerBatches.length > 0) {
      const { error } = await supabase.from('players').upsert(playerBatches);
      if (error) throw error;
      console.log(`✅ Success! Updated ${playerBatches.length} players with T20, T20I, and ODI stats.`);
    }

  } catch (error) {
    console.error('❌ Sync failed:', error.message);
  }
}

export default fetchAndSyncIPLPlayers;