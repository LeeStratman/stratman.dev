import { PendulumViz } from "@/components/dynamic-section"

export function AboutSection() {
  return (
    <section id="about" className="px-6 pt-12 pb-16 md:py-24">
      <div className="mx-auto max-w-5xl">
        <h2 className="mb-12 flex items-center gap-4 text-2xl font-semibold">
          About Me
          <span className="h-px flex-1 bg-border" />
        </h2>

        <div className="grid grid-cols-1 gap-12 md:grid-cols-5">
          <div className="space-y-4 text-muted-foreground md:col-span-3">
            <p className="leading-relaxed">
              I have a bachelor&apos;s degree in physics, and I spent several
              years studying computer engineering in graduate school before
              falling in love with software. Across all three, I&apos;ve been
              drawn to understanding how systems work: the rules they follow,
              the behavior those rules produce, and what happens at their
              boundaries.
            </p>
            <p className="leading-relaxed">
              What I love about software is that I don&apos;t just get to study
              a system—I get to shape one. I can take an idea, describe its
              rules in code, and watch a computer bring it to life. I enjoy
              working through algorithms and edge cases, but I&apos;m equally
              drawn to the bigger picture: the patterns, organization, and
              architecture that allow individual pieces to work together.
            </p>
            <p className="leading-relaxed">
              For me, software is both an act of creation and a way of
              understanding. I love experimenting, finding clarity in
              complexity, and expressing how a system works in a way that both
              a computer and another person can understand.
            </p>
          </div>

          <div className="mx-auto w-full max-w-sm md:col-span-2 md:max-w-none">
            <PendulumViz />
          </div>
        </div>
      </div>
    </section>
  )
}
