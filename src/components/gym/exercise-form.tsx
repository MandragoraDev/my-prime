"use client";

import { ImagePlus, Link2, Loader2, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { ExerciseThumb } from "@/components/gym/exercise-thumb";
import { Button } from "@/components/ui/button";
import { confirmAction } from "@/components/ui/confirm";
import { Field, Input, Segmented, Select, Textarea, ToggleChip } from "@/components/ui/form";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { EQUIPMENT_LABEL, MUSCLE_GROUPS, MUSCLE_GROUP_META, WEIGHT_MODE_LABEL } from "@/lib/constants";
import { createExercise, deleteExercise, storeExerciseImage, updateExercise } from "@/lib/gym/exercises";
import type { EquipmentType, Exercise, MuscleGroup, WeightMode } from "@/types/db";

const EQUIPMENT = Object.keys(EQUIPMENT_LABEL) as EquipmentType[];

/** Alta y edición de ejercicios (incluida la imagen: subida a Storage o URL pegada). */
export function ExerciseFormSheet({
  open,
  onClose,
  exercise,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  /** Si se pasa, edita; si no, crea uno nuevo. */
  exercise?: Exercise;
  onSaved?: (exercise: Exercise) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={exercise ? "Editar ejercicio" : "Nuevo ejercicio"}>
      {open && <ExerciseForm key={exercise?.id ?? "new"} exercise={exercise} onClose={onClose} onSaved={onSaved} />}
    </Sheet>
  );
}

function ExerciseForm({
  exercise,
  onClose,
  onSaved,
}: {
  exercise?: Exercise;
  onClose: () => void;
  onSaved?: (exercise: Exercise) => void;
}) {
  const [name, setName] = useState(exercise?.name ?? "");
  const [muscle, setMuscle] = useState<MuscleGroup>(exercise?.muscle_group ?? "chest");
  const [secondary, setSecondary] = useState<MuscleGroup[]>(exercise?.secondary_muscles ?? []);
  const [equipment, setEquipment] = useState<EquipmentType>(exercise?.equipment_type ?? "dumbbell");
  const [weightMode, setWeightMode] = useState<WeightMode>(exercise?.weight_mode ?? "per_hand");
  const [imageUrl, setImageUrl] = useState(exercise?.image_url ?? "");
  const [notes, setNotes] = useState(exercise?.pinned_notes ?? "");
  const [imageMode, setImageMode] = useState<"upload" | "url">("upload");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const onEquipment = (value: EquipmentType) => {
    setEquipment(value);
    setWeightMode(value === "dumbbell" ? "per_hand" : "total");
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const { url, storage } = await storeExerciseImage(file);
      setImageUrl(url);
      toast({
        tone: "success",
        title: storage === "supabase" ? "Imagen subida a la nube" : "Imagen guardada en el dispositivo",
        description: storage === "local" ? "Sin sesión o sin conexión: se guarda comprimida en local." : undefined,
      });
    } catch (error) {
      console.error(error);
      toast({ tone: "error", title: "No se pudo procesar la imagen" });
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      toast({ tone: "error", title: "Ponle un nombre al ejercicio" });
      return;
    }
    setSaving(true);
    const data = {
      name: trimmed,
      muscle_group: muscle,
      secondary_muscles: secondary.filter((m) => m !== muscle),
      equipment_type: equipment,
      weight_mode: weightMode,
      image_url: imageUrl.trim() || null,
      pinned_notes: notes.trim() || null,
    };
    try {
      const saved = exercise ? await updateExercise(exercise.id, data) : await createExercise(data);
      toast({ tone: "success", title: exercise ? "Ejercicio actualizado" : "Ejercicio creado" });
      onSaved?.(saved);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!exercise) return;
    const ok = await confirmAction({
      title: "Eliminar ejercicio",
      message: "Desaparecerá del catálogo y de las rutinas nuevas. Tu historial se conserva.",
      confirmLabel: "Eliminar",
      tone: "danger",
    });
    if (!ok) return;
    await deleteExercise(exercise.id);
    toast({ title: "Ejercicio eliminado" });
    onClose();
  };

  return (
    <div className="space-y-4">
      <Field label="Nombre">
        {(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Press inclinado en Smith" />}
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Músculo principal">
          {(id) => (
            <Select id={id} value={muscle} onChange={(e) => setMuscle(e.target.value as MuscleGroup)}>
              {MUSCLE_GROUPS.map((m) => (
                <option key={m} value={m}>
                  {MUSCLE_GROUP_META[m].label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Material">
          {(id) => (
            <Select id={id} value={equipment} onChange={(e) => onEquipment(e.target.value as EquipmentType)}>
              {EQUIPMENT.map((eq) => (
                <option key={eq} value={eq}>
                  {EQUIPMENT_LABEL[eq]}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-hud-muted">El peso se registra como</p>
        <Segmented
          label="Modo de peso"
          value={weightMode}
          onChange={setWeightMode}
          options={(["total", "per_hand"] as const).map((m) => ({ value: m, label: WEIGHT_MODE_LABEL[m] }))}
        />
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-hud-muted">Músculos secundarios</p>
        <div className="flex flex-wrap gap-1.5">
          {MUSCLE_GROUPS.filter((m) => m !== muscle).map((m) => (
            <ToggleChip
              key={m}
              active={secondary.includes(m)}
              onClick={() => setSecondary((s) => (s.includes(m) ? s.filter((x) => x !== m) : [...s, m]))}
            >
              {MUSCLE_GROUP_META[m].label}
            </ToggleChip>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-hud-muted">Imagen</p>
          <Segmented
            label="Origen de la imagen"
            value={imageMode}
            onChange={setImageMode}
            className="w-44"
            options={[
              { value: "upload", label: "Subir" },
              { value: "url", label: "URL" },
            ]}
          />
        </div>
        <div className="flex items-center gap-3">
          <ExerciseThumb src={imageUrl || null} alt="Vista previa" className="size-20 shrink-0 rounded-lg" />
          {imageMode === "upload" ? (
            <div className="flex-1">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void onFile(e.target.files?.[0])}
              />
              <Button className="w-full" onClick={() => fileRef.current?.click()} disabled={uploading}>
                {uploading ? <Loader2 className="animate-spin" /> : <ImagePlus />}
                {uploading ? "Procesando…" : "Elegir foto"}
              </Button>
              <p className="mt-1.5 text-[11px] text-hud-dim">Se comprime a 640 px. Con sesión iniciada se sube a Supabase Storage.</p>
            </div>
          ) : (
            <div className="relative flex-1">
              <Link2 className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-hud-dim" aria-hidden />
              <Input
                value={imageUrl.startsWith("data:") ? "" : imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://…/ejercicio.gif"
                aria-label="URL de la imagen"
                className="pl-9"
                inputMode="url"
              />
            </div>
          )}
        </div>
      </div>

      <Field label="Notas fijadas" hint="Se muestran durante el entreno (ajustes de máquina, agarre…).">
        {(id) => (
          <Textarea id={id} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Banco inclinación 3, agarre neutro" />
        )}
      </Field>

      <div className="flex gap-2 pt-1">
        {exercise && (
          <Button variant="danger" size="icon" onClick={remove} aria-label="Eliminar ejercicio">
            <Trash2 />
          </Button>
        )}
        <Button variant="primary" size="lg" className="flex-1" onClick={save} disabled={saving || uploading}>
          {exercise ? "Guardar cambios" : "Crear ejercicio"}
        </Button>
      </div>
    </div>
  );
}
