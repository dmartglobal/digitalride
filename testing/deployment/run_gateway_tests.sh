#!/usr/bin/env bash

set -euo pipefail

cd "$(dirname "$0")/../.."

BACKEND=dr_gateway_test_backend
INGRESS=dr_gateway_test_ingress
API=dr_gateway_test_api
GATEWAY=dr_gateway_test_nginx

# Gateway image under test; override to test a review build.
GATEWAY_IMAGE="${GATEWAY_IMAGE:-digitalride-gateway:staging}"

# Release 1 allowlist: four endpoints, one request each.
EXPECTED_UPSTREAM=4

echo "=== TEST RESOURCE PRECHECK ==="

for name in "$API" "$GATEWAY"; do
    if docker container inspect "$name" >/dev/null 2>&1; then
        echo "FAIL: Existing container $name"
        exit 1
    fi
done

for name in "$BACKEND" "$INGRESS"; do
    if docker network inspect "$name" >/dev/null 2>&1; then
        echo "FAIL: Existing network $name"
        exit 1
    fi
done

if ss -H -ltn 'sport = :17071' | grep -q .; then
    echo "FAIL: Port 17071 is occupied"
    exit 1
fi

docker image inspect node:18-bullseye-slim >/dev/null
docker image inspect "$GATEWAY_IMAGE" >/dev/null

cleanup() {
    echo "=== CLEANUP ==="
    docker rm -f "$GATEWAY" "$API" 2>/dev/null || true
    docker network rm "$BACKEND" "$INGRESS" 2>/dev/null || true
}

trap cleanup EXIT

docker network create --internal "$BACKEND"
docker network create "$INGRESS"

docker run -d \
    --name "$API" \
    --network "$BACKEND" \
    --network-alias api \
    node:18-bullseye-slim \
    node -e '
const http = require("http");
http.createServer((req, res) => {
    req.resume();
    req.on("end", () => {
        console.log(req.method + " " + req.url);
        res.writeHead(200, {"Content-Type": "text/plain"});
        res.end("MOCK_UPSTREAM_REACHED");
    });
}).listen(7071, "0.0.0.0");
'

docker run -d \
    --name "$GATEWAY" \
    --network "$INGRESS" \
    -p 127.0.0.1:17071:80 \
    "$GATEWAY_IMAGE"

docker network connect "$BACKEND" "$GATEWAY"

sleep 3

echo "=== GATEWAY REGRESSION TESTS ==="

python3 testing/deployment/staging_gateway_test.py

echo "=== UPSTREAM REQUEST VERIFICATION ==="

count=$(docker logs "$API" 2>&1 | wc -l)

echo "Upstream requests: $count"

if [ "$count" -ne "$EXPECTED_UPSTREAM" ]; then
    echo "FAIL: Expected exactly $EXPECTED_UPSTREAM upstream requests"
    exit 1
fi

echo "PASS: Gateway acceptance and upstream isolation"
