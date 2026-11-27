import { emptyProfile, type Item, type Journal, type Photo, type Profile } from '../domain/types'

const NAME = 'fashion-adviser'
let opening: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('items', { keyPath: 'id' })
      req.result.createObjectStore('photos', { keyPath: 'id' })
      req.result.createObjectStore('settings')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => { opening = null; reject(req.error) }
  })
  return opening
}

const request = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })

/** Todas as escritas de uma operação ficam numa só transação: ou entram todas, ou nenhuma. */
async function write(stores: string[], work: (tx: IDBTransaction) => void): Promise<void> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, 'readwrite')
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? new Error('Não foi possível guardar.'))
    try {
      work(tx)
    } catch (e) {
      tx.abort()
      reject(e)
    }
  })
}

const read = async (store: string) => (await open()).transaction(store).objectStore(store)

export const listItems = async () => {
  const items = (await request((await read('items')).getAll())) as Item[]
  return items.sort((a, b) => b.createdAt - a.createdAt)
}
export const getItem = async (id: string) => (await request((await read('items')).get(id))) as Item | undefined
export const getPhoto = async (id: string) => (await request((await read('photos')).get(id))) as Photo | undefined

export const saveItem = (item: Item, photo?: Photo) =>
  write(['items', 'photos'], (tx) => {
    tx.objectStore('items').put(item)
    if (photo) tx.objectStore('photos').put(photo)
  })

export const deleteItem = (id: string) =>
  write(['items', 'photos'], (tx) => {
    tx.objectStore('items').delete(id)
    tx.objectStore('photos').delete(id)
  })

export const getProfile = async (): Promise<Profile> => ({
  ...emptyProfile(),
  ...((await request((await read('settings')).get('profile'))) as Profile | undefined),
})
export const saveProfile = (profile: Profile, photo?: Photo | null) =>
  write(['settings', 'photos'], (tx) => {
    tx.objectStore('settings').put(profile, 'profile')
    if (photo) tx.objectStore('photos').put(photo)
    if (photo === null) tx.objectStore('photos').delete('profile')
  })

export const getValue = async <T>(key: string, fallback: T) => ((await request((await read('settings')).get(key))) as T | undefined) ?? fallback
export const setValue = (key: string, value: unknown) => write(['settings'], (tx) => void tx.objectStore('settings').put(value, key))

export const getJournal = async (): Promise<Journal> => ({
  favorites: await getValue('favorites', []),
  history: await getValue('history', []),
  exceptions: await getValue('exceptions', {}),
  plan: await getValue('plan', {}),
})

export const saveJournal = (change: Partial<Journal>) =>
  write(['settings'], (tx) => {
    for (const [key, value] of Object.entries(change)) tx.objectStore('settings').put(value, key)
  })

export const allData = async () => ({
  items: await listItems(),
  photos: (await request((await read('photos')).getAll())) as Photo[],
  profile: await getProfile(),
  journal: await getJournal(),
})

export const restore = (items: Item[], photos: Photo[], profile: Profile | null, journal: Journal) =>
  write(['items', 'photos', 'settings'], (tx) => {
    items.forEach((i) => tx.objectStore('items').put(i))
    photos.forEach((p) => tx.objectStore('photos').put(p))
    if (profile) tx.objectStore('settings').put(profile, 'profile')
    for (const [key, value] of Object.entries(journal)) tx.objectStore('settings').put(value, key)
  })
