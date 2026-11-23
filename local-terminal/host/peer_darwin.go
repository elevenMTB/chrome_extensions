//go:build darwin

package main

import (
	"net"
	"os"

	"golang.org/x/sys/unix"
)

// sameUser verifies the unix socket peer belongs to the current user.
// The socket is already 0600, this is defense in depth.
func sameUser(conn net.Conn) bool {
	uc, ok := conn.(*net.UnixConn)
	if !ok {
		return false
	}
	raw, err := uc.SyscallConn()
	if err != nil {
		return false
	}

	var uid uint32
	var credErr error
	if err := raw.Control(func(fd uintptr) {
		cred, err := unix.GetsockoptXucred(int(fd), unix.SOL_LOCAL, unix.LOCAL_PEERCRED)
		if err != nil {
			credErr = err
			return
		}
		uid = cred.Uid
	}); err != nil {
		return false
	}
	return credErr == nil && uid == uint32(os.Getuid())
}
