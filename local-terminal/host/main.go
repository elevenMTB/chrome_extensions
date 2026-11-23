package main

import "os"

func main() {
	// Chrome passes the caller's origin as the first argument when it launches
	// a native messaging host, so only the explicit "daemon" subcommand is
	// treated specially; everything else runs in host mode.
	if len(os.Args) > 1 && os.Args[1] == "daemon" {
		runDaemon()
		return
	}
	runHost()
}
