"""Local Chromium smoke checks. RPC replies are intercepted fixtures."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright


def smoke():
    with sync_playwright() as driver:
        browser = driver.chromium.launch(headless=True, executable_path=os.getenv("CHROMIUM_PATH"))
        for width in (360, 1280):
            page = browser.new_page(viewport={"width": width, "height": 900})
            methods = []
            def respond(route):
                body = route.request.post_data_json
                methods.append(body["method"])
                values = {"eth_chainId":"0x61", "eth_blockNumber":"0x2a",
                          "eth_getCode":"0x"+"aa"*5461, "eth_call":"0x"+"0"*64}
                route.fulfill(json={"result":values[body["method"]]},headers={"Access-Control-Allow-Origin":"*"})
            page.route("https://bsc-testnet.bnbchain.org/**", respond)
            page.goto((Path(__file__).resolve().parents[1]/"index.html").as_uri())
            assert page.evaluate("document.body.scrollWidth <= innerWidth")
            for amount, expected, verdict in [(25,75,"Allowed"),(50,75,"Denied"),(50,25,"Allowed"),(26,25,"Denied")]:
                if amount==50 and verdict=="Allowed" or amount==26:
                    page.check("#approved")
                page.fill("#amount",str(amount))
                page.click(".primary")
                assert page.inner_text("#balance")==str(expected)
                assert page.inner_text("#verdict").startswith(verdict)
                assert not page.is_checked("#approved")
            page.check("#paused")
            page.fill("#amount","1")
            page.click(".primary")
            assert "paused" in page.inner_text("#verdict")
            page.click("#reset")
            assert page.inner_text("#balance")=="100" and not page.locator("li").count()
            assert not methods
            page.click("#verify")
            page.get_by_text("BSC block 42", exact=False).wait_for(timeout=6000)
            assert sorted(methods)==sorted(["eth_chainId","eth_blockNumber","eth_call","eth_getCode"])
            page.unroute_all()
            page.route("https://bsc-testnet.bnbchain.org/**",lambda r:r.abort())
            page.click("#verify")
            page.get_by_text("could not be verified",exact=False).wait_for(timeout=6000)
            print(width,"passed")
            page.close()
        browser.close()


if __name__=="__main__":
    smoke()
