import { Add01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ADMIN_GOVERNORATES_PAGE_SIZE,
  type AdminGovernorate,
  adminGovernorateBody,
  adminGovernorateCreateBody,
  MAX_SHIPPING_FEE,
  MIN_SHIPPING_FEE,
} from "@ox/backend/contracts";
import { useCallback, useEffect, useState } from "react";
import { data, Link, useFetcher, useSearchParams } from "react-router";
import { AdminRouteError } from "~/components/admin/route-error";
import { SearchBar } from "~/components/admin/search-bar";
import { PageHeader } from "~/components/layout/page-header";
import { Pagination } from "~/components/layout/pagination";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "~/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/components/ui/dialog";
import { Empty, EmptyHeader, EmptyTitle } from "~/components/ui/empty";
import { Field, FieldError, FieldGroup, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "~/components/ui/input-group";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
} from "~/components/ui/item";
import { Switch } from "~/components/ui/switch";
import {
  createAdminGovernorate,
  getAdminGovernorates,
  updateAdminGovernorate,
} from "~/lib/admin-shipping.server";
import { apiOrFieldErrors } from "~/lib/api-error.server";
import { type FieldErrors, fieldErrors } from "~/lib/form";
import { pluralize } from "~/lib/format";
import { parseEGP, toEGPInput } from "~/lib/money";
import { adminTitle } from "~/lib/store-info";
import { useListUrl } from "~/lib/url";
import type { Route } from "./+types/shipping";

export function meta(_: Route.MetaArgs) {
  return [{ title: adminTitle("Shipping") }, { name: "robots", content: "noindex,nofollow" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  return getAdminGovernorates(request);
}

const FEE_ERROR = `Enter ${MIN_SHIPPING_FEE / 100} to ${(MAX_SHIPPING_FEE / 100).toLocaleString("en-US")}`;

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "update");

  if (intent === "create") {
    const name = String(form.get("name") ?? "").trim();
    const fee = parseEGP(String(form.get("fee") ?? ""));
    const isActive = form.get("active") === "true";

    const preErrors: FieldErrors = {};
    if (!name) preErrors.name = "Enter a city name";
    else if (name.length > 100) preErrors.name = "City name is too long";
    if (fee === null || fee < MIN_SHIPPING_FEE || fee > MAX_SHIPPING_FEE) {
      preErrors.fee = FEE_ERROR;
    }
    if (Object.keys(preErrors).length > 0) {
      return data(
        { intent: "create" as const, ok: false as const, error: null, errors: preErrors },
        { status: 400 },
      );
    }

    const parsed = adminGovernorateCreateBody.safeParse({
      name,
      shippingFee: fee,
      isActive,
    });
    if (!parsed.success) {
      return data(
        {
          intent: "create" as const,
          ok: false as const,
          error: null,
          errors: fieldErrors(parsed.error.issues),
        },
        { status: 400 },
      );
    }

    const result = await apiOrFieldErrors(
      () => createAdminGovernorate(request, parsed.data),
      {
        CITY_ALREADY_EXISTS: { name: "A city with this name already exists" },
        VALIDATION_ERROR: "Check the city details and try again",
        SAVE_FAILED: "Couldn't add city. Try again",
      },
      { intent: "create" as const, ok: false as const },
    );
    if (!result.ok) return result.response;
    return {
      intent: "create" as const,
      ok: true as const,
      city: result.value,
      error: null,
      errors: {} as FieldErrors,
    };
  }

  const id = String(form.get("id") ?? "").trim();
  const fee = parseEGP(String(form.get("fee") ?? ""));
  if (!id) throw data(null, { status: 404 });
  const parsed = adminGovernorateBody.safeParse({
    shippingFee: fee ?? -1,
    isActive: form.get("active") === "true",
  });
  if (!parsed.success) return data({ id, error: FEE_ERROR }, { status: 400 });
  const result = await apiOrFieldErrors(
    () => updateAdminGovernorate(request, id, parsed.data),
    { SAVE_FAILED: "Couldn't save. Try again" },
    { id },
  );
  if (!result.ok) return result.response;
  return { id, error: null };
}

