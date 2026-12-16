import { Cancel01Icon, ImageAdd01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  type AdminSettings,
  adminSettingsUploadInput,
  MAX_HERO_IMAGES,
  MAX_SOCIAL_LINKS,
  MAX_WHY_OX_ITEMS,
  SOCIAL_PLATFORM_LABELS,
  SOCIAL_PLATFORMS,
  type SocialLink,
  type WhyOxItem,
} from "@ox/backend/contracts";
import { type SyntheticEvent, useRef, useState } from "react";
import { data, Form, useNavigation, useSubmit } from "react-router";
import { AdminRouteError } from "~/components/admin/route-error";
import { PageHeader } from "~/components/layout/page-header";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { NativeSelect, NativeSelectOption } from "~/components/ui/native-select";
import { Textarea } from "~/components/ui/textarea";
import { getAdminSettings, saveAdminSettings } from "~/lib/admin-settings.server";
import { apiOrFieldErrors } from "~/lib/api-error.server";
import { type FieldErrors, fieldErrors, formText } from "~/lib/form";
import { ICON_IMAGE_ACCEPT, IMAGE_ACCEPT, iconFileError, imageFileError } from "~/lib/image-files";
import { adminTitle } from "~/lib/store-info";
import { firstUploadError } from "~/lib/uploads.server";
import { useFormResult } from "~/lib/use-form-result";
import { nextPickKey, useImagePicker } from "~/lib/use-image-picker";
import { cn } from "~/lib/utils";
import type { Route } from "./+types/settings";

