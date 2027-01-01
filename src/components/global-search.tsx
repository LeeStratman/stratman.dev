import { useEffect, useState, useCallback } from "react"
import { useNavigate } from "@tanstack/react-router"
import {
  Atom,
  Binary,
  Brain,
  CodeXml,
  FileText,
  Folder,
  Home,
  Search,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
import { getArticleSummaries, getProjects, hasArticles } from "@/lib/data"
import { HUB_PATH, articlePath } from "@/lib/site-hosts"
import type { TopicSlug } from "@/lib/topic-colors"
import { topics } from "@/lib/topics"

const topicIcons: Record<TopicSlug, LucideIcon> = {
  software: CodeXml,
  physics: Atom,
  algorithms: Binary,
  ai: Brain,
}

export function GlobalSearch() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const go = (to: string) => navigate({ to })

  const posts = getArticleSummaries()
  const projects = getProjects()

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((isOpen) => !isOpen)
      }
    }

    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [])

  const runCommand = useCallback((command: () => void) => {
    setOpen(false)
    command()
  }, [])

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-md border border-border bg-background/50 px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-primary/20 hover:text-foreground hover:border-primary/50"
      >
        <Search className="h-4 w-4" />
        <span className="hidden sm:inline">Search...</span>
        <kbd className="pointer-events-none hidden select-none rounded border border-border bg-muted px-1.5 font-mono text-[10px] font-medium sm:inline">
          ⌘K
        </kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen} title="Global Search" description="Search across all content">
        <CommandInput placeholder={hasArticles ? "Search posts, projects, topics..." : "Search pages and projects..."} />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>

          <CommandGroup heading="Pages">
            <CommandItem onSelect={() => runCommand(() => go("/"))}>
              <Home className="mr-2 h-4 w-4" />
              Home
            </CommandItem>
            <CommandItem onSelect={() => runCommand(() => go("/about"))}>
              <FileText className="mr-2 h-4 w-4" />
              About
            </CommandItem>
            <CommandItem onSelect={() => runCommand(() => go("/projects"))}>
              <Folder className="mr-2 h-4 w-4" />
              Projects
            </CommandItem>
            {hasArticles && (
              <CommandItem onSelect={() => runCommand(() => go(HUB_PATH))}>
                <FileText className="mr-2 h-4 w-4" />
                Writing
              </CommandItem>
            )}
          </CommandGroup>

          <CommandSeparator />

          {hasArticles && (
            <>
              <CommandGroup heading="Topics">
                {topics.map((topic) => {
                  const Icon = topicIcons[topic.slug]
                  return (
                    <CommandItem
                      key={topic.slug}
                      onSelect={() => runCommand(() => go(topic.path))}
                    >
                      <Icon className="mr-2 h-4 w-4" />
                      {topic.title}
                    </CommandItem>
                  )
                })}
              </CommandGroup>

              <CommandSeparator />

              <CommandGroup heading="Articles">
                {posts.map((post) => (
                  <CommandItem key={post.slug} onSelect={() => runCommand(() => go(articlePath(post.slug)))}>
                    <FileText className="mr-2 h-4 w-4" />
                    <div className="flex flex-col">
                      <span>{post.title}</span>
                      <span className="text-xs text-muted-foreground">{post.tags.join(", ")}</span>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>

              <CommandSeparator />
            </>
          )}

          <CommandGroup heading="Projects">
            {projects.map((project) => (
              <CommandItem
                key={project.slug}
                onSelect={() => runCommand(() => go(`/projects/${project.slug}`))}
              >
                <Folder className="mr-2 h-4 w-4" />
                <div className="flex flex-col">
                  <span>{project.title}</span>
                  <span className="text-xs text-muted-foreground">{project.tech?.slice(0, 3).join(", ")}</span>
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  )
}
