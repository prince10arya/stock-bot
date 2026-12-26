<h2 align="center">
 <br>
 StockBot: Lightning Fast AI Chatbot that Responds With Live Interactive Stock Charts, Financials, News, Screeners, and More 
 <br>
</h2>

<p align="center">
 <a href="#Overview">Overview</a> •
 <a href="#Features">Features</a> •
  <a href="#Interfaces">Interfaces</a> •
 <a href="#Quickstart">Quickstart</a> •
</p>

<br>

[Demo of StockBot](https://youtu.be/Db7aZo_1uAk)
> Demo of StockBot providing relevant, live, and interactive stock charts and interfaces


## Overview

StockBot is an AI stock assistant. OpenAI’s gpt-oss-120b, hosted by Groq, calls tools to fetch live quotes, fundamentals and news from Finnhub, answers from that data with numbered sources, and shows live TradingView widgets. How it works: [docs/architecture.html](docs/architecture.html).

> [!IMPORTANT]
>  Note: StockBot may provide inaccurate information and does not provide investment advice. It is for entertainment and instructional use only.

## Features

- **Answers from real data**: "Why did Tesla move today?" is answered from the price and recent headlines, with sources.
- **Tested AI behaviour**: an eval set checks tool choice, ticker choice and invented numbers.
- **Interactive widgets**: charts, prices, financials, news, screener and heatmaps.
- **Multi-asset widgets**: stocks, forex, bonds and crypto (live data answers cover stocks).

## Interfaces
| Description | Widget |
|-------------|--------|
| **Heatmap of Daily Market Performance**<br>Visualize market trends at a glance with an interactive heatmap. | ![Heatmap of Daily Market Performance](https://github.com/user-attachments/assets/2e3919a3-280b-4be4-adcd-a1ff636bff3e) |
| **Breakdown of Financial Data for Stocks**<br>Get detailed financial metrics and key performance indicators for any stock. | ![Breakdown of Financial Data for Stocks](https://github.com/user-attachments/assets/c1c32dac-8295-4efb-ac1e-2eea8a89e7db) |
| **Price History of Stock**<br>Track the historical price movement of stocks with customizable date ranges. | ![Price History of Stock](https://github.com/user-attachments/assets/f588068e-4d95-4188-96fd-866d355c993e) |
| **Candlestick Stock Charts for Specific Assets**<br>Analyze price patterns and trends with detailed candlestick charts. | ![Candlestick Stock Charts for Specific Assets](https://github.com/user-attachments/assets/ce9ea4a8-a1fe-4ce7-be60-3f5d64d50ced) |
| **Top Stories for Specific Stock**<br>Stay informed with the latest news and headlines affecting specific companies. | ![Top Stories for Specific Stock](https://github.com/user-attachments/assets/fa0693f4-8eca-4d5c-90e7-42afda0d8acc) |
| **Market Overview**<br>Shows an overview of today's stock, futures, bond, and forex market performance including change values, Open, High, Low, and Close values. | ![Market Overview](https://github.com/user-attachments/assets/79048f3b-9153-41f9-8de5-6b3d45f331dd) |
| **Stock Screener to Find New Stocks and ETFs**<br>Discover new companies with a stock screening tool. | ![Stock Screener to Find New Stocks and ETFs](https://github.com/user-attachments/assets/8ecadec9-69a1-4e18-a9fe-7b30df9f6ff5) |
| **Trending Stocks**<br>Shows the top five gaining, losing, and most active stocks for the day. | ![Trending Stocks](https://github.com/user-attachments/assets/848c1ebf-7828-4116-a041-6f0ba7156bd5) |
| **ETF Heatmap**<br>Shows a heatmap of today's ETF market performance across sectors and asset classes. | ![ETF Heatmap](https://github.com/user-attachments/assets/cb2b29d9-acb7-4c8f-90c7-0390e72907f6) |

## Quickstart

You need an [Groq API key](https://console.groq.com/keys) for the model and a [Finnhub key](https://finnhub.io/register) for market data.

```bash
cp .env.example .env.local
```

Add both keys to `.env.local`, then run:

```bash
npm install
npm run dev
```

The app runs on [localhost:3000](http://localhost:3000/).

## Tracing (local only)

See each reply's model calls, tool calls and timings in [Laminar](https://github.com/lmnr-ai/lmnr) running in Docker.

1. Start Laminar. It needs ports 5667 (UI), 8000 and 8001.
2. Open [localhost:5667](http://localhost:5667), then in your project go to Settings → Project API Keys and create a key.
3. Add to `.env.local`:

   ```
   APP_ENV=local
   LMNR_PROJECT_API_KEY=your-key
   ```

4. Restart `npm run dev` and ask a question. The server log shows `Laminar tracing on`, and the trace appears in the UI within a few seconds.

Setting `NODE_ENV=local` in the shell also turns it on, but Next.js warns about it, and it ignores `NODE_ENV` in `.env` files. Traces go to `localhost` only and include the chat text. A wrong key fails without any message: if no traces appear, check the key first.

## Tests

Node 22.18 or newer.

```bash
npm test       # no keys needed
npm run eval   # real model, needs GROQ_API_KEY
```
