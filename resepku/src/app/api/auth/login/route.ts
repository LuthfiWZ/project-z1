import { NextRequest } from "next/server";

import { setAuthCookies } from "@/lib/auth/session";
import { apiSuccess, handleApiError } from "@/lib/errors/api-error";
import { loginUser } from "@/lib/services/auth.service";
import { loginSchema } from "@/lib/validators/auth";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input = loginSchema.parse(body);
    const { user, token } = loginUser(input);

    const response = apiSuccess({ user, token }, 200);
    setAuthCookies(response, user, token);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
