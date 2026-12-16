import type { Governorate, SavedAddress } from "@ox/backend/contracts";
import { useEffect } from "react";
import { useFetcher } from "react-router";
import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import { Field, FieldError, FieldGroup, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { NativeSelect, NativeSelectOption } from "~/components/ui/native-select";
import { useFormResult } from "~/lib/use-form-result";

export function AddressForm({
  address,
  governorates,
  idPrefix,
  onDone,
}: {
  address?: SavedAddress;
  governorates: Governorate[];
  idPrefix: string;
  onDone: () => void;
}) {
  const fetcher = useFetcher();
  const { busy, errors, saved } = useFormResult(fetcher);
  const p = (name: string) => `${idPrefix}-${name}`;

  // biome-ignore lint/correctness/useExhaustiveDependencies: onDone is a fresh closure every render.
  useEffect(() => {
    if (saved) onDone();
  }, [saved]);

  return (
    <fetcher.Form method="post" noValidate>
      <input type="hidden" name="intent" value={address ? "update" : "add"} />
      {address ? <input type="hidden" name="id" value={address.id} /> : null}
      <FieldGroup>
        <Field data-invalid={Boolean(errors.fullName)}>
          <FieldLabel htmlFor={p("fullName")}>Full name</FieldLabel>
          <Input
            id={p("fullName")}
            name="fullName"
            autoComplete="name"
            defaultValue={address?.fullName}
            aria-invalid={Boolean(errors.fullName)}
          />
          <FieldError>{errors.fullName}</FieldError>
        </Field>
        <Field data-invalid={Boolean(errors.phone)}>
          <FieldLabel htmlFor={p("phone")}>Mobile</FieldLabel>
          <Input
            id={p("phone")}
            name="phone"
            type="tel"
            autoComplete="tel"
            defaultValue={address?.phone}
            aria-invalid={Boolean(errors.phone)}
          />
          <FieldError>{errors.phone}</FieldError>
        </Field>
        <Field data-invalid={Boolean(errors.governorateId)}>
          <FieldLabel htmlFor={p("governorateId")}>Governorate</FieldLabel>
          <NativeSelect
            id={p("governorateId")}
            className="w-full"
            name="governorateId"
            defaultValue={address?.governorateId ?? ""}
            aria-invalid={Boolean(errors.governorateId)}
          >
            <NativeSelectOption value="">Select governorate</NativeSelectOption>
            {governorates.map((g) => (
              <NativeSelectOption key={g.id} value={g.id}>
                {g.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldError>{errors.governorateId}</FieldError>
        </Field>
        <Field data-invalid={Boolean(errors.address)}>
          <FieldLabel htmlFor={p("address")}>Address</FieldLabel>
          <Input
            id={p("address")}
            name="address"
            autoComplete="street-address"
            defaultValue={address?.address}
            aria-invalid={Boolean(errors.address)}
          />
          <FieldError>{errors.address}</FieldError>
        </Field>
        {address?.isDefault ? null : (
          <Field orientation="horizontal">
            <Checkbox id={p("isDefault")} name="isDefault" />
            <FieldLabel htmlFor={p("isDefault")}>Use as my default address</FieldLabel>
          </Field>
        )}
        <FieldError>{errors.form}</FieldError>
        <Field orientation="horizontal">
          <Button type="submit" disabled={busy}>
            {address ? "Save" : "Add address"}
          </Button>
          <Button type="button" variant="outline" onClick={onDone}>
            Cancel
          </Button>
        </Field>
      </FieldGroup>
    </fetcher.Form>
  );
}
