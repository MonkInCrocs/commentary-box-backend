import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';

async function syncBattingStats() {
    console.log(`--- Batting Sync Cycle: ${new Date().toLocaleTimeString()} ---`);

    try {
        // 1. Fetch Live scores with nested batsman data
        const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/livescores', {
            params: {
                api_token: process.env.SPORTMONKS_API_KEY,
                include: 'batting.batsman' 
            }
        });

        const matches = response.data.data || [];
        if (matches.length === 0) return console.log("No live matches found.");

        for (const match of matches) {
            const battingData = match.batting;
            if (!battingData || battingData.length === 0) continue;

            // --- STEP A: UPSERT PLAYERS FIRST ---
            const playersToUpsert = new Map();
            battingData.forEach(b => {
                if (b.batsman) {
                    playersToUpsert.set(b.batsman.id, {
                        id: b.batsman.id,
                        name: b.batsman.fullname,
                        photo: b.batsman.image_path,
                        batting_style: b.batsman.battingstyle,
                        bowling_style: b.batsman.bowlingstyle,
                        national_team_id: b.team_id // Using current team_id as requested before
                    });
                }
            });

            if (playersToUpsert.size > 0) {
                const { error: pErr } = await supabase
                    .from('players')
                    .upsert(Array.from(playersToUpsert.values()), { onConflict: 'id' });
                if (pErr) console.error(`⚠️ Player Upsert Error (Match ${match.id}):`, pErr.message);
            }

            // --- STEP B: PREPARE STATS PAYLOAD ---
            const allBatsmen = battingData.map(player => ({
                id: player.id,
                match_id: player.fixture_id,
                team_id: player.team_id,
                player_id: player.player_id,
                status: player.active ? "Batting" : (player.wicket_id ? "Out" : "Did not bat"),
                runs: player.score || 0,
                balls: player.ball || 0,
                fours: player.four_x || 0,
                sixes: player.six_x || 0,
                strike_rate: player.rate || 0
            }));

            // --- STEP C: CLEAR AND RELOAD ---
            await supabase.from('live_batting').delete().eq('match_id', match.id);
            const { error: insertError } = await supabase.from('live_batting').insert(allBatsmen);

            if (insertError) console.error(`❌ Batting Insert Error (Match ${match.id}):`, insertError.message);
            else console.log(`✅ Refreshed Batting for Match ${match.id}`);
        }
    } catch (error) {
        console.error('🔥 Batting Sync failed:', error.message);
    }
}

export default syncBattingStats;