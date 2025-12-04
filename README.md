# Multi-Monitor Streaming (Next.js Version)

This is the Next.js version of the multi-monitor streaming application, ready for deployment on Vercel.

## Architecture

- **Frontend**: Next.js (deploy to Vercel)
- **Backend**: Node.js Signaling Server (deploy to Render/Railway)

## Setup

1. **Start the Backend Server**
   ```bash
   cd ..
   npm install
   npm start
   ```
   The backend will run on port 3001.

2. **Start the Frontend (Next.js)**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   The frontend will run on http://localhost:3000.

## Deployment

### 1. Deploy Backend (Signaling Server)
Deploy the root directory (excluding `frontend`) to a service like **Render** or **Railway**.
- Set the `PORT` environment variable if needed.
- Note the URL of your deployed backend (e.g., `https://my-signaling-server.onrender.com`).

### 2. Deploy Frontend (Vercel)
Deploy the `frontend` directory to **Vercel**.
- Add an Environment Variable in Vercel:
  - `NEXT_PUBLIC_SOCKET_URL`: The URL of your deployed backend (e.g., `https://my-signaling-server.onrender.com`)

## Usage
- Open `/broadcaster` to start streaming.
- Open `/` (home) to view the stream.
