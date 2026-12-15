#!/usr/bin/env python3

"""DigitalRide staging gateway acceptance tests.

Run only against an isolated mock upstream.
Never run this suite against a real application backend.
"""

import os
import subprocess
import sys

BASE_URL = "http://127.0.0.1:17071"
MOCK_RESPONSE = "MOCK_UPSTREAM_REACHED"

ALLOWED = [
    "/api/v1/customer/api_version",
    "/api/v1/customer/get_service_city_list",
    "/api/v1/driver/api_version",
    "/api/v1/driver/get_service_city_list",
]

BLOCKED = [
    # Release 2 endpoints, deferred until technical lead acceptance.
    "/api/v1/customer/verification",
    "/api/v1/customer/login",
    "/api/v1/customer/details",
    "/api/v1/customer/edit_profile",
    "/api/v1/customer/update_device",
    "/api/v1/customer/update_uuid",
    "/api/v1/customer/update_location",
    "/api/v1/customer/logout",
    # Canonical-shaped routes that must never be exposed.
    "/api/v1/customer/gp_send_sms",
    "/api/v1/bkash-payment/grant-token",
    "/api/v1/customer/verify_referral_code",
    "/api/v1/customer/signup",
    "/api/v1/customer/otp_verification",
    "/api/v1/driver/login",
    "/api/v1/driver/details",
    "/api/v1/redis/get",
    "/api/v1/api_document/api_docs",
    "/api/v1/bkash/payment",
    "/api/v1/customer/unknown",
    "/api/v1/customer/login/",
    "/api/v1/customer/LOGIN",
    "/api/v1/Customer/login",
    "/api/v1/customer/login?test=1",
    "/api/v1/customer/%6cogin",
    "/api/v1/customer//login",
    "/api/v1/customer/./login",
    "/api/v1/customer/../customer/login",
    "/",
]


def verify_test_environment():
    expected = {
        "dr_gateway_test_api": {
            "dr_gateway_test_backend",
        },
        "dr_gateway_test_nginx": {
            "dr_gateway_test_backend",
            "dr_gateway_test_ingress",
        },
    }

    import json

    for name, networks in expected.items():
        result = subprocess.run(
            ["docker", "inspect", name],
            capture_output=True,
            text=True,
            check=True,
        )

        container = json.loads(result.stdout)[0]

        if not container["State"]["Running"]:
            raise RuntimeError(f"{name} is not running")

        actual = set(container["NetworkSettings"]["Networks"])

        if actual != networks:
            raise RuntimeError(f"Unexpected networks for {name}")

        if container["Mounts"]:
            raise RuntimeError(f"Unexpected mounts for {name}")

    print("PASS: isolated test container identity")


def run_test(method, path, expected):
    command = [
        "curl",
        "--silent",
        "--show-error",
        "--path-as-is",
        "--max-time", "5",
    ]

    if method == "HEAD":
        command += ["--head", "--output", os.devnull]
    else:
        command += ["-X", method]

    command += [
        "--write-out", "\n%{http_code}",
        BASE_URL + path,
    ]

    result = subprocess.run(
        command,
        capture_output=True,
        text=True,
    )

    body, _, status = result.stdout.rpartition("\n")
    reached = body == MOCK_RESPONSE

    passed = (
        result.returncode == 0
        and status == str(expected)
        and reached == (expected == 200)
    )

    print(
        f"{'PASS' if passed else 'FAIL'} "
        f"{method:7} {path:55} "
        f"expected={expected} actual={status}"
    )

    return passed


def main():
    verify_test_environment()

    tests = [
        ("POST", path, 200) for path in ALLOWED
    ]

    tests += [
        ("POST", path, 403) for path in BLOCKED
    ]

    tests += [
        (method, "/api/v1/customer/login", 405)
        for method in [
            "GET", "PUT", "DELETE", "OPTIONS", "HEAD"
        ]
    ]

    passed = sum(
        run_test(method, path, expected)
        for method, path, expected in tests
    )

    print(f"\nRESULT: {passed}/{len(tests)} passed")

    return 0 if passed == len(tests) else 1


if __name__ == "__main__":
    sys.exit(main())
