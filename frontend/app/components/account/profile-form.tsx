import type { Profile } from "@ox/backend/contracts";
import { useFetcher } from "react-router";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { useFormResult } from "~/lib/use-form-result";

export function ProfileForm({ profile }: { profile: Profile }) {
  const fetcher = useFetcher();
  const { busy, errors, saved } = useFormResult(fetcher);
  return (
    <Card role="region" aria-label="Details">
      <CardHeader>
        <CardTitle className="text-lg">Details</CardTitle>
      </CardHeader>
      <CardContent>
        <fetcher.Form method="post" noValidate>
          <FieldGroup>
            <input type="hidden" name="intent" value="profile" />
            <Field data-invalid={Boolean(errors.name)}>
              <FieldLabel htmlFor="name">Full name</FieldLabel>
              <Input
                id="name"
                aria-invalid={Boolean(errors.name)}
                name="name"
                autoComplete="name"
                defaultValue={profile.name}
              />
              <FieldError>{errors.name}</FieldError>
            </Field>
            <Field data-invalid={Boolean(errors.email)}>
              <FieldLabel htmlFor="email">Email</FieldLabel>
              <input type="hidden" name="email" value={profile.email} />
              <Input
                id="email"
                aria-invalid={Boolean(errors.email)}
                type="email"
                autoComplete="email"
                defaultValue={profile.email}
                disabled
              />
              <FieldError>{errors.email}</FieldError>
            </Field>
            <Field data-invalid={Boolean(errors.phone)}>
              <FieldLabel htmlFor="phone">Mobile (optional)</FieldLabel>
              <Input
                id="phone"
                aria-invalid={Boolean(errors.phone)}
                name="phone"
                type="tel"
                autoComplete="tel"
                defaultValue={profile.phone ?? ""}
              />
              <FieldError>{errors.phone}</FieldError>
            </Field>
            <Field orientation="horizontal">
              <Button type="submit" disabled={busy}>
                Save
              </Button>
              {saved ? <FieldDescription role="status">Saved</FieldDescription> : null}
            </Field>
          </FieldGroup>
        </fetcher.Form>
      </CardContent>
    </Card>
  );
}
