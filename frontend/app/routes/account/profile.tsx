import { updateProfileBody } from "@ox/backend/contracts";
import { AccountError } from "~/components/account/error";
import { ProfileForm } from "~/components/account/profile-form";
import { PageHeader } from "~/components/layout/page-header";
import { getProfile, updateProfile } from "~/lib/account.server";
import { apiOrFieldErrors } from "~/lib/api-error.server";
import { badRequest, fieldErrors, formText } from "~/lib/form";
import { storeTitle } from "~/lib/store-info";
import type { Route } from "./+types/profile";

export function meta() {
  return [{ title: storeTitle("Profile") }, { name: "robots", content: "noindex,nofollow" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  return { profile: await getProfile(request) };
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const text = formText(form);
  const intent = text("intent");

  if (intent === "profile") {
    const parsed = updateProfileBody.safeParse({
      name: text("name"),
      email: text("email"),
      phone: text("phone"),
    });
    if (!parsed.success) return badRequest(fieldErrors(parsed.error.issues, { nested: false }));
    const result = await apiOrFieldErrors(() => updateProfile(request, parsed.data), {
      EMAIL_TAKEN: { email: "This email is already in use" },
    });
    if (!result.ok) return result.response;
    return { ok: true as const };
  }

  return badRequest({ form: "Something went wrong" });
}

export default function Profile({ loaderData }: Route.ComponentProps) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Profile" />
      <ProfileForm profile={loaderData.profile} />
    </div>
  );
}

export function ErrorBoundary() {
  return <AccountError />;
}
