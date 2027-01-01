import type { ComponentType, ReactNode, SVGProps } from "react"
import { FlickStackMark } from "./flickstack-mark"
import { FootyStackMark } from "./footystack-mark"

// Real brand marks, keyed by project/service slug. Projects without one fall
// back to whatever the caller passes (or nothing).
const logos: Partial<Record<string, ComponentType<SVGProps<SVGSVGElement>>>> = {
  flickstack: FlickStackMark,
  footystack: FootyStackMark,
}

interface ProjectLogoProps {
  slug: string
  className?: string
  fallback?: ReactNode
}

export function ProjectLogo({ slug, className, fallback = null }: ProjectLogoProps) {
  const Logo = logos[slug]
  return Logo ? <Logo className={className} /> : <>{fallback}</>
}
