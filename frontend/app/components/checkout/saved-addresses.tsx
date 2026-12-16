import type { SavedAddress } from "@ox/backend/contracts";
import { Badge } from "~/components/ui/badge";
import {
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
  FieldSet,
  FieldTitle,
} from "~/components/ui/field";
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group";
import { joinAddress } from "~/lib/format";

export const NEW_ADDRESS = "new";

export function SavedAddresses({
  addresses,
  value,
  onChange,
  error,
}: {
  addresses: SavedAddress[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  return (
    <FieldSet>
      <RadioGroup value={value} onValueChange={onChange} aria-label="Delivery address">
        {addresses.map((address) => (
          <FieldLabel key={address.id} htmlFor={`address-${address.id}`}>
            <Field
              orientation="horizontal"
              data-invalid={Boolean(error) && value === String(address.id)}
            >
              <FieldContent>
                <FieldTitle className="flex-wrap">
                  {address.fullName}
                  {address.isDefault ? <Badge>Default</Badge> : null}
                </FieldTitle>
                <span className="tabular-nums">{address.phone}</span>
                <span className="break-words">
                  {joinAddress(address.address, address.apartment, address.governorateName)}
                </span>
                {value === String(address.id) ? <FieldError>{error}</FieldError> : null}
              </FieldContent>
              <RadioGroupItem value={String(address.id)} id={`address-${address.id}`} />
            </Field>
          </FieldLabel>
        ))}
        <FieldLabel htmlFor="address-new">
          <Field orientation="horizontal">
            <FieldContent>
              <FieldTitle>Use a new address</FieldTitle>
            </FieldContent>
            <RadioGroupItem value={NEW_ADDRESS} id="address-new" />
          </Field>
        </FieldLabel>
      </RadioGroup>
    </FieldSet>
  );
}
