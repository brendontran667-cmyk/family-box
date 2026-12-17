// Keep a valid requested section through the email sign-in gate.
export function initialAdminView(search, sections) {
  const name = new URLSearchParams(search).get('view')
  return name && Object.hasOwn(sections, name) ? name : 'orders'
}
