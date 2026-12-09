"use client";

import { blobatarUri } from "blobatar/uri";
import { ArrowLeft, Check, ImagePlus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "~/components/ui/alert-dialog";
import { Button, buttonVariants } from "~/components/ui/button";
import { Calendar } from "~/components/ui/calendar";
import { Field, FieldError } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "~/components/ui/popover";
import { Progress } from "~/components/ui/progress";
import { Slider } from "~/components/ui/slider";
import { toast } from "~/components/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group";
import {
  ProfileBlobatar,
  profileBlobatarTraits,
} from "~/app/_components/profile-avatar";
import { type StartPhone } from "~/lib/phone";
import { profilePhotoName } from "~/lib/profile-photo";
import { api } from "~/trpc/react";

export function notify(type: "success" | "error", title: string) {
  toast.add({ type, title });
}

/** Skip SSR for Base UI trees whose useId values diverge on hydrate. */
export function useHasMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  return mounted;
}

export type Place = {
  city: string;
  state: string;
  country: string;
};

export function mexicoToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
  }).format(new Date());
}

export function ageInYears(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  const [todayYear, todayMonth, todayDay] = mexicoToday()
    .split("-")
    .map(Number);
  if (!year || !month || !day || !todayYear || !todayMonth || !todayDay) {
    return null;
  }
  let age = todayYear - year;
  if (todayMonth < month || (todayMonth === month && todayDay < day)) {
    age -= 1;
  }
  return age;
}

const formSections = [
  "bg-surface-1!",
  "bg-surface-2!",
  "bg-surface-3!",
  "bg-surface-4!",
  "bg-surface-5!",
] as const;

export function formSectionClass(index: number) {
  return formSections[index % formSections.length] ?? formSections[0];
}

export function StartShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-secondary-background text-foreground min-h-dvh">
      <div className="bg-surface-3 mx-auto flex h-dvh w-full max-w-[430px] flex-col overflow-hidden px-4 pt-6 pb-8">
        {children}
      </div>
    </div>
  );
}

export function StepFrame({
  children,
  action,
}: {
  children: React.ReactNode;
  action: React.ReactNode;
}) {
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      <div className="shrink-0 pt-4">{action}</div>
    </>
  );
}

export function CornerActions({
  onConfirm,
  onBack,
  backHref = "/sign-up",
  pending,
  confirmDisabled = false,
}: {
  onConfirm: () => void;
  onBack?: () => void;
  backHref?: string;
  pending: boolean;
  confirmDisabled?: boolean;
}) {
  return (
    <div className="sticky top-0 z-10 mb-6 flex items-center justify-between bg-surface-3 py-2">
      {onBack ? (
        <Button
          type="button"
          size="icon"
          variant="neutral"
          className="bg-surface-4!"
          aria-label="Regresar"
          onClick={onBack}
        >
          <ArrowLeft />
        </Button>
      ) : (
        <Link
          href={backHref}
          aria-label="Regresar"
          className={buttonVariants({
            size: "icon",
            variant: "neutral",
            className: "bg-surface-4!",
          })}
        >
          <ArrowLeft />
        </Link>
      )}
      <Button
        type="button"
        size="icon"
        aria-label="Listo"
        className="bg-surface-2!"
        disabled={pending || confirmDisabled}
        onClick={onConfirm}
      >
        <Check />
      </Button>
    </div>
  );
}

const localeToggleItemClass =
  "bg-surface-5! text-foreground shadow-shadow data-pressed:translate-x-boxShadowX data-pressed:translate-y-boxShadowY data-pressed:bg-surface-2! data-pressed:shadow-none";

export function LocaleToggle({
  value,
  onChange,
}: {
  value: "en" | "es";
  onChange: (locale: "en" | "es") => void;
}) {
  return (
    <ToggleGroup
      value={[value === "en" ? "English" : "Spanish"]}
      onValueChange={(next) => {
        const choice = next[0];
        if (choice === "English" || choice === "Spanish") {
          onChange(choice === "English" ? "en" : "es");
        }
      }}
    >
      <ToggleGroupItem className={localeToggleItemClass} value="English">
        English
      </ToggleGroupItem>
      <ToggleGroupItem className={localeToggleItemClass} value="Spanish">
        Spanish
      </ToggleGroupItem>
    </ToggleGroup>
  );
}

