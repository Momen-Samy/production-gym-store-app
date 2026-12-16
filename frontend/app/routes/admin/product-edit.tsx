import { Add01Icon, Cancel01Icon, Delete02Icon, ImageAdd01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  adminProductInput,
  MAX_PRODUCT_IMAGES,
  MAX_PRODUCT_VARIANTS,
  PRODUCT_SIZES,
  type ProductSize,
  SUBLIST_PAGE_SIZE,
} from "@ox/backend/contracts";
import { useRef, useState } from "react";
import { data, Form, redirect, useNavigation, useSubmit } from "react-router";
import { ColorsDialog } from "~/components/admin/colors-dialog";
import { AdminRouteError } from "~/components/admin/route-error";
import { SortableList } from "~/components/admin/sortable-list";
import { ActiveBadge } from "~/components/admin/status-badge";
import { BackLink } from "~/components/layout/back-link";
import { PageHeader } from "~/components/layout/page-header";
import { Pagination } from "~/components/layout/pagination";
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
import { Button } from "~/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { Item, ItemActions, ItemContent, ItemMedia, ItemTitle } from "~/components/ui/item";
import { NativeSelect } from "~/components/ui/native-select";
import { Switch } from "~/components/ui/switch";
import { Textarea } from "~/components/ui/textarea";
import { deleteAdminProduct, getAdminProduct, saveAdminProduct } from "~/lib/admin-products.server";
import { ApiError, apiOrFieldErrors } from "~/lib/api-error.server";
import { badRequest, type FieldErrors, fieldErrors, formBool, formText } from "~/lib/form";
import { IMAGE_ACCEPT } from "~/lib/image-files";
import { parseEGP, toEGPInput } from "~/lib/money";
import { adminTitle } from "~/lib/store-info";
import { firstUploadError } from "~/lib/uploads.server";
import { nextPickKey, useImagePicker } from "~/lib/use-image-picker";
import type { Route } from "./+types/product-edit";

export function meta({ params }: Route.MetaArgs) {
  const title = params.id === "new" ? "Add product" : "Edit product";
  return [{ title: adminTitle(title) }, { name: "robots", content: "noindex,nofollow" }];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  return getAdminProduct(request, params.id);
}

