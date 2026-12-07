"""Serves site/ at http://localhost:8000, telling the browser to check for new versions of every file."""
import functools, http.server, os, sys

class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
site = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'site')
http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Handler, directory=site)).serve_forever()