export function DeleteAccountControl() {
  const [open, setOpen] = useState(false);
  const remove = api.user.deleteAccount.useMutation({
    onSuccess() {
      window.location.assign("/api/auth/clear-session");
    },
    onError(mutationError) {
      notify("error", mutationError.message);
    },
  });

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        render={
          <Button
            type="button"
            variant="neutral"
            className="bg-surface-1! mt-6 w-full"
          />
        }
      >
        Delete account
      </AlertDialogTrigger>
      <AlertDialogContent className="bg-surface-5">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete account?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently deletes your account and cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="bg-surface-4!" disabled={remove.isPending}>
            Cancel
          </AlertDialogCancel>
          <Button
            type="button"
            className="bg-surface-1!"
            disabled={remove.isPending}
            onClick={() => remove.mutate()}
          >
            Delete
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function StepHeading({
  step,
  total,
  title,
  subtitle,
  onBack,
}: {
  step: number;
  total: number;
  title: string;
  subtitle: string;
  onBack: () => void;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3">
      {step === 0 ? (
        <Link
          href="/sign-up"
          aria-label="Regresar"
          className={buttonVariants({
            size: "icon",
            variant: "neutral",
            className: "bg-surface-4!",
          })}
        >
          <ArrowLeft />
        </Link>
      ) : (
        <StepBack onBack={onBack} />
      )}
      <Progress
        className="[&_[data-slot=progress-track]]:bg-surface-5 [&_[data-slot=progress-indicator]]:bg-surface-1"
        value={((step + 1) / total) * 100}
      />
      <h1 className="font-heading text-3xl">{title}</h1>
      <p className="text-sm">{subtitle}</p>
    </div>
  );
}

export function StepBack({ onBack }: { onBack: () => void }) {
  return (
    <Button
      type="button"
      size="icon"
      variant="neutral"
      className="bg-surface-4!"
      aria-label="Regresar"
      onClick={onBack}
    >
      <ArrowLeft />
    </Button>
  );
}

export type ProfilePhotoHandle = {
  cropFile: () => Promise<File | null>;
};

export async function uploadProfilePhoto(
  startUpload: (
    files: File[],
  ) => Promise<Array<{ ufsUrl?: string; url: string }> | undefined>,
  file: File,
) {
  const uploaded = await startUpload([file]);
  return uploaded?.[0]?.ufsUrl ?? uploaded?.[0]?.url ?? null;
}

function largerPhoto(url: string) {
  if (!url.includes("googleusercontent.com")) {
    return url;
  }
  return url.replace(/=s\d+-c/, "=s512-c");
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("foto"));
    image.src = src;
  });
}

async function cropToBlob(src: string, area: Area) {
  const image = await loadImage(src);
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) {
    return null;
  }
  context.drawImage(
    image,
    area.x,
    area.y,
    area.width,
    area.height,
    0,
    0,
    512,
    512,
  );
  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.92);
  });
}

