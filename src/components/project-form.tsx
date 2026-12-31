"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useFieldArray } from "react-hook-form";
import { z } from "zod";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { CalendarIcon, Upload, Trash2 } from "lucide-react";
import Image from "next/image";
import imageCompression from "browser-image-compression";

import { cn } from "@/lib/utils";
import type { Certificate, Project, ProjectFields } from "@/types";
import { readDraft, toDraft, type CertificateDraft } from "@/lib/certificate-draft";
import { mergeByCode, parseAmount, type Certificates } from "@/lib/tender";
import { WORK_CATEGORIES } from "@/lib/work-categories";
import { formatExactAmount } from "@/lib/project-format";
import { useToast } from "@/hooks/use-toast";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { AdminProjectImage } from "@/components/admin-project-image";
import { CertificateFields } from "@/components/tender/certificate-fields";

const amountSchema = z.preprocess(
  parseAmount,
  z.number({ invalid_type_error: "L'importo deve essere un numero" }).min(0, "L'importo non può essere negativo")
);

// Rounded to cents, to avoid floating point leftovers in the saved total.
const sumAmounts = (rows: { amount: unknown }[]) =>
  Math.round(rows.reduce((sum, row) => sum + (parseAmount(row.amount) || 0), 0) * 100) / 100;

const projectSchema = z.object({
  name: z.string().min(1, "Il titolo è obbligatorio"),
  location: z.string().min(1, "La località è obbligatoria"),
  startDate: z.date({ required_error: "La data di inizio è obbligatoria" }),
  endDate: z.date({ required_error: "La data di fine è obbligatoria" }),
  client: z.string().min(1, "Il committente è obbligatorio"),
  service: z.string().min(1, "La prestazione è obbligatoria"),
  status: z.enum(["Completato", "In Corso", "Concettuale", "Da fare"]),
  amount: amountSchema, // Costo complessivo
  categories: z.array(z.object({
    code: z.string().trim().min(1, "La categoria è obbligatoria"),
    amount: amountSchema,
  })).min(1),
  typology: z.string(),
  classification: z.string(),
  intervention: z.string(),
  description: z.string(),
  // Wrapped in objects because react-hook-form's useFieldArray doesn't support arrays of strings.
  works: z.array(z.object({ value: z.string() })),
  isPublic: z.boolean(),
}).refine(data => data.status === "In Corso" || data.endDate >= data.startDate, {
  message: "La data di fine non può essere precedente alla data di inizio",
  path: ["endDate"],
}).refine(data => data.amount === 0 || sumAmounts(data.categories) <= data.amount, {
  message: "Il costo complessivo non può essere inferiore all'importo dei lavori",
  path: ["amount"],
});

const amountText = (value: number | string) => typeof value === "number" ? String(value).replace(".", ",") : value;

type ProjectFormValues = z.infer<typeof projectSchema>;

export type ProjectFormSection = "dati" | "certificato";

interface ProjectFormProps {
  // newImage is the compressed data URL of a newly uploaded image, or null to keep the current one.
  // certificate is null when it was not edited.
  onAddProject: (fields: ProjectFields, newImage: string | null, certificate: Certificate | null) => Promise<void>;
  onUpdateProject: (id: string, fields: ProjectFields, newImage: string | null, certificate: Certificate | null) => Promise<void>;
  projectToEdit?: Project | null;
  // null while loading or after an error: the certificate can't be edited, or it would overwrite the saved one.
  certificates: Certificates | null;
  initialSection?: ProjectFormSection;
  typologySuggestions?: string[];
  onClose: () => void;
}

const FIRST_YEAR = 1970;
const YEARS_AHEAD = 10;

/** Month and year dropdowns, opened on the current value and always including its year. */
function calendarProps(value?: Date) {
  const lastYear = new Date().getFullYear() + YEARS_AHEAD;
  const year = value?.getFullYear() || lastYear;
  return {
    locale: it,
    captionLayout: "dropdown-buttons" as const,
    defaultMonth: value,
    fromYear: Math.min(FIRST_YEAR, year),
    toYear: Math.max(lastYear, year),
    labels: {
      labelMonthDropdown: () => "Mese",
      labelYearDropdown: () => "Anno",
      labelPrevious: () => "Mese precedente",
      labelNext: () => "Mese successivo",
    },
  };
}

