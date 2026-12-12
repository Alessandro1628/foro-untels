import { useState } from 'react'
import { api } from './api'
import { bookUrl, isOpenLibrary } from './books'

export default function BookPicker({ book, onSelect, browse=false }) {
  const [open, setOpen] = useState(false)
  const [term, setTerm] = useState('')
  const [results, setResults] = useState([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  function selectBook(selected) {
    setOpen(false)
    setTerm('')
    setResults([])
    setMessage('')
    onSelect(selected)
  }

  async function search() {
    if (!term.trim() || busy) return
    setBusy(true)
    setResults([])
    setMessage('')
    try {
      const books = await api('books?q=' + encodeURIComponent(term.trim()))
      setResults(books)
      if (!books.length) setMessage('No se encontraron libros.')
      else if (isOpenLibrary(books[0].id)) setMessage('Google Books no está disponible. Resultados de Open Library.')
      else setMessage('Resultados de Google Books.')
    } catch (error) {
      setMessage(error.status === 429
        ? 'Espera un segundo y vuelve a buscar.'
        : 'No se pudieron consultar los catálogos. Inténtalo de nuevo en unos minutos.')
    }
    finally { setBusy(false) }
  }
  if (book) return <div>
    {book.title}{' '}
    <a href={bookUrl(book.id)} target="_blank" rel="noreferrer">
      {isOpenLibrary(book.id) ? 'Ver en Open Library' : 'Ver en Google Books'}
    </a>{' '}
    {browse && !isOpenLibrary(book.id) && (book.previewUrl
      ? <a href={book.previewUrl} target="_blank" rel="noreferrer">Vista previa del libro</a>
      : <span>Vista previa no disponible</span>)}{' '}
    <button type="button" onClick={() => onSelect(null)}>Quitar libro</button>
  </div>
  return <div className="referencia">
    <button type="button" onClick={() => setOpen(!open)}>{open ? 'Cerrar búsqueda' : browse ? 'Buscar por título o autor' : 'Adjuntar libro'}</button>
    {open && <>
      <label>Título o autor<input maxLength={150} value={term} disabled={busy}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); search() } }}
        onChange={e => setTerm(e.target.value)} /></label>
      <button type="button" disabled={busy || !term.trim()} onClick={search}>{busy ? 'Buscando…' : 'Buscar libros'}</button>
      <p role="status">{message}</p>
      <ul>{results.map(b => <li key={b.id}><button type="button" onClick={() => selectBook(b)}>
        {b.title}{b.authors?.length ? ' · ' + b.authors.join(', ') : ''}
      </button></li>)}</ul>
    </>}
  </div>
}
