import {
  mockCategories,
  mockRecipes,
  mockShoppingItems,
  mockUser,
} from "@/lib/mock-data";

import type {
  AdminUser,
  AuthResponse,
  Category,
  DashboardSummary,
  MasterIngredient,
  MealPlanItem,
  MealType,
  ModerationStatus,
  Recipe,
  RecipeFilters,
  ShoppingItem,
  User,
  UserRole,
} from "@/types";

const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === "true";

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");

async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const isFormData =
    typeof FormData !== "undefined" && init.body instanceof FormData;

  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...init.headers,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const errorMessage =
      body?.error?.message ||
      body?.message ||
      `Permintaan gagal (${response.status})`;

    throw new Error(errorMessage);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const body = await response.json();
  if (body && typeof body === "object" && "data" in body) {
    return body.data as T;
  }

  return body as T;
}

function filterRecipes(filters: RecipeFilters = {}): Recipe[] {
  return mockRecipes.filter((recipe) => {
    const search = filters.search?.trim().toLowerCase();

    if (
      search &&
      !recipe.title.toLowerCase().includes(search) &&
      !recipe.description.toLowerCase().includes(search)
    ) {
      return false;
    }

    if (
      filters.category &&
      filters.category !== "Semua" &&
      recipe.category !== filters.category
    ) {
      return false;
    }

    if (
      filters.maxTime !== undefined &&
      recipe.cookingTime > filters.maxTime
    ) {
      return false;
    }

    if (filters.public === true && !recipe.isPublic) {
      return false;
    }

    return true;
  });
}

