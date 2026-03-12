import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';

async function syncUpcomingMatches() {
    // --- STEP 1: DYNAMIC RANGE CALCULATION ---
    const now = new Date();
    const oneWeekLater = new Date();
    oneWeekLater.setDate(now.getDate() + 30); 

    const formatDate = (date) => date.toISOString().split('T')[0];
    const START_DATE = formatDate(now);
    const END_DATE = formatDate(oneWeekLater);

    console.log(`--- 📅 Fresh Sync (League 17): ${START_DATE} to ${END_DATE} ---`);

    try {
        // --- STEP 2: CLEAR TABLE ---
        const { error: clearError } = await supabase
            .from('upcoming_matches')
            .delete()
            .neq('match_id', 0); 

        if (clearError) throw new Error(`Could not clear table: ${clearError.message}`);
        console.log("🗑️ Upcoming table cleared.");

        let currentPage = 1;
        let hasNextPage = true;
        let totalSynced = 0;

        while (hasNextPage) {
            console.log(`📡 Fetching Page ${currentPage}...`);
            
            const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/fixtures', {
                params: {
                    api_token: process.env.SPORTMONKS_API_KEY,
                    page: currentPage,
                    sort: 'starting_at',
                    'filter[starts_between]': `${START_DATE},${END_DATE}`,
                    'filter[status]': 'NS', // Strictly fetch 'Not Started'
                    'filter[league_id]': 1, // 🎯 TARGET LEAGUE 1 (IPL) ONLY
                    include: 'localteam,visitorteam'
                }
            });

            const fixtures = response.data.data || [];
            const meta = response.data.meta;

            if (fixtures.length === 0) break;

            // --- STEP 3: MAP & PREPARE ---
            // Note: We don't need to filter ALLOWED_TYPES here because League 17 
            // is a specific league, but we keep the mapping clean.
            const matchesToInsert = fixtures.map(match => ({
                match_id: match.id,
                match_type: match.type,
                start_time: match.starting_at,
                venue: match.venue_id || null,
                status: match.status,
                team1_id: match.localteam_id,
                team2_id: match.visitorteam_id,
                live: false 
            }));

            if (matchesToInsert.length > 0) {
                const { error: insertError } = await supabase
                    .from('upcoming_matches')
                    .insert(matchesToInsert);

                if (insertError) console.error(`❌ Insert Error:`, insertError.message);
                else totalSynced += matchesToInsert.length;
            }

            // Pagination Check
            const nextLink = meta.pagination?.links?.next;
            if (!nextLink) {
                hasNextPage = false;
            } else {
                currentPage++;
            }
        }

        console.log(`🏁 Sync Finished. ${totalSynced} upcoming matches found for League 17.`);

    } catch (err) {
        console.error("🔥 Sync Failure:", err.message);
    }
}

export default syncUpcomingMatches;