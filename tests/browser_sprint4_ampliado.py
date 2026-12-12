"""Ocho historias adicionales. Exclusivamente con servicios y proveedor de correo de ensayo."""
import os
import secrets

from playwright.sync_api import expect, sync_playwright
from academic_acceptance import AUTH, BASE, FIXTURE, FORUM, call, login, member, suffix
from browser_sprint4_integrado import navigate, session


def button(page, name):
    return page.get_by_role("button", name=name, exact=True)


def projects(browser, owner, applicant, other):
    manager = session(browser, owner)
    student = session(browser, applicant)
    guest = session(browser)
    for page in [manager, student, guest]:
        page.set_default_timeout(7000)
    title = "Proyecto solar " + suffix
    navigate(manager, "Proyectos")
    button(manager, "+ Nueva convocatoria").click()
    for label, text in [("Nombre del proyecto", title), ("Propósito", "Medir radiación solar"),
                        ("Perfiles requeridos", "Programación en Python"), ("Condiciones", "Martes por la tarde")]:
        manager.get_by_label(label, exact=True).fill(text)
    button(manager, "Publicar convocatoria").click()
    listing = manager.get_by_role("article").filter(has_text=title)
    expect(listing).to_be_visible()
    projects_url = BASE + "/projects"
    project = next(p for p in call("GET", projects_url, 200) if p["title"] == title)
    url = projects_url + "/" + str(project["id"])
    applicants = url + "/applications"
    navigate(guest, "Proyectos")
    guest.set_viewport_size({"width": 360, "height": 800})
    card = guest.get_by_role("article").filter(has_text=title)
    expect(card).to_contain_text("Programación en Python")
    expect(card).to_contain_text("Martes por la tarde")
    assert guest.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    navigate(student, "Proyectos")
    button(student.get_by_role("article").filter(has_text=title), "Postular").click()
    message = "Puedo desarrollar la interfaz."
    student.get_by_label("¿Qué aportarías al proyecto?").fill(message)
    button(student, "Enviar postulación").click()
    expect(student.get_by_text("Ya postulaste", exact=True)).to_be_visible()
    call("POST", applicants, 409, dict(message=message), applicant)
    call("POST", applicants, 409, dict(message=message), owner)
    call("GET", applicants, 401)
    call("GET", applicants, 403, token=applicant)
    call("GET", applicants, 403, token=other)
    assert len(call("GET", applicants, 200, token=owner)) == 1
    button(listing, "Ver postulaciones").click()
    expect(listing).to_contain_text(message)
    call("PUT", url + "/close", 409, token=other)
    button(listing, "Cerrar convocatoria").click()
    button(listing, "Confirmar cierre").click()
    expect(listing).to_have_count(0)
    manager.get_by_label("Estado de la convocatoria").select_option("true")
    expect(listing).to_contain_text("Cerrada")
    assert not any(p["id"] == project["id"] for p in call("GET", projects_url, 200))
    call("POST", applicants, 404, dict(message=message), other)
    print("HU28, HU29, HU54 y HU55 · publicación, postulación única, privacidad, cierre y vista móvil")


