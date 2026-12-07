import { getPublicSiteOrigin } from "@/lib/site-url"

/** Markdown body for 404 when Accept prefers text/markdown. */
export function markdownNotFoundBody(pathname?: string): string {
  const origin = getPublicSiteOrigin()
  const pathLine = pathname
    ? `The path \`${pathname}\` was not found.`
    : "The requested path was not found."
  return [
    "# Page not found",
    "",
    pathLine,
    "",
    "This URL is not available as Markdown (or does not exist).",
    "",
    `- [llms.txt](${origin}/llms.txt) — site overview for agents`,
    `- [Sitemap](${origin}/sitemap.xml) — indexable URL list`,
    "",
  ].join("\n")
}
