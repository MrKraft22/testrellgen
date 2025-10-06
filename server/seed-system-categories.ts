import { db } from "./db";
import { categories } from "@shared/schema";
import { eq, and } from "drizzle-orm";

/**
 * Seed system categories that are available to all users
 * This runs on server startup to ensure critical system categories exist
 */
export async function seedSystemCategories() {
  const systemCategories = [
    {
      name: "Неучтённые расходы",
      description: "Автоматически созданные расходы при калибровке кошельков",
      icon: "❓",
      color: "#6B7280",
      type: "expense" as const,
    },
  ];

  for (const category of systemCategories) {
    const existing = await db
      .select()
      .from(categories)
      .where(
        and(
          eq(categories.name, category.name),
          eq(categories.isSystem, true)
        )
      );

    if (existing.length === 0) {
      await db.insert(categories).values({
        userId: null, // NEW: System categories have no user
        partnerId: null, // DEPRECATED: System categories have no partner
        coupleId: null,
        name: category.name,
        description: category.description,
        icon: category.icon,
        color: category.color,
        type: category.type,
        isSystem: true,
        isActive: true,
      });
      console.log(`✅ Created system category: ${category.name}`);
    } else {
      console.log(`✓ System category already exists: ${category.name}`);
    }
  }
}
