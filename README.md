# GeoDuel — Real-Time 1v1 Multiplayer Spatial Game

A full-stack **1v1 multiplayer GeoGuessr clone** built as a shared-contract **TypeScript monorepo** using **Next.js**, **Node.js**, **Socket.io**, and **MapLibre GL**.

- **Live Demo:** https://geoduel-shashank.vercel.app
- **Backend Health Check:** https://geoduel-server.onrender.com/health

> **Note:** The backend is hosted on Render's free tier, so the first request after inactivity typically takes ~30–50 seconds to wake up.

## Key Engineering Features

- **Server-Authoritative Game Engine:** True round coordinates (`actualCoords`) are isolated in backend memory inside `roomSecrets`, preventing client-side state tampering.
- **Real-Time WebSocket Synchronization:** Manages 6-character invite lobbies, host-only match start permissions (with automatic host promotion on disconnect), and synchronized server timestamps.
- **10-Second Pressure Timer:** When one player locks in their guess, the remaining round timer dynamically drops to 10 seconds if more than 10 seconds remain.
- **Automatic Round Transitions:** Rounds auto-advance after a breakdown screen and intermission popup—no manual clicks between rounds.
- **Haversine Scoring & Geodesic Map Reveal:** Calculates great-circle distances on the backend with exponential decay (`5000 * e^(-d / 2000)`) and renders player pins and dashed geodesic lines on MapLibre GL.
- **Persistent Session Nickname:** Stores gamer tags in `localStorage` so players can jump straight into rematches.

## Tech Stack

- **Frontend:** Next.js, React, TypeScript, Tailwind CSS, MapLibre GL JS, Socket.io Client
- **Backend:** Node.js, Express, TypeScript, Socket.io
- **Architecture:** Monorepo (`client/`, `server/`, `shared/`)
- **Deployment:** Vercel (frontend) & Render (backend)

## Project Structure
```
geoduel/
├── client/   # Next.js frontend + MapLibre GL & Street View embed
├── server/   # Node.js / Express + Socket.io real-time game server
└── shared/   # Shared TypeScript interfaces and game types
```
## Local Development
```
# Terminal 1 — Backend
cd server
npm install
npm run dev

# Terminal 2 — Frontend
cd client
npm install
npm run dev
```
## Environment Variables

Create `client/.env.local`:

    NEXT_PUBLIC_BACKEND_URL=http://localhost:4000
