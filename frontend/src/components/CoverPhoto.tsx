import cover from '../assets/backgrounds/cover.jpg'

type CoverPhotoProps = {
  // Which part of the photo stays in view when it's cropped.
  position?: string
  // Darkens the photo so white text on top of it stays readable.
  overlay?: string
}

// A decorative mountain photo that fills its parent. The parent must be
// `relative overflow-hidden` and put its content above with `relative`.
export default function CoverPhoto({
  position = 'object-top',
  overlay = 'bg-linear-to-r from-[#002d20]/90 via-[#002d20]/65 to-[#002d20]/20',
}: CoverPhotoProps) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <img
        alt=""
        className={`h-full w-full object-cover ${position}`}
        src={cover}
      />
      <div className={`absolute inset-0 ${overlay}`} />
    </div>
  )
}
