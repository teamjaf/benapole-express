"""Play Benapole Express on this computer and on phones on the same Wi-Fi.
Run:  /usr/bin/python3 serve.py   then open http://localhost:8421"""
import functools, http.server, os

class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256  # browsers open many connections at once
    daemon_threads = True

class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.hdr': 'application/octet-stream'}
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()
    def log_message(self, *a): pass

root = os.path.dirname(os.path.abspath(__file__))
Server(('0.0.0.0', 8421), functools.partial(Handler, directory=root)).serve_forever()
