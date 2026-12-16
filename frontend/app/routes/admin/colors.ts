import { adminColorCreateBody } from "@ox/backend/contracts";
import { data, redirect } from "react-router";
import { createAdminColor, deleteAdminColor } from "~/lib/admin-products.server";
import { apiOrFieldErrors } from "~/lib/api-error.server";
import { requireAdmin } from "~/lib/session.server";
import type { Route } from "./+types/colors";

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  return redirect("/admin/products");
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");

  if (intent === "create") {
    const parsed = adminColorCreateBody.safeParse({ name: form.get("name") });
    if (!parsed.success) {
      return data(
        {
          ok: false as const,
          error: parsed.error.issues[0]?.message ?? "Enter a color name",
          errors: {},
        },
        { status: 400 },
      );
    }

    const result = await apiOrFieldErrors(() => createAdminColor(request, parsed.data.name), {
      COLOR_ALREADY_EXISTS: "Color already exists",
      VALIDATION_ERROR: "Enter a valid color name",
    });
    if (!result.ok) return result.response;
    return { ok: true as const, intent: "create" as const, color: result.value };
  }

  if (intent === "delete") {
    const id = String(form.get("id") ?? "").trim();
    if (!id) {
      return data({ ok: false as const, error: "Color not found", errors: {} }, { status: 400 });
    }

    const result = await apiOrFieldErrors(() => deleteAdminColor(request, id), {
      COLOR_NOT_FOUND: "Color not found",
      COLOR_PROTECTED: "Standard color cannot be deleted",
      VALIDATION_ERROR: "Color not found",
    });
    if (!result.ok) return result.response;
    return { ok: true as const, intent: "delete" as const };
  }

  return data({ ok: false as const, error: "Unknown action.", errors: {} }, { status: 400 });
}
