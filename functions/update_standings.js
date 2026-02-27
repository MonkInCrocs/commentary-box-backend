import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';

async function syncLeagueStandings() {
    console.log(`--- 📊 League Standings Refresh Started at ${new Date().toLocaleTimeString()} ---`);

    // Target Leagues: 17 (ICC) and 1 (IPL)
    const leagueIds = [17, 1];

    try {
        for (const leagueId of leagueIds) { // Fixed: plural 'leagueIds'
            // 1. Get the current season for this league
            const leagueRes = await axios.get(`https://cricket.sportmonks.com/api/v2.0/leagues/${leagueId}`, {
                params: { api_token: process.env.SPORTMONKS_API_KEY }
            });

            const currentSeasonId = leagueRes.data.data.season_id;
            console.log(`📡 Processing League ${leagueId} (Season ${currentSeasonId})...`);

            // 2. Fetch the fresh standings data
            const standingsRes = await axios.get(`https://cricket.sportmonks.com/api/v2.0/standings/season/${currentSeasonId}`, {
                params: {
                    api_token: process.env.SPORTMONKS_API_KEY,
                    include: 'stage'
                }
            });

            const standingsData = standingsRes.data.data || [];

            if (standingsData.length === 0) {
                console.log(`ℹ️ No standings data found for Season ${currentSeasonId}`);
                continue;
            }

            // 3. REFRESH STRATEGY: Delete existing entries for this specific league and season
            // This ensures no duplicates without needing database constraints
            const { error: deleteError } = await supabase
                .from('league_standings')
                .delete()
                .eq('league_id', leagueId)
                .eq('season_id', currentSeasonId);

            if (deleteError) {
                console.error(`❌ Could not clear old standings for League ${leagueId}:`, deleteError.message);
                continue;
            }

            // 4. MAP DATA (Matches your image_20652a.png columns)
            const standingsToInsert = standingsData.map(s => ({
                league_id: s.league_id,
                season_id: s.season_id,
                stage_id: s.stage_id,
                team_id: s.team_id,
                position: s.position,
                played: s.played,
                won: s.won,
                lost: s.lost,
                draw: s.draw,
                noresult: s.noresult,
                points: s.points,
                netto_run_rate: s.netto_run_rate,
                recent_form: Array.isArray(s.recent_form)
                    ? s.recent_form
                    : (typeof s.recent_form === 'string' && s.recent_form.length > 0)
                        ? s.recent_form.split(',').map(r => r.trim())
                        : [],
                stage_name: s.stage?.name || 'Regular Season',
                updated_at: new Date().toISOString()
            }));

            // 5. INSERT FRESH DATA
            const { error: insertError } = await supabase
                .from('league_standings')
                .insert(standingsToInsert);

            if (insertError) {
                console.error(`❌ Insert Error for League ${leagueId}:`, insertError.message);
            } else {
                console.log(`✅ Success! Reloaded ${standingsToInsert.length} rows for League ${leagueId}.`);
            }
        }
    } catch (error) {
        console.error('❌ Standings refresh failed:', error.message);
    }
}

export default syncLeagueStandings;