# Planning Poker

A lightning-fast, stateless, real-time Planning Poker application built with React, Vite, Fastify, and WebSockets.

Planning Poker helps agile teams estimate the effort of tasks collaboratively. This application provides a seamless, link-shareable estimation room with zero database footprint—everything runs in memory and synchronizes instantly over WebSockets.

## Features

- **No Auth / No Database**: Entirely stateless. Sessions are ephemeral and disappear once everyone leaves.
- **Configurable Numbering Schemes**: Choose from Fibonacci (default), Integers, Powers of 2, or T-Shirt Sizes.
- **Customizable Themes**: Multiple built-in themes 
- **Shareable Configurations**: Your session's configuration is encoded in the shareable URL, ensuring new participants instantly join with the same configuration.
- **Real-time Sync**: Vote masking, revealing, and next-round triggering happen instantly across all connected clients.
- **Vote Analysis**: Built-in vote histogram, outlier highlighting, and (where applicable) median and average calculations.

## Getting Started (Quick Run)

### Prerequisites
- Node.js (v20+ recommended)
- npm

### Installation
1. Clone the repository
2. Install root dependencies:
   ```bash
   npm install
   ```
3. Install frontend and backend dependencies:
   ```bash
   cd frontend && npm install
   cd ../backend && npm install
   ```

### Running the App
From the root directory, start the combined development server:
```bash
npm run dev
```
This single command handles building the frontend via Vite and starting the Fastify backend server simultaneously.

Open your browser and navigate to:
**http://localhost:3001**

## Deployment
The backend acts as both the WebSocket router and the static file server for the built frontend bundle. 
A `Dockerfile` is provided in the `backend/` directory to package the entire application into a single container for easy deployment to Kubernetes, Docker Swarm, or cloud providers.
