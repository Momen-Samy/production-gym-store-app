import { Delete02Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  type AccountOrderItem,
  createReviewBody,
  type Governorate,
  MAX_CART_QUANTITY,
  MAX_SAVED_ADDRESSES,
  type OrderAddableItem,
  type SavedAddress,
  type SavedAddressBody,
  type SaveOrderChangesBody,
  savedAddressBody,
  saveOrderChangesBody,
} from "@ox/backend/contracts";
import { useEffect, useMemo, useState } from "react";
import { useFetcher } from "react-router";
import { AccountError } from "~/components/account/error";
import { OrderItemReview, ReviewForm } from "~/components/account/review-form";
import { StatusBadge } from "~/components/admin/status-badge";
import { QuantityStepper } from "~/components/cart/quantity-stepper";
import { NEW_ADDRESS, SavedAddresses } from "~/components/checkout/saved-addresses";
import { SummaryLine, SummaryTotals } from "~/components/checkout/summary-parts";
import { BackLink } from "~/components/layout/back-link";
import { Detail } from "~/components/layout/detail";
import { HelpLine } from "~/components/layout/help-line";
import { PageHeader } from "~/components/layout/page-header";
import { OrderTimeline } from "~/components/order/order-timeline";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "~/components/ui/alert";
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
import { Checkbox } from "~/components/ui/checkbox";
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
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { ItemGroup, ItemSeparator } from "~/components/ui/item";
import { NativeSelect, NativeSelectOption } from "~/components/ui/native-select";
import { Separator } from "~/components/ui/separator";
import {
  cancelAccountOrder,
  createReview,
  getAccountOrder,
  getAddresses,
  getOrderEditableCatalog,
  saveAccountOrderChanges,
} from "~/lib/account.server";
import { apiOrFieldErrors } from "~/lib/api-error.server";
import { badRequest, type FieldErrors, fieldErrors, formText } from "~/lib/form";
import { formatDate, joinAddress, pluralize } from "~/lib/format";
import { formatEGP } from "~/lib/money";
import { getSession } from "~/lib/session.server";
import { storeTitle } from "~/lib/store-info";
import { useFormResult } from "~/lib/use-form-result";
import type { Route } from "./+types/order";

export function meta({ params }: Route.MetaArgs) {
  return [{ title: storeTitle(params.number) }, { name: "robots", content: "noindex,nofollow" }];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const [order, session] = await Promise.all([
    getAccountOrder(request, params.number),
    getSession(request),
  ]);
  const canManage = session?.user.role === "user";
  const canEdit = canManage && order.status === "pending";
  const canCancel = canManage && (order.status === "pending" || order.status === "confirmed");
  const [addressData, catalog] = canEdit
    ? await Promise.all([getAddresses(request), getOrderEditableCatalog(request)])
    : [{ addresses: [], governorates: [], limit: MAX_SAVED_ADDRESSES }, []];
  return {
    order,
    canEdit,
    canCancel,
    addresses: addressData.addresses,
    governorates: addressData.governorates,
    addressLimit: addressData.limit,
    catalog,
  };
}

