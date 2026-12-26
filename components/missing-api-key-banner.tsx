const KEYS: Record<string, { effect: string; url: string }> = {
  GROQ_API_KEY: {
    effect: 'The chat cannot answer without it.',
    url: 'https://console.groq.com/keys'
  },
  FINNHUB_API_KEY: {
    effect: 'Answers cannot use live quotes, fundamentals or news without it.',
    url: 'https://finnhub.io/register'
  }
}

export function MissingApiKeyBanner({
  missingKeys
}: {
  missingKeys: string[]
}) {
  if (missingKeys.length === 0) {
    return null
  }

  return (
    <ul className="mx-auto max-w-2xl space-y-1 rounded-lg border border-border bg-card p-4 text-sm">
      {missingKeys.map(key => (
        <li key={key} className="break-words">
          <span className="font-medium text-destructive">
            Add {key} to .env.local.
          </span>{' '}
          {KEYS[key]?.effect}{' '}
          <a
            href={KEYS[key]?.url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-primary underline underline-offset-2"
          >
            Get a key
          </a>
        </li>
      ))}
    </ul>
  )
}
