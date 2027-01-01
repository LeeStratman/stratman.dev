export function Loading() {
  return (
    <div className="relative z-10 flex flex-col items-center justify-center min-h-[60vh] gap-6 pt-32">
      <div className="relative w-14 h-14">
        <div className="absolute inset-0 rounded-full border-2 border-primary/20" />
        <div
          className="absolute inset-0 rounded-full border-2 border-transparent border-t-primary animate-spin"
          style={{ animationDuration: "800ms" }}
        />
        <div className="absolute inset-3 rounded-full bg-primary/10 animate-pulse" />
      </div>
      <p className="text-sm font-mono uppercase tracking-widest text-muted-foreground">
        Loading
      </p>
    </div>
  )
}

export default Loading
