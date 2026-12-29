import { ErrorMessage } from "@hookform/error-message"
import classNames from "classnames"
import { Link } from "@tanstack/react-router"
import { LoginLink } from "../../components/LoginLink.js"
import { PageTitle } from "../../hooks/useTitle.js"
import { useRegisterUserMutation } from "./hooks.js"
import { useYupValidationResolver } from "./validation.js"

import { ReactNode, useState } from "react"
import {
  type FieldName,
  FormProvider,
  get,
  useForm,
  useFormContext,
  useFormState,
} from "react-hook-form"
import * as Yup from "yup"

interface RegisterData {
  username: string
  firstname: string
  lastname: string
  email: string
  phone: string
  password: string
}

const validationSchema = Yup.object({
  username: Yup.string()
    .min(4, "Brukernavn må være mellom 4 og 20 tegn")
    .max(20, "Brukernavn må være mellom 4 og 20 tegn")
    .matches(/^[a-z][a-z0-9]+$/)
    .required("Brukernavn må være mellom 4 og 20 tegn"),
  firstname: Yup.string().required("Fornavn må oppgis"),
  lastname: Yup.string().required("Etternavn må oppgis"),
  email: Yup.string()
    .email("Du må oppgi en korrekt e-postadresse")
    .required("Du må oppgi en korrekt e-postadresse"),
  phone: Yup.string()
    .matches(
      /^(|[1-9][0-9]{7})$/,
      "Kun norske nummer med 8 tall kan registreres",
    )
    .ensure(),
  password: Yup.string()
    .min(8, "Passordet må være på minst 8 tegn")
    .required("Passordet må være på minst 8 tegn"),
})

function HelpBlockError({ name }: { name: FieldName<RegisterData> }) {
  const { errors } = useFormState<RegisterData>()
  return (
    <ErrorMessage
      errors={errors}
      name={name}
      render={({ message }) => <p className="help-block">{message}</p>}
    />
  )
}

function CustomField({
  className,
  id,
  name,
  placeholder,
  autoFocus,
  helpBlock,
  type = "text",
}: {
  className?: string
  id?: string
  name: keyof RegisterData
  placeholder: string
  autoFocus?: boolean
  helpBlock?: ReactNode
  type?: "text" | "password"
}) {
  const {
    register,
    formState: { errors },
  } = useFormContext<RegisterData>()
  const hasErrors: boolean = get(errors, name)
  return (
    <div className={classNames(className, { "has-error": hasErrors })}>
      <input
        {...register(name)}
        type={type}
        placeholder={placeholder}
        className="form-control"
        id={id}
        autoFocus={autoFocus}
      />
      {helpBlock != null && <span className="help-block">{helpBlock}</span>}
      <HelpBlockError name={name} />
    </div>
  )
}

function RegisterForm() {
  const [isSent, setIsSent] = useState(false)
  const { isPending, mutateAsync } = useRegisterUserMutation()
  const resolver = useYupValidationResolver<RegisterData>(validationSchema)
  const methods = useForm<RegisterData>({
    defaultValues: {
      username: "",
      firstname: "",
      lastname: "",
      email: "",
      phone: "",
      password: "",
    },
    resolver,
  })

  async function onSubmit(values: RegisterData) {
    try {
      await mutateAsync(values)
      setIsSent(true)
    } catch {
      /* flash shown automatically */
    }
  }

  if (isSent)
    return (
      <p>
        <b>Din forespørsel er sendt inn.</b>
      </p>
    )

  return (
    <FormProvider {...methods}>
      <form
        onSubmit={methods.handleSubmit(onSubmit)}
        className="form-cols-lg"
        autoComplete="off"
      >
        <div className="form-row">
          <label htmlFor="regform_username">Brukernavn</label>
          <CustomField
            id="regform_username"
            name="username"
            placeholder="Brukernavn"
            autoFocus
            helpBlock={
              <>
                (<b>Små bokstaver</b>, uten mellomrom, bruk gjerne
                UiO-brukernavn evt. fornavn med to bokstaver fra etternavn)
              </>
            }
          />
        </div>
        <div className="form-row">
          <label htmlFor="regform_fornavn">Fullt navn</label>
          <CustomField
            id="regform_fornavn"
            className="span-4"
            name="firstname"
            placeholder="Fornavn"
          />
          <CustomField
            className="span-4"
            name="lastname"
            placeholder="Etternavn"
          />
        </div>
        <div className="form-row">
          <label htmlFor="regform_email">E-post</label>
          <CustomField
            id="regform_email"
            name="email"
            placeholder="E-postadresse"
          />
        </div>
        <div className="form-row">
          <label htmlFor="regform_phone">Mobil (valgfritt)</label>
          <CustomField
            id="regform_phone"
            name="phone"
            placeholder="Mobilnummer (valgfritt)"
          />
        </div>
        <div className="form-row">
          <label htmlFor="regform_pw">Passord</label>
          <CustomField
            id="regform_pw"
            name="password"
            placeholder="Passord"
            type="password"
            helpBlock={
              <>
                (Minst 8 tegn. Passordet overføres kryptert og blir lagret uten
                mulighet for å lese passordet.)
              </>
            }
          />
        </div>
        <div className="form-row">
          <div>
            <input
              type="submit"
              value={
                isPending ? "Send inn forespørsel ..." : "Send inn forespørsel"
              }
              className="btn btn-primary"
              disabled={isPending}
            />
            <span className="help-block">
              Du vil bli lagt til manuelt, så noe ventetid må påregnes.
            </span>
            <span className="help-block">
              Har du allerede en bruker? <LoginLink>Logg inn</LoginLink> eller{" "}
              <Link to="/forgot-password">tilbakestill passordet</Link>.
            </span>
          </div>
        </div>
      </form>
    </FormProvider>
  )
}

export function RegisterUserPage() {
  return (
    <>
      <PageTitle title="Registrering for beboere/GB-ere" />
      <div className="half-width">
        <p>
          Dette er en tjeneste for beboere ved Blindern Studenterhjem. Har du
          øvrige spørsmål ta kontakt med{" "}
          <a href="https://www.blindern-studenterhjem.no/kontakt/">
            hjemmets administrasjon
          </a>
          .
        </p>
        <p>
          Du vil kunne bruke dette brukernavnet og passordet til å logge inn på
          forskjellige tjenester på BS (som f.eks. printeren i biblionette,
          wikien og Blindernåret). Vi omtaler denne brukeren som din{" "}
          <em>Foreningsbruker</em>.
        </p>
        <p style={{ color: "#FF0000" }}>
          Opplysningene du oppgir, med unntak av passord, vil bli gjort kjent
          for andre brukere.
        </p>
        <RegisterForm />
      </div>
    </>
  )
}
