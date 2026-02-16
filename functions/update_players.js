import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';

async function fetchAndSyncIPLPlayers() {
  console.log(`--- IPL Player Sync Started at ${new Date().toLocaleTimeString()} ---`);
  try {
    // 1. Get Season ID for IPL (League 1)
    const leagueRes = await axios.get('https://cricket.sportmonks.com/api/v2.0/leagues/1', {
      params: { api_token: process.env.SPORTMONKS_API_KEY }
    });
    const iplSeasonID = leagueRes.data.data.season_id;
    console.log(`Targeting Season: ${iplSeasonID}`);

    // 2. Fetch Teams with Squad only (to avoid 400 error)
    const teamsRes = await axios.get('https://cricket.sportmonks.com/api/v2.0/teams', {
      params: {
        api_token: process.env.SPORTMONKS_API_KEY,
        include: 'squad'
      }
    });

    const allTeams = Array.isArray(teamsRes.data.data) ? teamsRes.data.data : [teamsRes.data.data];
    const playerBatches = [];

    // 3. Filter for players in the current IPL season
    for (const team of allTeams) {
      const squad = team.squad?.filter(m => m.squad?.season_id === iplSeasonID) || [];
      
      for (const member of squad) {
        console.log(`🔍 Fetching detailed stats for: ${member.fullname}`);
        
        try {
          // Fetch career stats individually to prevent 400 errors
          const playerDetail = await axios.get(`https://cricket.sportmonks.com/api/v2.0/players/${member.id}`, {
            params: {
              api_token: process.env.SPORTMONKS_API_KEY,
              include: 'career'
            }
          });

          const p = playerDetail.data.data;
          const t20Stats = p.career?.find(c => c.type === 'T20') || p.career?.[0];

          playerBatches.push({
            id: p.id,
            name: p.fullname, // Matching your DB column 'nama'
            photo: p.image_path,
            batting_style: p.battingstyle,
            bowling_style: p.bowlingstyle,
            ipl_team_id: team.id,
            matches_played: t20Stats?.batting?.matches || 0,
            wickets: t20Stats?.bowling?.wickets || 0,
            average: t20Stats?.batting?.average || 0,
            strike_rate: t20Stats?.batting?.strike_rate || 0,
            created_at: new Date().toISOString()
          });
        } catch (err) {
          console.error(`⚠️ Could not fetch stats for player ${member.id}:`, err.message);
        }
      }
    }

    // 4. Upsert to Supabase
    if (playerBatches.length > 0) {
      const { error } = await supabase
        .from('players')
        .upsert(playerBatches, { onConflict: 'id' });

      if (error) throw error;
      console.log(`✅ Successfully synced ${playerBatches.length} players with stats!`);
    }

  } catch (error) {
    console.error('❌ Sync failed:', error.message);
  }
}

export default fetchAndSyncIPLPlayers;