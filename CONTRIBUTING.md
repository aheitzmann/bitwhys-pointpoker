# Contributing to Planning Poker

First off, thank you for considering contributing to Planning Poker! 

## Project Architecture

The repository is a monorepo containing two main packages:
- `backend/`: A Node.js Fastify server that handles WebSocket connections, session state routing, and serving the static frontend bundle.
- `frontend/`: A React Single Page Application (SPA) built with Vite and TypeScript.

### Tech Stack
- **Frontend**: React, TypeScript, Vite, React Router, Vanilla CSS
- **Backend**: Node.js, Fastify, `@fastify/websocket`, TypeScript

## Local Development Setup

### 1. Install Dependencies
You need to install dependencies in the root folder as well as both subdirectories:
```bash
npm install               # Installs root tools (like concurrently)
cd frontend && npm install
cd ../backend && npm install
```

### 2. Running the Development Server
The easiest way to develop locally is by using the root dev script:
```bash
npm run dev
```
This runs a `concurrently` process that:
1. Re-compiles the frontend code to `frontend/dist/` in watch mode using Vite.
2. Runs the Fastify backend server in watch mode using `tsx`. 

The backend server automatically hosts the files from `frontend/dist/` on `http://localhost:3001` and handles WebSocket connections at `ws://localhost:3001/ws`.

### 3. Making Changes

#### Frontend Changes
Navigate to `frontend/src/`. You can edit components, utilities, and styles. Because the root `npm run dev` script uses Vite in watch mode, any saved changes will trigger a fast rebuild of the `dist/` directory. You will need to manually refresh your browser to see the changes since the frontend is being served statically by Fastify (Hot Module Replacement is disabled in this unified dev approach).

- **Adding a new Theme**: Add a new CSS file to `frontend/src/styles/themes/` using the CSS variables pattern defined in the existing themes, and import it into `main.tsx`.

#### Backend Changes
Navigate to `backend/src/`. The Fastify server handles incoming WebSocket events and broadcasts state back to clients in the same session ID room. The `tsx watch` process will automatically restart the backend server when you save changes to TypeScript files in the backend directory. 
*Note: Restarting the backend drops all in-memory WebSocket connections, so you will need to refresh your browser tabs to reconnect.*

## Linting and Code Quality

To check for linting errors in the frontend:
```bash
cd frontend
npm run lint
```
The project uses ESLint v9 (Flat Config). Ensure your code adheres to standard React and TypeScript rules before opening a Pull Request.

## Deploying (Docker)

If you'd like to build and run the production image using Docker locally (e.g. via Colima), follow these steps:

### 1. Enable BuildKit (macOS)
Docker now uses BuildKit for advanced builds. If you don't have the `docker-buildx` plugin installed on macOS, you can easily install it via Homebrew:
```bash
brew install docker-buildx
```
After installation, you need to tell Docker where to find the plugin by adding it to your `~/.docker/config.json`:
```json
{
  "cliPluginsExtraDirs": [
      "/opt/homebrew/lib/docker/cli-plugins"
  ]
}
```

### 2. Build the Docker Image
From the root of the project, run:
```bash
docker buildx build -t bitwhys-pokerplanner .
```
*(Note: If you skipped step 1, you can also run `DOCKER_BUILDKIT=1 docker build -t bitwhys-pokerplanner .` to achieve the same result without the plugin)*

### 3. Run the Container
Run the built image mapping the backend port `3001` to your local machine:
```bash
docker run -p 3001:3001 bitwhys-pokerplanner
```
You can then access the production-ready application at `http://localhost:3001`.

## Pull Requests

1. Fork the repository.
2. Create a new branch for your feature (`git checkout -b feature/amazing-feature`).
3. Make your changes and test them locally.
4. Commit your changes with descriptive messages.
5. Push to your branch and open a Pull Request!
