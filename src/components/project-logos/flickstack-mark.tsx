import type { SVGProps } from "react"
import { useId } from "react"

/**
 * FlickStack app icon, copied from the FlickStack repo (`public/icon.svg`,
 * drawn by `scripts/gen-icons.mjs`): a clapper stick over a stack of slates.
 * It carries its own maroon ground, so the colours are fixed rather than
 * themed. Gradient and clip ids are per instance, because several marks can
 * share a page.
 *
 * Decorative by default: it always sits beside the project title.
 */
export function FlickStackMark(props: SVGProps<SVGSVGElement>) {
  const id = useId()
  const ground = `${id}-ground`
  const gold = `${id}-gold`
  const stick = `${id}-stick`

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 1024 1024"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <defs>
        <linearGradient id={ground} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="1024">
          <stop offset="0" stopColor="#7f1d1d" />
          <stop offset="1" stopColor="#450a0a" />
        </linearGradient>
        <linearGradient id={gold} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fcd34d" />
          <stop offset="0.5" stopColor="#fbbf24" />
          <stop offset="1" stopColor="#f0a30a" />
        </linearGradient>
        <clipPath id={stick}>
          <rect x="222" y="256" width="580" height="116" rx="20.88" />
        </clipPath>
      </defs>
      <rect width="1024" height="1024" rx="230" fill={`url(#${ground})`} />
      <g transform="translate(0 40)">
        <g transform="rotate(-15 222 372)">
          <rect x="222" y="256" width="580" height="116" rx="20.88" fill={`url(#${gold})`} />
          <g clipPath={`url(#${stick})`} fill="#450a0a">
            <polygon points="169.8,372 227.8,372 332.2,256 274.2,256" />
            <polygon points="285.8,372 343.8,372 448.2,256 390.2,256" />
            <polygon points="401.8,372 459.8,372 564.2,256 506.2,256" />
            <polygon points="517.8,372 575.8,372 680.2,256 622.2,256" />
            <polygon points="633.8,372 691.8,372 796.2,256 738.2,256" />
            <polygon points="749.8,372 807.8,372 912.2,256 854.2,256" />
          </g>
        </g>
        <rect x="222" y="402" width="580" height="104" rx="24" fill={`url(#${gold})`} />
        <rect x="222" y="534" width="580" height="104" rx="24" fill={`url(#${gold})`} opacity="0.78" />
        <rect x="222" y="666" width="580" height="104" rx="24" fill={`url(#${gold})`} opacity="0.52" />
      </g>
    </svg>
  )
}