def participation(browser, peer):
    email = str(secrets.randbelow(9000000000) + 1000000000) + "@untels.edu.pe"
    password = secrets.token_hex(16)
    call("POST", AUTH + "/register", 201, dict(email=email, password=password, fullName="Ensayo institucional"))
    author = login(email, password)
    title = "Prueba de avisos " + suffix
    posts = FORUM + "/posts"
    data = dict(title=title, content="Consulta de ensayo", category="General",
                communityId=call("GET", posts + "/communities", 200)[0]["id"])
    post = call("POST", posts, 201, data, author)["postId"]
    thread = posts + "/" + str(post) + "/comments"
    call("POST", thread, 201, dict(content="Aclaración del autor"), author)
    notices = BASE + "/notifications"
    assert not call("GET", notices, 200, token=author)
    reply = call("POST", thread, 201, dict(content="Respuesta de prueba"), peer)["commentId"]
    inbox = call("GET", notices, 200, token=author)
    assert len(inbox) == 1 and inbox[0]["unread"] and inbox[0]["post_id"] == post
    call("PUT", notices + "/" + str(reply) + "/read", 404, token=peer)
    page = session(browser, author)
    page.set_default_timeout(7000)
    navigate(page, "Avisos")
    button(page, "Abrir conversación").click()
    expect(page.get_by_text("Respuesta de prueba", exact=True)).to_be_visible()
    assert not call("GET", notices, 200, token=author)[0]["unread"]
    page.get_by_role("button", name="Mi perfil").click()
    expect(page.locator(".personal-counts strong")).to_have_text(["1", "1"])
    assert not call("GET", thread, 200)[0].get("institutionalBadge")
    print("HU19 y HU20 · aviso privado, lectura y contadores de aportes visibles")
    call("POST", AUTH + "/institution/request", 403, token=peer)
    button(page, "Verificar correo institucional").click()
    expect(page.get_by_text("Revisa tu correo institucional.", exact=False)).to_be_visible()
    call("POST", AUTH + "/institution/request", 429, token=author)
    message = call("GET", FIXTURE + "/mail", 200)[email]
    code = message.split("#verificar=")[1].split()[0]
    page.goto("http://127.0.0.1:5173/?confirm=1#verificar=" + code)
    button(page, "Confirmar correo").click()
    expect(page.get_by_text("Correo verificado.", exact=False)).to_be_visible()
    call("POST", AUTH + "/institution/confirm", 400, dict(token=code))
    assert call("GET", AUTH + "/me", 200, token=author)["institutionalBadge"] == "Alumno UNTELS"
    assert call("GET", thread, 200)[0]["institutionalBadge"] == "Alumno UNTELS"
    expect(page.locator("article").filter(has_text=title)).to_contain_text("Alumno UNTELS")
    call("DELETE", thread + "/" + str(reply), 204, token=peer)
    assert not call("GET", notices, 200, token=author)
    print("HU35 · correo local, enlace de un uso y etiqueta retroactiva en perfil, hilo y comentario")


def suspension(browser, admin, peer):
    email, password = "suspend" + suffix + "@example.test", secrets.token_hex(16)
    call("POST", AUTH + "/register", 201, dict(email=email, password=password, fullName="Cuenta de ensayo"))
    token = login(email, password)
    url = AUTH + "/suspensions"
    data = dict(email=email, suspended=True, reason="Prueba local")
    call("PUT", url, 403, data, peer)
    call("PUT", url, 400, dict(data, reason=" "), admin)
    call("PUT", url, 409, dict(data, email=os.environ["FORO_TEST_ADMIN_EMAIL"]), admin)
    page = session(browser, admin)
    page.set_default_timeout(7000)
    page.on("dialog", lambda dialog: dialog.accept())
    navigate(page, "Administración")
    button(page, "Permisos").click()
    section = page.get_by_role("region", name="Suspensión de cuentas")
    for op, result in [("suspend", "suspendida"), ("restore", "reactivada")]:
        section.get_by_label("Correo de la cuenta afectada").fill(email)
        section.get_by_label("Acción sobre la cuenta").select_option(op)
        section.get_by_label("Motivo").fill("Prueba local")
        button(section, "Aplicar cambio").click()
        expect(section.get_by_role("status")).to_contain_text(result)
        call("GET", AUTH + "/me", 401, token=token)
        if op == "suspend":
            call("POST", AUTH + "/login", 401, dict(email=email, password=password))
            call("POST", FORUM + "/posts", 401, dict(title="Prueba", content="Publicación bloqueada",
                 communityId=1, category="General"), token)
    assert login(email, password)
    print("HU59 · suspensión, participación bloqueada, reactivación y sesión previa invalidada")


if __name__ == "__main__":
    assert BASE.startswith("http://127.0.0.1:") and FIXTURE.startswith("http://127.0.0.1:")
    admin_token = login(os.environ["FORO_TEST_ADMIN_EMAIL"], os.environ["FORO_TEST_ADMIN_PASSWORD"])
    _, _, creator = member("Responsable")
    _, _, student = member("Postulante")
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        try:
            projects(br, creator, student, admin_token)
            participation(br, student)
            suspension(br, admin_token, student)
        finally:
            br.close()
