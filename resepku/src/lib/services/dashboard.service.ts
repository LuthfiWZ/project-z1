import {
  getWeekStartDateString,
  todayDateString,
} from "@/lib/services/date.utils";
import {
  listMealPlans,
  listMealPlansByDate,
} from "@/lib/services/meal-plan.service";
import { listFavorites } from "@/lib/services/recipe.service";
import { getShoppingList } from "@/lib/services/shopping-list.service";
import type { DashboardSummary, User } from "@/types";

export function getDashboardSummary(user: User): DashboardSummary {
  const today = todayDateString();
  const weekStart = getWeekStartDateString(today);

  const todayMeals = listMealPlansByDate(user.id, today);
  const weekMeals = listMealPlans(user.id, weekStart);
  const favoriteRecipes = listFavorites(user.id).slice(0, 6);
  const shoppingItems = getShoppingList(user.id, weekStart);

  const purchased = shoppingItems.filter((item) => item.isPurchased).length;
  const plannedDays = new Set(weekMeals.map((m) => m.date)).size;
  const uniqueRecipes = new Set(weekMeals.map((m) => m.recipeId)).size;

  return {
    userName: user.name,
    todayMeals,
    favoriteRecipes,
    shoppingProgress: {
      purchased,
      total: shoppingItems.length,
    },
    weeklySummary: {
      plannedMeals: weekMeals.length,
      plannedDays,
      uniqueRecipes,
    },
  };
}
