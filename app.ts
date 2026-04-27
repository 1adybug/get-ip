import type { HttpBindings } from "@hono/node-server"
import { getConnInfo } from "@hono/node-server/conninfo"
import { type Context, Hono } from "hono"
import { cors } from "hono/cors"

export interface IpResponse {
    success: boolean
    message: string
    data: string
}

type AppEnv = {
    Bindings: HttpBindings
}

const app = new Hono<AppEnv>()

app.use(
    "/*",
    cors({
        origin: "*",
        allowMethods: ["GET", "OPTIONS"],
    })
)

const IP_HEADER_CANDIDATES = ["cf-connecting-ip", "x-forwarded-for", "x-real-ip", "forwarded"] as const

export const normalizeIp = (value: string): string | null => {
    const trimmedValue = value.trim().replace(/^"|"$/g, "")
    const lowerCaseValue = trimmedValue.toLowerCase()

    if (!trimmedValue || lowerCaseValue === "unknown") return null

    if (trimmedValue.startsWith("[") && trimmedValue.includes("]")) return trimmedValue.slice(1, trimmedValue.indexOf("]")) || null

    if (lowerCaseValue.startsWith("::ffff:") && trimmedValue.includes(".")) return trimmedValue.slice(7) || null

    const ipv6SegmentCount = (trimmedValue.match(/:/g) ?? []).length

    if (ipv6SegmentCount > 1) return trimmedValue

    if (ipv6SegmentCount === 1 && trimmedValue.includes(".")) return trimmedValue.split(":")[0] || null

    return trimmedValue
}

export const extractIpFromForwardedHeader = (headerValue: string): string | null => {
    const match = headerValue.match(/for=(?:"?\[?)([^;\],"]+)/i)

    if (!match?.[1]) return null

    return normalizeIp(match[1])
}

export const extractIpFromHeaders = (headers: Headers): string | null => {
    for (const headerName of IP_HEADER_CANDIDATES) {
        const headerValue = headers.get(headerName)

        if (!headerValue) continue

        if (headerName === "x-forwarded-for") {
            const firstHop = headerValue
                .split(",")
                .map(value => normalizeIp(value))
                .find(Boolean)

            if (firstHop) return firstHop

            continue
        }

        if (headerName === "forwarded") {
            const forwardedIp = extractIpFromForwardedHeader(headerValue)

            if (forwardedIp) return forwardedIp

            continue
        }

        const normalizedIp = normalizeIp(headerValue)

        if (normalizedIp) return normalizedIp
    }

    return null
}

export const resolveClientIp = (c: Context<AppEnv>): string | null => {
    const headerIp = extractIpFromHeaders(c.req.raw.headers)

    if (headerIp) return headerIp

    try {
        return normalizeIp(getConnInfo(c).remote.address ?? "")
    } catch {
        return null
    }
}

const createIpResponse = (ipAddress: string | null): IpResponse => {
    if (!ipAddress) {
        return {
            success: false,
            message: "Unable to determine client IP address",
            data: "",
        }
    }

    return {
        success: true,
        message: "IP address fetched successfully",
        data: ipAddress,
    }
}

const handleGetIp = (c: Context<AppEnv>) => {
    const response = createIpResponse(resolveClientIp(c))
    return c.json(response, 200)
}

app.get("/", handleGetIp)
app.get("/ip", handleGetIp)

export default app
