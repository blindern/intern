import { type Book, useSetBookBarcodeMutation } from "./hooks.js"
import { useState } from "react"

export function SetBarcode({ book }: { book: Book }) {
  const [newBarcode, setNewBarcode] = useState("")
  const { mutate } = useSetBookBarcodeMutation()

  function registerBarcode() {
    if (!newBarcode.startsWith("BS-")) {
      alert("Ugyldig strekkode for biblioteket.")
    } else {
      mutate({ bookId: book.id, barcode: newBarcode })
    }
  }

  return (
    <div className="panel panel-warning">
      <div className="panel-heading">
        <h3 className="panel-title">Mangler strekkode</h3>
      </div>
      <div className="panel-body">
        <p>
          Denne boka er ikke tilknyttet noen strekkode. Alle bøkene bør påføres
          klistrelapp med strekkode som identifiserer denne oppføringen i
          bokdatabasen.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            registerBarcode()
          }}
        >
          <div className="split book-barcode-form">
            <div>
              <input
                type="text"
                className="form-control"
                value={newBarcode}
                onChange={(ev) => setNewBarcode(ev.target.value)}
                placeholder="Scan bibliotekets strekkode som påføres boken"
                autoFocus
              />
            </div>
            <div>
              <input
                type="submit"
                className="btn btn-primary"
                value="Registrer"
              />
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
