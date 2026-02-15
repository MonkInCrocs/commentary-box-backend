import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';

async function syncLiveMatches(syncStartTime) {
    console.log(`--- Live Match Sync Started at ${new Date().toLocaleTimeString()} ---`);
    
    try {
        // 1. Fetch Data
        const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/livescores', {
            params: { 
                api_token: process.env.SPORTMONKS_API_KEY,
                include: 'localTeam,visitorTeam,scoreboards' 
            }
        });

        const liveData = response.data.data || [];
        const league17Matches = liveData.filter(match => match.league_id === 17);

        // --- STEP A: UPSERT ACTIVE MATCHES ---
        if (league17Matches.length > 0) {
            const matchesToSync = league17Matches.map(match => {
                const activeScoreboard = match.scoreboards?.find(s => s.type === 'total' && s.total > 0) 
                                         || match.scoreboards?.find(s => s.type === 'total');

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
                    last_updated: syncStartTime, // Mark this match with the current sync time
                    team1_id: match.localteam_id,
                    team2_id: match.visitorteam_id,
                    runs: activeScoreboard?.total || 0,
                    wickets: activeScoreboard?.wickets || 0,
                    overs: activeScoreboard?.overs || 0,
                    live: match.live 
                };
            });

            const { error: upsertError } = await supabase
                .from('live_matches')
                .upsert(matchesToSync, { onConflict: 'match_id' }); 

            if (upsertError) console.error('❌ Upsert Error:', upsertError.message);
        }

        // --- STEP B: SWEEP (DELETE) FINISHED MATCHES ---
        // If a match in the DB has a 'last_updated' time OLDER than our current syncStartTime,
        // it means that match was not returned by the livescores API and is finished.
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