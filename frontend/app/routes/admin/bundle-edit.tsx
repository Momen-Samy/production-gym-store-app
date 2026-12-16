import { Cancel01Icon, Delete02Icon, ImageAdd01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  type AdminBundleSelectableVariant,
  adminBundleInput,
  MAX_BUNDLE_IMAGES,
} from "@ox/backend/contracts";
import { useMemo, useRef, useState } from "react";
import { data, Form, redirect, useNavigation, useSubmit } from "react-router";
import { AdminRouteError } from "~/components/admin/route-error";
import { BackLink } from "~/components/layout/back-link";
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
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Checkbox } from "~/components/ui/checkbox";
import { Empty, EmptyHeader, EmptyTitle } from "~/components/ui/empty";
import { Field, FieldError, FieldGroup, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { Item, ItemActions, ItemContent, ItemMedia, ItemTitle } from "~/components/ui/item";
import { NativeSelect } from "~/components/ui/native-select";
import { Separator } from "~/components/ui/separator";
import { Switch } from "~/components/ui/switch";
import { Textarea } from "~/components/ui/textarea";
import { deleteAdminBundle, getAdminBundle, saveAdminBundle } from "~/lib/admin-bundles.server";
import { ApiError, apiOrFieldErrors } from "~/lib/api-error.server";
import { badRequest, type FieldErrors, fieldErrors, formBool, formText } from "~/lib/form";
import { pluralize } from "~/lib/format";
import { IMAGE_ACCEPT } from "~/lib/image-files";
import { parseEGP, toEGPInput } from "~/lib/money";
import { adminTitle } from "~/lib/store-info";
import { firstUploadError } from "~/lib/uploads.server";
import { nextPickKey, useImagePicker } from "~/lib/use-image-picker";
import type { Route } from "./+types/bundle-edit";

export function meta({ params }: Route.MetaArgs) {
  const title = params.id === "new" ? "Add bundle" : "Edit bundle";
  return [{ title: adminTitle(title) }, { name: "robots", content: "noindex,nofollow" }];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  return getAdminBundle(request, params.id);
}

function readJsonArray(value: FormDataEntryValue | null): string[] {
  try {
    const parsed: unknown = JSON.parse(String(value ?? "[]"));
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function readJsonBundleImage(
  value: FormDataEntryValue | null,
): { url: string; alt: string } | null {
  try {
    const parsed: unknown = JSON.parse(String(value ?? "null"));
    if (
      parsed &&
      typeof parsed === "object" &&
      "url" in parsed &&
      typeof parsed.url === "string" &&
      parsed.url.length > 0
    ) {
      const alt = "alt" in parsed && typeof parsed.alt === "string" ? parsed.alt : "";
      return { url: parsed.url, alt };
    }
    return null;
  } catch {
    return null;
  }
}

function formatVariantLabel(v: AdminBundleSelectableVariant): string {
  const parts = [v.size, v.color].filter((part) => part !== "standard");
  return parts.length > 0 ? parts.join(" / ") : "Standard";
}

export async function action({ request, params }: Route.ActionArgs) {
  const form = await request.formData();
  const text = formText(form);
  if (text("intent") === "delete") {
    if (params.id === "new") return redirect("/admin/bundles");
    try {
      await deleteAdminBundle(request, params.id);
      return redirect("/admin/bundles");
    } catch (error) {
      if (error instanceof ApiError) {
        return data({ error: error.message, errors: {} as FieldErrors }, { status: error.status });
      }
      throw error;
    }
  }

  const errors: FieldErrors = {};
  const files = form
    .getAll("newBundleImage")
    .filter((f): f is File => f instanceof File && f.size > 0);
  const uploadError = firstUploadError(
    files,
    MAX_BUNDLE_IMAGES,
    `Add up to ${MAX_BUNDLE_IMAGES} main bundle image`,
  );
  if (uploadError) errors.bundleImage = uploadError;

  const price = parseEGP(text("price"));
  const rawSale = text("salePrice").trim();
  const salePrice = rawSale === "" ? null : parseEGP(rawSale);
  if (price === null) errors.price = "Enter a price";
  if (salePrice === null && rawSale !== "") errors.salePrice = "Enter a price";

  const rawBundleImage = readJsonBundleImage(form.get("bundleImage"));
  const bundleImage = files.length > 0 ? { url: "pending:0", alt: text("name") } : rawBundleImage;

  const parsed = adminBundleInput.safeParse({
    name: text("name"),
    collection: text("collection"),
    description: text("description"),
    price: price ?? 0,
    salePrice: salePrice ?? null,
    active: formBool(form, "active"),
    variantIds: readJsonArray(form.get("variantIds")),
    bundleImage,
  });

  if (!parsed.success) {
    Object.assign(errors, { ...fieldErrors(parsed.error.issues), ...errors });
  }
  if (Object.keys(errors).length > 0 || !parsed.success) return badRequest(errors);

  const id = params.id === "new" ? null : params.id;
  const result = await apiOrFieldErrors(
    () => saveAdminBundle(request, id, parsed.data, files[0] ?? null),
    {
      INVALID_DISCOUNT_PRICE: { salePrice: "Sale price must be less than price" },
      VARIANT_NOT_FOUND: { variantIds: "One or more selected variants no longer exist" },
      IMAGE_UPLOAD_FAILED: {
        bundleImage: "Couldn't upload the image. Nothing was saved; try again.",
      },
    },
  );
  if (!result.ok) return result.response;
  return redirect("/admin/bundles");
}

const nextKey = nextPickKey;

export default function BundleEdit({ loaderData, actionData }: Route.ComponentProps) {
  const { bundle, collections, products } = loaderData;
  const errors: Partial<FieldErrors> = actionData?.errors ?? {};
  const formError =
    actionData && "error" in actionData && typeof actionData.error === "string"
      ? actionData.error
      : null;
  const canDelete = bundle?.active;
  const navigation = useNavigation();
  const saving = navigation.state === "submitting";

  const [name, setName] = useState(bundle?.name ?? "");
  const [active, setActive] = useState(bundle?.active ?? true);
  const [selectedVariantIds, setSelectedVariantIds] = useState<string[]>(
    () => bundle?.selectedVariantIds ?? [],
  );
  const [productQuery, setProductQuery] = useState("");

  const picker = useImagePicker(
    () =>
      bundle?.bundleImage
        ? [{ key: nextKey(), url: bundle.bundleImage.url, alt: bundle.bundleImage.alt }]
        : [],
    MAX_BUNDLE_IMAGES,
    `Add up to ${MAX_BUNDLE_IMAGES} main bundle image`,
  );
  const { images } = picker;
  const mainBundleImage = images[0] ?? null;
  const fileInput = useRef<HTMLInputElement>(null);
  const submit = useSubmit();

  const selectedSet = useMemo(() => new Set(selectedVariantIds), [selectedVariantIds]);

  const selectedProducts = useMemo(
    () => products.filter((p) => p.variants.some((v) => selectedSet.has(v.id))),
    [products, selectedSet],
  );

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.collectionName.toLowerCase().includes(q) ||
        p.variants.some((v) => formatVariantLabel(v).toLowerCase().includes(q)),
    );
  }, [products, productQuery]);

  function toggleVariant(variantId: string, checked: boolean) {
    setSelectedVariantIds((prev) => {
      if (checked) {
        return prev.includes(variantId) ? prev : [...prev, variantId];
      }
      return prev.filter((id) => id !== variantId);
    });
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    if (mainBundleImage?.file) {
      fd.append("newBundleImage", mainBundleImage.file);
      fd.set("bundleImage", JSON.stringify({ url: "pending:0", alt: mainBundleImage.alt }));
    } else if (mainBundleImage) {
      fd.set("bundleImage", JSON.stringify({ url: mainBundleImage.url, alt: mainBundleImage.alt }));
    } else {
      fd.set("bundleImage", "null");
    }
    fd.set("variantIds", JSON.stringify(selectedVariantIds));
    void submit(fd, { method: "post", encType: "multipart/form-data" });
  }

  function onDelete() {
    void submit({ intent: "delete" }, { method: "post" });
  }

  return (
    <Form
      method="post"
      encType="multipart/form-data"
      onSubmit={onSubmit}
      className="flex flex-col gap-6"
      noValidate
    >
      <BackLink to="/admin/bundles">Bundles</BackLink>
      <PageHeader
        title={bundle ? "Edit bundle" : "Add bundle"}
        action={
          <div className="flex items-center gap-2">
            {canDelete ? (
              <AlertDialog>
                <AlertDialogTrigger
                  render={
                    <Button type="button" variant="destructive" disabled={saving}>
                      <HugeiconsIcon
                        icon={Delete02Icon}
                        strokeWidth={1.5}
                        data-icon="inline-start"
                      />
                      Delete
                    </Button>
                  }
                />
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete this bundle?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This bundle will be deactivated and hidden from the store.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      type="button"
                      variant="destructive"
                      disabled={saving}
                      onClick={onDelete}
                    >
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : null}
            <Button type="submit" disabled={saving}>
              Save
            </Button>
          </div>
        }
      />
      {formError ? <FieldError>{formError}</FieldError> : null}

      <input type="hidden" name="variantIds" value={JSON.stringify(selectedVariantIds)} />
      <input type="hidden" name="active" value={String(active)} />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Details</CardTitle>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <Field data-invalid={Boolean(errors.name)}>
                  <FieldLabel htmlFor="name">Name</FieldLabel>
                  <Input
                    id="name"
                    aria-invalid={Boolean(errors.name)}
                    name="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                  <FieldError>{errors.name}</FieldError>
                </Field>

                <Field data-invalid={Boolean(errors.collection)}>
                  <FieldLabel htmlFor="collection">Collection</FieldLabel>
                  <NativeSelect
                    id="collection"
                    aria-invalid={Boolean(errors.collection)}
                    name="collection"
                    defaultValue={bundle?.collection ?? ""}
                    className="w-full"
                  >
                    <option value="" disabled>
                      Choose
                    </option>
                    {collections.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </NativeSelect>
                  <FieldError>{errors.collection}</FieldError>
                </Field>

                <Field data-invalid={Boolean(errors.description)}>
                  <FieldLabel htmlFor="description">Description</FieldLabel>
                  <Textarea
                    id="description"
                    aria-invalid={Boolean(errors.description)}
                    name="description"
                    rows={5}
                    defaultValue={bundle?.description ?? ""}
                  />
                  <FieldError>{errors.description}</FieldError>
                </Field>

                <FieldGroup className="grid grid-cols-1 sm:grid-cols-2">
                  <Field data-invalid={Boolean(errors.price)}>
                    <FieldLabel htmlFor="price">Price (EGP)</FieldLabel>
                    <Input
                      id="price"
                      aria-invalid={Boolean(errors.price)}
                      name="price"
                      inputMode="decimal"
                      defaultValue={toEGPInput(bundle?.price)}
                    />
                    <FieldError>{errors.price}</FieldError>
                  </Field>
                  <Field data-invalid={Boolean(errors.salePrice)}>
                    <FieldLabel htmlFor="salePrice">Sale price (EGP)</FieldLabel>
                    <Input
                      id="salePrice"
                      aria-invalid={Boolean(errors.salePrice)}
                      name="salePrice"
                      inputMode="decimal"
                      defaultValue={toEGPInput(bundle?.salePrice)}
                    />
                    <FieldError>{errors.salePrice}</FieldError>
                  </Field>
                </FieldGroup>
              </FieldGroup>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="max-sm:grid-cols-1">
              <CardTitle className="text-lg">Products & variants</CardTitle>
              <CardAction className="max-sm:col-start-1 max-sm:row-start-2 max-sm:justify-self-start">
                <Badge variant="outline" className="text-xs tabular-nums sm:text-sm">
                  {pluralize(selectedVariantIds.length, "variant")} /{" "}
                  {pluralize(selectedProducts.length, "product")}
                </Badge>
              </CardAction>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <Input
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
                placeholder="Filter products or variants..."
                aria-label="Filter products or variants"
              />

              {filteredProducts.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyTitle>
                      {products.length === 0 ? "No products available" : "No matching products"}
                    </EmptyTitle>
                  </EmptyHeader>
                </Empty>
              ) : (
                <div className="flex max-h-[34rem] flex-col gap-3 overflow-y-auto pr-1">
                  {filteredProducts.map((p) => {
                    const selectedCount = p.variants.filter((v) => selectedSet.has(v.id)).length;
                    return (
                      <div
                        key={p.id}
                        className={`flex flex-col gap-3 rounded-xl border p-4 ${
                          selectedCount > 0 ? "border-primary/50 bg-muted/20" : "border-border"
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-3">
                          {p.image ? (
                            <img
                              src={p.image}
                              alt=""
                              width={48}
                              height={48}
                              loading="lazy"
                              className="bg-surface size-12 shrink-0 rounded-lg object-cover"
                            />
                          ) : (
                            <span aria-hidden className="bg-surface size-12 shrink-0 rounded-lg" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold break-words">{p.name}</span>
                              <Badge variant="outline" className="text-xs">
                                {p.collectionName}
                              </Badge>
                              {!p.active ? (
                                <Badge variant="outline" className="text-xs">
                                  Inactive
                                </Badge>
                              ) : null}
                            </div>
                          </div>
                          {selectedCount > 0 ? (
                            <Badge className="shrink-0 text-xs tabular-nums">
                              {selectedCount} selected
                            </Badge>
                          ) : null}
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {p.variants.map((v) => {
                            const checked = selectedSet.has(v.id);
                            const checkboxId = `variant-${v.id}`;
                            return (
                              <label
                                key={v.id}
                                htmlFor={checkboxId}
                                className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 transition-colors ${
                                  checked
                                    ? "border-primary bg-primary/5"
                                    : "border-border hover:bg-muted/40"
                                } ${v.active ? "" : "opacity-60"}`}
                              >
                                <span className="flex min-w-0 items-center gap-2.5">
                                  <Checkbox
                                    id={checkboxId}
                                    checked={checked}
                                    onCheckedChange={(next) => toggleVariant(v.id, Boolean(next))}
                                  />
                                  <span className="truncate text-sm capitalize">
                                    {formatVariantLabel(v)}
                                  </span>
                                  {!v.active ? (
                                    <Badge variant="outline" className="h-4 px-1.5 text-xs">
                                      Inactive
                                    </Badge>
                                  ) : null}
                                </span>
                                <Badge
                                  variant={v.stock <= 0 ? "destructive" : "outline"}
                                  className="shrink-0 tabular-nums"
                                >
                                  {v.stock}
                                </Badge>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <FieldError>{errors.variantIds}</FieldError>
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Status</CardTitle>
            </CardHeader>
            <CardContent>
              <Field orientation="horizontal">
                <FieldLabel htmlFor="active">Active</FieldLabel>
                <Switch id="active" checked={active} onCheckedChange={setActive} />
              </Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Bundle image</CardTitle>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                {mainBundleImage ? (
                  <Item size="sm">
                    <ItemMedia variant="image" className="size-16">
                      <img
                        src={mainBundleImage.url}
                        alt=""
                        width={64}
                        height={64}
                        draggable={false}
                      />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>Main</ItemTitle>
                    </ItemContent>
                    <ItemActions>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Remove main bundle image"
                        onClick={() => picker.remove(mainBundleImage.key)}
                      >
                        <HugeiconsIcon icon={Cancel01Icon} strokeWidth={1.5} />
                      </Button>
                    </ItemActions>
                  </Item>
                ) : null}

                <input
                  ref={fileInput}
                  type="file"
                  accept={IMAGE_ACCEPT}
                  className="sr-only"
                  tabIndex={-1}
                  aria-label="Choose main bundle image"
                  onChange={(e) => {
                    picker.add(e.target.files, name);
                    e.target.value = "";
                  }}
                />

                {!mainBundleImage ? (
                  <Field data-invalid={Boolean(picker.error ?? errors.bundleImage)}>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileInput.current?.click()}
                    >
                      <HugeiconsIcon
                        icon={ImageAdd01Icon}
                        strokeWidth={1.5}
                        data-icon="inline-start"
                      />
                      Add bundle image
                    </Button>
                    <FieldError>{picker.error ?? errors.bundleImage}</FieldError>
                  </Field>
                ) : (
                  <FieldError>{picker.error ?? errors.bundleImage}</FieldError>
                )}

                <Separator />

                <div className="flex flex-col gap-2">
                  <span className="text-sm font-medium">Included product images</span>
                  {selectedProducts.filter((p) => p.image).length === 0 ? (
                    <p className="text-muted-foreground text-xs">
                      Main images from selected products are added automatically.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {selectedProducts
                        .filter((p) => p.image)
                        .map((p) => (
                          <Item key={p.id} size="sm" variant="muted">
                            <ItemMedia variant="image" className="size-12">
                              <img src={p.image ?? ""} alt="" width={48} height={48} />
                            </ItemMedia>
                            <ItemContent>
                              <ItemTitle className="text-xs break-words">{p.name}</ItemTitle>
                            </ItemContent>
                          </Item>
                        ))}
                    </div>
                  )}
                </div>
              </FieldGroup>
            </CardContent>
          </Card>
        </div>
      </div>
    </Form>
  );
}

export function ErrorBoundary() {
  return (
    <AdminRouteError
      title="Bundle"
      message="Couldn't load the bundle"
      back={{ to: "/admin/bundles", label: "Bundles" }}
      retry="/admin/bundles"
      notFound={{ message: "Bundle not found", to: "/admin/bundles", label: "Back to bundles" }}
    />
  );
}
