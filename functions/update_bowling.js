import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';

async function syncBowlingStats() {
    console.log(`--- Bowling Sync Cycle: ${new Date().toLocaleTimeString()} ---`);

    try {
        // 1. Fetch Live scores with nested bowler data
        const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/livescores', {
            params: {
                api_token: process.env.SPORTMONKS_API_KEY,
                include: 'bowling.bowler' 
            }
        });

        const matches = response.data.data || [];
        if (matches.length === 0) return console.log("No live matches found.");

        for (const match of matches) {
            const bowlingData = match.bowling;
            if (!bowlingData || bowlingData.length === 0) continue;

            // --- STEP A: UPSERT PLAYERS FIRST ---
            const playersToUpsert = new Map();
            bowlingData.forEach(bow => {
                if (bow.bowler) {
                    playersToUpsert.set(bow.bowler.id, {
                        id: bow.bowler.id,
                        name: bow.bowler.fullname,
                        photo: bow.bowler.image_path,
                        batting_style: bow.bowler.battingstyle,
                        bowling_style: bow.bowler.bowlingstyle,
                        national_team_id: bow.team_id 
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
            const allBowlers = bowlingData.map(player => ({
                id: player.id,
                match_id: player.fixture_id,
                team_id: player.team_id,
                player_id: player.player_id,
                overs: player.overs || 0,
                maidens: player.medians || 0,
                runs: player.runs || 0,
                wickets: player.wickets || 0,
                nb: player.noball || 0,
                wd: player.wide || 0,
                eco: player.rate || 0
            }));

            // --- STEP C: CLEAR AND RELOAD ---
            await supabase.from('live_bowling').delete().eq('match_id', match.id);
            const { error: insertError } = await supabase.from('live_bowling').insert(allBowlers);

            if (insertError) console.error(`❌ Bowling Insert Error (Match ${match.id}):`, insertError.message);
            else console.log(`✅ Refreshed Bowling for Match ${match.id}`);
        }
    } catch (error) {
        console.error('🔥 Bowling Sync failed:', error.message);
    }
}

export default syncBowlingStats;