export const api = {
  async login(email: string, password: string): Promise<AuthResponse> {
    if (USE_MOCK) {
      if (!email.trim() || !password) {
        throw new Error("Email dan password wajib diisi.");
      }

      const role = email.toLowerCase().includes("admin")
        ? "admin"
        : "user";

      const user: User = {
        ...mockUser,
        id: role === "admin" ? "admin-001" : "user-001",
        name: role === "admin" ? "Admin Resepku" : "Ayu",
        email,
        role,
      };

      return { user };
    }

    return request<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  async register(input: {
    name: string;
    email: string;
    password: string;
  }): Promise<AuthResponse> {
    if (USE_MOCK) {
      if (!input.name.trim() || !input.email.trim() || !input.password) {
        throw new Error("Semua data wajib diisi.");
      }

      return {
        user: {
          id: `user-${Date.now()}`,
          name: input.name,
          email: input.email,
          role: "user",
        },
      };
    }

    return request<AuthResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  async logout(): Promise<void> {
    if (USE_MOCK) return;

    await request<void>("/api/auth/logout", { method: "POST" });
  },

  async me(): Promise<User> {
    if (USE_MOCK) return mockUser;

    const result = await request<{ user: User }>("/api/auth/me");
    return result.user;
  },

  async updateProfile(input: {
    name?: string;
    avatarUrl?: string;
    password?: string;
  }): Promise<User> {
    if (USE_MOCK) return { ...mockUser, ...input };

    const result = await request<{ user: User }>("/api/auth/me", {
      method: "PATCH",
      body: JSON.stringify(input),
    });
    return result.user;
  },

  async getRecipes(filters: RecipeFilters = {}): Promise<Recipe[]> {
    if (USE_MOCK) return filterRecipes(filters);

    const params = new URLSearchParams();

    if (filters.search) params.set("search", filters.search);
    if (filters.category) params.set("category", filters.category);
    if (filters.maxTime !== undefined) {
      params.set("maxTime", String(filters.maxTime));
    }
    if (filters.public !== undefined) {
      params.set("public", String(filters.public));
    }
    if (filters.mine !== undefined) {
      params.set("mine", String(filters.mine));
    }
    if (filters.ingredients && filters.ingredients.length > 0) {
      params.set("ingredients", filters.ingredients.join(","));
    }

    const query = params.toString();

    return request<Recipe[]>(`/api/recipes${query ? `?${query}` : ""}`);
  },

  async getRecipe(id: string): Promise<Recipe> {
    if (USE_MOCK) {
      const recipe = mockRecipes.find((item) => item.id === id);

      if (!recipe) throw new Error("Resep tidak ditemukan.");

      return recipe;
    }

    return request<Recipe>(`/api/recipes/${id}`);
  },

  async createRecipe(
    input: Omit<Recipe, "id" | "createdAt" | "authorId" | "authorName">,
  ): Promise<Recipe> {
    if (USE_MOCK) {
      const recipe: Recipe = {
        ...input,
        authorId: mockUser.id,
        authorName: mockUser.name,
        id: `recipe-${Date.now()}`,
        createdAt: new Date().toISOString(),
      };

      mockRecipes.unshift(recipe);
      return recipe;
    }

    return request<Recipe>("/api/recipes", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  async updateRecipe(
    id: string,
    input: Partial<Recipe>,
  ): Promise<Recipe> {
    if (USE_MOCK) {
      const index = mockRecipes.findIndex((item) => item.id === id);

      if (index < 0) throw new Error("Resep tidak ditemukan.");

      mockRecipes[index] = { ...mockRecipes[index], ...input };

      return mockRecipes[index];
    }

    return request<Recipe>(`/api/recipes/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
    });
  },

  async deleteRecipe(id: string): Promise<void> {
    if (USE_MOCK) {
      const index = mockRecipes.findIndex((item) => item.id === id);

      if (index < 0) throw new Error("Resep tidak ditemukan.");

      mockRecipes.splice(index, 1);
      return;
    }

    await request<void>(`/api/recipes/${id}`, { method: "DELETE" });
  },

  async uploadRecipePhoto(
    recipeId: string,
    file: File,
  ): Promise<{ imageUrl: string; recipe: Recipe }> {
    const formData = new FormData();
    formData.append("file", file);

    return request<{ imageUrl: string; recipe: Recipe }>(
      `/api/recipes/${recipeId}/photo`,
      {
        method: "POST",
        body: formData,
      },
    );
  },

  async getCategories(): Promise<Category[]> {
    if (USE_MOCK) return mockCategories;

    return request<Category[]>("/api/categories");
  },

  async getFavorites(): Promise<Recipe[]> {
    if (USE_MOCK) {
      return filterRecipes().filter((recipe) => recipe.isFavorite);
    }

    return request<Recipe[]>("/api/favorites");
  },

  async toggleFavorite(
    recipeId: string,
    favorite: boolean,
  ): Promise<void> {
    if (USE_MOCK) {
      const recipe = mockRecipes.find((item) => item.id === recipeId);

      if (!recipe) throw new Error("Resep tidak ditemukan.");

      recipe.isFavorite = favorite;
      return;
    }

    await request<void>(`/api/favorites/${recipeId}`, {
      method: favorite ? "POST" : "DELETE",
    });
  },

  async getMealPlans(weekStart: string): Promise<MealPlanItem[]> {
    if (USE_MOCK) return [];

    return request<MealPlanItem[]>(
      `/api/meal-plans?weekStart=${encodeURIComponent(weekStart)}`,
    );
  },

  async upsertMealPlan(input: {
    date: string;
    mealType: MealType;
    recipeId: string;
    servings: number;
  }): Promise<MealPlanItem> {
    return request<MealPlanItem>("/api/meal-plans", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  async updateMealPlan(
    id: string,
    input: Partial<{
      date: string;
      mealType: MealType;
      recipeId: string;
      servings: number;
    }>,
  ): Promise<MealPlanItem> {
    return request<MealPlanItem>(`/api/meal-plans/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
    });
  },

  async deleteMealPlan(id: string): Promise<void> {
    await request<void>(`/api/meal-plans/${id}`, { method: "DELETE" });
  },

  async getShoppingList(weekStart?: string): Promise<ShoppingItem[]> {
    if (USE_MOCK) return mockShoppingItems;

    const query = weekStart
      ? `?weekStart=${encodeURIComponent(weekStart)}`
      : "";
    return request<ShoppingItem[]>(`/api/shopping-list${query}`);
  },

  async generateShoppingList(weekStart: string): Promise<ShoppingItem[]> {
    return request<ShoppingItem[]>("/api/shopping-list/generate", {
      method: "POST",
      body: JSON.stringify({ weekStart }),
    });
  },

  async addShoppingItem(input: {
    weekStart?: string;
    name: string;
    quantity: number;
    unit: string;
    category: string;
  }): Promise<ShoppingItem> {
    return request<ShoppingItem>("/api/shopping-list/items", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  async updateShoppingItem(
    id: string,
    input: Partial<{
      name: string;
      quantity: number;
      unit: string;
      category: string;
      isPurchased: boolean;
    }>,
  ): Promise<ShoppingItem> {
    return request<ShoppingItem>(`/api/shopping-list/items/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
    });
  },

  async deleteShoppingItem(id: string): Promise<void> {
    await request<void>(`/api/shopping-list/items/${id}`, { method: "DELETE" });
  },

  async exportShoppingListText(
    weekStart: string,
  ): Promise<{ weekStart: string; text: string; items: ShoppingItem[] }> {
    return request<{ weekStart: string; text: string; items: ShoppingItem[] }>(
      `/api/shopping-list/export?weekStart=${encodeURIComponent(weekStart)}&format=text`,
    );
  },

  async getDashboardSummary(): Promise<DashboardSummary> {
    return request<DashboardSummary>("/api/dashboard/summary");
  },

  admin: {
    async getRecipes(): Promise<Recipe[]> {
      return request<Recipe[]>("/api/admin/recipes");
    },

    async moderateRecipe(
      id: string,
      input: { moderationStatus?: ModerationStatus; isPublic?: boolean },
    ): Promise<Recipe> {
      return request<Recipe>(`/api/admin/recipes/${id}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      });
    },

    async getUsers(): Promise<AdminUser[]> {
      return request<AdminUser[]>("/api/admin/users");
    },

    async updateUser(
      id: string,
      input: { role?: UserRole; isActive?: boolean },
    ): Promise<AdminUser> {
      return request<AdminUser>(`/api/admin/users/${id}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      });
    },

    async getCategories(): Promise<Category[]> {
      return request<Category[]>("/api/admin/categories");
    },

    async createCategory(input: {
      name: string;
      slug?: string;
    }): Promise<Category> {
      return request<Category>("/api/admin/categories", {
        method: "POST",
        body: JSON.stringify(input),
      });
    },

    async updateCategory(
      id: string,
      input: { name?: string; slug?: string },
    ): Promise<Category> {
      return request<Category>(`/api/admin/categories/${id}`, {
        method: "PUT",
        body: JSON.stringify(input),
      });
    },

    async deleteCategory(id: string): Promise<void> {
      await request<void>(`/api/admin/categories/${id}`, { method: "DELETE" });
    },

    async getIngredients(): Promise<MasterIngredient[]> {
      return request<MasterIngredient[]>("/api/admin/ingredients");
    },

    async createIngredient(input: {
      name: string;
      defaultUnit: string;
      category: string;
    }): Promise<MasterIngredient> {
      return request<MasterIngredient>("/api/admin/ingredients", {
        method: "POST",
        body: JSON.stringify(input),
      });
    },

    async updateIngredient(
      id: string,
      input: Partial<{
        name: string;
        defaultUnit: string;
        category: string;
      }>,
    ): Promise<MasterIngredient> {
      return request<MasterIngredient>(`/api/admin/ingredients/${id}`, {
        method: "PUT",
        body: JSON.stringify(input),
      });
    },

    async deleteIngredient(id: string): Promise<void> {
      await request<void>(`/api/admin/ingredients/${id}`, {
        method: "DELETE",
      });
    },
  },
};
