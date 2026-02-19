import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';

/**
 * Syncs Men's Team Rankings for TEST, ODI, and T20I formats.
 * Strategy: Clear table and reload fresh data to avoid duplicates.
 */
async function syncMenRankings() {
    console.log(`\n--- 🏆 Men's Rankings Sync Started: ${new Date().toLocaleTimeString()} ---`);

    try {
        // 1. Fetch Fresh Rankings from SportMonks
        const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/team-rankings', {
            params: { api_token: process.env.SPORTMONKS_API_KEY }
        });

        const rankingsData = response.data.data || [];
        const targetFormats = ['TEST', 'ODI', 'T20I'];

        // --- STEP A: THE CLEAR STEP ---
        // We delete everything from the table first so we have a fresh slate.
        console.log("🧹 Clearing existing rankings table...");
        const { error: deleteError } = await supabase
            .from('team_rankings')
            .delete()
            .neq('id', 0); // Deletes all rows safely

        if (deleteError) {
            throw new Error(`Failed to clear team_rankings: ${deleteError.message}`);
        }

        // 2. Process each requested format
        for (const formatType of targetFormats) {
            // Find the specific group for men and the current format
            const formatGroup = rankingsData.find(group => 
                group.type === formatType && group.gender === 'men'
            );

            if (!formatGroup || !formatGroup.team) {
                console.log(`ℹ️ No data found in API for format: ${formatType}`);
                continue;
            }

            // 3. Take the Top 10 teams
            const top10Teams = formatGroup.team.slice(0, 10);
            console.log(`📊 Processing Top 10 for ${formatType}...`);

            // --- STEP B: SAFETY SYNC TEAMS ---
            // Ensure the teams exist in the 'teams' table before inserting rankings
            const teamsToVerify = top10Teams.map(t => ({
                id: t.id,
                name: t.name,
                team_code: t.code,
                logo: t.image_path,
                national_team: t.national_team,
                league_id: null,
                country: null
            }));

            const { error: teamUpsertError } = await supabase
                .from('teams')
                .upsert(teamsToVerify, { onConflict: 'id' });

            if (teamUpsertError) {
                console.error(`⚠️ Teams table sync failed for ${formatType}:`, teamUpsertError.message);
                continue; // Skip this format to avoid Foreign Key crashes
            }

            // --- STEP C: MAP & INSERT RANKINGS ---
            const rankingsToInsert = top10Teams.map(t => ({
                team_id: t.id,
                format: formatType,
                position: t.ranking.position,
                matches: t.ranking.matches,
                points: t.ranking.points,
                rating: t.ranking.rating,
                updated_at: new Date().toISOString()
            }));

            const { error: insertError } = await supabase
                .from('team_rankings')
                .insert(rankingsToInsert);

            if (insertError) {
                console.error(`❌ Insert Error for ${formatType}:`, insertError.message);
            } else {
                console.log(`✅ Successfully reloaded ${rankingsToInsert.length} teams for ${formatType}.`);
            }
        }

        console.log(`--- ✨ Rankings Sync Completed Successfully ---\n`);

    } catch (error) {
        console.error('❌ Critical Sync process failed:', error.message);
    }
}

export default syncMenRankings;