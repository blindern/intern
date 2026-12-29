import { Link } from "@tanstack/react-router"
import { LoginLink } from "../../components/LoginLink.js"
import { PageTitle } from "../../hooks/useTitle.js"
import { useResetPasswordMutation, useValidateTokenQuery } from "./hooks.js"
import { useState } from "react"

interface ResetPasswordPageProps {
  token: string
}

export function ResetPasswordPage({ token }: ResetPasswordPageProps) {
  const [password, setPassword] = useState("")
  const [isDone, setIsDone] = useState(false)
  const { isPending, mutateAsync } = useResetPasswordMutation()
  const tokenQuery = useValidateTokenQuery(token || null)

  if (!token) {
    return (
      <>
        <PageTitle title="Tilbakestill passord" />
        <div className="half-width">
          <p className="text-danger">Ugyldig lenke. Mangler token.</p>
          <p>
            <Link to="/forgot-password">Be om en ny lenke</Link>
          </p>
        </div>
      </>
    )
  }

  if (tokenQuery.isLoading) {
    return (
      <>
        <PageTitle title="Tilbakestill passord" />
        <div className="half-width">
          <p>Validerer lenke...</p>
        </div>
      </>
    )
  }

  if (tokenQuery.isError) {
    return (
      <>
        <PageTitle title="Tilbakestill passord" />
        <div className="half-width">
          <p className="text-danger">Denne lenken er ugyldig eller utløpt.</p>
          <p>
            <Link to="/forgot-password">Be om en ny lenke</Link>
          </p>
        </div>
      </>
    )
  }

  if (isDone) {
    return (
      <>
        <PageTitle title="Tilbakestill passord" />
        <div className="half-width">
          <p>Passordet er oppdatert.</p>
          <p>
            <LoginLink>Logg inn</LoginLink>
          </p>
        </div>
      </>
    )
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    try {
      await mutateAsync({ token, password })
      setIsDone(true)
    } catch {
      /* flash shown automatically */
    }
  }

  return (
    <>
      <PageTitle title="Tilbakestill passord" />
      <div className="half-width">
        <p>Velg et nytt passord for din foreningsbruker.</p>
        <form onSubmit={onSubmit} className="form-cols-lg">
          <div className="form-row">
            <label htmlFor="new_password">Nytt passord</label>
            <div>
              <input
                type="password"
                className="form-control"
                id="new_password"
                placeholder="Nytt passord"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                required
                autoFocus
              />
              <span className="help-block">Minst 8 tegn.</span>
            </div>
          </div>
          <div className="form-row">
            <div>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isPending || password.length < 8}
              >
                {isPending ? "Oppdaterer..." : "Oppdater passord"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </>
  )
}
