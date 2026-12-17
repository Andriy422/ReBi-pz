import { useCallback, useEffect, useRef, useState } from 'react'
import { draftPhotos, openPhotos, readDraft } from '../../infrastructure/listingDraft'

export function useListingDraft(key) {
  const [initial] = useState(() => readDraft(key))
  const draft = useRef(initial)
  const photoInput = useRef(null)
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [restoring, setRestoring] = useState(!!initial.photoId)

  useEffect(() => {
    if (!initial.photoId) {
      openPhotos().catch(() => {})
      return
    }
    let active = true
    draftPhotos(initial.photoId).then((files) => {
      if (!active) return
      if (!files?.length) throw new Error('Missing photos')
      const transfer = new DataTransfer()
      files.forEach((file) => transfer.items.add(file))
      photoInput.current.files = transfer.files
    }).catch(() => {
      if (active) setFailed(true)
    }).finally(() => {
      if (active) setRestoring(false)
    })
    return () => { active = false }
  }, [initial])

  const save = useCallback((patch) => {
    if (patch.fields) patch = { ...patch, fields: { ...draft.current.fields, ...patch.fields } }
    draft.current = { ...draft.current, ...patch }
    try {
      sessionStorage.setItem(key, JSON.stringify(draft.current))
    } catch {
      setFailed(true)
    }
  }, [key])

  function change(event) {
    const { name, value, files } = event.target
    if (!name) return
    if (name !== 'photos') {
      save({ fields: { [name]: value } })
      return
    }
    const list = Array.from(files)
    const id = draft.current.photoId || crypto.randomUUID()
    const valid = list.length <= 10 && list.every((file) => file.size <= 5 * 1024 * 1024)
      && list.reduce((sum, file) => sum + file.size, 0) <= 11 * 1024 * 1024
    save({ photoId: valid && list.length ? id : undefined })
    setSaving(true)
    draftPhotos(id, valid ? list : [])
      .catch(() => setFailed(true))
      .finally(() => setSaving(false))
  }

  return { initial, save, change, photoInput, failed, restoring, saving }
}
