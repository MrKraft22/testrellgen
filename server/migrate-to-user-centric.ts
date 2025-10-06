/**
 * Migration script: Partner-centric → User-centric architecture
 * 
 * This script migrates data from the old partner-centric model to the new user-centric model:
 * 1. Copies financial data from partners table to users table
 * 2. Populates userId columns in all tables
 * 3. Updates couples table with userAId/userBId
 * 4. Migrates goal_items contributions to goal_contributions table
 */

import { db } from "./db";
import { 
  users, partners, couples, dailyTransactions, 
  recurringTransactions, budgetForecasts, savingsPlans, futurePurchases,
  wallets, calibrations, budgetLimits, categories, userCategoryStats,
  achievements, challenges, activityStreaks, purchaseNotifications,
  userSettings, goalItems, goalContributions
} from "@shared/schema";
import { eq, sql, isNull } from "drizzle-orm";

interface MigrationResult {
  success: boolean;
  usersUpdated: number;
  tablesUpdated: { [key: string]: number };
  goalContributionsCreated: number;
  errors: string[];
}

export async function migrateToUserCentric(): Promise<MigrationResult> {
  const result: MigrationResult = {
    success: false,
    usersUpdated: 0,
    tablesUpdated: {},
    goalContributionsCreated: 0,
    errors: [],
  };

  try {
    console.log("\n🚀 Starting migration: Partner-centric → User-centric architecture\n");

    // ========== STEP 1: Copy financial data from partners to users ==========
    console.log("📊 STEP 1: Copying financial data from partners to users...");
    const allPartners = await db.select().from(partners);
    
    for (const partner of allPartners) {
      try {
        await db.update(users)
          .set({
            name: partner.name,
            activeIncome: partner.activeIncome,
            passiveIncome: partner.passiveIncome,
            investmentReturns: partner.investmentReturns,
            basicExpenses: partner.basicExpenses,
            personalExpenses: partner.personalExpenses,
            investments: partner.investments,
          })
          .where(eq(users.id, partner.userId));
        
        result.usersUpdated++;
        console.log(`  ✅ Updated user ${partner.userId} with data from partner ${partner.id} (${partner.name})`);
      } catch (err: any) {
        result.errors.push(`Failed to update user ${partner.userId}: ${err.message}`);
        console.error(`  ❌ Error updating user ${partner.userId}:`, err.message);
      }
    }

    // ========== STEP 2: Create partnerId → userId mapping ==========
    console.log("\n🗺️  STEP 2: Creating partnerId → userId mapping...");
    const partnerToUserMap = new Map<number, number>();
    for (const partner of allPartners) {
      partnerToUserMap.set(partner.id, partner.userId);
    }
    console.log(`  ✅ Mapped ${partnerToUserMap.size} partners to users`);

    // ========== STEP 3: Update all tables with userId ==========
    console.log("\n🔄 STEP 3: Updating userId in all tables...");

    // Helper function to update userId for a table
    const updateTableUserId = async (
      tableName: string,
      table: any,
      idColumnName: string,    // camelCase: "id"
      partnerIdKey: string,     // camelCase: "partnerId"
      userIdKey: string         // camelCase: "userId"
    ) => {
      let updated = 0;
      try {
        const records = await db.select().from(table);
        
        for (const record of records) {
          const rec = record as any;
          // Skip if already has userId
          if (rec[userIdKey]) continue;
          
          const partnerId = rec[partnerIdKey];
          if (partnerId && partnerToUserMap.has(partnerId)) {
            const userId = partnerToUserMap.get(partnerId)!;
            await db.update(table)
              .set({ [userIdKey]: userId })
              .where(sql`${table[idColumnName]} = ${rec[idColumnName]}`);
            updated++;
          }
        }
        
        result.tablesUpdated[tableName] = updated;
        console.log(`  ✅ ${tableName}: Updated ${updated} records`);
      } catch (err: any) {
        result.errors.push(`Failed to update ${tableName}: ${err.message}`);
        console.error(`  ❌ Error updating ${tableName}:`, err.message);
      }
    };

    // Update daily_transactions
    await updateTableUserId("daily_transactions", dailyTransactions, "id", "partnerId", "userId");

    // Update recurring_transactions
    await updateTableUserId("recurring_transactions", recurringTransactions, "id", "partnerId", "userId");

    // Update budget_forecasts
    await updateTableUserId("budget_forecasts", budgetForecasts, "id", "partnerId", "userId");

    // Update savings_plans
    await updateTableUserId("savings_plans", savingsPlans, "id", "partnerId", "userId");

    // Update future_purchases
    await updateTableUserId("future_purchases", futurePurchases, "id", "partnerId", "userId");

    // Update wallets
    await updateTableUserId("wallets", wallets, "id", "partnerId", "userId");

    // Update calibrations
    await updateTableUserId("calibrations", calibrations, "id", "partnerId", "userId");

    // Update budget_limits
    await updateTableUserId("budget_limits", budgetLimits, "id", "partnerId", "userId");

    // Update categories
    await updateTableUserId("categories", categories, "id", "partnerId", "userId");

    // Update user_category_stats
    await updateTableUserId("user_category_stats", userCategoryStats, "id", "partnerId", "userId");

    // Update achievements
    await updateTableUserId("achievements", achievements, "id", "partnerId", "userId");

    // Update challenges
    await updateTableUserId("challenges", challenges, "id", "partnerId", "userId");

    // Update activity_streaks
    await updateTableUserId("activity_streaks", activityStreaks, "id", "partnerId", "userId");

    // Update purchase_notifications
    await updateTableUserId("purchase_notifications", purchaseNotifications, "id", "partnerId", "userId");

    // Update user_settings
    await updateTableUserId("user_settings", userSettings, "id", "partnerId", "userId");

    // ========== STEP 4: Update couples table ==========
    console.log("\n💑 STEP 4: Updating couples with userAId/userBId...");
    const allCouples = await db.select().from(couples);
    let couplesUpdated = 0;

    for (const couple of allCouples) {
      try {
        if (couple.partnerAId && couple.partnerBId) {
          const userAId = partnerToUserMap.get(couple.partnerAId);
          const userBId = partnerToUserMap.get(couple.partnerBId);

          if (userAId && userBId) {
            await db.update(couples)
              .set({
                userAId,
                userBId,
              })
              .where(eq(couples.id, couple.id));
            couplesUpdated++;
            console.log(`  ✅ Updated couple ${couple.id}: userA=${userAId}, userB=${userBId}`);
          } else {
            result.errors.push(`Couple ${couple.id}: Could not find user IDs for partners ${couple.partnerAId}/${couple.partnerBId}`);
          }
        }
      } catch (err: any) {
        result.errors.push(`Failed to update couple ${couple.id}: ${err.message}`);
        console.error(`  ❌ Error updating couple ${couple.id}:`, err.message);
      }
    }
    result.tablesUpdated["couples"] = couplesUpdated;

    // ========== STEP 5: Migrate goal_items contributions to goal_contributions ==========
    console.log("\n🎯 STEP 5: Migrating goal item contributions...");
    
    // Get all goal items with their goal information via SQL
    const itemsWithGoals = await db.execute(sql`
      SELECT 
        gi.id as item_id,
        gi.partner_a_contribution,
        gi.partner_b_contribution,
        g.couple_id,
        c.user_a_id,
        c.user_b_id
      FROM goal_items gi
      INNER JOIN goals g ON gi.goal_id = g.id
      LEFT JOIN couples c ON g.couple_id = c.id
      WHERE gi.partner_a_contribution IS NOT NULL 
         OR gi.partner_b_contribution IS NOT NULL
    `);

    for (const row of itemsWithGoals.rows) {
      const itemId = row.item_id as number;
      const partnerAContrib = row.partner_a_contribution as string | null;
      const partnerBContrib = row.partner_b_contribution as string | null;
      const userAId = row.user_a_id as number | null;
      const userBId = row.user_b_id as number | null;

      try {
        if (!userAId || !userBId) {
          console.log(`  ⚠️  Goal item ${itemId} has no associated couple users, skipping...`);
          continue;
        }

        // Create goal_contributions for partnerA if contribution > 0
        if (partnerAContrib && parseFloat(partnerAContrib) > 0) {
          await db.insert(goalContributions).values({
            goalItemId: itemId,
            userId: userAId,
            amount: partnerAContrib,
          });
          result.goalContributionsCreated++;
        }

        // Create goal_contributions for partnerB if contribution > 0
        if (partnerBContrib && parseFloat(partnerBContrib) > 0) {
          await db.insert(goalContributions).values({
            goalItemId: itemId,
            userId: userBId,
            amount: partnerBContrib,
          });
          result.goalContributionsCreated++;
        }

        console.log(`  ✅ Created contributions for goal item ${itemId}`);
      } catch (err: any) {
        result.errors.push(`Failed to migrate goal item ${itemId}: ${err.message}`);
        console.error(`  ❌ Error migrating goal item ${itemId}:`, err.message);
      }
    }

    // ========== MIGRATION COMPLETE ==========
    result.success = result.errors.length === 0;
    
    console.log("\n" + "=".repeat(70));
    console.log("📊 MIGRATION SUMMARY");
    console.log("=".repeat(70));
    console.log(`✅ Users updated: ${result.usersUpdated}`);
    console.log(`✅ Goal contributions created: ${result.goalContributionsCreated}`);
    console.log("\n📋 Tables updated:");
    for (const [table, count] of Object.entries(result.tablesUpdated)) {
      console.log(`   ${table}: ${count} records`);
    }
    
    if (result.errors.length > 0) {
      console.log(`\n⚠️  Errors encountered: ${result.errors.length}`);
      result.errors.forEach((err, i) => console.log(`   ${i + 1}. ${err}`));
    } else {
      console.log("\n✨ Migration completed successfully with no errors!");
    }
    console.log("=".repeat(70) + "\n");

    return result;
  } catch (err: any) {
    result.success = false;
    result.errors.push(`Fatal migration error: ${err.message}`);
    console.error("\n❌ FATAL ERROR during migration:", err);
    throw err;
  }
}

// Run migration if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  migrateToUserCentric()
    .then((result) => {
      process.exit(result.success ? 0 : 1);
    })
    .catch((err) => {
      console.error("Migration failed:", err);
      process.exit(1);
    });
}