function readJson<T>(value: FormDataEntryValue | null): T[] {
  try {
    const parsed: unknown = JSON.parse(String(value ?? "[]"));
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

type ImageEntry = { url?: string; upload?: number; alt?: string };

const PENDING_PREFIX = "pending:";

const SIZE_LABELS: Record<ProductSize, string> = {
  "x-small": "X-Small",
  small: "Small",
  medium: "Medium",
  large: "Large",
  "x-large": "X-Large",
  standard: "Standard",
};

export async function action({ request, params }: Route.ActionArgs) {
  const form = await request.formData();
  const text = formText(form);
  if (text("intent") === "delete") {
    if (params.id === "new") return redirect("/admin/products");
    try {
      await deleteAdminProduct(request, params.id);
      return redirect("/admin/products");
    } catch (error) {
      if (error instanceof ApiError) {
        return data({ error: error.message, errors: {} as FieldErrors }, { status: error.status });
      }
      throw error;
    }
  }

  const errors: FieldErrors = {};

  const files = form.getAll("newImages").filter((f): f is File => f instanceof File);
  const entries = readJson<ImageEntry>(form.get("images"));
  const uploadError = firstUploadError(
    files,
    MAX_PRODUCT_IMAGES,
    `Add up to ${MAX_PRODUCT_IMAGES} images`,
  );
  if (uploadError) errors.images = uploadError;

  const price = parseEGP(text("price"));
  const rawSale = text("salePrice").trim();
  const salePrice = rawSale === "" ? null : parseEGP(rawSale);
  if (price === null) errors.price = "Enter a price";
  if (salePrice === null && rawSale !== "") errors.salePrice = "Enter a price";

  const parsed = adminProductInput.safeParse({
    name: text("name"),
    categorySlug: text("categorySlug"),
    description: text("description"),
    price: price ?? 0,
    salePrice: salePrice ?? null,
    active: formBool(form, "active"),
    variants: readJson<
      Partial<{ id: string; size: string; color: string; stock: string; active: boolean }>
    >(form.get("variants")).map((v) => ({
      ...(typeof v.id === "string" && v.id.length > 0 && { id: v.id }),
      size: v.size ?? "",
      color: v.color ?? "",
      stock: String(v.stock).trim() === "" ? Number.NaN : Number(v.stock),
      active: Boolean(v.active ?? true),
    })),
    images: entries.map((e) => ({
      url: e.upload === undefined ? (e.url ?? "") : `${PENDING_PREFIX}${e.upload}`,
      alt: e.alt ?? "",
    })),
  });

  if (!parsed.success) {
    Object.assign(errors, { ...fieldErrors(parsed.error.issues), ...errors });
  }
  if (Object.keys(errors).length > 0 || !parsed.success) return badRequest(errors);

  const id = params.id === "new" ? null : params.id;
  const result = await apiOrFieldErrors(() => saveAdminProduct(request, id, parsed.data, files), {
    INVALID_DISCOUNT_PRICE: { salePrice: "Sale price must be less than price" },
    IMAGE_UPLOAD_FAILED: { images: "Couldn't upload the images. Nothing was saved; try again." },
  });
  if (!result.ok) return result.response;
  return redirect("/admin/products");
}

type VariantRow = {
  key: number;
  id?: string;
  size: ProductSize;
  color: string;
  stock: string;
  active: boolean;
};

const nextKey = nextPickKey;

export default function ProductEdit({ loaderData, actionData }: Route.ComponentProps) {
  const { product, categories, colors } = loaderData;
  const errors: Partial<FieldErrors> = actionData?.errors ?? {};
  const formError =
    actionData && "error" in actionData && typeof actionData.error === "string"
      ? actionData.error
      : null;
  const canDelete = product !== null;
  const navigation = useNavigation();
  const saving = navigation.state === "submitting";

  const availableColors = colors.length > 0 ? colors.map((c) => c.name) : ["standard"];
  const defaultColor = availableColors.includes("standard")
    ? "standard"
    : (availableColors[0] ?? "standard");

  const [name, setName] = useState(product?.name ?? "");
  const [active, setActive] = useState(product?.active ?? true);
  const [variants, setVariants] = useState<VariantRow[]>(
    () =>
      product?.variants.map((v) => ({
        key: nextKey(),
        id: v.id,
        size: v.size,
        color: v.color,
        stock: String(v.stock),
        active: v.active,
      })) ?? [{ key: nextKey(), size: "standard", color: defaultColor, stock: "0", active: true }],
  );
  const picker = useImagePicker(
    () => product?.images.map((i) => ({ ...i, key: nextKey() })) ?? [],
    MAX_PRODUCT_IMAGES,
    `Add up to ${MAX_PRODUCT_IMAGES} images`,
  );
  const { images } = picker;
  const fileInput = useRef<HTMLInputElement>(null);
  const submit = useSubmit();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    const entries: ImageEntry[] = [];
    let uploads = 0;
    for (const img of images) {
      if (img.file) {
        fd.append("newImages", img.file);
        entries.push({ upload: uploads++, alt: img.alt });
      } else {
        entries.push({ url: img.url, alt: img.alt });
      }
    }
    fd.set("images", JSON.stringify(entries));
    void submit(fd, { method: "post", encType: "multipart/form-data" });
  }

  function onDelete() {
    void submit({ intent: "delete" }, { method: "post" });
  }

  const [variantPage, setVariantPage] = useState(1);
  const variantPageCount = Math.max(1, Math.ceil(variants.length / SUBLIST_PAGE_SIZE));
  const shownPage = Math.min(variantPage, variantPageCount);
  const firstShown = (shownPage - 1) * SUBLIST_PAGE_SIZE;
  const shownVariants = variants.slice(firstShown, firstShown + SUBLIST_PAGE_SIZE);

  const setVariant = (key: number, patch: Partial<VariantRow>) =>
    setVariants((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const variantError =
    errors.variants ??
    variants
      .map((_, i) =>
        ["size", "color", "stock"].map((f) => errors[`variants.${i}.${f}`]).find(Boolean),
      )
      .find(Boolean);

  return (
    <Form
      method="post"
      encType="multipart/form-data"
      onSubmit={onSubmit}
      className="flex flex-col gap-6"
      noValidate
    >
      <BackLink to="/admin/products">Products</BackLink>
      <PageHeader
        title={product ? "Edit product" : "Add product"}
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
                    <AlertDialogTitle>Delete this product?</AlertDialogTitle>
                    <AlertDialogDescription>
                      If this product is not used in any orders or bundles, it will be permanently
                      deleted along with its images. Otherwise, it will be deactivated to preserve
                      order and bundle history.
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

      <input
        type="hidden"
        name="variants"
        value={JSON.stringify(variants.map(({ key: _, ...v }) => v))}
      />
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

                <Field data-invalid={Boolean(errors.categorySlug)}>
                  <FieldLabel htmlFor="categorySlug">Category</FieldLabel>
                  <NativeSelect
                    id="categorySlug"
                    aria-invalid={Boolean(errors.categorySlug)}
                    name="categorySlug"
                    defaultValue={product?.categorySlug ?? ""}
                    className="w-full"
                  >
                    <option value="" disabled>
                      Choose
                    </option>
                    {categories.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </NativeSelect>
                  <FieldError>{errors.categorySlug}</FieldError>
                </Field>

                <Field data-invalid={Boolean(errors.description)}>
                  <FieldLabel htmlFor="description">Description</FieldLabel>
                  <Textarea
                    id="description"
                    aria-invalid={Boolean(errors.description)}
                    name="description"
                    rows={5}
                    defaultValue={product?.description ?? ""}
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
                      defaultValue={toEGPInput(product?.price)}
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
                      defaultValue={toEGPInput(product?.salePrice)}
                    />
                    <FieldError>{errors.salePrice}</FieldError>
                  </Field>
                </FieldGroup>
              </FieldGroup>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Variants</CardTitle>
              <CardAction>
                <ColorsDialog colors={colors} triggerLabel="Manage colors" triggerSize="sm" />
              </CardAction>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                {shownVariants.map((v, n) => {
                  const i = firstShown + n;
                  const err = (f: string) => Boolean(errors[`variants.${i}.${f}`]);
                  const colorOptions = availableColors.includes(v.color)
                    ? availableColors
                    : [...availableColors, v.color];
                  return (
                    <FieldSet key={v.key}>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <FieldLegend variant="label" className="mb-0">
                            Variant {i + 1}
                          </FieldLegend>
                          <ActiveBadge active={v.active} />
                        </div>
                        <div className="flex items-center gap-2">
                          <FieldLabel htmlFor={`active-${i}`}>Active</FieldLabel>
                          <Switch
                            id={`active-${i}`}
                            checked={v.active}
                            onCheckedChange={(checked) => setVariant(v.key, { active: checked })}
                          />
                        </div>
                      </div>
                      <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <Field data-invalid={err("size")}>
                          <FieldLabel htmlFor={`size-${i}`}>Size</FieldLabel>
                          <NativeSelect
                            id={`size-${i}`}
                            value={v.size}
                            onChange={(e) =>
                              setVariant(v.key, { size: e.target.value as ProductSize })
                            }
                            aria-invalid={err("size")}
                            className="w-full"
                          >
                            {PRODUCT_SIZES.map((s) => (
                              <option key={s} value={s}>
                                {SIZE_LABELS[s]}
                              </option>
                            ))}
                          </NativeSelect>
                        </Field>
                        <Field data-invalid={err("color")}>
                          <FieldLabel htmlFor={`color-${i}`}>Color</FieldLabel>
                          <NativeSelect
                            id={`color-${i}`}
                            value={v.color}
                            onChange={(e) => setVariant(v.key, { color: e.target.value })}
                            aria-invalid={err("color")}
                            className="w-full capitalize"
                          >
                            {colorOptions.map((c) => (
                              <option key={c} value={c} className="capitalize">
                                {c}
                              </option>
                            ))}
                          </NativeSelect>
                        </Field>
                        <Field data-invalid={err("stock")}>
                          <FieldLabel htmlFor={`stock-${i}`}>Stock</FieldLabel>
                          <Input
                            id={`stock-${i}`}
                            value={v.stock}
                            inputMode="numeric"
                            onChange={(e) => setVariant(v.key, { stock: e.target.value })}
                            aria-invalid={err("stock")}
                          />
                        </Field>
                      </FieldGroup>
                      <Button
                        type="button"
                        variant="ghost"
                        className="w-fit"
                        disabled={variants.length === 1}
                        onClick={() => setVariants((rows) => rows.filter((r) => r.key !== v.key))}
                      >
                        <HugeiconsIcon
                          icon={Delete02Icon}
                          strokeWidth={1.5}
                          data-icon="inline-start"
                        />
                        Remove variant {i + 1}
                      </Button>
                    </FieldSet>
                  );
                })}
                <Pagination
                  label="Variant pages"
                  page={shownPage}
                  pageCount={variantPageCount}
                  onPage={setVariantPage}
                />
                <FieldError>{variantError}</FieldError>
                <Button
                  type="button"
                  variant="outline"
                  className="w-fit"
                  disabled={variants.length >= MAX_PRODUCT_VARIANTS}
                  onClick={() => {
                    setVariants((rows) => [
                      ...rows,
                      {
                        key: nextKey(),
                        size: "standard",
                        color: defaultColor,
                        stock: "0",
                        active: true,
                      },
                    ]);
                    setVariantPage(Math.ceil((variants.length + 1) / SUBLIST_PAGE_SIZE));
                  }}
                >
                  <HugeiconsIcon icon={Add01Icon} strokeWidth={1.5} data-icon="inline-start" />
                  Add variant
                </Button>
              </FieldGroup>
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
              <CardTitle className="text-lg">Images</CardTitle>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                {images.length > 0 && (
                  <SortableList
                    items={images}
                    onMove={picker.move}
                    label={(i) => `Reorder image ${i + 1}`}
                    renderItem={(img, i) => (
                      <Item size="sm" className="flex-1">
                        <ItemMedia variant="image" className="size-16">
                          <img src={img.url} alt="" width={64} height={64} draggable={false} />
                        </ItemMedia>
                        <ItemContent>
                          <ItemTitle>{i === 0 ? "Main" : `Image ${i + 1}`}</ItemTitle>
                        </ItemContent>
                        <ItemActions>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove image ${i + 1}`}
                            onClick={() => picker.remove(img.key)}
                          >
                            <HugeiconsIcon icon={Cancel01Icon} strokeWidth={1.5} />
                          </Button>
                        </ItemActions>
                      </Item>
                    )}
                  />
                )}
                <input
                  ref={fileInput}
                  type="file"
                  accept={IMAGE_ACCEPT}
                  multiple
                  className="sr-only"
                  tabIndex={-1}
                  aria-label="Choose images"
                  onChange={(e) => {
                    picker.add(e.target.files, name);
                    e.target.value = "";
                  }}
                />
                <Field data-invalid={Boolean(picker.error ?? errors.images)}>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileInput.current?.click()}
                    disabled={images.length >= MAX_PRODUCT_IMAGES}
                  >
                    <HugeiconsIcon
                      icon={ImageAdd01Icon}
                      strokeWidth={1.5}
                      data-icon="inline-start"
                    />
                    Add images
                  </Button>
                  <FieldError>{picker.error ?? errors.images}</FieldError>
                </Field>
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
      title="Product"
      message="Couldn't load the product"
      back={{ to: "/admin/products", label: "Products" }}
      retry="/admin/products"
      notFound={{ message: "Product not found", to: "/admin/products", label: "Back to products" }}
    />
  );
}
