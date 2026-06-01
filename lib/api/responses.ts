export function jsonError(message: string, status = 400) {
  return Response.json({ success: false, error: message }, { status })
}
