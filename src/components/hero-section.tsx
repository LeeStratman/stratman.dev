import { ArrowDown, ArrowRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { hasArticles } from "@/lib/data";

export function HeroSection() {
  return (
    <section className="relative flex min-h-screen flex-col justify-center px-6 pt-20 overflow-hidden">
      <div className="mx-auto w-full max-w-5xl">
        <h1 className="mb-6 text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl">
          Lee Stratman
        </h1>
        <p className="mb-10 max-w-3xl text-2xl font-medium leading-snug text-muted-foreground sm:text-3xl md:text-4xl">
          I love understanding systems and designing software that is built to
          evolve.
        </p>
        <div className="flex flex-wrap gap-4">
          <Button asChild size="lg" className="gap-2">
            <a href={hasArticles ? "#writing" : "#projects"}>
              See my work
              <ArrowDown className="h-4 w-4" />
            </a>
          </Button>
          <Button
            asChild
            variant="outline"
            size="lg"
            className="gap-2 bg-transparent backdrop-blur-sm">
            <Link to="/about">
              About me
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
