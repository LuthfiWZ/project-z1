import { NextRequest } from "next/server";

import { setAuthCookies } from "@/lib/auth/session";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import { registerUser } from "@/lib/services/auth.service";
import { registerSchema } from "@/lib/validators/auth";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input = registerSchema.parse(body);
    const { user, token } = registerUser(input);

    const response = apiSuccess({ user, token }, 201);
    setAuthCookies(response, user, token);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
