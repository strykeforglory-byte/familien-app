/** Firestore documents are limited to 1 MiB; stay well below. */
const MAX_LENGTH = 700_000

/** Shrinks a photo and returns it as a JPEG data URL. */
export async function shrinkPhoto(file: Blob): Promise<string> {
  const image = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  for (let size = 1200; size >= 300; size *= 0.7) {
    const scale = Math.min(1, size / Math.max(image.width, image.height))
    canvas.width = Math.round(image.width * scale)
    canvas.height = Math.round(image.height * scale)
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
    const url = canvas.toDataURL('image/jpeg', 0.78)
    if (url.length <= MAX_LENGTH) return url
  }
  throw new Error('Das Foto ist zu groß.')
}
