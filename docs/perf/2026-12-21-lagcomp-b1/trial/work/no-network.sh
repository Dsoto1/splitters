#!/bin/bash
# Runs a command with no network at all but this machine's own 127.0.0.1: no-network.sh <command …>
exec unshare -n bash -c '
  if command -v ip > /dev/null; then ip link set lo up
  else python3 -c "
import fcntl, socket, struct
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
name = b\"lo\"
flags = struct.unpack(\"16sH\", fcntl.ioctl(s, 0x8913, struct.pack(\"16sH\", name, 0)))[1]
fcntl.ioctl(s, 0x8914, struct.pack(\"16sH\", name, flags | 1))"
  fi
  exec "$@"' no-network "$@"
