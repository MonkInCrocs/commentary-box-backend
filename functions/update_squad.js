import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';

async function syncSquadsFor2026() {
    console.log("--- 🏏 Starting Squad Sync for All 2026 Seasons ---");

    try {
        // STEP 1: Get ALL Season IDs for 2026
        const { data: seasons, error: sError } = await supabase
            .from('seasons')
            .select('id, name')
            .or('name.ilike.%2026%,code.ilike.%2026%'); // Checks both name and code

        if (sError || !seasons || seasons.length === 0) {
            return console.error("❌ No seasons found for 2026 in your DB.");
        }

        const seasonIds = seasons.map(s => s.id);
        console.log(`✅ Found ${seasonIds.length} matching seasons for 2026:`);
        
        // --- ADDED THIS TO SHOW THE SEASONS ---
        seasons.forEach(season => {
            console.log(`   🔹 ID: ${season.id} | Name: ${season.name}`);
        });
        // --------------------------------------

        // STEP 2: Get all teams
        const { data: teams, error: tError } = await supabase
            .from('teams')
            .select('id, name');

        if (tError) throw tError;

        // STEP 3: Iterate through teams
        for (const team of teams) {
            console.log(`📡 Fetching squad for: ${team.name}...`);

            try {
                const response = await axios.get(`https://cricket.sportmonks.com/api/v2.0/teams/${team.id}`, {
                    params: {
                        api_token: process.env.SPORTMONKS_API_KEY,
                        include: 'squad'
                    }
                });

                const squadData = response.data.data.squad;
                if (!squadData) continue;

                // STEP 4: Filter players that belong to ANY of our 2026 season IDs
                const playersToUpsert = squadData
                    .filter(item => seasonIds.includes(item.squad.season_id))
                    .map(p => ({
                        id: p.id,
                        name: p.fullname,
                        role: p.position?.name || 'Unknown',
                        batting_style: p.battingstyle,
                        bowling_style: p.bowlingstyle,
                        photo: p.image_path,
                        national_team_id: p.country_id,
                        ipl_team_id: team.id 
                    }));

                if (playersToUpsert.length > 0) {
                    const { error: pError } = await supabase
                        .from('players')
                        .upsert(playersToUpsert, { onConflict: 'id' });

                    if (pError) console.error(`   ⚠️ DB Error for ${team.name}:`, pError.message);
                    else console.log(`   ✅ Synced ${playersToUpsert.length} players for ${team.name}.`);
                }
            } catch (err) {
                console.error(`   ❌ API Error for Team ${team.id}:`, err.message);
            }
        }

        console.log("--- 🏁 Squad Sync Finished ---");

    } catch (error) {
        console.error("🔥 Critical Failure:", error.message);
    }
}

export default syncSquadsFor2026;
