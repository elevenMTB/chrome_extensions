package main

import (
	"bufio"
	"encoding/json"
	"net"
	"sync"
)

// Client is one unix-socket connection from a native messaging host bridge.
// Each browser tab gets its own bridge process and therefore its own Client.
type Client struct {
	conn net.Conn
	out  chan []byte
	done chan struct{}
	once sync.Once
}

func newClient(conn net.Conn) *Client {
	return &Client{
		conn: conn,
		out:  make(chan []byte, 256),
		done: make(chan struct{}),
	}
}

func (c *Client) send(v any) {
	body, err := json.Marshal(v)
	if err != nil {
		return
	}
	select {
	case c.out <- body:
	case <-c.done:
	}
}

func (c *Client) writeLoop() {
	w := bufio.NewWriterSize(c.conn, 64<<10)
	for {
		select {
		case body := <-c.out:
			if _, err := w.Write(body); err != nil {
				c.close()
				return
			}
			if err := w.WriteByte('\n'); err != nil {
				c.close()
				return
			}
			if err := w.Flush(); err != nil {
				c.close()
				return
			}
		case <-c.done:
			return
		}
	}
}

func (c *Client) close() {
	c.once.Do(func() {
		close(c.done)
		_ = c.conn.Close()
	})
}
