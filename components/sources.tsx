import type { NumberedSource } from '@/lib/agent/agent'

/** Where the facts in an answer came from. The [n] marks match this list. */
export function Sources({ sources }: { sources: NumberedSource[] }) {
  return (
    <section
      aria-label="Sources"
      className="-ml-1 mt-3 text-xs leading-relaxed text-muted-foreground"
    >
      <h2 className="font-medium text-foreground">Sources</h2>
      <ol className="mt-1 space-y-1">
        {sources.map(({ id, title, url }) => (
          <li key={id} className="flex gap-2">
            <span className="shrink-0 tabular-nums">[{id}]</span>
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 break-words rounded-sm py-1 underline decoration-primary/60 underline-offset-2 hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring sm:py-0"
              >
                {title}
              </a>
            ) : (
              <span className="min-w-0 break-words">{title}</span>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}
