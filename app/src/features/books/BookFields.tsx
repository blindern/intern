import { useId } from "react"
import { Controller, useFormContext, useWatch } from "react-hook-form"
import { useBookPlaces } from "./hooks.js"

function TextField({
  label,
  name,
  placeholder,
  autoFocus,
  required,
  suggestions,
}: {
  label: string
  name: string
  placeholder: string
  autoFocus?: boolean
  required?: boolean
  suggestions?: string[]
}) {
  const id = useId()
  const { register } = useFormContext()
  return (
    <div className="form-row">
      <label htmlFor={id}>{label}</label>
      <div>
        <input
          {...register(name)}
          type="text"
          className="form-control"
          id={id}
          placeholder={placeholder}
          autoFocus={autoFocus}
          required={required}
          list={suggestions && `${id}-suggestions`}
        />
        {suggestions && (
          <datalist id={`${id}-suggestions`}>
            {suggestions.map((value) => (
              <option key={value} value={value} />
            ))}
          </datalist>
        )}
      </div>
    </div>
  )
}

function TextareaField({
  label,
  name,
  placeholder,
  rows,
}: {
  label: string
  name: string
  placeholder: string
  rows?: number
}) {
  const id = useId()
  const { register } = useFormContext()
  return (
    <div className="form-row">
      <label htmlFor={id}>{label}</label>
      <div>
        <textarea
          {...register(name)}
          className="form-control"
          id={id}
          placeholder={placeholder}
          rows={rows}
        />
      </div>
    </div>
  )
}

function MultiTextField({
  label,
  name,
  placeholder,
}: {
  label: string
  name: string
  placeholder: string
}) {
  const id = useId()
  const { control } = useFormContext()
  return (
    <div className="form-row">
      <label htmlFor={id}>{label}</label>
      <div>
        <Controller
          name={name}
          control={control}
          render={({ field }) => (
            <input
              {...field}
              type="text"
              className="form-control"
              id={id}
              placeholder={placeholder}
              value={(field.value as string[] | null)?.join(",") ?? ""}
              onChange={(e) => field.onChange(e.target.value.split(","))}
            />
          )}
        />
      </div>
    </div>
  )
}

function unique(values: (string | null)[]) {
  return [...new Set(values.filter((value) => !!value))] as string[]
}

function BibRoomField() {
  const { data: places = [] } = useBookPlaces()
  return (
    <TextField
      name="bib_room"
      label="Rom"
      placeholder="I hvilket rom tilhører boka?"
      suggestions={unique(places.map((it) => it.room))}
    />
  )
}

function BibSectionField() {
  const { data: places = [] } = useBookPlaces()
  const room = useWatch({ name: "bib_room" }) as string | null
  return (
    <TextField
      name="bib_section"
      label="Seksjon i rommet"
      placeholder="Hvor i biblioteket boka tilhører"
      suggestions={unique(
        places
          .filter((it) => (it.room ?? "") === (room ?? ""))
          .map((it) => it.section),
      )}
    />
  )
}

export const BookFields = {
  TitleField: ({ autoFocus }: { autoFocus?: boolean }) => (
    <TextField
      name="title"
      label="Tittel"
      placeholder="Tittel på boka"
      autoFocus={autoFocus}
      required
    />
  ),
  SubtitleField: () => (
    <TextField
      name="subtitle"
      label="Undertittel"
      placeholder="Evt. undertittel"
    />
  ),
  AuthorsField: () => (
    <MultiTextField
      name="authors"
      label="Forfattere"
      placeholder="Forfattere separert med komma"
    />
  ),
  PubdateField: () => (
    <TextField
      name="pubdate"
      label="Publisert dato/år"
      placeholder="yyyy-mm-dd eller yyyy-mm eller yyyy eller yyyy? eller yy?"
    />
  ),
  DescriptionField: ({ rows }: { rows: number }) => (
    <TextareaField
      name="description"
      label="Beskrivelse"
      placeholder="Evt. beskrivelse om boka"
      rows={rows}
    />
  ),
  BibRoomField,
  BibSectionField,
  IsbnField: ({ autoFocus }: { autoFocus?: boolean }) => (
    <TextField
      name="isbn"
      label="ISBN"
      placeholder="ISBN-kode"
      autoFocus={autoFocus}
    />
  ),
  BibCommentField: ({ rows }: { rows: number }) => (
    <TextareaField
      name="bib_comment"
      label="Biblioteksutvalgets kommentar"
      placeholder="Evt. kommentar hvis man vil si noe om tilstand til boka eller liknende"
      rows={rows}
    />
  ),
}