export function meta(_: Route.MetaArgs) {
  return [{ title: adminTitle("Settings") }, { name: "robots", content: "noindex,nofollow" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  return getAdminSettings(request);
}

function readJsonStringArray(value: FormDataEntryValue | null): string[] {
  try {
    const parsed: unknown = JSON.parse(String(value ?? "[]"));
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function readJsonWhyOxItems(value: FormDataEntryValue | null): WhyOxItem[] {
  try {
    const parsed: unknown = JSON.parse(String(value ?? "[]"));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
      .map((item) => ({
        iconUrl: typeof item.iconUrl === "string" ? item.iconUrl : "",
        title: typeof item.title === "string" ? item.title : "",
        description: typeof item.description === "string" ? item.description : "",
      }));
  } catch {
    return [];
  }
}

function firstIconUploadError(files: File[], max: number, limitMessage: string): string | null {
  if (files.length > max) return limitMessage;
  for (const file of files) {
    const problem = iconFileError(file);
    if (problem) return problem;
  }
  return null;
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const text = formText(form);
  const errors: FieldErrors = {};

  const logoEntry = form.get("newLogoImage");
  const logoFile = logoEntry instanceof File && logoEntry.size > 0 ? logoEntry : undefined;
  if (logoFile) {
    const logoUploadError = iconFileError(logoFile);
    if (logoUploadError) errors.logoUrl = logoUploadError;
  }

  const whyOxImageEntry = form.get("newWhyOxImage");
  const whyOxImageFile =
    whyOxImageEntry instanceof File && whyOxImageEntry.size > 0 ? whyOxImageEntry : undefined;
  if (whyOxImageFile) {
    const whyOxImageUploadError = imageFileError(whyOxImageFile);
    if (whyOxImageUploadError) errors.whyOxImage = whyOxImageUploadError;
  }

  const heroFiles = form
    .getAll("newHeroImages")
    .filter((f): f is File => f instanceof File && f.size > 0);
  const heroUploadError = firstUploadError(
    heroFiles,
    MAX_HERO_IMAGES,
    `Add up to ${MAX_HERO_IMAGES} hero images`,
  );
  if (heroUploadError) errors.heroImages = heroUploadError;

  const iconFiles = form
    .getAll("newWhyOxIcons")
    .filter((f): f is File => f instanceof File && f.size > 0);
  const iconUploadError = firstIconUploadError(
    iconFiles,
    MAX_WHY_OX_ITEMS,
    `Add up to ${MAX_WHY_OX_ITEMS} icon images`,
  );
  if (iconUploadError) errors.whyOxItems = iconUploadError;

  const parsed = adminSettingsUploadInput.safeParse({
    whatsappNumber: text("whatsappNumber"),
    phone: text("phone"),
    email: text("email"),
    socialLinks: form.getAll("socialPlatform").map((platform, index) => ({
      platform: String(platform),
      url: String(form.getAll("socialUrl")[index] ?? ""),
    })),
    logoUrl: text("logoUrl"),
    whyOxImage: text("whyOxImage"),
    heroImages: readJsonStringArray(form.get("heroImages")),
    whyOxItems: readJsonWhyOxItems(form.get("whyOxItems")),
    returnPolicyText: text("returnPolicyText"),
    exchangePolicyText: text("exchangePolicyText"),
  });

  if (!parsed.success) {
    Object.assign(errors, { ...fieldErrors(parsed.error.issues), ...errors });
  }
  if (Object.keys(errors).length > 0 || !parsed.success) {
    return data({ ok: false, errors }, { status: 400 });
  }

  const result = await apiOrFieldErrors(
    () =>
      saveAdminSettings(request, parsed.data, {
        logoImage: logoFile,
        whyOxImage: whyOxImageFile,
        heroImages: heroFiles,
        whyOxIcons: iconFiles,
      }),
    {
      SAVE_FAILED: { form: "Couldn't save. Try again" },
      IMAGE_UPLOAD_FAILED: { form: "Couldn't upload images. Try again" },
    },
    { ok: false as const },
  );
  if (!result.ok) return result.response;
  return { ok: true, errors: {} as FieldErrors };
}

export default function Settings({ loaderData: settings, actionData }: Route.ComponentProps) {
  const navigation = useNavigation();
  const { busy: saving, errors: formErrors } = useFormResult({
    data: actionData,
    state: navigation.state,
  });
  const errors: Partial<FieldErrors> = formErrors;

  const [seen, setSeen] = useState(actionData);
  const [dirty, setDirty] = useState(false);
  if (seen !== actionData) {
    setSeen(actionData);
    setDirty(!actionData?.ok);
  }
  const saved = actionData?.ok === true && !dirty && !saving;

  return (
    <SettingsForm
      key={JSON.stringify(settings)}
      settings={settings}
      errors={errors}
      dirty={dirty}
      saving={saving}
      saved={saved}
      onDirty={() => setDirty(true)}
    />
  );
}

type WhyOxRow = {
  key: number;
  iconUrl: string;
  previewUrl: string;
  file?: File;
  title: string;
  description: string;
};

function SettingsForm({
  settings,
  errors,
  dirty,
  saving,
  saved,
  onDirty,
}: {
  settings: AdminSettings;
  errors: Partial<FieldErrors>;
  dirty: boolean;
  saving: boolean;
  saved: boolean;
  onDirty: () => void;
}) {
  const submit = useSubmit();
  const logoInputRef = useRef<HTMLInputElement>(null);
  const whyOxImageInputRef = useRef<HTMLInputElement>(null);
  const heroInputRef = useRef<HTMLInputElement>(null);

  const [logoState, setLogoState] = useState<{
    url: string;
    previewUrl: string;
    file?: File;
  }>(() => ({
    url: settings.logoUrl ?? "",
    previewUrl: settings.logoUrl ?? "",
  }));
  const [logoError, setLogoError] = useState<string | null>(null);

  const [whyOxImageState, setWhyOxImageState] = useState<{
    url: string;
    previewUrl: string;
    file?: File;
  }>(() => ({
    url: settings.whyOxImage ?? "",
    previewUrl: settings.whyOxImage ?? "",
  }));
  const [whyOxImageError, setWhyOxImageError] = useState<string | null>(null);

  function setLogoFile(file: File | undefined) {
    if (!file) return;
    const problem = iconFileError(file);
    if (problem) {
      setLogoError(problem);
      return;
    }
    setLogoError(null);
    const previewUrl = URL.createObjectURL(file);
    setLogoState((prev) => {
      if (prev.file && prev.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return { url: "", previewUrl, file };
    });
    onDirty();
  }

  function removeLogo() {
    setLogoError(null);
    setLogoState((prev) => {
      if (prev.file && prev.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return { url: "", previewUrl: "" };
    });
    onDirty();
  }

  function setWhyOxImageFile(file: File | undefined) {
    if (!file) return;
    const problem = imageFileError(file);
    if (problem) {
      setWhyOxImageError(problem);
      return;
    }
    setWhyOxImageError(null);
    const previewUrl = URL.createObjectURL(file);
    setWhyOxImageState((prev) => {
      if (prev.file && prev.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return { url: "", previewUrl, file };
    });
    onDirty();
  }

  function removeWhyOxImage() {
    setWhyOxImageError(null);
    setWhyOxImageState((prev) => {
      if (prev.file && prev.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return { url: "", previewUrl: "" };
    });
    onDirty();
  }

  const heroPicker = useImagePicker(
    () =>
      settings.heroImages.map((url) => ({
        key: nextPickKey(),
        url,
        alt: "",
      })),
    MAX_HERO_IMAGES,
    `You can add up to ${MAX_HERO_IMAGES} hero images`,
  );

  const [whyOxRows, setWhyOxRows] = useState<WhyOxRow[]>(() =>
    settings.whyOxItems.map((item) => ({
      key: nextPickKey(),
      iconUrl: item.iconUrl,
      previewUrl: item.iconUrl,
      title: item.title,
      description: item.description,
    })),
  );
  const [whyOxIconError, setWhyOxIconError] = useState<string | null>(null);

  function addWhyOxRow() {
    if (whyOxRows.length >= MAX_WHY_OX_ITEMS) return;
    setWhyOxRows((rows) => [
      ...rows,
      { key: nextPickKey(), iconUrl: "", previewUrl: "", title: "", description: "" },
    ]);
    onDirty();
  }

  function removeWhyOxRow(key: number) {
    setWhyOxIconError(null);
    setWhyOxRows((rows) => {
      const target = rows.find((r) => r.key === key);
      if (target?.file && target.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return rows.filter((r) => r.key !== key);
    });
    onDirty();
  }

  function updateWhyOxText(key: number, field: "title" | "description", value: string) {
    setWhyOxRows((rows) => rows.map((row) => (row.key === key ? { ...row, [field]: value } : row)));
    onDirty();
  }

  function setWhyOxIconFile(key: number, file: File | undefined) {
    if (!file) return;
    const problem = iconFileError(file);
    if (problem) {
      setWhyOxIconError(problem);
      return;
    }
    setWhyOxIconError(null);
    const previewUrl = URL.createObjectURL(file);
    setWhyOxRows((rows) =>
      rows.map((row) => {
        if (row.key !== key) return row;
        if (row.file && row.previewUrl) URL.revokeObjectURL(row.previewUrl);
        return { ...row, file, previewUrl, iconUrl: "" };
      }),
    );
    onDirty();
  }

  function removeWhyOxIcon(key: number) {
    setWhyOxIconError(null);
    setWhyOxRows((rows) =>
      rows.map((row) => {
        if (row.key !== key) return row;
        if (row.file && row.previewUrl) URL.revokeObjectURL(row.previewUrl);
        return { ...row, file: undefined, previewUrl: "", iconUrl: "" };
      }),
    );
    onDirty();
  }

  function onSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);

    if (logoState.file) {
      fd.set("logoUrl", "pending:0");
      fd.append("newLogoImage", logoState.file);
    } else {
      fd.set("logoUrl", logoState.url);
    }

    if (whyOxImageState.file) {
      fd.set("whyOxImage", "pending:0");
      fd.append("newWhyOxImage", whyOxImageState.file);
    } else {
      fd.set("whyOxImage", whyOxImageState.url);
    }

    let heroPendingIndex = 0;
    const heroUrls: string[] = [];
    for (const img of heroPicker.images) {
      if (img.file) {
        fd.append("newHeroImages", img.file);
        heroUrls.push(`pending:${heroPendingIndex++}`);
      } else {
        heroUrls.push(img.url);
      }
    }
    fd.set("heroImages", JSON.stringify(heroUrls));

    let iconPendingIndex = 0;
    const whyOxPayload: WhyOxItem[] = whyOxRows.map((row) => {
      if (row.file) {
        fd.append("newWhyOxIcons", row.file);
        return {
          iconUrl: `pending:${iconPendingIndex++}`,
          title: row.title,
          description: row.description,
        };
      }
      return {
        iconUrl: row.iconUrl,
        title: row.title,
        description: row.description,
      };
    });
    fd.set("whyOxItems", JSON.stringify(whyOxPayload));

    void submit(fd, { method: "post", encType: "multipart/form-data" });
  }

  return (
    <Form
      method="post"
      encType="multipart/form-data"
      noValidate
      className="flex flex-col gap-6"
      onChange={onDirty}
      onSubmit={onSubmit}
    >
      <PageHeader
        title="Settings"
        action={
          <div className="flex items-center gap-3">
            <p
              role={errors.form ? "alert" : "status"}
              className={cn(
                "hidden truncate sm:block sm:max-w-48",
                errors.form ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {errors.form ?? (saved ? "Saved" : "")}
            </p>
            <Button type="submit" disabled={!dirty || saving}>
              {saved ? "Saved" : "Save"}
            </Button>
          </div>
        }
      />

      <FieldError className="sm:hidden">{errors.form}</FieldError>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Logo</CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <input
                ref={logoInputRef}
                type="file"
                accept={ICON_IMAGE_ACCEPT}
                className="sr-only"
                onChange={(e) => {
                  setLogoFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              {logoState.previewUrl ? (
                <div className="relative flex items-center justify-center rounded-lg border bg-[#111111] p-6">
                  <img
                    src={logoState.previewUrl}
                    alt="Store logo preview"
                    className="h-14 w-auto object-contain"
                  />
                  <Button
                    type="button"
                    variant="destructive"
                    size="icon-xs"
                    aria-label="Remove logo"
                    className="absolute top-2 right-2"
                    onClick={removeLogo}
                  >
                    <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
                  </Button>
                </div>
              ) : (
                <FieldDescription>
                  No custom logo uploaded yet. The default logo will be used.
                </FieldDescription>
              )}
              <FieldError>{logoError ?? errors.logoUrl}</FieldError>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="w-fit"
                  onClick={() => logoInputRef.current?.click()}
                >
                  <HugeiconsIcon icon={ImageAdd01Icon} strokeWidth={1.5} data-icon="inline-start" />
                  {logoState.previewUrl ? "Replace logo" : "Add logo image"}
                </Button>
                {logoState.previewUrl ? (
                  <Button type="button" variant="outline" onClick={removeLogo}>
                    Remove logo
                  </Button>
                ) : null}
              </div>
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Hero background images</CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <input
                ref={heroInputRef}
                type="file"
                accept={IMAGE_ACCEPT}
                multiple
                className="sr-only"
                onChange={(e) => {
                  heroPicker.add(e.target.files);
                  if (e.target.files && e.target.files.length > 0) onDirty();
                  e.target.value = "";
                }}
              />
              {heroPicker.images.length > 0 ? (
                <div className="grid grid-cols-2 gap-3">
                  {heroPicker.images.map((img, index) => (
                    <div
                      key={img.key}
                      className="bg-muted relative aspect-video overflow-hidden rounded-lg border"
                    >
                      <img
                        src={img.url}
                        alt={`Hero background ${index + 1}`}
                        className="size-full object-cover"
                      />
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon-xs"
                        aria-label={`Remove hero image ${index + 1}`}
                        className="absolute top-1.5 right-1.5"
                        onClick={() => {
                          heroPicker.remove(img.key);
                          onDirty();
                        }}
                      >
                        <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <FieldDescription>
                  No custom hero images yet. The default hero background will be used.
                </FieldDescription>
              )}
              <FieldError>{heroPicker.error ?? errors.heroImages}</FieldError>
              <Button
                type="button"
                variant="outline"
                className="w-fit"
                disabled={heroPicker.images.length >= MAX_HERO_IMAGES}
                onClick={() => heroInputRef.current?.click()}
              >
                <HugeiconsIcon icon={ImageAdd01Icon} strokeWidth={1.5} data-icon="inline-start" />
                Add hero images
              </Button>
            </FieldGroup>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">Why OX section</CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field data-invalid={Boolean(whyOxImageError || errors.whyOxImage)}>
                <FieldLabel>Section image</FieldLabel>
                <input
                  ref={whyOxImageInputRef}
                  type="file"
                  accept={IMAGE_ACCEPT}
                  className="sr-only"
                  onChange={(e) => {
                    setWhyOxImageFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                {whyOxImageState.previewUrl ? (
                  <div className="bg-muted relative aspect-4/3 w-full max-w-sm overflow-hidden rounded-lg border">
                    <img
                      src={whyOxImageState.previewUrl}
                      alt="Why OX section preview"
                      className="size-full object-contain"
                    />
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon-xs"
                      aria-label="Remove Why OX section image"
                      className="absolute top-2 right-2"
                      onClick={removeWhyOxImage}
                    >
                      <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
                    </Button>
                  </div>
                ) : (
                  <FieldDescription>
                    No custom section image yet. The default Why OX photo will be used.
                  </FieldDescription>
                )}
                <FieldError>{whyOxImageError ?? errors.whyOxImage}</FieldError>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-fit"
                    onClick={() => whyOxImageInputRef.current?.click()}
                  >
                    <HugeiconsIcon
                      icon={ImageAdd01Icon}
                      strokeWidth={1.5}
                      data-icon="inline-start"
                    />
                    {whyOxImageState.previewUrl ? "Replace section image" : "Add section image"}
                  </Button>
                  {whyOxImageState.previewUrl ? (
                    <Button type="button" variant="outline" onClick={removeWhyOxImage}>
                      Remove section image
                    </Button>
                  ) : null}
                </div>
              </Field>

              {whyOxRows.length === 0 ? (
                <FieldDescription>
                  No custom Why OX items yet. Add up to {MAX_WHY_OX_ITEMS} items with an icon,
                  title, and description.
                </FieldDescription>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {whyOxRows.map((row, index) => {
                    const iconErr = errors[`whyOxItems.${index}.iconUrl`];
                    const titleErr = errors[`whyOxItems.${index}.title`];
                    const descErr = errors[`whyOxItems.${index}.description`];
                    return (
                      <div key={row.key} className="flex flex-col gap-4 rounded-lg border p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium">Item {index + 1}</span>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={`Remove Why OX item ${index + 1}`}
                            onClick={() => removeWhyOxRow(row.key)}
                          >
                            Remove
                          </Button>
                        </div>

                        <Field data-invalid={Boolean(iconErr)}>
                          <FieldLabel htmlFor={`whyOxIcon-${row.key}`}>Icon image</FieldLabel>
                          <div className="flex items-center gap-3">
                            <div className="bg-muted flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md border">
                              {row.previewUrl ? (
                                <img
                                  src={row.previewUrl}
                                  alt={`Why OX icon ${index + 1}`}
                                  className="size-8 object-contain"
                                />
                              ) : (
                                <HugeiconsIcon
                                  icon={ImageAdd01Icon}
                                  className="text-muted-foreground size-5"
                                  strokeWidth={1.5}
                                />
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Input
                                id={`whyOxIcon-${row.key}`}
                                type="file"
                                accept={ICON_IMAGE_ACCEPT}
                                className="max-w-56"
                                onChange={(e) => {
                                  setWhyOxIconFile(row.key, e.target.files?.[0]);
                                  e.target.value = "";
                                }}
                              />
                              {row.previewUrl ? (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  aria-label={`Remove icon for item ${index + 1}`}
                                  onClick={() => removeWhyOxIcon(row.key)}
                                >
                                  Delete icon
                                </Button>
                              ) : null}
                            </div>
                          </div>
                          <FieldError>{iconErr}</FieldError>
                        </Field>

                        <Field data-invalid={Boolean(titleErr)}>
                          <FieldLabel htmlFor={`whyOxTitle-${row.key}`}>Title</FieldLabel>
                          <Input
                            id={`whyOxTitle-${row.key}`}
                            aria-invalid={Boolean(titleErr)}
                            value={row.title}
                            onChange={(e) => updateWhyOxText(row.key, "title", e.target.value)}
                            placeholder="e.g. Heavy-Duty Durability"
                          />
                          <FieldError>{titleErr}</FieldError>
                        </Field>

                        <Field data-invalid={Boolean(descErr)}>
                          <FieldLabel htmlFor={`whyOxDesc-${row.key}`}>Description</FieldLabel>
                          <Textarea
                            id={`whyOxDesc-${row.key}`}
                            aria-invalid={Boolean(descErr)}
                            rows={2}
                            value={row.description}
                            onChange={(e) =>
                              updateWhyOxText(row.key, "description", e.target.value)
                            }
                            placeholder="Short description for this highlight"
                          />
                          <FieldError>{descErr}</FieldError>
                        </Field>
                      </div>
                    );
                  })}
                </div>
              )}
              <FieldError>{whyOxIconError ?? errors.whyOxItems}</FieldError>
              <Button
                type="button"
                variant="outline"
                className="w-fit"
                disabled={whyOxRows.length >= MAX_WHY_OX_ITEMS}
                onClick={addWhyOxRow}
              >
                Add Why OX item
              </Button>
            </FieldGroup>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2" dir="rtl">
          <CardHeader>
            <CardTitle className="text-right text-lg">سياسة الاسترجاع والاستبدال</CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup className="text-right">
              <Field data-invalid={Boolean(errors.returnPolicyText)}>
                <FieldLabel htmlFor="returnPolicyText">سياسة الاسترجاع</FieldLabel>
                <Textarea
                  id="returnPolicyText"
                  name="returnPolicyText"
                  dir="rtl"
                  className="text-right"
                  aria-invalid={Boolean(errors.returnPolicyText)}
                  rows={3}
                  defaultValue={settings.returnPolicyText ?? ""}
                  placeholder="أدخل سياسة الاسترجاع باللغة العربية..."
                />
                <FieldError>{errors.returnPolicyText}</FieldError>
              </Field>
              <Field data-invalid={Boolean(errors.exchangePolicyText)}>
                <FieldLabel htmlFor="exchangePolicyText">سياسة الاستبدال</FieldLabel>
                <Textarea
                  id="exchangePolicyText"
                  name="exchangePolicyText"
                  dir="rtl"
                  className="text-right"
                  aria-invalid={Boolean(errors.exchangePolicyText)}
                  rows={3}
                  defaultValue={settings.exchangePolicyText ?? ""}
                  placeholder="أدخل سياسة الاستبدال باللغة العربية..."
                />
                <FieldDescription>
                  تظهر في صفحة كل منتج وباقة. اتركه فارغاً لاستخدام النص الافتراضي.
                </FieldDescription>
                <FieldError>{errors.exchangePolicyText}</FieldError>
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Contact</CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field data-invalid={Boolean(errors.whatsappNumber)}>
                <FieldLabel htmlFor="whatsappNumber">WhatsApp number</FieldLabel>
                <Input
                  id="whatsappNumber"
                  aria-invalid={Boolean(errors.whatsappNumber)}
                  name="whatsappNumber"
                  type="tel"
                  inputMode="tel"
                  defaultValue={settings.whatsappNumber ?? ""}
                  placeholder="01012345678"
                />
                <FieldError>{errors.whatsappNumber}</FieldError>
              </Field>
              <Field data-invalid={Boolean(errors.phone)}>
                <FieldLabel htmlFor="phone">Phone</FieldLabel>
                <Input
                  id="phone"
                  aria-invalid={Boolean(errors.phone)}
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  defaultValue={settings.phone ?? ""}
                  placeholder="01012345678"
                />
                <FieldError>{errors.phone}</FieldError>
              </Field>
              <Field data-invalid={Boolean(errors.email)}>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input
                  id="email"
                  aria-invalid={Boolean(errors.email)}
                  name="email"
                  type="email"
                  defaultValue={settings.email ?? ""}
                />
                <FieldError>{errors.email}</FieldError>
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Social</CardTitle>
          </CardHeader>
          <CardContent>
            <SocialLinksEditor initial={settings.socialLinks} errors={errors} onChange={onDirty} />
          </CardContent>
        </Card>
      </div>
    </Form>
  );
}

export function ErrorBoundary() {
  return (
    <AdminRouteError title="Settings" message="Couldn't load settings" retry="/admin/settings" />
  );
}

type SocialRow = SocialLink & { key: number };

function SocialLinksEditor({
  initial,
  errors,
  onChange,
}: {
  initial: SocialLink[];
  errors: Partial<FieldErrors>;
  onChange: () => void;
}) {
  const [rows, setRows] = useState<SocialRow[]>(() =>
    initial.map((link, index) => ({ ...link, key: index })),
  );
  const [nextKey, setNextKey] = useState(initial.length);

  const add = () => {
    const used = new Set(rows.map((row) => row.platform));
    const platform = SOCIAL_PLATFORMS.find((p) => !used.has(p)) ?? "website";
    setRows([...rows, { key: nextKey, platform, url: "" }]);
    setNextKey(nextKey + 1);
    onChange();
  };
  const remove = (key: number) => {
    setRows(rows.filter((row) => row.key !== key));
    onChange();
  };

  return (
    <FieldGroup>
      {rows.length === 0 && (
        <FieldDescription>No social links yet. They show in the footer.</FieldDescription>
      )}
      {rows.map((row, index) => {
        const urlError = errors[`socialLinks.${index}.url`];
        const platformError = errors[`socialLinks.${index}.platform`];
        return (
          <Field key={row.key} data-invalid={Boolean(urlError || platformError)}>
            <FieldLabel htmlFor={`socialUrl-${row.key}`} className="sr-only">
              Social link {index + 1}
            </FieldLabel>
            <div className="flex flex-col gap-2 sm:flex-row">
              <NativeSelect
                aria-label={`Platform for link ${index + 1}`}
                name="socialPlatform"
                defaultValue={row.platform}
                className="sm:w-40"
              >
                {SOCIAL_PLATFORMS.map((platform) => (
                  <NativeSelectOption key={platform} value={platform}>
                    {SOCIAL_PLATFORM_LABELS[platform]}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <Input
                id={`socialUrl-${row.key}`}
                name="socialUrl"
                type="url"
                aria-invalid={Boolean(urlError)}
                defaultValue={row.url}
                placeholder="https://…"
                className="flex-1"
              />
              <Button
                type="button"
                variant="outline"
                aria-label={`Remove link ${index + 1}`}
                onClick={() => remove(row.key)}
              >
                Remove
              </Button>
            </div>
            <FieldError>{urlError ?? platformError}</FieldError>
          </Field>
        );
      })}
      <FieldError>{errors.socialLinks}</FieldError>
      <Button
        type="button"
        variant="outline"
        className="w-fit"
        disabled={rows.length >= MAX_SOCIAL_LINKS}
        onClick={add}
      >
        Add social link
      </Button>
    </FieldGroup>
  );
}
