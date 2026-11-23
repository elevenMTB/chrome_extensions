//go:build !darwin

package main

import "net"

// On non-darwin platforms the 0600 socket mode is the only peer check.
func sameUser(net.Conn) bool {
	return true
}
