import type { LucideIcon } from "lucide-react"

interface PageHeroProps {
  tag: string
  title: string
  description: string
  icon: LucideIcon
}

export function PageHero({ tag, title, description, icon: Icon }: PageHeroProps) {
  return (
    <section className="relative z-10 pt-32 pb-16 md:pt-40 md:pb-20 px-6">
      <div className="max-w-4xl mx-auto text-center">
        <div className="flex items-center justify-center mb-6">
          <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20">
            <Icon className="w-7 h-7 text-primary" />
          </div>
        </div>
        <p className="text-xs tracking-[0.5em] uppercase text-primary mb-4 font-mono">
          {tag}
        </p>
        <h1 className="text-4xl md:text-6xl font-bold text-foreground mb-6 text-balance">
          {title}
        </h1>
        <p className="text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed text-pretty">
          {description}
        </p>
      </div>
    </section>
  )
}
