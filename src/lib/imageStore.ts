const cache = new Map<string, string>()
const pending = new Map<string, Promise<string | undefined>>()
let connection: Promise<IDBDatabase> | undefined

function database() {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('kamicard-media', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('images')
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => {
        db.close()
        connection = undefined
      }
      resolve(db)
    }
    request.onerror = () => reject(request.error)
  }).catch((error: unknown) => {
    connection = undefined
    throw error
  })
  return connection
}

export function blobDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

export async function resizeImage(file: Blob, maxEdge: number, preferredType?: string) {
  const objectUrl = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = objectUrl
    await image.decode()
    const factor = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * factor))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * factor))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('无法处理这张图片')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const format = preferredType ?? (file.type === 'image/jpeg' ? 'image/jpeg' : file.type === 'image/webp' ? 'image/webp' : 'image/png')
    return canvas.toDataURL(format, 0.91)
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export async function saveImage(file: File) {
  const data = await resizeImage(file, 2400)
  const id = 'img_' + crypto.randomUUID().replaceAll('-', '')
  const db = await database()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction('images', 'readwrite')
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
    transaction.objectStore('images').put(data, id)
  })
  cache.set(id, data)
  return id
}

function getImage(id: string) {
  const cached = cache.get(id)
  if (cached) return Promise.resolve(cached)
  const existing = pending.get(id)
  if (existing) return existing
  const read = database().then((db) => new Promise<string | undefined>((resolve, reject) => {
    const request = db.transaction('images', 'readonly').objectStore('images').get(id)
    request.onsuccess = () => {
      const stored = request.result
      if (typeof stored === 'string') cache.set(id, stored)
      resolve(typeof stored === 'string' ? stored : undefined)
    }
    request.onerror = () => reject(request.error)
  })).finally(() => pending.delete(id))
  pending.set(id, read)
  return read
}

export function imageIds(markdown: string) {
  return [...new Set([...markdown.matchAll(/local-img:\/\/(img_[\w-]+)/g)].map((match) => match[1]))]
}

export function cachedImages(ids: string[]) {
  return Object.fromEntries(ids.flatMap((id) => {
    const data = cache.get(id)
    return data ? [[id, data]] : []
  }))
}

export async function loadImages(ids: string[]) {
  const images = await Promise.allSettled(ids.map(getImage))
  return Object.fromEntries(ids.flatMap((id, index) => {
    const result = images[index]
    return result.status === 'fulfilled' && result.value ? [[id, result.value]] : []
  }))
}

export function acceptsImage(file: File) {
  return file.type.startsWith('image/') || /\.(?:png|jpe?g|gif|webp|avif|svg|bmp|ico)$/i.test(file.name)
}
