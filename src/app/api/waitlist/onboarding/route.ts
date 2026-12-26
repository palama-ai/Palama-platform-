export function POST() {
  return Response.json({ error: 'Waitlist registration has ended.' }, { status: 410 })
}
