import assert from "node:assert/strict"
import test from "node:test"

import app, { extractIpFromForwardedHeader, extractIpFromHeaders, normalizeIp } from "./app.ts"

test("normalizeIp removes ipv4 port", () => {
    assert.equal(normalizeIp("203.0.113.10:8080"), "203.0.113.10")
})

test("normalizeIp keeps ipv6 address", () => {
    assert.equal(normalizeIp("2001:db8::10"), "2001:db8::10")
})

test("normalizeIp unwraps ipv4-mapped ipv6 addresses", () => {
    assert.equal(normalizeIp("::ffff:203.0.113.10"), "203.0.113.10")
})

test("extractIpFromForwardedHeader parses forwarded header", () => {
    assert.equal(extractIpFromForwardedHeader('for="[2001:db8:cafe::17]:4711"'), "2001:db8:cafe::17")
})

test("extractIpFromHeaders prefers x-forwarded-for first hop", () => {
    const headers = new Headers({
        "x-forwarded-for": "198.51.100.5, 203.0.113.9",
        "x-real-ip": "203.0.113.9",
    })

    assert.equal(extractIpFromHeaders(headers), "198.51.100.5")
})

test("GET /ip returns the expected response shape", async () => {
    const response = await app.request("http://localhost/ip", {
        headers: {
            "x-real-ip": "203.0.113.42",
        },
    })

    assert.equal(response.status, 200)

    assert.deepEqual(await response.json(), {
        success: true,
        message: "IP address fetched successfully",
        data: "203.0.113.42",
    })
})

test("GET / mirrors the same IP response", async () => {
    const response = await app.request("http://localhost/", {
        headers: {
            "cf-connecting-ip": "203.0.113.77",
        },
    })

    assert.equal(response.status, 200)

    assert.deepEqual(await response.json(), {
        success: true,
        message: "IP address fetched successfully",
        data: "203.0.113.77",
    })
})
