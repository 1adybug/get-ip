import { serve } from "@hono/node-server"

import app from "./app.js"

const rawPort = process.env.PORT ?? "8000"
const parsedPort = Number.parseInt(rawPort, 10)
const port = Number.isNaN(parsedPort) ? 8000 : parsedPort

console.log(`IP service is running on http://localhost:${port}`)

serve({
    fetch: app.fetch,
    port,
})