export default function Shipping({
  loaderData: { governorates, total, page, pageCount },
}: Route.ComponentProps) {
  const [params] = useSearchParams();
  const [searchResetKey, setSearchResetKey] = useState(0);
  const { pageHref } = useListUrl();
  const q = params.get("q") ?? "";
  const rangeStart = (page - 1) * ADMIN_GOVERNORATES_PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * ADMIN_GOVERNORATES_PAGE_SIZE, total);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Shipping" action={<AddCityDialog />} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchBar
          key={searchResetKey}
          value={q}
          label="Search cities"
          placeholder="Search by city name"
          debounceMs={300}
          className="sm:max-w-sm sm:flex-1"
        />
        <Button
          nativeButton={false}
          render={
            <Link
              to="/admin/shipping"
              aria-current={!q ? "page" : undefined}
              onClick={() => setSearchResetKey((n) => n + 1)}
            />
          }
          variant={!q ? "default" : "outline"}
        >
          All
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{pluralize(total, "governorate")}</CardTitle>
        </CardHeader>
        <CardContent>
          {governorates.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>{q ? "No governorates match" : "No governorates yet"}</EmptyTitle>
              </EmptyHeader>
            </Empty>
          ) : (
            <ItemGroup className="gap-0">
              {governorates.map((g, i) => (
                <div key={g.id}>
                  {i > 0 ? <ItemSeparator className="my-6" /> : null}
                  <Row governorate={g} />
                </div>
              ))}
            </ItemGroup>
          )}
        </CardContent>
        {total > 0 ? (
          <CardFooter className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-muted-foreground text-sm tabular-nums">
              Showing {rangeStart}–{rangeEnd} of {total}
            </span>
            <Pagination page={page} pageCount={pageCount} hrefFor={pageHref} alwaysShow />
          </CardFooter>
        ) : null}
      </Card>
    </div>
  );
}

function AddCityDialog() {
  const [open, setOpen] = useState(false);
  const [sessionId, setSessionId] = useState(0);
  const handleSuccess = useCallback(() => setOpen(false), []);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setSessionId((n) => n + 1);
        setOpen(next);
      }}
    >
      <DialogTrigger
        render={
          <Button type="button" size="lg">
            <HugeiconsIcon icon={Add01Icon} strokeWidth={1.5} data-icon="inline-start" />
            Add city
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add city</DialogTitle>
          <DialogDescription>Add a new city and set its shipping fee.</DialogDescription>
        </DialogHeader>
        <AddCityForm key={sessionId} onSuccess={handleSuccess} />
      </DialogContent>
    </Dialog>
  );
}

function AddCityForm({ onSuccess }: { onSuccess: () => void }) {
  const fetcher = useFetcher<typeof action>();
  const [name, setName] = useState("");
  const [fee, setFee] = useState("95");
  const [active, setActive] = useState(true);
  const [clientErrors, setClientErrors] = useState<{ name?: string; fee?: string }>({});
  const [dismissed, setDismissed] = useState<{ name?: boolean; fee?: boolean }>({});

  const submitting = fetcher.state !== "idle";
  const result = fetcher.data;
  const createFailure =
    result && "intent" in result && result.intent === "create" && !result.ok ? result : null;
  const serverErrors: FieldErrors = createFailure?.errors ?? {};
  const formError = createFailure?.error ?? null;

  useEffect(() => {
    if (fetcher.state === "idle" && result && "ok" in result && result.ok) {
      onSuccess();
    }
  }, [fetcher.state, result, onSuccess]);

  const nameError = clientErrors.name ?? (dismissed.name ? null : (serverErrors.name ?? null));
  const feeError =
    clientErrors.fee ??
    (dismissed.fee ? null : (serverErrors.fee ?? serverErrors.shippingFee ?? null));

  return (
    <fetcher.Form
      method="post"
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        const trimmedName = name.trim();
        const parsedFee = parseEGP(fee);
        const nextErrors: { name?: string; fee?: string } = {};
        if (!trimmedName) nextErrors.name = "Enter a city name";
        else if (trimmedName.length > 100) nextErrors.name = "City name is too long";
        if (parsedFee === null || parsedFee < MIN_SHIPPING_FEE || parsedFee > MAX_SHIPPING_FEE) {
          nextErrors.fee = FEE_ERROR;
        }
        if (Object.keys(nextErrors).length > 0) {
          e.preventDefault();
          setClientErrors(nextErrors);
          return;
        }
        setClientErrors({});
        setDismissed({});
      }}
    >
      <input type="hidden" name="intent" value="create" />
      <input type="hidden" name="active" value={String(active)} />
      <FieldGroup>
        <Field data-invalid={Boolean(nameError)}>
          <FieldLabel htmlFor="add-city-name">City name</FieldLabel>
          <Input
            id="add-city-name"
            name="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setClientErrors((prev) => ({ ...prev, name: undefined }));
              setDismissed((prev) => ({ ...prev, name: true }));
            }}
            placeholder="e.g. Luxor"
            maxLength={100}
            aria-invalid={Boolean(nameError)}
            disabled={submitting}
          />
          <FieldError>{nameError}</FieldError>
        </Field>
        <Field data-invalid={Boolean(feeError)}>
          <FieldLabel htmlFor="add-city-fee">Shipping fee</FieldLabel>
          <InputGroup>
            <InputGroupAddon>E£</InputGroupAddon>
            <InputGroupInput
              id="add-city-fee"
              name="fee"
              inputMode="decimal"
              value={fee}
              onChange={(e) => {
                setFee(e.target.value);
                setClientErrors((prev) => ({ ...prev, fee: undefined }));
                setDismissed((prev) => ({ ...prev, fee: true }));
              }}
              aria-invalid={Boolean(feeError)}
              disabled={submitting}
              className="text-right tabular-nums"
            />
          </InputGroup>
          <FieldError>{feeError}</FieldError>
        </Field>
        <Field orientation="horizontal">
          <FieldLabel htmlFor="add-city-active">Active</FieldLabel>
          <Switch
            id="add-city-active"
            checked={active}
            onCheckedChange={setActive}
            disabled={submitting}
          />
        </Field>
      </FieldGroup>
      <FieldError>{formError}</FieldError>
      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" disabled={submitting} />}>
          Cancel
        </DialogClose>
        <Button type="submit" disabled={submitting}>
          {submitting ? "Adding..." : "Add city"}
        </Button>
      </DialogFooter>
    </fetcher.Form>
  );
}

