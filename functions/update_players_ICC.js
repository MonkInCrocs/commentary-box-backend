import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';

async function fetchAndSyncICCPlayers() {
    console.log(`--- 🏏 Player & Career Sync Started for Season 1770 at ${new Date().toLocaleTimeString()} ---`);
    
    const TARGET_SEASON_ID = 1770;

    try {
        const { data: teams, error: tError } = await supabase.from('teams').select('id, name');
        if (tError) throw tError;

        const uniquePlayerIds = new Map();

        for (const team of teams) {
            try {
                const response = await axios.get(`https://cricket.sportmonks.com/api/v2.0/teams/${team.id}`, {
                    params: { 
                        api_token: process.env.SPORTMONKS_API_KEY, 
                        include: 'squad' 
                    }
                });

                const squadData = response.data.data.squad;
                if (!squadData) continue;

                squadData.forEach(member => {
                    if (member.squad && member.squad.season_id === TARGET_SEASON_ID) {
                        uniquePlayerIds.set(member.id, team.id);
                    }
                });
            } catch (err) {
                if (err.response?.status !== 404) console.error(`⚠️ Team ${team.name} Error:`, err.message);
            }
        }

        console.log(`🎯 Syncing ${uniquePlayerIds.size} players...`);
        const finalPlayersToSync = [];

        for (const [playerId, teamId] of uniquePlayerIds) {
            try {
                const playerDetailRes = await axios.get(`https://cricket.sportmonks.com/api/v2.0/players/${playerId}`, {
                    params: { 
                        api_token: process.env.SPORTMONKS_API_KEY,
                        include: 'career' 
                    }
                });

                const p = playerDetailRes.data.data;
                const career = p.career || [];

                // Helper to find the most recent season snapshot for a format
                const getRecentStats = (format) => {
                    return career
                        .filter(c => c.type === format)
                        .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))[0];
                };

                const t20 = getRecentStats('T20');
                const t20i = getRecentStats('T20I');
                const odi = getRecentStats('ODI');

                finalPlayersToSync.push({
                    id: p.id,
                    name: p.fullname,
                    photo: p.image_path,
                    national_team_id: teamId, 
                    batting_style: p.battingstyle,
                    bowling_style: p.bowlingstyle,
                    created_at: new Date().toISOString(),

                    // T20 Stats
                    t20_matches_played: t20?.batting?.matches || 0,
                    t20_runs: t20?.batting?.runs_scored || 0,
                    t20_wickets: t20?.bowling?.wickets || 0,
                    t20_average: t20?.batting?.average || 0,
                    t20_strike_rate: t20?.batting?.strike_rate || 0,
                    t20_fifties: t20?.batting?.fifties || 0,
                    t20_hundreds: t20?.batting?.hundreds || 0,

                    // T20I Stats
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
                
                process.stdout.write('.');
            } catch (err) {
                console.error(`\n❌ Failed player ${playerId}:`, err.message);
            }
        }

        if (finalPlayersToSync.length > 0) {
            const { error } = await supabase.from('players').upsert(finalPlayersToSync);
            if (error) throw error;
            console.log(`\n\n✅ Sync complete! Profiles and all-format stats updated.`);
        }

    } catch (error) {
        console.error('\n🔥 Critical Sync failed:', error.message);
    }
}

export default fetchAndSyncICCPlayers;