function parseJsonPayload(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function handleSaveOrder(request: Request, orderNumber: string, text: (k: string) => string) {
  const parsed = saveOrderChangesBody.safeParse(parseJsonPayload(text("payload")));
  if (!parsed.success) {
    return badRequest({ form: parsed.error.issues[0]?.message ?? "Invalid order changes" });
  }
  const result = await apiOrFieldErrors(
    () => saveAccountOrderChanges(request, orderNumber, parsed.data),
    {
      ORDER_CANCELED: "Canceled orders cannot be updated",
      ORDER_CANNOT_BE_UPDATED: "This order can no longer be updated",
      ORDER_EMPTY: "Order must contain at least one item",
      INSUFFICIENT_STOCK: "Not enough stock for one or more selected items",
      VARIANT_NOT_FOUND: "One of the selected items is no longer available",
      BUNDLE_NOT_FOUND: "One of the selected bundles is no longer available",
      ORDER_TOTAL_EXCEEDED: "Order total exceeds maximum allowed amount",
      ADDRESS_NOT_FOUND: "Selected address was not found",
      CITY_NOT_FOUND: "We don't deliver to that governorate right now",
      PHONE_REQUIRED: "Enter a mobile number",
    },
  );
  return result.ok ? { ok: true as const } : result.response;
}

async function handleReview(request: Request, orderNumber: string, text: (k: string) => string) {
  const parsed = createReviewBody.safeParse({
    orderNumber,
    productSlug: text("productSlug"),
    rating: text("rating"),
    body: text("body"),
  });
  if (!parsed.success) return badRequest(fieldErrors(parsed.error.issues, { nested: false }));
  const result = await apiOrFieldErrors(() => createReview(request, parsed.data), {
    ALREADY_REVIEWED: { form: "You already reviewed this product" },
    REVIEW_NOT_ALLOWED: { form: "You can review this product after it is delivered" },
  });
  return result.ok ? { ok: true as const } : result.response;
}

export async function action({ request, params }: Route.ActionArgs) {
  const form = await request.formData();
  const text = formText(form);
  const intent = text("intent");

  if (intent === "save-order") return handleSaveOrder(request, params.number, text);
  if (intent === "cancel-order") {
    const result = await apiOrFieldErrors(() => cancelAccountOrder(request, params.number), {
      ORDER_CANCELED: "This order is already canceled",
      ORDER_CANNOT_BE_CANCELED: "This order can no longer be canceled",
    });
    return result.ok ? { ok: true as const } : result.response;
  }
  if (intent === "review") return handleReview(request, params.number, text);
  return badRequest({ form: "Something went wrong" });
}

type DraftAddress =
  | {
      mode: "saved";
      addressId: string;
      customerName: string;
      phone: string;
      addressLine: string;
      governorate: string;
    }
  | {
      mode: "new";
      newAddress: SavedAddressBody;
      saveAddress: boolean;
      governorate: string;
    };

type DraftAddedItem = {
  variantId: string;
  productSlug: string;
  quantity: number;
};

function itemsMatch(a: AccountOrderItem[], b: AccountOrderItem[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((item, idx) => {
    const other = b[idx];
    return other && item.variantId === other.variantId && item.quantity === other.quantity;
  });
}

function getPreviewDelivery(
  order: Route.ComponentProps["loaderData"]["order"],
  draftAddress: DraftAddress | null,
) {
  if (!draftAddress) {
    return {
      customerName: order.customerName,
      phone: order.phone,
      addressLine: joinAddress(order.addressLine, order.apartment, order.governorate),
      governorate: order.governorate,
    };
  }
  if (draftAddress.mode === "saved") {
    return {
      customerName: draftAddress.customerName,
      phone: draftAddress.phone,
      addressLine: joinAddress(draftAddress.addressLine, null, draftAddress.governorate),
      governorate: draftAddress.governorate,
    };
  }
  return {
    customerName: draftAddress.newAddress.fullName,
    phone: draftAddress.newAddress.phone,
    addressLine: joinAddress(
      draftAddress.newAddress.address,
      draftAddress.newAddress.apartment,
      draftAddress.governorate,
    ),
    governorate: draftAddress.governorate,
  };
}

export default function AccountOrder({ loaderData }: Route.ComponentProps) {
  const { order, canEdit, canCancel, addresses, governorates, addressLimit, catalog } = loaderData;
  const [draftItems, setDraftItems] = useState<AccountOrderItem[]>(order.items);
  const [draftAddress, setDraftAddress] = useState<DraftAddress | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const saveFetcher = useFetcher<typeof action>();
  const saveState = useFormResult(saveFetcher);
  const [handledResult, setHandledResult] = useState(saveFetcher.data);

  useEffect(() => {
    const result = saveFetcher.data;
    if (saveFetcher.state !== "idle" || !result || result === handledResult) return;
    setHandledResult(result);
    if ("ok" in result) {
      setDraftItems(order.items);
      setDraftAddress(null);
      setSavedNotice(true);
    }
  }, [saveFetcher.state, saveFetcher.data, handledResult, order.items]);

  const variantInfoById = useMemo(() => {
    const map = new Map<string, { item: OrderAddableItem; label: string | null; stock: number }>();
    for (const item of catalog) {
      for (const variant of item.variants) {
        map.set(variant.id, { item, label: variant.label, stock: variant.stock });
      }
    }
    return map;
  }, [catalog]);

  const origQtyByVariant = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of order.items) {
      map.set(item.variantId, item.quantity);
    }
    return map;
  }, [order.items]);

  const maxQuantityFor = (variantId: string) => {
    const origQty = origQtyByVariant.get(variantId) ?? 0;
    const info = variantInfoById.get(variantId);
    return info ? Math.min(MAX_CART_QUANTITY, info.stock + origQty) : MAX_CART_QUANTITY;
  };

  const displayedItems = canEdit ? draftItems : order.items;
  const hasItemsChanges = canEdit && !itemsMatch(draftItems, order.items);
  const hasAddressChange = canEdit && draftAddress !== null;
  const hasChanges = hasItemsChanges || hasAddressChange;

  const subtotal = hasItemsChanges
    ? displayedItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
    : order.subtotal;
  const total = hasItemsChanges ? subtotal - order.discount + order.shippingFee : order.total;
  const delivery = getPreviewDelivery(order, canEdit ? draftAddress : null);
  const governorateChanged = hasAddressChange && delivery.governorate !== order.governorate;

  const handleSetItemQuantity = (variantId: string, quantity: number) => {
    setSavedNotice(false);
    setDraftItems((prev) => {
      if (quantity <= 0) {
        return prev.length <= 1 ? prev : prev.filter((item) => item.variantId !== variantId);
      }
      const maxQty = maxQuantityFor(variantId);
      const clamped = Math.min(quantity, maxQty);
      return prev.map((item) =>
        item.variantId === variantId
          ? { ...item, quantity: clamped, lineTotal: item.unitPrice * clamped }
          : item,
      );
    });
  };

  const handleAddDraftItems = (addedItems: DraftAddedItem[]) => {
    setSavedNotice(false);
    setDraftItems((prev) => {
      const next = [...prev];
      for (const added of addedItems) {
        const maxQty = maxQuantityFor(added.variantId);
        const existingIndex = next.findIndex((i) => i.variantId === added.variantId);
        if (existingIndex !== -1) {
          const current = next[existingIndex];
          if (!current) continue;
          const nextQty = Math.min(current.quantity + added.quantity, maxQty);
          next[existingIndex] = {
            ...current,
            quantity: nextQty,
            lineTotal: current.unitPrice * nextQty,
          };
          continue;
        }
        const info = variantInfoById.get(added.variantId);
        if (!info) continue;
        const nextQty = Math.min(added.quantity, maxQty);
        if (nextQty <= 0) continue;
        next.push({
          productSlug: info.item.productSlug,
          variantId: added.variantId,
          name: info.item.name,
          variantLabel: info.label,
          image: info.item.image,
          unitPrice: info.item.unitPrice,
          quantity: nextQty,
          lineTotal: info.item.unitPrice * nextQty,
          reviewState: "unavailable",
          review: null,
        });
      }
      return next;
    });
  };

  const handleApplyAddress = (nextAddress: DraftAddress) => {
    setSavedNotice(false);
    setDraftAddress(nextAddress);
  };

  const handleDiscard = () => {
    setDraftItems(order.items);
    setDraftAddress(null);
    setSavedNotice(false);
  };

  const handleSave = () => {
    if (!hasChanges || saveState.busy) return;
    const payload: SaveOrderChangesBody = {};
    if (hasItemsChanges) {
      payload.items = draftItems.map((item) => ({
        variantId: item.variantId,
        ...(item.productSlug.startsWith("bundle-") ? {} : { productId: item.productSlug }),
        quantity: item.quantity,
      }));
    }
    if (draftAddress?.mode === "saved") {
      payload.addressId = draftAddress.addressId;
    } else if (draftAddress?.mode === "new") {
      payload.newAddress = draftAddress.newAddress;
      payload.saveAddress = draftAddress.saveAddress;
    }
    void saveFetcher.submit(
      { intent: "save-order", payload: JSON.stringify(payload) },
      { method: "post" },
    );
  };

  const saveError = saveState.error ?? (saveState.errors.form || null);

  return (
    <div className="flex flex-col gap-6">
      <BackLink to="/account/orders">All orders</BackLink>

      <div className="flex flex-col gap-3">
        <PageHeader title={order.number} action={<StatusBadge status={order.status} />} />
        <p className="text-muted-foreground">
          {formatDate(order.createdAt)} · {pluralize(displayedItems.length, "item")}
        </p>
      </div>

      {hasChanges ? (
        <Alert role="status" className="has-data-[slot=alert-action]:pr-4">
          <AlertTitle>Unsaved changes</AlertTitle>
          <AlertDescription>
            Save your updates to apply them to order {order.number}.
          </AlertDescription>
          <AlertAction className="static mt-2 flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={handleDiscard}>
              Discard
            </Button>
            <Button type="button" size="sm" disabled={saveState.busy} onClick={handleSave}>
              {saveState.busy ? "Saving..." : "Save changes"}
            </Button>
          </AlertAction>
        </Alert>
      ) : null}

      {saveError ? <FieldError>{saveError}</FieldError> : null}

      <Card role="region" aria-label="Items">
        <CardHeader>
          <CardTitle className="text-lg">Items</CardTitle>
          {canEdit && catalog.length > 0 ? (
            <CardAction>
              <AddItemsDialog
                catalog={catalog}
                draftItems={displayedItems}
                origQtyByVariant={origQtyByVariant}
                onAdd={handleAddDraftItems}
              />
            </CardAction>
          ) : null}
        </CardHeader>
        <CardContent>
          <ItemGroup className="gap-0 has-data-[size=sm]:gap-0">
            {displayedItems.map((item, i) => (
              <div key={item.variantId}>
                {i > 0 ? <ItemSeparator className="my-6" /> : null}
                <ItemRow
                  item={item}
                  orderNumber={order.number}
                  canEdit={canEdit}
                  canRemove={displayedItems.length > 1}
                  maxQuantity={maxQuantityFor(item.variantId)}
                  busy={saveState.busy}
                  onChangeQuantity={(qty) => handleSetItemQuantity(item.variantId, qty)}
                />
              </div>
            ))}
          </ItemGroup>
        </CardContent>
        <CardFooter className="flex-col items-stretch gap-6">
          <Separator />
          <SummaryTotals
            subtotal={subtotal}
            discount={order.discount}
            shipping={order.shippingFee}
            total={total}
            totalLabel="Total"
          />
          {governorateChanged ? (
            <p className="text-muted-foreground text-sm">
              Shipping fee will recalculate for {delivery.governorate} when you save.
            </p>
          ) : null}
        </CardFooter>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card role="region" aria-label="Status">
          <CardHeader>
            <CardTitle className="text-lg">Status</CardTitle>
          </CardHeader>
          <CardContent>
            <OrderTimeline status={order.status} history={order.history} time="date" />
          </CardContent>
        </Card>
        <Card role="region" aria-label="Delivery">
          <CardHeader>
            <CardTitle className="flex min-w-0 flex-wrap items-center gap-2 text-lg">
              Delivery
              {hasAddressChange ? <Badge variant="secondary">Edited</Badge> : null}
            </CardTitle>
            {canEdit ? (
              <CardAction>
                <ChangeAddressDialog
                  addresses={addresses}
                  governorates={governorates}
                  addressLimit={addressLimit}
                  draftAddress={draftAddress}
                  onApply={handleApplyAddress}
                />
              </CardAction>
            ) : null}
          </CardHeader>
          <CardContent>
            <ItemGroup className="gap-0 has-data-[size=sm]:gap-0">
              <Detail label="Name">{delivery.customerName}</Detail>
              <Detail label="Mobile">{delivery.phone}</Detail>
              <Detail label="Address">{delivery.addressLine}</Detail>
              {order.notes ? <Detail label="Order note">{order.notes}</Detail> : null}
            </ItemGroup>
          </CardContent>
        </Card>
      </div>

      {canCancel ? (
        <ManageOrderCard
          orderNumber={order.number}
          canEdit={canEdit}
          hasChanges={hasChanges}
          saving={saveState.busy}
          saved={savedNotice && !hasChanges}
          saveError={saveError}
          onSave={handleSave}
          onDiscard={handleDiscard}
        />
      ) : null}
      <HelpLine orderNumber={order.number} />
    </div>
  );
}

