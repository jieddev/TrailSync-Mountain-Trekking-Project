import { useEffect, useState } from 'react'

import { useAuth } from '../../../app/AuthContext'
import {
  getTrekPhotoImage,
  listTrekPhotos,
  type TrekPhoto,
} from '../../../lib/coordinator-api'
import ReceiptImage from '../../booking/components/ReceiptImage'
import {
  formatPhotoLocation,
  formatPhotoTime,
  formatTrailDistance,
  photoMapUrl,
} from '../lib/trek-photos'
import { secondaryButtonClass } from '../lib/ui'

type PhotosState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'loaded'; photos: TrekPhoto[] }

// Photos the guide took during a completed trek, each with the date and time
// the phone took it and where (its GPS fix). The guide app uploads them once
// it is back online, so a trek can show none at first.
export default function TrekPhotos({ bookingId }: { bookingId: string }) {
  const { user } = useAuth()
  const [state, setState] = useState<PhotosState>({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let isCurrent = true
    async function load() {
      try {
        const idToken = await user!.getIdToken()
        const photos = await listTrekPhotos(idToken, bookingId)
        if (isCurrent) setState({ status: 'loaded', photos })
      } catch {
        if (isCurrent) setState({ status: 'error' })
      }
    }
    void load()
    return () => {
      isCurrent = false
    }
  }, [user, bookingId, reloadKey])

  async function loadImage(photoId: string) {
    const idToken = await user!.getIdToken()
    return getTrekPhotoImage(idToken, bookingId, photoId)
  }

  const checkAgain = (
    <button
      className={`mt-3 ${secondaryButtonClass}`}
      onClick={() => {
        setState({ status: 'loading' })
        setReloadKey((key) => key + 1)
      }}
      type="button"
    >
      Check again
    </button>
  )

  return (
    <section
      aria-labelledby="trek-photos-title"
      className="rounded-2xl border border-[#d5e1da] bg-white p-6"
    >
      <h2 id="trek-photos-title" className="text-sm font-bold text-[#173a2e]">
        Trek photos
        {state.status === 'loaded' &&
          state.photos.length > 0 &&
          ` (${state.photos.length})`}
      </h2>

      {state.status === 'loading' && (
        <p className="mt-3 text-sm text-[#52675e]" role="status">
          Loading photos…
        </p>
      )}
      {state.status === 'error' && (
        <div className="mt-3 text-sm text-rose-700" role="alert">
          <p>We couldn’t load the trek photos. Please try again.</p>
          {checkAgain}
        </div>
      )}
      {state.status === 'loaded' && state.photos.length === 0 && (
        <div className="mt-3 text-sm leading-6 text-[#52675e]">
          <p>
            No photos yet. The guide’s app uploads the photos taken during the
            trek once the phone is back online.
          </p>
          {checkAgain}
        </div>
      )}
      {state.status === 'loaded' && state.photos.length > 0 && (
        <ul className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-3">
          {state.photos.map((photo, index) => {
            const takenAt = formatPhotoTime(photo.takenAt)
            return (
              <li className="grid gap-1.5" key={photo.id}>
                <ReceiptImage
                  alt={`Trek photo ${index + 1}, taken ${takenAt}`}
                  className="aspect-[4/3] w-full"
                  imageKey={photo.id}
                  load={() => loadImage(photo.id)}
                />
                <p className="text-xs text-[#52675e]">
                  <span className="sr-only">Taken </span>
                  <time dateTime={photo.takenAt}>{takenAt}</time>
                </p>
                {photo.location ? (
                  <p className="text-xs text-[#52675e]">
                    {photo.location.distanceFromStartM !== null && (
                      <span className="block font-semibold text-[#173a2e]">
                        {formatTrailDistance(photo.location.distanceFromStartM)}
                      </span>
                    )}
                    <span className="sr-only">Location: </span>
                    {formatPhotoLocation(photo.location)}
                    <a
                      className="mt-0.5 block font-semibold text-[#006b43] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755]"
                      href={photoMapUrl(photo.location)}
                      rel="noreferrer"
                      target="_blank"
                    >
                      Open in Google Maps
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </p>
                ) : (
                  <p className="text-xs text-[#70857b]">
                    No location: the phone had no GPS fix.
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
