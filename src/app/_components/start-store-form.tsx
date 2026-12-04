"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "~/components/ui/accordion";
import { Button } from "~/components/ui/button";
import { type StartPhone, isStartPhone } from "~/lib/phone";
import { api } from "~/trpc/react";
import { useUploadThing } from "~/utils/uploadthing";

import {
  CornerActions,
  DeleteAccountControl,
  formSectionClass,
  LocaleToggle,
  PhoneField,
  PlaceFields,
  ProfilePhoto,
  type ProfilePhotoHandle,
  StartShell,
  StepFrame,
  StepHeading,
  TextField,
  notify,
  uploadProfilePhoto,
  useHasMounted,
} from "./start-shared";

const steps = [
  { title: "Nombre del negocio", subtitle: "El nombre que ven en tu tienda" },
  { title: "Username", subtitle: "Es el handle de tu tienda" },
  { title: "Foto", subtitle: "Así te ven en Hixy" },
  { title: "Teléfono", subtitle: "10 dígitos, México" },
  {
    title: "Ciudad",
    subtitle: "Activar ubicación llena ciudad, estado y país",
  },
  { title: "Idioma", subtitle: "English o Spanish" },
] as const;

export type StoreStartValues = {
  name: string;
  handle: string;
  phone: StartPhone;
  city: string;
  state: string;
  country: string;
  locale: "en" | "es";
};