function AddItemsDialog({
  catalog,
  draftItems,
  origQtyByVariant,
  onAdd,
}: {
  catalog: OrderAddableItem[];
  draftItems: AccountOrderItem[];
  origQtyByVariant: Map<string, number>;
  onAdd: (items: DraftAddedItem[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [openCount, setOpenCount] = useState(0);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setOpenCount((c) => c + 1);
        setOpen(next);
      }}
    >
      <DialogTrigger render={<Button type="button" variant="outline" size="sm" />}>
        <HugeiconsIcon icon={PlusSignIcon} strokeWidth={1.5} data-icon="inline-start" aria-hidden />
        Add items
      </DialogTrigger>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-lg">
        <DialogHeader className="pr-8">
          <DialogTitle>Add items to order</DialogTitle>
          <DialogDescription>
            Choose products or bundles to add, then save your order changes.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <AddItemsForm
            key={openCount}
            catalog={catalog}
            draftItems={draftItems}
            origQtyByVariant={origQtyByVariant}
            onAdd={(items) => {
              onAdd(items);
              setOpen(false);
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function AddItemsForm({
  catalog,
  draftItems,
  origQtyByVariant,
  onAdd,
}: {
  catalog: OrderAddableItem[];
  draftItems: AccountOrderItem[];
  origQtyByVariant: Map<string, number>;
  onAdd: (items: DraftAddedItem[]) => void;
}) {
  const [search, setSearch] = useState("");
  const [selectedVariantByProduct, setSelectedVariantByProduct] = useState<Record<string, string>>(
    () => {
      const initial: Record<string, string> = {};
      for (const item of catalog) {
        const firstAvailable = item.variants.find((v) => v.stock > 0) ?? item.variants[0];
        if (firstAvailable) initial[item.productSlug] = firstAvailable.id;
      }
      return initial;
    },
  );
  const [draft, setDraft] = useState<Record<string, DraftAddedItem>>({});

  const inDraftQtyByVariant = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of draftItems) {
      map.set(item.variantId, item.quantity);
    }
    return map;
  }, [draftItems]);

  const query = search.trim().toLowerCase();
  const filtered = query
    ? catalog.filter((item) => item.name.toLowerCase().includes(query))
    : catalog;

  const pendingAdds = Object.values(draft);
  const totalCount = pendingAdds.reduce((sum, item) => sum + item.quantity, 0);

  const setDraftQuantity = (variantId: string, productSlug: string, quantity: number) => {
    setDraft((prev) => {
      const next = { ...prev };
      if (quantity <= 0) {
        delete next[variantId];
      } else {
        next[variantId] = { variantId, productSlug, quantity };
      }
      return next;
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (pendingAdds.length > 0) onAdd(pendingAdds);
      }}
      className="flex min-h-0 flex-1 flex-col gap-4"
    >
      <Input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search products..."
        aria-label="Search products"
      />
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1">
        {filtered.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center">No matching products found.</p>
        ) : (
          filtered.map((item) => {
            const activeVariantId =
              selectedVariantByProduct[item.productSlug] ?? item.variants[0]?.id ?? "";
            const variant = item.variants.find((v) => v.id === activeVariantId) ?? item.variants[0];
            if (!variant) return null;
            const origQty = origQtyByVariant.get(variant.id) ?? 0;
            const inOrderQty = inDraftQtyByVariant.get(variant.id) ?? 0;
            const maxAdd = Math.max(
              0,
              Math.min(MAX_CART_QUANTITY, variant.stock + origQty) - inOrderQty,
            );
            const qty = draft[variant.id]?.quantity ?? 0;

            return (
              <div
                key={item.productSlug}
                className="flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <img
                    src={item.image}
                    alt=""
                    width={48}
                    height={48}
                    className="size-12 shrink-0 rounded-lg object-cover"
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="truncate font-medium">{item.name}</p>
                    <p className="text-muted-foreground text-sm tabular-nums">
                      {formatEGP(item.unitPrice)}
                      {item.variants.length === 1 && variant.label ? ` · ${variant.label}` : ""}
                    </p>
                    {item.variants.length > 1 ? (
                      <NativeSelect
                        size="sm"
                        aria-label={`Option for ${item.name}`}
                        value={variant.id}
                        onChange={(e) =>
                          setSelectedVariantByProduct((prev) => ({
                            ...prev,
                            [item.productSlug]: e.target.value,
                          }))
                        }
                        className="w-full"
                      >
                        {item.variants.map((v) => (
                          <NativeSelectOption key={v.id} value={v.id}>
                            {v.label ?? "Standard"}
                            {v.stock <= 0 ? " (Out of stock)" : ""}
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>
                    ) : null}
                  </div>
                </div>
                <div className="self-end sm:self-auto">
                  <AddItemControl
                    qty={qty}
                    maxAdd={maxAdd}
                    onChange={(nextQty) => setDraftQuantity(variant.id, item.productSlug, nextQty)}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>
      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
        <Button type="submit" disabled={totalCount === 0}>
          {totalCount > 0 ? `Add ${pluralize(totalCount, "item")}` : "Add to order"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function AddItemControl({
  qty,
  maxAdd,
  onChange,
}: {
  qty: number;
  maxAdd: number;
  onChange: (nextQty: number) => void;
}) {
  if (maxAdd <= 0) {
    return <span className="text-muted-foreground shrink-0 text-sm">Out of stock</span>;
  }
  if (qty === 0) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="shrink-0"
        onClick={() => onChange(1)}
      >
        Add
      </Button>
    );
  }
  return (
    <div className="shrink-0">
      <QuantityStepper value={qty} min={0} max={maxAdd} onChange={onChange} />
    </div>
  );
}

function ChangeAddressDialog({
  addresses,
  governorates,
  addressLimit,
  draftAddress,
  onApply,
}: {
  addresses: SavedAddress[];
  governorates: Governorate[];
  addressLimit: number;
  draftAddress: DraftAddress | null;
  onApply: (address: DraftAddress) => void;
}) {
  const [open, setOpen] = useState(false);
  const [openCount, setOpenCount] = useState(0);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setOpenCount((c) => c + 1);
        setOpen(next);
      }}
    >
      <DialogTrigger render={<Button type="button" variant="outline" size="sm" />}>
        Change address
      </DialogTrigger>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-lg">
        <DialogHeader className="pr-8">
          <DialogTitle>Change delivery address</DialogTitle>
          <DialogDescription>
            Choose or enter a delivery address, then save your order changes.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <ChangeAddressForm
            key={openCount}
            addresses={addresses}
            governorates={governorates}
            addressLimit={addressLimit}
            draftAddress={draftAddress}
            onApply={(nextAddress) => {
              onApply(nextAddress);
              setOpen(false);
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ChangeAddressForm({
  addresses,
  governorates,
  addressLimit,
  draftAddress,
  onApply,
}: {
  addresses: SavedAddress[];
  governorates: Governorate[];
  addressLimit: number;
  draftAddress: DraftAddress | null;
  onApply: (address: DraftAddress) => void;
}) {
  const [choice, setChoice] = useState(() => {
    if (draftAddress?.mode === "saved") return draftAddress.addressId;
    if (draftAddress?.mode === "new") return NEW_ADDRESS;
    return addresses[0]?.id ?? NEW_ADDRESS;
  });
  const [fullName, setFullName] = useState(() =>
    draftAddress?.mode === "new" ? draftAddress.newAddress.fullName : "",
  );
  const [phone, setPhone] = useState(() =>
    draftAddress?.mode === "new" ? draftAddress.newAddress.phone : "",
  );
  const [governorateId, setGovernorateId] = useState(() =>
    draftAddress?.mode === "new" ? draftAddress.newAddress.governorateId : "",
  );
  const [addressText, setAddressText] = useState(() =>
    draftAddress?.mode === "new" ? draftAddress.newAddress.address : "",
  );
  const [saveAddress, setSaveAddress] = useState(() =>
    draftAddress?.mode === "new" ? draftAddress.saveAddress : false,
  );
  const [errors, setErrors] = useState<FieldErrors>({});

  const canSave = addresses.length < addressLimit;
  const usingNew = addresses.length === 0 || choice === NEW_ADDRESS;

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!usingNew) {
      const picked = addresses.find((a) => a.id === choice);
      if (!picked) {
        setErrors({ addressId: "Choose a saved address" });
        return;
      }
      onApply({
        mode: "saved",
        addressId: picked.id,
        customerName: picked.fullName,
        phone: picked.phone,
        addressLine: picked.address,
        governorate: picked.governorateName,
      });
      return;
    }

    const parsed = savedAddressBody.safeParse({
      fullName,
      phone,
      governorateId,
      address: addressText,
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error.issues, { nested: false }));
      return;
    }
    const govName = governorates.find((g) => g.id === parsed.data.governorateId)?.name ?? "";
    onApply({
      mode: "new",
      newAddress: parsed.data,
      saveAddress,
      governorate: govName,
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-1">
        {addresses.length > 0 ? (
          <SavedAddresses
            addresses={addresses}
            value={choice}
            onChange={(next) => {
              setChoice(next);
              setErrors({});
            }}
            error={errors.addressId}
          />
        ) : null}
        {usingNew ? (
          <FieldGroup>
            <Field data-invalid={Boolean(errors.fullName)}>
              <FieldLabel htmlFor="order-fullName">Full name</FieldLabel>
              <Input
                id="order-fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                aria-invalid={Boolean(errors.fullName)}
                autoComplete="name"
              />
              <FieldError>{errors.fullName}</FieldError>
            </Field>
            <Field data-invalid={Boolean(errors.phone)}>
              <FieldLabel htmlFor="order-phone">Mobile</FieldLabel>
              <Input
                id="order-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                aria-invalid={Boolean(errors.phone)}
                autoComplete="tel"
              />
              <FieldError>{errors.phone}</FieldError>
            </Field>
            <Field data-invalid={Boolean(errors.governorateId)}>
              <FieldLabel htmlFor="order-governorateId">Governorate</FieldLabel>
              <NativeSelect
                id="order-governorateId"
                value={governorateId}
                onChange={(e) => setGovernorateId(e.target.value)}
                aria-invalid={Boolean(errors.governorateId)}
                className="w-full"
              >
                <NativeSelectOption value="">
                  {governorates.length === 0 ? "No delivery areas available" : "Select governorate"}
                </NativeSelectOption>
                {governorates.map((g) => (
                  <NativeSelectOption key={g.id} value={g.id}>
                    {g.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <FieldError>{errors.governorateId}</FieldError>
            </Field>
            <Field data-invalid={Boolean(errors.address)}>
              <FieldLabel htmlFor="order-address">Address</FieldLabel>
              <Input
                id="order-address"
                value={addressText}
                onChange={(e) => setAddressText(e.target.value)}
                aria-invalid={Boolean(errors.address)}
                autoComplete="street-address"
              />
              <FieldError>{errors.address}</FieldError>
            </Field>
            {canSave ? (
              <Field orientation="horizontal">
                <Checkbox
                  id="order-saveAddress"
                  checked={saveAddress}
                  onCheckedChange={(checked) => setSaveAddress(checked)}
                />
                <FieldLabel htmlFor="order-saveAddress">Save this address</FieldLabel>
              </Field>
            ) : null}
          </FieldGroup>
        ) : null}
      </div>
      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
        <Button type="submit">Apply address</Button>
      </DialogFooter>
    </form>
  );
}

function ManageOrderCard({
  orderNumber,
  canEdit,
  hasChanges,
  saving,
  saved,
  saveError,
  onSave,
  onDiscard,
}: {
  orderNumber: string;
  canEdit: boolean;
  hasChanges: boolean;
  saving: boolean;
  saved: boolean;
  saveError: string | null;
  onSave: () => void;
  onDiscard: () => void;
}) {
  const cancelFetcher = useFetcher<typeof action>();
  const cancelState = useFormResult(cancelFetcher);

  return (
    <Card role="region" aria-label="Manage order">
      <CardHeader>
        <CardTitle className="text-lg">Manage order</CardTitle>
        <CardDescription>
          {canEdit
            ? "Your order hasn't been confirmed yet. Update items or delivery address, then click Save changes."
            : "Your order is confirmed and can no longer be edited, but you can still cancel it before it ships."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {canEdit ? (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" disabled={!hasChanges || saving} onClick={onSave}>
                {saving ? "Saving..." : "Save changes"}
              </Button>
              {hasChanges ? (
                <Button type="button" variant="outline" disabled={saving} onClick={onDiscard}>
                  Discard
                </Button>
              ) : null}
              {saved ? <FieldDescription role="status">Changes saved</FieldDescription> : null}
            </div>
            <FieldError>{saveError}</FieldError>
          </div>
        ) : null}

        <div className="flex flex-col gap-2">
          <AlertDialog>
            <AlertDialogTrigger
              render={
                <Button
                  type="button"
                  variant="destructive"
                  className="w-fit"
                  disabled={cancelState.busy || saving}
                />
              }
            >
              Cancel order
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Cancel this order?</AlertDialogTitle>
                <AlertDialogDescription>
                  Order {orderNumber} will be canceled and cannot be edited afterward.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep order</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  onClick={() => {
                    void cancelFetcher.submit({ intent: "cancel-order" }, { method: "post" });
                  }}
                >
                  Yes, cancel order
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <FieldError>{cancelState.error}</FieldError>
        </div>
      </CardContent>
    </Card>
  );
}

function ItemRow({
  item,
  orderNumber,
  canEdit,
  canRemove,
  maxQuantity,
  busy,
  onChangeQuantity,
}: {
  item: AccountOrderItem;
  orderNumber: string;
  canEdit: boolean;
  canRemove: boolean;
  maxQuantity: number;
  busy: boolean;
  onChangeQuantity: (quantity: number) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      <ul>
        <SummaryLine
          image={item.image}
          name={item.name}
          variant={item.variantLabel}
          quantity={item.quantity}
          lineTotal={item.lineTotal}
        />
      </ul>
      {canEdit ? (
        <div className="flex items-center justify-between gap-2">
          <QuantityStepper
            value={item.quantity}
            min={1}
            max={maxQuantity}
            disabled={busy}
            onChange={onChangeQuantity}
          />
          {canRemove ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Remove ${item.name}`}
              disabled={busy}
              onClick={() => onChangeQuantity(0)}
            >
              <HugeiconsIcon icon={Delete02Icon} />
            </Button>
          ) : null}
        </div>
      ) : null}
      {item.review ? <OrderItemReview review={item.review} /> : null}
      {item.reviewState === "available" ? (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button type="button" variant="outline" className="w-fit" />}>
            Write a review
          </DialogTrigger>
          <DialogContent className="max-h-[85svh] overflow-y-auto">
            <DialogHeader className="pr-8">
              <DialogTitle>Review {item.name}</DialogTitle>
              <DialogDescription className="sr-only">
                Rate and review this product
              </DialogDescription>
            </DialogHeader>
            <ReviewForm
              orderNumber={orderNumber}
              productSlug={item.productSlug}
              onClose={() => setOpen(false)}
            />
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}

export function ErrorBoundary() {
  return <AccountError notFound="Order not found" />;
}