function Row({ governorate: g }: { governorate: AdminGovernorate }) {
  const fetcher = useFetcher<typeof action>({ key: `governorate-${g.id}` });
  const [fee, setFee] = useState(toEGPInput(g.shippingFee));
  const [active, setActive] = useState(g.isActive);
  const [invalid, setInvalid] = useState(false);

  const parsed = parseEGP(fee);
  const dirty = parsed !== g.shippingFee || active !== g.isActive;
  const saving = fetcher.state !== "idle";
  const result = fetcher.data;
  const resultError =
    dirty && result && "id" in result && result.id === g.id && result.error ? result.error : null;
  const error = invalid ? FEE_ERROR : resultError;
  const saved =
    !dirty &&
    !saving &&
    Boolean(result && "id" in result && result.id === g.id && result.error === null);

  return (
    <Item
      className="p-0"
      render={
        <fetcher.Form
          method="post"
          noValidate
          onSubmit={(e) => {
            if (parsed === null || parsed < MIN_SHIPPING_FEE || parsed > MAX_SHIPPING_FEE) {
              e.preventDefault();
              setInvalid(true);
            }
          }}
        />
      }
    >
      <input type="hidden" name="id" value={g.id} />
      <input type="hidden" name="active" value={String(active)} />
      <ItemContent className="max-sm:basis-full">
        <ItemTitle className="break-words">{g.name}</ItemTitle>
        {error || saving || saved ? (
          <ItemDescription role={error ? "alert" : "status"}>
            {error ? <span className="text-destructive">{error}</span> : null}
            {!error && saving ? "Saving" : null}
            {!error && !saving && saved ? (
              <span className="text-status-delivered inline-flex items-center gap-1">
                <HugeiconsIcon icon={Tick02Icon} aria-hidden strokeWidth={2} />
                Saved
              </span>
            ) : null}
          </ItemDescription>
        ) : null}
      </ItemContent>
      <ItemActions className="flex-wrap max-sm:w-full max-sm:justify-between">
        <InputGroup className="w-32 sm:w-36">
          <InputGroupAddon>E£</InputGroupAddon>
          <InputGroupInput
            name="fee"
            inputMode="decimal"
            value={fee}
            onChange={(e) => {
              setFee(e.target.value);
              setInvalid(false);
            }}
            aria-label={`${g.name} fee in EGP`}
            aria-invalid={error !== null}
            className="text-right tabular-nums"
          />
        </InputGroup>
        <Switch checked={active} onCheckedChange={setActive} aria-label={`${g.name} enabled`} />
        <Button type="submit" disabled={!dirty || saving}>
          Save
        </Button>
      </ItemActions>
    </Item>
  );
}

export function ErrorBoundary() {
  return (
    <AdminRouteError
      title="Shipping"
      message="Couldn't load shipping fees"
      retry="/admin/shipping"
    />
  );
}
