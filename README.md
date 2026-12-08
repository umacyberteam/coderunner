# CodeRunner — Vercel deployment

CodeRunner is a browser-based programming runner for exactly five languages:
JavaScript, TypeScript, Python, PHP, and Java.

## Stack
- Next.js 14 + TypeScript
- Monaco Editor and xterm.js
- Next.js Route Handler for `/api/execute`
- Piston API for remote code execution
- No database or user accounts

## Deploy to Vercel
1. Extract this ZIP.
2. Push the contents of the `CodeRunner` folder to a GitHub repository (the `package.json` must be at the repository root).
3. In Vercel, choose **Add New → Project**, import that repository, and keep the framework preset as **Next.js**.
4. Use these build settings:
   - Install command: `npm install` (or leave the default)
   - Build command: `npm run build`
   - Output directory: leave blank / use the Next.js default
   - Root directory: `./` if `package.json` is at repository root
5. Deploy.

No `server.js`, custom start command, or custom output directory is required on Vercel. Vercel manages the Next.js server and API route. The browser-only editor/terminal interface is loaded client-side (`ssr: false`) so Monaco/xterm browser dependencies are not evaluated during server-side page prerendering.

## Local checks
```bash
npm install
npm run typecheck
npm run build
npm run dev
```

## Execution service
The API route sends source code to the public Piston API at
`https://emkc.org/api/v2/piston/execute`.

Optional Vercel environment variables:
- `PISTON_API_URL`: alternate compatible Piston endpoint
- `MAX_CODE_BYTES`: source limit (default 100000)
- `MAX_STDIN_BYTES`: stdin limit (default 16000)
- `RUN_TIMEOUT_MS`: execution timeout in milliseconds (default 10000; capped at 30000)
- `RATE_LIMIT_MAX`: in-memory request limit per process/window (default 10)
- `RATE_LIMIT_WINDOW_MS`: rate-limit window in milliseconds (default 60000)

## Important limitations
- Code execution is performed by the external Piston service, not on Vercel.
- Availability, supported language versions, and execution limits depend on that external service.
- The current rate limiter is in-memory and best-effort. On serverless hosting it is not a global, persistent rate limit; a distributed store would be needed for robust global enforcement.
- The application has no accounts and stores saved projects in the visitor's browser local storage.
