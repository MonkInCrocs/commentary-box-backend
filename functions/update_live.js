import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';

async function syncLiveMatches(syncStartTime) {
    console.log(`--- Live Match Sync Started at ${new Date().toLocaleTimeString()} ---`);
    
    try {
        // 1. Fetch Data with the updated include parameters
        const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/livescores', {
            params: { 
                api_token: process.env.SPORTMONKS_API_KEY,
                // NEW: Added 'runs' to the include string
                include: 'localTeam,visitorTeam,scoreboards,runs' 
            }
        });

        const liveData = response.data.data || [];
        const league17Matches = liveData.filter(match => match.league_id === 17);

        // --- STEP A: UPSERT ACTIVE MATCHES ---
        if (league17Matches.length > 0) {
            const matchesToSync = league17Matches.map(match => {
                // Fetch specific innings from the 'runs' array
                const inning1 = match.runs?.find(r => r.inning === 1);
                const inning2 = match.runs?.find(r => r.inning === 2);

                let tossString = "Pending";
                if (match.toss_won_team_id) {
                    const winnerName = match.toss_won_team_id === match.localteam_id 
                        ? match.localteam?.name 
                        : match.visitorteam?.name;
                    tossString = `${winnerName} won toss and elected to ${match.elected}`;
                }

                return {
                    match_id: match.id,
                    match_type: match.type,
                    start_time: match.starting_at,
                    venue: match.venue_id,
                    toss: tossString,
                    status: match.status,
                    last_updated: syncStartTime,
                    team1_id: match.localteam_id,
                    team2_id: match.visitorteam_id,
                    
                    // --- NEW INNINGS LOGIC ---
                    // Team 1 (Inning 1)
                    team1_runs: inning1?.score || 0,
                    team1_wickets: inning1?.wickets || 0,
                    team1_overs: inning1?.overs || 0,
                    
                    // Team 2 (Inning 2)
                    team2_runs: inning2?.score || 0,
                    team2_wickets: inning2?.wickets || 0,
                    team2_overs: inning2?.overs || 0,
                    
                    live: match.live 
                };
            });

            const { error: upsertError } = await supabase
                .from('live_matches')
                .upsert(matchesToSync, { onConflict: 'match_id' }); 

            if (upsertError) console.error('❌ Upsert Error:', upsertError.message);
            else console.log(`📡 Updated ${matchesToSync.length} matches with dual-inning stats.`);
        }

        // --- STEP B: SWEEP (DELETE) FINISHED MATCHES ---
        const { error: deleteError } = await supabase
            .from('live_matches')
            .delete()
            .lt('last_updated', syncStartTime); 

        if (deleteError) {
            console.error('❌ Cleanup Error:', deleteError.message);
        } else {
            console.log(`✅ Sync Complete. Table cleared of finished matches.`);
        }

    } catch (error) {
        console.error('❌ Sync process failed:', error.message);
    }
}

export default syncLiveMatches;