export function StartStoreForm({
  profileReady,
  image,
  initial,
}: {
  profileReady: boolean;
  image: string;
  initial: StoreStartValues;
}) {
  const router = useRouter();
  const mounted = useHasMounted();
  const [step, setStep] = useState(0);
  const [review, setReview] = useState(false);
  const [values, setValues] = useState(initial);
  const [photo, setPhoto] = useState(image);
  const [photoTouched, setPhotoTouched] = useState(false);
  const photoRef = useRef<ProfilePhotoHandle>(null);
  const photoFile = useRef<File | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const { startUpload } = useUploadThing("profileImage");
  const [errors, setErrors] = useState<Record<number, string>>({});
  const save = api.store.saveStart.useMutation({
    onSuccess() {
      notify("success", "Listo");
      router.push("/profile");
    },
    onError(mutationError) {
      const message = mutationError.message;
      notify("error", message);
      const index =
        message === "Ese username ya existe."
          ? 1
          : message === "No se pudo guardar la foto."
            ? 2
            : message === "Escribe un número de 10 dígitos." ||
                message === "Ese teléfono ya existe."
              ? 3
              : step;
      setErrors({ [index]: message });
      if (!profileReady) {
        setReview(false);
        setStep(index);
      }
    },
  });

  function patch(next: Partial<StoreStartValues>) {
    setErrors({});
    setValues((current) => ({ ...current, ...next }));
  }

  const dirty =
    values.name !== initial.name ||
    values.handle !== initial.handle ||
    values.phone.phone !== initial.phone.phone ||
    values.phone.countryCode !== initial.phone.countryCode ||
    values.city !== initial.city ||
    values.state !== initial.state ||
    values.country !== initial.country ||
    values.locale !== initial.locale ||
    photo !== image ||
    photoTouched;

  function validate(index: number) {
    if (index === 0 && values.name.trim().length === 0) {
      return "Escribe el nombre del negocio.";
    }
    if (index === 1 && values.handle.replace(/^@/, "").trim().length === 0) {
      return "Escribe un username.";
    }
    if (index === 3 && !isStartPhone(values.phone)) {
      return "Escribe un número de 10 dígitos.";
    }
    if (
      index === 4 &&
      (!values.city.trim() || !values.state.trim() || !values.country.trim())
    ) {
      return "Escribe ciudad, estado y país.";
    }
    return undefined;
  }

  async function submit() {
    const nextErrors: Record<number, string> = {};
    for (let index = 0; index < steps.length; index += 1) {
      const message = validate(index);
      if (message) {
        nextErrors[index] = message;
      }
    }
    const first = Number(Object.keys(nextErrors)[0]);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      const firstMessage = nextErrors[first];
      if (firstMessage) {
        notify("error", firstMessage);
      }
      if (!profileReady && Number.isFinite(first)) {
        setReview(false);
        setStep(first);
      }
      return;
    }
    const framed = await framedPhoto();
    if (!framed) {
      return;
    }
    save.mutate({
      name: values.name.trim(),
      handle: values.handle.trim(),
      phone: values.phone,
      city: values.city.trim(),
      state: values.state.trim(),
      country: values.country.trim(),
      locale: values.locale,
      image: framed,
    });
  }

  async function framedPhoto() {
    if (photoRef.current) {
      const file = await photoRef.current.cropFile();
      if (file) {
        photoFile.current = file;
      }
    }
    const file = photoFile.current;
    if (!file) {
      setErrors({ 2: "Espera a que cargue la foto." });
      notify("error", "Espera a que cargue la foto.");
      if (!profileReady) {
        setReview(false);
        setStep(2);
      }
      return null;
    }
    setPhotoUploading(true);
    const url = await uploadProfilePhoto(startUpload, file);
    setPhotoUploading(false);
    if (!url) {
      setErrors({ 2: "No se pudo guardar la foto." });
      notify("error", "No se pudo guardar la foto.");
      if (!profileReady) {
        setReview(false);
        setStep(2);
      }
      return null;
    }
    return url;
  }

  async function next() {
    const message = validate(step);
    if (message) {
      setErrors({ [step]: message });
      return;
    }
    if (step === 2) {
      const file = await photoRef.current?.cropFile();
      if (!file) {
        return;
      }
      photoFile.current = file;
    }
    if (step === steps.length - 1) {
      setErrors({});
      setReview(true);
      return;
    }
    setErrors({});
    setStep((current) => current + 1);
  }

  function field(index: number) {
    if (index === 0) {
      return (
        <TextField
          id="start-store-name"
          label="Nombre del negocio"
          autoComplete="organization"
          value={values.name}
          error={errors[0]}
          onChange={(name) => patch({ name })}
        />
      );
    }
    if (index === 1) {
      return (
        <TextField
          id="start-handle"
          label="Username"
          autoComplete="username"
          value={values.handle}
          error={errors[1]}
          onChange={(handle) => patch({ handle })}
        />
      );
    }
    if (index === 2) {
      return (
        <ProfilePhoto
          ref={photoRef}
          name={values.handle}
          image={photo}
          error={errors[2]}
          onRemove={() => {
            setPhoto("");
            setPhotoTouched(true);
          }}
          onPick={() => setPhotoTouched(true)}
        />
      );
    }
    if (index === 3) {
      return (
        <PhoneField
          value={values.phone}
          error={errors[3]}
          onChange={(phone) => patch({ phone })}
        />
      );
    }
    if (index === 4) {
      return (
        <PlaceFields
          place={{
            city: values.city,
            state: values.state,
            country: values.country,
          }}
          errors={
            errors[4]
              ? { city: errors[4], state: errors[4], country: errors[4] }
              : {}
          }
          onChange={(place) => patch(place)}
        />
      );
    }
    return (
      <LocaleToggle
        value={values.locale}
        onChange={(locale) => patch({ locale })}
      />
    );
  }

  const current = steps[step] ?? steps[0];

  if (profileReady || review) {
    return (
      <StartShell>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <CornerActions
            pending={save.isPending || photoUploading}
            confirmDisabled={profileReady && !dirty}
            onConfirm={submit}
            backHref={profileReady ? "/profile" : "/sign-up"}
            onBack={
              review && !profileReady ? () => setReview(false) : undefined
            }
          />
          {mounted ? (
            <>
              <Accordion
                multiple
                defaultValue={steps.map((item) => item.title)}
                className="flex flex-col gap-3"
              >
                {steps.map((item, index) => (
                  <AccordionItem key={item.title} value={item.title}>
                    <AccordionTrigger className={formSectionClass(index)}>
                      {item.title}
                    </AccordionTrigger>
                    <AccordionContent className="bg-surface-5">
                      <p className="mb-3 text-sm">{item.subtitle}</p>
                      {field(index)}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
              {profileReady ? <DeleteAccountControl /> : null}
            </>
          ) : null}
        </div>
      </StartShell>
    );
  }

  return (
    <StartShell>
      <StepFrame
        action={
          <Button
            type="button"
            className="bg-surface-2! w-full"
            disabled={
              Boolean(validate(step)) || save.isPending || photoUploading
            }
            onClick={next}
          >
            Siguiente
          </Button>
        }
      >
        <StepHeading
          step={step}
          total={steps.length}
          title={current.title}
          subtitle={current.subtitle}
          onBack={() => {
            setErrors({});
            setStep((currentStep) => currentStep - 1);
          }}
        />
        {field(step)}
      </StepFrame>
    </StartShell>
  );
}
