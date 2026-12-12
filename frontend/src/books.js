export function isOpenLibrary(id) {
  return /^ol_OL[0-9]{1,18}W$/.test(id)
}

export function bookUrl(id) {
  return isOpenLibrary(id)
    ? 'https://openlibrary.org/works/' + id.slice(3)
    : 'https://books.google.com/books?id=' + encodeURIComponent(id)
}
