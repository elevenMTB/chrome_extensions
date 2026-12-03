package main

// Message is the JSON payload exchanged between the extension and the host.
// The same shape travels over the native messaging pipe and the unix socket.
type Message struct {
	Type     string        `json:"type"`
	SID      string        `json:"sid,omitempty"`
	Kind     string        `json:"kind,omitempty"`
	Title    string        `json:"title,omitempty"`
	Alias    string        `json:"alias,omitempty"`
	B64      string        `json:"b64,omitempty"`
	Cols     uint16        `json:"cols,omitempty"`
	Rows     uint16        `json:"rows,omitempty"`
	Bytes    int64         `json:"bytes,omitempty"`
	Code     int           `json:"code,omitempty"`
	Error    string        `json:"error,omitempty"`
	Replay   bool          `json:"replay,omitempty"`
	Sessions []SessionInfo `json:"sessions,omitempty"`
	Hosts    []HostInfo    `json:"hosts,omitempty"`
}

type SessionInfo struct {
	SID   string `json:"sid"`
	Kind  string `json:"kind"`
	Title string `json:"title"`
	Alive bool   `json:"alive"`
}
