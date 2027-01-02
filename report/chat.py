"""Send the page's chat-model requests from Python, so the report and film scripts work behind any proxy."""
import urllib.request

HOME = "https://spend-it-right.kothariarnav00.workers.dev/"


def forward(page):
    def handle(route):
        cors = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type"}
        if route.request.method != "POST":
            return route.fulfill(status=204, headers=cors)
        request = urllib.request.Request(HOME, route.request.post_data.encode(),
                                         {"Origin": "http://localhost:8123", "content-type": "application/json", "User-Agent": "report-script"})
        try:
            route.fulfill(body=urllib.request.urlopen(request, timeout=25).read(), content_type="application/json", headers=cors)
        except OSError:
            route.fulfill(status=503, headers=cors)

    page.route(HOME + "*", handle)