export function ProfilePhoto({
  ref,
  name,
  image,
  error,
  onRemove,
  onPick,
}: {
  ref?: React.Ref<ProfilePhotoHandle>;
  name: string;
  image: string;
  error?: string;
  onRemove: () => void;
  onPick?: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const areaRef = useRef<Area | null>(null);
  const readyRef = useRef<string | null>(null);
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  const [readyUrl, setReadyUrl] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [uploadError, setUploadError] = useState<string | undefined>();
  const remote = image ? largerPhoto(image) : "";
  const showingBlobatar = !localUrl && !image;
  readyRef.current = readyUrl;

  useEffect(() => {
    if (localUrl) {
      return;
    }
    if (!remote) {
      setReadyUrl(null);
      areaRef.current = null;
      return;
    }
    let cancelled = false;
    let objectUrl = "";
    void (async () => {
      try {
        const response = await fetch(remote);
        if (!response.ok) {
          throw new Error("foto");
        }
        const blob = await response.blob();
        if (cancelled) {
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        setCrop({ x: 0, y: 0 });
        setZoom(1);
        setReadyUrl(objectUrl);
      } catch {
        if (!cancelled) {
          setUploadError("No se pudo abrir la foto.");
        }
      }
    })();
    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [localUrl, remote]);

  useEffect(() => {
    return () => {
      if (localUrl) {
        URL.revokeObjectURL(localUrl);
      }
    };
  }, [localUrl]);

  useImperativeHandle(ref, () => ({
    async cropFile() {
      if (showingBlobatar) {
        setUploadError(undefined);
        try {
          const src = blobatarUri(profilePhotoName(name), {
            size: 512,
            background: "circle",
            traits: profileBlobatarTraits,
          });
          const blob = await cropToBlob(src, {
            x: 0,
            y: 0,
            width: 512,
            height: 512,
          });
          if (!blob) {
            setUploadError("No se pudo guardar la foto.");
            return null;
          }
          return new File([blob], "profile.jpg", { type: "image/jpeg" });
        } catch {
          setUploadError("No se pudo guardar la foto.");
          return null;
        }
      }
      const area = areaRef.current;
      const src = readyRef.current;
      if (!area || !src) {
        setUploadError("Espera a que cargue la foto.");
        return null;
      }
      setUploadError(undefined);
      try {
        const blob = await cropToBlob(src, area);
        if (!blob) {
          setUploadError("No se pudo guardar la foto.");
          return null;
        }
        return new File([blob], "profile.jpg", { type: "image/jpeg" });
      } catch {
        setUploadError("No se pudo guardar la foto.");
        return null;
      }
    },
  }));

  const message = uploadError ?? error;

  return (
    <Field>
      <div className="flex flex-col gap-4">
        {showingBlobatar ? (
          <div className="grid place-items-center py-2">
            <ProfileBlobatar name={name} size={240} />
          </div>
        ) : (
          <>
            <div className="border-border rounded-base relative h-72 w-full overflow-hidden border-2">
              {readyUrl ? (
                <Cropper
                  image={readyUrl}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  cropShape="round"
                  objectFit="contain"
                  minZoom={1}
                  maxZoom={2}
                  showGrid={false}
                  zoomWithScroll={false}
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={(_, area) => {
                    areaRef.current = area;
                  }}
                />
              ) : null}
            </div>
            <Slider
              className="[&_[data-slot=slider-track]]:bg-surface-5 [&_[data-slot=slider-range]]:bg-surface-2 [&_[data-slot=slider-thumb]]:bg-surface-1"
              min={1}
              max={2}
              step={0.01}
              value={[zoom]}
              aria-label="Zoom"
              onValueChange={(next) => {
                const value = typeof next === "number" ? next : next[0];
                if (typeof value === "number") {
                  setZoom(value);
                  onPick?.();
                }
              }}
            />
          </>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) {
              return;
            }
            const url = URL.createObjectURL(file);
            setLocalUrl((current) => {
              if (current) {
                URL.revokeObjectURL(current);
              }
              return url;
            });
            setCrop({ x: 0, y: 0 });
            setZoom(1);
            setReadyUrl(url);
            setUploadError(undefined);
            onPick?.();
          }}
        />
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="neutral"
            className="bg-surface-1! w-full"
            onClick={() => fileInputRef.current?.click()}
          >
            <ImagePlus />
            Cambiar foto
          </Button>
          <Button
            type="button"
            variant="neutral"
            className="bg-surface-5! w-full"
            disabled={showingBlobatar}
            onClick={() => {
              setLocalUrl(null);
              setReadyUrl(null);
              areaRef.current = null;
              setCrop({ x: 0, y: 0 });
              setZoom(1);
              setUploadError(undefined);
              onRemove();
            }}
          >
            <Trash2 />
            Quitar foto
          </Button>
        </div>
      </div>
      {message ? <FieldError>{message}</FieldError> : null}
    </Field>
  );
}

export function TextField({
  id,
  label,
  value,
  onChange,
  error,
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  autoComplete?: string;
}) {
  return (
    <Field>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        className="bg-surface-5!"
        autoComplete={autoComplete}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? <FieldError>{error}</FieldError> : null}
    </Field>
  );
}

export function PhoneField({
  value,
  onChange,
  error,
}: {
  value: StartPhone;
  onChange: (value: StartPhone) => void;
  error?: string;
}) {
  return (
    <Field>
      <Label htmlFor="start-phone">Teléfono</Label>
      <div className="flex gap-2">
        <Input
          readOnly
          tabIndex={-1}
          aria-label="Código de país"
          value={value.countryCode}
          className="bg-surface-2! w-20 shrink-0 text-center"
        />
        <Input
          id="start-phone"
          inputMode="numeric"
          autoComplete="tel-national"
          maxLength={10}
          className="bg-surface-5!"
          value={value.phone}
          onChange={(event) =>
            onChange({
              countryCode: value.countryCode,
              phone: event.target.value.replace(/\D/g, "").slice(0, 10),
            })
          }
        />
      </div>
      {error ? <FieldError>{error}</FieldError> : null}
    </Field>
  );
}

export function PlaceFields({
  place,
  onChange,
  errors,
}: {
  place: Place;
  onChange: (place: Place) => void;
  errors: Partial<Record<keyof Place, string>>;
}) {
  const [pending, setPending] = useState(false);
  const [locationError, setLocationError] = useState<string>();

  async function activateLocation() {
    setLocationError(undefined);
    function showLocationError(message: string) {
      setLocationError(message);
      notify("error", message);
    }
    if (!navigator.geolocation) {
      showLocationError("No se pudo leer la ubicación.");
      return;
    }
    setPending(true);
    try {
      const position = await new Promise<GeolocationPosition>(
        (resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            timeout: 12_000,
            maximumAge: 0,
          });
        },
      );
      const url = new URL("https://nominatim.openstreetmap.org/reverse");
      url.searchParams.set("format", "jsonv2");
      url.searchParams.set("accept-language", "es");
      url.searchParams.set("lat", String(position.coords.latitude));
      url.searchParams.set("lon", String(position.coords.longitude));
      const response = await fetch(url);
      if (!response.ok) {
        showLocationError("No se pudo leer la ubicación.");
        return;
      }
      const body = (await response.json()) as {
        address?: Record<string, string>;
      };
      const address = body.address ?? {};
      const city =
        address.city ??
        address.town ??
        address.village ??
        address.municipality ??
        address.county ??
        address.city_district ??
        "";
      const state = address.state ?? "";
      const country = address.country ?? "";
      if (!city && !state && !country) {
        showLocationError("No se pudo leer la ubicación.");
        return;
      }
      onChange({
        city: city || place.city,
        state: state || place.state,
        country: country || place.country,
      });
    } catch (error) {
      const denied =
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 1;
      showLocationError(
        denied
          ? "Permite la ubicación para llenar la ciudad."
          : "No se pudo leer la ubicación.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Button
        type="button"
        variant="neutral"
        className="bg-surface-2! w-full"
        disabled={pending}
        onClick={() => void activateLocation()}
      >
        {pending ? "Buscando…" : "Activar ubicación"}
      </Button>
      {locationError ? <FieldError>{locationError}</FieldError> : null}
      <TextField
        id="start-city"
        label="Ciudad"
        autoComplete="address-level2"
        value={place.city}
        error={errors.city}
        onChange={(city) => onChange({ ...place, city })}
      />
      <TextField
        id="start-state"
        label="Estado"
        autoComplete="address-level1"
        value={place.state}
        error={errors.state}
        onChange={(state) => onChange({ ...place, state })}
      />
      <TextField
        id="start-country"
        label="País"
        autoComplete="country-name"
        value={place.country}
        error={errors.country}
        onChange={(country) => onChange({ ...place, country })}
      />
    </div>
  );
}

export function BirthDateField({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = value ? new Date(`${value}T00:00:00`) : undefined;
  const age = value ? ageInYears(value) : null;
  const latest = new Date(`${mexicoToday()}T00:00:00`);
  latest.setDate(latest.getDate() - 1);

  return (
    <Field>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="noShadow"
              id="start-birth-date"
              className="bg-surface-4! font-base w-full justify-start"
            />
          }
        >
          {selected
            ? selected.toLocaleDateString("es-MX", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })
            : "Elige una fecha"}
        </PopoverTrigger>
        <PopoverContent className="w-auto p-2">
          <Calendar
            mode="single"
            captionLayout="dropdown"
            startMonth={new Date(1920, 0)}
            endMonth={latest}
            defaultMonth={selected ?? new Date(2000, 0)}
            selected={selected}
            disabled={{ after: latest }}
            onSelect={(date) => {
              if (!date) {
                return;
              }
              const month = String(date.getMonth() + 1).padStart(2, "0");
              const day = String(date.getDate()).padStart(2, "0");
              onChange(`${date.getFullYear()}-${month}-${day}`);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
      {age !== null ? <p className="text-sm">{age} años</p> : null}
      {error ? <FieldError>{error}</FieldError> : null}
    </Field>
  );
}
