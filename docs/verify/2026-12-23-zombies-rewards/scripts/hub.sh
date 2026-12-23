#!/bin/bash
# The branch's own hub on this machine only. $1 checkout, $2 port, $3 folder for the profiles
HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$1/packages/server"
export PORT="$2" HOST=127.0.0.1 LAN_DISCOVERY=0 PROFILES_DIR="$3" SITE_DIR="$1/packages/client/dist" TURN_SECRET=local TURN_URLS=turn:127.0.0.1:3478
export COGNITO_USER_POOL_ID=us-east-1_LocalTest COGNITO_APP_CLIENT_ID=localtestclient COGNITO_DOMAIN=login.invalid PUBLIC_ORIGIN="http://127.0.0.1:$2"
exec node --experimental-transform-types --no-warnings --import "$HERE/hub-pre.mjs" src/hub.ts
