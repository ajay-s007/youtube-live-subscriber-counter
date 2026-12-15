# YouTube Live Subscriber Counter

A React + Vite website that looks up public YouTube channel statistics using a Vercel serverless API route.

## Features
- Search by YouTube `@handle` or channel ID (`UC...`)
- Public subscriber count, total views, and video count
- Optional refresh every 60 seconds
- Responsive dark/red layout

## Run locally
1. Install Node.js.
2. Run `npm install`.
3. Run `npm run dev`.

The `/api/channel` endpoint requires `YOUTUBE_API_KEY`. For local development, use a Vercel-compatible dev environment or deploy to Vercel and add the key there.

## Deploy to Vercel
1. Push this project to a GitHub repository.
2. Import that repository in Vercel.
3. Framework preset: Vite. Build command: `npm run build`. Output directory: `dist`.
4. In Vercel → Project Settings → Environment Variables, add:
   - Name: `YOUTUBE_API_KEY`
   - Value: your Google Cloud YouTube Data API v3 key
   - Enable Production, Preview, and Development as needed.
5. Redeploy the project.

## Important
- Do not put your real API key in frontend code or commit it to GitHub.
- YouTube may hide or round public subscriber counts. The API polling is periodic, not exact real-time.
- Keep your API key private and apply API restrictions in Google Cloud Console.
