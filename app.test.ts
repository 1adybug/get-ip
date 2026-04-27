import assert from "node:assert/strict"
import test from "node:test"

import app, { extractIpFromForwardedHeader, extractIpFromHeaders, normalizeIp } from "./app.ts"

test("normalizeIp removes ipv4 port", function () {
    assert.equal(normalizeIp("203.0.113.10:8080"), "203.0.113.10")
})

test("normalizeIp keeps ipv6 address", function () {
    assert.equal(normalizeIp("2001:db8::10"), "2001:db8::10")
})

test("normalizeIp unwraps ipv4-mapped ipv6 addresses", function () {
    assert.equal(normalizeIp("::ffff:203.0.113.10"), "203.0.113.10")
})

test("extractIpFromForwardedHeader parses forwarded header", function () {
    assert.equal(extractIpFromForwardedHeader('for="[2001:db8:cafe::17]:4711"'), "2001:db8:cafe::17")
})

test("extractIpFromHeaders prefers x-forwarded-for first hop", function () {
    const headers = new Headers({
        "x-forwarded-for": "198.51.100.5, 203.0.113.9",
        "x-real-ip": "203.0.113.9",
    })

    assert.equal(extractIpFromHeaders(headers), "198.51.100.5")
})

test("GET /ip returns the expected response shape", async function () {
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

test("GET / mirrors the same IP response", async function () {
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

test("GET /ip includes cors headers", async function () {
    const response = await app.request("http://localhost/ip", {
        headers: {
            Origin: "https://example.com",
            "x-real-ip": "203.0.113.42",
        },
    })

    assert.equal(response.headers.get("access-control-allow-origin"), "*")
})

test("OPTIONS /ip handles cors preflight", async function () {
    const response = await app.request("http://localhost/ip", {
        method: "OPTIONS",
        headers: {
            Origin: "https://example.com",
            "Access-Control-Request-Method": "GET",
        },
    })

    assert.equal(response.status, 204)
    assert.equal(response.headers.get("access-control-allow-origin"), "*")
    assert.match(response.headers.get("access-control-allow-methods") ?? "", /GET/)
})
