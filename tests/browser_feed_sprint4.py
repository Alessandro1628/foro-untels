"""HU40, HU42 y HU43. Requiere Vite en localhost:5173 y usa una API simulada."""
import os
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright


def feed_scenario(page):
    communities = [
        {"id": 1, "name": "Sistemas", "following": True},
        {"id": 2, "name": "Electrónica", "following": False},
    ]
    posts = [
        {"id": 1, "title": "Consulta anterior", "community": 1, "votes": 1},
        {"id": 2, "title": "Consulta reciente", "community": 1, "votes": 0},
        {"id": 3, "title": "Consulta de circuitos", "community": 2, "votes": 0},
    ]
    for post in posts:
        post.update(status="PUBLISHED", category="General", voted=False,
                    createdAt=f"2026-11-0{post['id']}T10:00:00Z")

    def respond(route):
        url = urlsplit(route.request.url)
        if url.path.endswith("/auth/me"):
            route.fulfill(json={"id": 7, "fullName": "Estudiante", "role": "USER"})
        elif url.path.endswith("/communities"):
            route.fulfill(json=communities)
        elif url.path.endswith("/communities/2/follow"):
            communities[1]["following"] = route.request.method == "PUT"
            route.fulfill(status=204)
        elif url.path.endswith("/feed/2/vote"):
            post = posts[1]
            active = parse_qs(url.query)["active"] == ["true"]
            post["votes"] += int(active) - int(post["voted"])
            post["voted"] = active
            route.fulfill(status=204)
        elif url.path.endswith("/feed"):
            params = parse_qs(url.query)
            visible = posts
            if params["scope"] == ["FOLLOWING"]:
                followed = {c["id"] for c in communities if c["following"]}
                visible = [p for p in posts if p["community"] in followed]
            featured = params["sort"] == ["FEATURED"]
            route.fulfill(json=sorted(visible, key=lambda p: (
                p["votes"] if featured else 0, p["createdAt"]), reverse=True))
        else:
            route.fulfill(json=[])

    page.route("**/api/v1/**", respond)
    page.add_init_script("sessionStorage.setItem('foro.session', 'local-test')")
    page.goto("http://127.0.0.1:5173")
    titles = page.locator(".tarjeta-pregunta h3")
    recent, older, circuits = "Consulta reciente", "Consulta anterior", "Consulta de circuitos"
    expect(titles).to_have_text([circuits, recent, older])
    page.get_by_label("Ver publicaciones").select_option("FOLLOWING")
    expect(titles).to_have_text([recent, older])
    page.get_by_label("Buscar publicaciones").fill("Consulta")
    page.get_by_label("Orden").select_option("FEATURED")
    expect(titles).to_have_text([older, recent])
    card = page.locator(".tarjeta-pregunta").filter(has_text=recent)
    card.get_by_role("button", name="Votar como útil").click()
    expect(titles).to_have_text([recent, older])
    expect(page.get_by_label("Buscar publicaciones")).to_have_value("Consulta")
    card.get_by_role("button", name="Voto registrado").click()
    expect(titles).to_have_text([older, recent])

    for follow, expected in [(True, [older, circuits, recent]), (False, [older, recent])]:
        page.get_by_role("button", name="Comunidades", exact=True).click()
        expect(page.get_by_role("heading", name="Comunidades académicas")).to_be_visible()
        community = page.locator("article").filter(has_text="Electrónica")
        button = "Seguir comunidad" if follow else "Dejar de seguir"
        community.get_by_role("button", name=button, exact=True).click()
        expect(community.get_by_role("button", name=button, exact=True)).to_have_count(0)
        page.get_by_role("button", name="Comunidades", exact=True).click()
        page.get_by_role("button", name="Conversaciones abiertas", exact=False).click()
        expect(titles).to_have_text(expected)
    page.get_by_label("Ver publicaciones").select_option("ALL")
    expect(titles).to_have_text([older, circuits, recent])


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        try:
            feed_scenario(browser.new_page())
            print("HU40, HU42 y HU43: recorridos de interfaz correctos.")
        finally:
            browser.close()
