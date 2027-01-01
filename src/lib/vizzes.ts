/**
 * Visualizations an article may embed as a figure (```figure  viz: <id>). Each
 * arrives with the first article that uses it: add its id here and its component
 * to src/components/article/figure-registry.tsx.
 */
export const vizIds: readonly string[] = []

export function isVizId(id: string): boolean {
  return vizIds.includes(id)
}
