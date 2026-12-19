#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

if command -v mvn >/dev/null 2>&1; then
    MVN_CMD="mvn"
elif [[ -n "${MAVEN_HOME:-}" && -x "${MAVEN_HOME}/bin/mvn" ]]; then
    MVN_CMD="${MAVEN_HOME}/bin/mvn"
else
    echo "[ERROR] Maven was not found on PATH or MAVEN_HOME." >&2
    echo "Please install Apache Maven 3.9+ or add mvn to your PATH." >&2
    exit 1
fi

echo "============================================================"
echo "  Smart Home Energy & Solar Manager (UN SDG 7 Edition)"
echo "  Launching JavaFX Application via Maven..."
echo "============================================================"
echo "Using Maven: $MVN_CMD"

"$MVN_CMD" clean javafx:run