export function ProjectForm({ onAddProject, onUpdateProject, projectToEdit, certificates, initialSection = "dati", typologySuggestions = [], onClose }: ProjectFormProps) {
  const { toast } = useToast();
  const [isCompressing, setIsCompressing] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [newImage, setNewImage] = React.useState<string | null>(null);
  const [section, setSection] = React.useState(initialSection);
  // null until the user changes something.
  const [certificateDraft, setCertificateDraft] = React.useState<CertificateDraft | null>(null);
  const [certificateError, setCertificateError] = React.useState("");

  const needsWorksAmount = projectToEdit != null && projectToEdit.worksAmount === undefined;

  const form = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: projectToEdit ? {
      ...projectToEdit,
      startDate: new Date(projectToEdit.startDate),
      endDate: new Date(projectToEdit.endDate),
      amount: projectToEdit.amount || 0,
      // Without a works amount, the old category amounts are shares of the total cost: start from zero.
      categories: (projectToEdit.categories?.length ? projectToEdit.categories : [{ code: projectToEdit.category || "", amount: 0 }])
        .map(({ code, amount }) => ({ code, amount: needsWorksAmount ? 0 : amount })),
      typology: projectToEdit.typology || "",
      classification: projectToEdit.classification || "",
      intervention: projectToEdit.intervention || "",
      description: projectToEdit.description || "",
      works: (projectToEdit.works || []).map((value) => ({ value })),
    } : {
      name: "",
      location: "",
      startDate: new Date(),
      endDate: new Date(),
      client: "",
      service: "",
      amount: 0,
      categories: [{ code: "", amount: 0 }],
      status: "In Corso",
      typology: "",
      classification: "",
      intervention: "",
      description: "",
      works: [],
      isPublic: true,
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "works",
  });
  const categoryRows = useFieldArray({ control: form.control, name: "categories" });
  const categories = form.watch("categories");
  const worksAmount = sumAmounts(categories);
  const shares = mergeByCode(categories.map(({ code, amount }) => ({ code, amount: parseAmount(amount) || 0 })));

  const status = form.watch("status");

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsCompressing(true);
    toast({ title: "Compressione immagine...", description: "Attendere prego, potrebbe richiedere un momento." });

    const options = {
      maxSizeMB: 0.7, // Ridotto per sicurezza con la codifica Base64
      maxWidthOrHeight: 1920,
      useWebWorker: true,
    };
    
    const FIRESTORE_BYTE_LIMIT = 1048487;

    try {
      const compressedFile = await imageCompression(file, options);

      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = reader.result as string;

        if (dataUrl.length > FIRESTORE_BYTE_LIMIT) {
          toast({
            variant: "destructive",
            title: "Immagine troppo grande",
            description: "L'immagine supera il limite di 1MB anche dopo la compressione. Prova con un file di dimensioni inferiori.",
          });
          setIsCompressing(false);
          return;
        }

        setNewImage(dataUrl);
        toast({ title: "Immagine caricata e compressa!" });
        setIsCompressing(false);
      };
      reader.readAsDataURL(compressedFile);
    } catch (error) {
      console.error("Error compressing image:", error);
      toast({
        variant: "destructive",
        title: "Errore di compressione",
        description: "Impossibile comprimere l'immagine. Prova con un file diverso.",
      });
      setIsCompressing(false);
    }
  };


  const onSubmit = async (data: ProjectFormValues) => {
    let certificate: Certificate | null = null;
    // A project that is no longer completed has no certificate section: nothing to save.
    if (certificateDraft && data.status === "Completato") {
      const result = readDraft(certificateDraft, mergeByCode(data.categories));
      if ("error" in result) {
        setCertificateError(result.error);
        setSection("certificato");
        return;
      }
      certificate = result.certificate;
    }

    setIsSubmitting(true);
    const fields: ProjectFields = {
      ...data,
      startDate: format(data.startDate, 'yyyy-MM-dd'),
      endDate: format(data.endDate, 'yyyy-MM-dd'),
      category: Array.from(new Set(data.categories.map(({ code }) => code))).join(", "),
      worksAmount: sumAmounts(data.categories),
      works: data.works.map((work) => work.value.trim()).filter(Boolean),
    };

    try {
      if (projectToEdit) {
        await onUpdateProject(projectToEdit.id, fields, newImage, certificate);
        toast({ title: "Progetto aggiornato con successo!" });
      } else {
        await onAddProject(fields, newImage, certificate);
        toast({ title: "Progetto aggiunto con successo!" });
      }
      onClose();
    } catch {
        // Error toast is handled in the useProjects hook; keep the dialog open so no data is lost.
    } finally {
        setIsSubmitting(false);
    }
  };
  
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit, () => setSection("dati"))}>
      <Tabs value={section} onValueChange={(value) => setSection(value as ProjectFormSection)}>
        <TabsList className="mx-4">
          <TabsTrigger value="dati">Dati</TabsTrigger>
          <TabsTrigger value="certificato">Certificato</TabsTrigger>
        </TabsList>
        {/* Both sections stay mounted: they are saved together. */}
        <TabsContent value="dati" forceMount className="max-h-[60vh] space-y-6 overflow-y-auto px-4 py-2 data-[state=inactive]:hidden">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-x-8 gap-y-6">
            <div className="md:col-span-2 space-y-6">
                <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Titolo del Progetto</FormLabel>
                        <FormControl>
                            <Input placeholder="es. Intervento Sicurezza Sismica su Villa Storica" {...field} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                />
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                        control={form.control}
                        name="location"
                        render={({ field }) => (
                        <FormItem>
                            <FormLabel>Località</FormLabel>
                            <FormControl>
                            <Input placeholder="es. Castelnuovo (IS)" {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                        )}
                    />
                    <FormField
                        control={form.control}
                        name="client"
                        render={({ field }) => (
                        <FormItem>
                            <FormLabel>Committente</FormLabel>
                            <FormControl>
                            <Input placeholder="es. Diocesi di Isernia" {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                        )}
                    />
                </div>
            </div>

            <div className="md:col-span-1 space-y-2">
                 <FormLabel>Immagine Progetto</FormLabel>
                 <div className="relative w-full aspect-[4/3] rounded-md overflow-hidden border bg-muted">
                      {newImage ? (
                        <Image
                          src={newImage}
                          alt="Anteprima progetto"
                          fill
                          className="object-cover"
                          unoptimized
                        />
                      ) : (
                        <AdminProjectImage project={projectToEdit ?? { id: "", name: "", imageVersion: null }} />
                      )}
                      <div className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                         <Button type="button" variant="secondary" asChild>
                             <label htmlFor="image-upload" className="cursor-pointer">
                                 <Upload className="mr-2" />
                                 <span>{isCompressing ? "Comprimo..." : "Cambia"}</span>
                                 <Input id="image-upload" type="file" className="sr-only" accept="image/*" onChange={handleImageUpload} disabled={isCompressing} />
                             </label>
                         </Button>
                      </div>
                 </div>
                 <FormDescription>Facoltativa: senza immagine viene mostrato il logo.</FormDescription>
            </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="startDate"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>Data Inizio</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant={"outline"}
                        className={cn(
                          "w-full pl-3 text-left font-normal",
                          !field.value && "text-muted-foreground"
                        )}
                      >
                        {field.value ? (
                          format(field.value, "PPP", { locale: it })
                        ) : (
                          <span>Scegli una data</span>
                        )}
                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value}
                      onSelect={field.onChange}
                      initialFocus
                      {...calendarProps(field.value)}
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="endDate"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>Data Fine</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant={"outline"}
                        className={cn(
                          "w-full pl-3 text-left font-normal",
                          !field.value && "text-muted-foreground"
                        )}
                        disabled={status === "In Corso"}
                      >
                        {field.value ? (
                          format(field.value, "PPP", { locale: it })
                        ) : (
                          <span>Scegli una data</span>
                        )}
                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value}
                      onSelect={field.onChange}
                      initialFocus
                      {...calendarProps(field.value)}
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="service"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Prestazione</FormLabel>
                <FormControl>
                  <Input placeholder="es. Progetto Esecutivo e DL" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
           <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Avanzamento</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleziona lo stato" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="Da fare">Da fare</SelectItem>
                    <SelectItem value="In Corso">In Corso</SelectItem>
                    <SelectItem value="Completato">Completato</SelectItem>
                    <SelectItem value="Concettuale">Concettuale</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="typology"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Tipologia</FormLabel>
                <FormControl>
                  <Input placeholder="es. Chiesa" list="typology-suggestions" {...field} />
                </FormControl>
                <datalist id="typology-suggestions">
                  {typologySuggestions.map((typology) => <option key={typology} value={typology} />)}
                </datalist>
                <FormDescription>Usata per i filtri del portfolio pubblico.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="classification"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Classificazione</FormLabel>
                <FormControl>
                  <Input placeholder="es. Enti pubblici" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="intervention"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Intervento</FormLabel>
                <FormControl>
                  <Input placeholder="es. Ristrutturazione" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="border-t pt-6">
          <FormField
            control={form.control}
            name="amount"
            render={({ field }) => (
              <FormItem className="mb-6 grid items-start gap-x-4 gap-y-2 space-y-0 md:grid-cols-2">
                <div className="space-y-1">
                  <FormLabel>Costo complessivo dell&apos;intervento (€)</FormLabel>
                  <FormDescription>Lavori + somme a disposizione.</FormDescription>
                </div>
                <div className="space-y-2 md:pr-12">
                  <FormControl>
                    <Input
                      inputMode="decimal"
                      placeholder="es. 530.000,00"
                      className="text-right tabular-nums"
                      {...field}
                      value={amountText(field.value)}
                      onFocus={(e) => e.target.select()}
                    />
                  </FormControl>
                  <FormMessage />
                </div>
              </FormItem>
            )}
          />
          <FormLabel>Importo dei lavori per categoria</FormLabel>
          <FormDescription>
            Una riga per ogni categoria delle opere, con la sua quota dei soli lavori (somme a disposizione escluse). Il totale è calcolato.
          </FormDescription>
          {projectToEdit && worksAmount === 0 && (
            <p className="mt-2 text-sm text-amber-700">
              Importo dei lavori da indicare: finché manca, il progetto non conta nei requisiti di gara.
            </p>
          )}
          <div className="mt-4 space-y-2">
            {categoryRows.fields.map((row, index) => (
              <div key={row.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,10rem)_2.5rem] items-start gap-2">
                <FormField
                  control={form.control}
                  name={`categories.${index}.code`}
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input placeholder="es. E.22" list="category-suggestions" aria-label={`Categoria ${index + 1}`} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`categories.${index}.amount`}
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input
                          inputMode="decimal"
                          placeholder="es. 530.000,00"
                          aria-label={`Importo in euro della categoria ${index + 1}`}
                          className="text-right tabular-nums"
                          {...field}
                          value={amountText(field.value)}
                          onFocus={(e) => e.target.select()}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => categoryRows.remove(index)}
                  disabled={categoryRows.fields.length === 1}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                  <span className="sr-only">Rimuovi categoria</span>
                </Button>
              </div>
            ))}
          </div>
          <datalist id="category-suggestions">
            {Object.entries(WORK_CATEGORIES).map(([code, { label }]) => <option key={code} value={code}>{label}</option>)}
          </datalist>
          <div className="mt-2 flex items-center justify-between gap-4">
            <Button type="button" variant="outline" size="sm" onClick={() => categoryRows.append({ code: "", amount: 0 })}>
              Aggiungi Categoria
            </Button>
            <p className="pr-12 text-sm tabular-nums">
              <span className="text-muted-foreground">Importo dei lavori: </span>
              <strong>{formatExactAmount(worksAmount)}</strong>
            </p>
          </div>
        </div>

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Note / Descrizione</FormLabel>
              <FormControl>
                <Textarea rows={4} placeholder="Descrizione del progetto, visibile nella pagina di dettaglio." {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="border-t pt-6">
          <FormLabel>Lavori Principali</FormLabel>
          <FormDescription>
            Elenca i principali lavori eseguiti nel progetto. Saranno visibili nella pagina di dettaglio.
          </FormDescription>
          <div className="space-y-2 mt-4">
            {fields.map((field, index) => (
              <FormField
                key={field.id}
                control={form.control}
                name={`works.${index}.value`}
                render={({ field: formField }) => (
                  <FormItem>
                    <div className="flex items-center gap-2">
                      <FormControl>
                        <Input {...formField} value={formField.value || ''} placeholder={`Lavoro #${index + 1}`} />
                      </FormControl>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => remove(index)}
                        className="shrink-0"
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                        <span className="sr-only">Rimuovi lavoro</span>
                      </Button>
                    </div>
                     <FormMessage />
                  </FormItem>
                )}
              />
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={() => append({ value: "" })}
          >
            Aggiungi Lavoro
          </Button>
        </div>

        <FormField
          control={form.control}
          name="isPublic"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
              <div className="space-y-0.5">
                <FormLabel>Visibilità Pubblica</FormLabel>
                <FormDescription>
                  Rendi questo progetto visibile sul tuo portfolio pubblico.
                </FormDescription>
              </div>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
            </FormItem>
          )}
        />
        </TabsContent>
        <TabsContent value="certificato" forceMount className="max-h-[60vh] overflow-y-auto px-4 py-2 data-[state=inactive]:hidden">
          {status !== "Completato" ? (
            <p className="rounded-lg border-2 border-dashed p-8 text-center text-sm text-muted-foreground">
              Il certificato si registra quando l&apos;avanzamento del progetto è &quot;Completato&quot;.
            </p>
          ) : certificates === null ? (
            <p className="rounded-lg border-2 border-dashed p-8 text-center text-sm text-muted-foreground">
              Certificati non disponibili: ricarica la pagina o verifica le regole Firestore.
            </p>
          ) : (
            <CertificateFields
              draft={certificateDraft ?? toDraft(projectToEdit ? certificates.get(projectToEdit.id) : undefined)}
              shares={shares}
              error={certificateError}
              onChange={(draft) => {
                setCertificateError("");
                setCertificateDraft(draft);
              }}
            />
          )}
        </TabsContent>
        <div className="flex flex-col-reverse px-4 pt-4 sm:flex-row sm:justify-end sm:space-x-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Annulla
          </Button>
          <Button type="submit" disabled={isCompressing || isSubmitting}>{isSubmitting ? 'Salvataggio...' : projectToEdit ? 'Aggiorna Progetto' : 'Aggiungi Progetto'}</Button>
        </div>
      </Tabs>
      </form>
    </Form>
  );
}
