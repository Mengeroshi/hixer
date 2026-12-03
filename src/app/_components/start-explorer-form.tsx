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
import { Field, FieldError } from "~/components/ui/field";
import { Label } from "~/components/ui/label";
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group";
import { type StartPhone, isStartPhone } from "~/lib/phone";
import { api } from "~/trpc/react";
import { useUploadThing } from "~/utils/uploadthing";

import {
  BirthDateField,
  CornerActions,
  mexicoToday,
  PhoneField,
  formSectionClass,
  PlaceFields,
  ProfilePhoto,
  type ProfilePhotoHandle,
  StartShell,
  StepFrame,
  StepHeading,
  TextField,
  notify,
  uploadProfilePhoto,
} from "./start-shared";

const steps = [
  { title: "Nombre", subtitle: "Cómo te llamas" },
  { title: "Username", subtitle: "Así te encuentran en Hixy" },
  { title: "Foto", subtitle: "Así te ven en Hixy" },
  { title: "Sexo", subtitle: "Elige una opción" },
  { title: "Teléfono", subtitle: "10 dígitos, México" },
  { title: "Edad", subtitle: "Tu fecha de nacimiento" },
  {
    title: "Ciudad",
    subtitle: "Activar ubicación llena ciudad, estado y país",
  },
] as const;

type Sex = "mujer" | "hombre" | "otro";

export type ExplorerStartValues = {
  name: string;
  username: string;
  sex: Sex | "";
  phone: StartPhone;
  birthDate: string;
  city: string;
  state: string;
  country: string;
};

const sexes = [
  { value: "mujer", label: "Mujer" },
  { value: "hombre", label: "Hombre" },
  { value: "otro", label: "Otro" },
] as const;

export function StartExplorerForm({
  profileReady,
  image,
  initial,
}: {
  profileReady: boolean;
  image: string;
  initial: ExplorerStartValues;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [review, setReview] = useState(false);
  const [values, setValues] = useState(initial);
  const [photo, setPhoto] = useState(image);
  const photoRef = useRef<ProfilePhotoHandle>(null);
  const photoFile = useRef<File | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const { startUpload } = useUploadThing("profileImage");
  const [errors, setErrors] = useState<Record<number, string>>({});
  const save = api.user.saveStart.useMutation({
    onSuccess() {
      notify("success", "Listo");
      router.push("/");
    },
    onError(mutationError) {
      const message = mutationError.message;
      notify("error", message);
      const index =
        message === "Ese username ya existe." || message.startsWith("Usa de")
          ? 1
          : message === "No se pudo guardar la foto."
            ? 2
            : message === "Escribe un número de 10 dígitos." ||
                message === "Ese teléfono ya existe."
              ? 4
              : message === "Elige una fecha de nacimiento."
                ? 5
                : step;
      setErrors({ [index]: message });
      if (!profileReady) {
        setReview(false);
        setStep(index);
      }
    },
  });

  function patch(next: Partial<ExplorerStartValues>) {
    setErrors({});
    setValues((current) => ({ ...current, ...next }));
  }

  function validate(index: number) {
    if (index === 0 && values.name.trim().length === 0) {
      return "Escribe tu nombre.";
    }
    if (index === 1 && !/^[a-z0-9.]{3,20}$/i.test(values.username.trim())) {
      return "Usa de 3 a 20 letras, números o puntos.";
    }
    if (index === 3 && values.sex === "") {
      return "Elige una opción.";
    }
    if (index === 4 && !isStartPhone(values.phone)) {
      return "Escribe un número de 10 dígitos.";
    }
    if (
      index === 5 &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(values.birthDate) ||
        values.birthDate >= mexicoToday())
    ) {
      return "Elige una fecha de nacimiento.";
    }
    if (
      index === 6 &&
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
    if (values.sex === "") {
      return;
    }
    const framed = await framedPhoto();
    if (!framed) {
      return;
    }
    save.mutate({
      name: values.name.trim(),
      username: values.username.trim(),
      sex: values.sex,
      phone: values.phone,
      birthDate: values.birthDate,
      city: values.city.trim(),
      state: values.state.trim(),
      country: values.country.trim(),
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
          id="start-name"
          label="Nombre"
          autoComplete="name"
          value={values.name}
          error={errors[0]}
          onChange={(name) => patch({ name })}
        />
      );
    }
    if (index === 1) {
      return (
        <TextField
          id="start-username"
          label="Username"
          autoComplete="username"
          value={values.username}
          error={errors[1]}
          onChange={(username) => patch({ username })}
        />
      );
    }
    if (index === 2) {
      return (
        <ProfilePhoto
          ref={photoRef}
          name={values.username}
          image={photo}
          error={errors[2]}
          onRemove={() => setPhoto("")}
        />
      );
    }
    if (index === 3) {
      return (
        <Field>
          <Label>Sexo</Label>
          <RadioGroup
            value={values.sex}
            onValueChange={(sex) => {
              if (sex === "mujer" || sex === "hombre" || sex === "otro") {
                patch({ sex });
              }
            }}
          >
            {sexes.map((option, index) => (
              <div
                key={option.value}
                className={`${formSectionClass(index === 2 ? 4 : index)} flex items-center gap-2 rounded-base border-2 border-border px-3 py-2`}
              >
                <RadioGroupItem
                  value={option.value}
                  id={`sex-${option.value}`}
                />
                <Label htmlFor={`sex-${option.value}`}>{option.label}</Label>
              </div>
            ))}
          </RadioGroup>
          {errors[3] ? <FieldError>{errors[3]}</FieldError> : null}
        </Field>
      );
    }
    if (index === 4) {
      return (
        <PhoneField
          value={values.phone}
          error={errors[4]}
          onChange={(phone) => patch({ phone })}
        />
      );
    }
    if (index === 5) {
      return (
        <BirthDateField
          value={values.birthDate}
          error={errors[5]}
          onChange={(birthDate) => patch({ birthDate })}
        />
      );
    }
    return (
      <PlaceFields
        place={{
          city: values.city,
          state: values.state,
          country: values.country,
        }}
        errors={
          errors[6]
            ? { city: errors[6], state: errors[6], country: errors[6] }
            : {}
        }
        onChange={(place) => patch(place)}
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
          onConfirm={submit}
          onBack={
            review && !profileReady ? () => setReview(false) : undefined
          }
        />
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
