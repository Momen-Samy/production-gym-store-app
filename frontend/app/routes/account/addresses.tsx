import { PlusSignIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { MAX_SAVED_ADDRESSES, type SavedAddress, savedAddressBody } from "@ox/backend/contracts";
import { useState } from "react";
import { useFetcher } from "react-router";
import { AddressForm } from "~/components/account/address-form";
import { AccountError } from "~/components/account/error";
import { PageHeader } from "~/components/layout/page-header";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "~/components/ui/alert-dialog";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { Empty, EmptyHeader, EmptyTitle } from "~/components/ui/empty";
import {
  addAddress,
  deleteAddress,
  getAddresses,
  setDefaultAddress,
  updateAddress,
} from "~/lib/account.server";
import { apiOrFieldErrors } from "~/lib/api-error.server";
import { badRequest, fieldErrors, formText } from "~/lib/form";
import { joinAddress } from "~/lib/format";
import { storeTitle } from "~/lib/store-info";
import { cn } from "~/lib/utils";
import type { Route } from "./+types/addresses";

export function meta() {
  return [{ title: storeTitle("Addresses") }, { name: "robots", content: "noindex,nofollow" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  return getAddresses(request);
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const text = formText(form);
  const intent = text("intent");
  const id = text("id");

  if (intent === "default" || intent === "delete") {
    if (!id) return badRequest({ form: "Something went wrong" });
    await (intent === "default" ? setDefaultAddress(request, id) : deleteAddress(request, id));
    return { ok: true as const };
  }

  if (intent === "add" || intent === "update") {
    if (intent === "update" && !id) return badRequest({ form: "Something went wrong" });
    const parsed = savedAddressBody.safeParse({
      fullName: text("fullName"),
      phone: text("phone"),
      governorateId: text("governorateId"),
      address: text("address"),
      isDefault: form.get("isDefault") === "on",
    });
    if (!parsed.success) return badRequest(fieldErrors(parsed.error.issues, { nested: false }));
    const result = await apiOrFieldErrors(
      () =>
        intent === "add"
          ? addAddress(request, parsed.data)
          : updateAddress(request, id, parsed.data),
      { ADDRESS_LIMIT: { form: `You can save up to ${MAX_SAVED_ADDRESSES} addresses` } },
    );
    if (!result.ok) return result.response;
    return { ok: true as const };
  }

  return badRequest({ form: "Something went wrong" });
}

export default function Addresses({ loaderData }: Route.ComponentProps) {
  const { addresses, governorates, limit } = loaderData;
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const full = addresses.length >= limit;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Addresses"
        action={
          <Button
            type="button"
            disabled={full || adding}
            onClick={() => {
              setEditingId(null);
              setAdding(true);
            }}
          >
            <HugeiconsIcon
              icon={PlusSignIcon}
              strokeWidth={1.5}
              data-icon="inline-start"
              aria-hidden
            />
            Add address
          </Button>
        }
      />
      {full ? (
        <p className="text-muted-foreground">
          You can save up to {limit} addresses. Delete one to add another.
        </p>
      ) : null}

      {adding ? (
        <Card role="region" aria-label="New address">
          <CardContent>
            <AddressForm
              governorates={governorates}
              idPrefix="new"
              onDone={() => setAdding(false)}
            />
          </CardContent>
        </Card>
      ) : null}

      {addresses.length === 0 && !adding ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>No saved addresses</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {addresses.map((address) => (
            <li
              key={address.id}
              className={cn("flex", editingId === address.id && "sm:col-span-2")}
            >
              {editingId === address.id ? (
                <Card role="region" aria-label="Edit address" className="w-full">
                  <CardContent>
                    <AddressForm
                      address={address}
                      governorates={governorates}
                      idPrefix={`edit-${address.id}`}
                      onDone={() => setEditingId(null)}
                    />
                  </CardContent>
                </Card>
              ) : (
                <AddressCard
                  address={address}
                  onEdit={() => {
                    setAdding(false);
                    setEditingId(address.id);
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AddressCard({ address, onEdit }: { address: SavedAddress; onEdit: () => void }) {
  const fetcher = useFetcher();
  const busy = fetcher.state !== "idle";
  const send = (intent: string) => fetcher.submit({ intent, id: address.id }, { method: "post" });

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="break-words">{address.fullName}</CardTitle>
        <CardDescription className="tabular-nums">{address.phone}</CardDescription>
        {address.isDefault ? (
          <CardAction>
            <Badge>Default</Badge>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="flex-1 break-words">
        {joinAddress(address.address, address.apartment, address.governorateName)}
      </CardContent>
      <CardFooter className="flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={onEdit}>
          Edit
        </Button>
        {!address.isDefault && (
          <Button type="button" variant="outline" disabled={busy} onClick={() => send("default")}>
            Set as default
          </Button>
        )}
        <AlertDialog>
          <AlertDialogTrigger render={<Button type="button" variant="destructive" />}>
            Delete
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this address?</AlertDialogTitle>
              <AlertDialogDescription>
                {address.fullName}, {address.address}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Back</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => send("delete")}>
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardFooter>
    </Card>
  );
}

export function ErrorBoundary() {
  return <AccountError />;
}
