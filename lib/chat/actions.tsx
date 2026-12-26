import 'server-only'

import * as React from 'react'
import {
  createAI,
  createStreamableUI,
  createStreamableValue,
  getMutableAIState
} from 'ai/rsc'

import { Sources } from '@/components/sources'
import {
  BotCard,
  BotMessage,
  SpinnerMessage
} from '@/components/stocks/message'
import { ETFHeatmap } from '@/components/tradingview/etf-heatmap'
import { MarketHeatmap } from '@/components/tradingview/market-heatmap'
import { MarketOverview } from '@/components/tradingview/market-overview'
import { MarketTrending } from '@/components/tradingview/market-trending'
import { StockChart } from '@/components/tradingview/stock-chart'
import { StockFinancials } from '@/components/tradingview/stock-financials'
import { StockNews } from '@/components/tradingview/stock-news'
import { StockPrice } from '@/components/tradingview/stock-price'
import { StockScreener } from '@/components/tradingview/stock-screener'
import {
  chatModel,
  describeError,
  runAgent,
  trimHistory,
  type Widget
} from '@/lib/agent/agent'
import { createFinnhub } from '@/lib/agent/finnhub'
import { agentTelemetry } from '@/lib/observability/laminar'
import { Message } from '@/lib/types'
import { nanoid } from '@/lib/utils'

export type AIState = {
  chatId: string
  messages: Message[]
}

export type UIState = {
  id: string
  display: React.ReactNode
}[]

/** A server action is a public endpoint, so limit what it accepts. */
const MAX_MESSAGE_CHARS = 1000

const market = createFinnhub()

const WIDGET_VIEWS: Record<
  Widget['widget'],
  (widget: Widget) => React.ReactNode
> = {
  chart: ({ symbol = '', compareWith }) => (
    <StockChart
      symbol={symbol}
      comparisonSymbols={compareWith.map(other => ({
        symbol: other,
        position: 'SameScale' as const
      }))}
    />
  ),
  price: ({ symbol = '' }) => <StockPrice props={symbol} />,
  financials: ({ symbol = '' }) => <StockFinancials props={symbol} />,
  news: ({ symbol = '' }) => <StockNews props={symbol} />,
  screener: () => <StockScreener />,
  market_overview: () => <MarketOverview />,
  market_heatmap: () => <MarketHeatmap />,
  etf_heatmap: () => <ETFHeatmap />,
  trending: () => <MarketTrending />
}

async function submitUserMessage(input: string) {
  'use server'

  const content = String(input).trim().slice(0, MAX_MESSAGE_CHARS)
  const aiState = getMutableAIState<typeof AI>()
  const history: Message[] = [
    ...aiState.get().messages,
    { id: nanoid(), role: 'user', content }
  ]
  aiState.update({ ...aiState.get(), messages: history })

  const ui = createStreamableUI(<SpinnerMessage />)
  let shown = false
  const show = (node: React.ReactNode) => {
    const keyed = <React.Fragment key={nanoid()}>{node}</React.Fragment>
    // The first item replaces the spinner; later items go below it.
    if (shown) ui.append(keyed)
    else ui.update(keyed)
    shown = true
  }

  let textStream: ReturnType<typeof createStreamableValue<string>> | undefined
  const onText = (chunk: string) => {
    if (!textStream) {
      textStream = createStreamableValue('')
      show(<BotMessage content={textStream.value} />)
    }
    textStream.update(chunk)
  }

  const finish = (messages: Message[]) => {
    textStream?.done()
    ui.done()
    aiState.done({ ...aiState.get(), messages })
  }

  const answer = async () => {
    try {
      const { sources, responseMessages } = await runAgent({
        model: chatModel(),
        messages: trimHistory(history),
        telemetry: agentTelemetry(aiState.get().chatId),
        market,
        onText,
        onWidget: widget =>
          show(<BotCard>{WIDGET_VIEWS[widget.widget](widget)}</BotCard>)
      })

      if (sources.length > 0) {
        show(
          <BotCard showAvatar={false}>
            <Sources sources={sources} />
          </BotCard>
        )
      }
      finish([
        ...history,
        ...responseMessages.map(message => ({ ...message, id: nanoid() }))
      ])
    } catch (error) {
      console.error('Reply failed:', error)
      show(
        <BotCard>
          <p role="alert" className="text-sm font-medium text-destructive">
            {describeError(error)}
          </p>
        </BotCard>
      )
      finish(history)
    }
  }

  // Do not await: return now so the spinner and the text can stream.
  void answer()

  return { id: nanoid(), display: ui.value }
}

export const AI = createAI<AIState, UIState>({
  actions: {
    submitUserMessage
  },
  initialUIState: [],
  initialAIState: { chatId: nanoid(), messages: [] }
})
