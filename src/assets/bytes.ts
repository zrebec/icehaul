/** Vite's ?url&inline keeps binary assets synchronous even in the dev server. */
export function inlineBytes(url: string): Uint8Array<ArrayBuffer> {
  const marker = ';base64,'
  const start = url.indexOf(marker)
  if (start < 0) throw new Error('Expected an inlined binary asset')
  return Uint8Array.from(atob(url.slice(start + marker.length)), c => c.charCodeAt(0))
}
