"""Sprint 4 en Chromium con Auth, Forum y PostgreSQL locales. Ver README."""
import json
import os
from datetime import datetime, timedelta, timezone

import psycopg
from playwright.sync_api import expect, sync_playwright

from academic_acceptance import AUTH, BASE, FORUM, call, login, member, submit_material, suffix


def local_database():
    db = psycopg.connect(os.environ["FORO_S4_TEST_DB"], hostaddr="127.0.0.1")
    if not db.info.dbname.endswith("_test"):
        db.close()
        raise ValueError("Usa una base de ensayo local con sufijo _test")
    return db


def session(browser, token=None):
    page = browser.new_page()
    if token:
        page.add_init_script("sessionStorage.setItem('foro.session', " + json.dumps(token) + ")")
    page.goto("http://127.0.0.1:5173")
    if token:
        expect(page.get_by_role("button", name="Mi perfil")).to_be_visible()
    return page


def navigate(page, label):
    page.get_by_role("navigation").get_by_role("button", name=label, exact=True).click()


def directory(page):
    navigate(page, "Comunidades")
    expect(page.get_by_role("heading", name="Comunidades académicas")).to_be_visible()


def community(page, name):
    return page.locator("article").filter(has=page.get_by_role("heading", name=name, exact=True))


def open_form(page):
    navigate(page, "Inicio")
    page.get_by_role("button", name="+ Nueva pregunta").click()
    return page.get_by_label("Categoría académica")


def rename_and_archive(manager, catalog, name, renamed):
    catalog.get_by_role("button", name="Renombrar " + name, exact=True).click()
    dialog = manager.get_by_role("dialog")
    field = dialog.get_by_role("textbox")
    expect(field).to_have_value(name)
    field.fill(renamed)
    dialog.get_by_role("button", name="Guardar cambios").click()
    row = catalog.locator("article").filter(has_text=renamed)
    archive = row.get_by_role("button", name="Archivar " + renamed, exact=True)
    archive.click()
    dialog.get_by_role("button", name="Cancelar").click()
    expect(row).to_contain_text("Activa")
    archive.click()
    dialog.get_by_role("button", name="Archivar", exact=True).click()
    expect(row).to_contain_text("Archivada")


def check_administration(browser, admin):
    manager = session(browser, admin)
    navigate(manager, "Administración")
    manager.get_by_role("button", name="Categorías", exact=True).click()
    catalog = manager.get_by_role("region", name="Categorías del foro")
    expect(catalog.get_by_role("article")).to_have_count(5)
    previous = catalog.get_by_role("button", name="Página anterior")
    expect(previous).to_be_disabled()
    catalog.get_by_role("button", name="Página siguiente").click()
    expect(previous).to_be_enabled()
    previous.click()
    manager.set_viewport_size({"width": 360, "height": 800})
    search = catalog.get_by_role("searchbox")
    search.fill("PROGRAMACION")
    expect(catalog.get_by_role("heading", name="Programación", exact=True)).to_be_visible()
    catalog.get_by_label("Filtrar por estado").select_option("archived")
    catalog.get_by_role("button", name="Limpiar filtros").click()
    expect(search).to_have_value("")
    catalog.get_by_label("Filtrar por estado").select_option("archived")
    expect(catalog.get_by_text("Renombrada " + suffix, exact=True)).to_be_visible()
    assert manager.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    _, email, token = member("PruebaPermisos")
    manager.get_by_role("button", name="Permisos", exact=True).click()
    panel = manager.get_by_role("region", name="Permisos de moderación")
    for operation, result, status in [("grant", "concedido", 200), ("revoke", "revocado", 403)]:
        panel.get_by_label("Correo de la cuenta").fill(email)
        panel.get_by_label("Operación").select_option(operation)
        panel.get_by_role("button", name="Aplicar permiso").click()
        expect(panel.get_by_role("status")).to_contain_text(result)
        call("GET", FORUM + "/reports", status, token=token)
    manager.get_by_role("button", name="Categorías", exact=True).click()
    expect(catalog.get_by_label("Filtrar por estado")).to_have_value("archived")
    print("Chromium · Administración, paginación, búsqueda, filtros y permisos en móvil")


def check_forum(browser, admin, reader):
    student = session(browser, reader)
    manager = session(browser, admin)
    visitor = session(browser)
    first, second = "Primera " + suffix, "Segunda " + suffix
    directory(student)
    student.get_by_label("Nombre", exact=True).fill(first)
    student.get_by_label("Propósito").fill("Práctica de laboratorio")
    student.get_by_role("button", name="Enviar propuesta").click()
    expect(student.get_by_text("Propuesta pendiente de aprobación.")).to_be_visible()
    directory(visitor)
    expect(community(visitor, "Ciencias Básicas")).to_be_visible()
    expect(community(visitor, first)).to_have_count(0)
    directory(manager)
    proposal = manager.locator("article").filter(has_text=first)
    proposal.get_by_role("button", name="Aprobar propuesta").click()
    expect(community(manager, first)).to_be_visible()
    admin_id = call("GET", AUTH + "/me", 200, token=admin)["id"]
    with local_database() as db:
        assert db.execute("select status, reviewer from community_proposals where name=%s",
                          (first,)).fetchone() == ("APPROVED", admin_id)
    manager.get_by_label("Nombre", exact=True).fill(second)
    manager.get_by_label("Propósito").fill("Seminario paralelo")
    manager.get_by_role("button", name="Crear comunidad", exact=True).click()
    expect(community(manager, second)).to_be_visible()
    directory(visitor)
    expect(community(visitor, first)).to_contain_text("Práctica de laboratorio")
    expect(community(visitor, second)).to_contain_text("Seminario paralelo")
    visitor.get_by_label("Buscar comunidades").fill("CIENCIAS BASICAS")
    expect(community(visitor, "Ciencias Básicas")).to_be_visible()
    expect(community(visitor, second)).to_have_count(0)
    print("Chromium · HU41, HU44, HU45 y HU46")

    cat = "Categoría " + suffix
    navigate(manager, "Administración")
    manager.get_by_role("button", name="Categorías", exact=True).click()
    catalog = manager.get_by_role("region", name="Categorías del foro")
    catalog.get_by_role("button", name="Nueva categoría").click()
    dialog = manager.get_by_role("dialog")
    dialog.get_by_role("textbox").fill(cat)
    dialog.get_by_role("button", name="Crear", exact=True).click()
    expect(catalog.get_by_text(cat, exact=True)).to_be_visible()
    selector = open_form(student)
    expect(selector.locator("option").filter(has_text=cat)).to_have_count(1)
    student.keyboard.press("Escape")
    directory(student)
    comms = {c["name"]: c["id"] for c in call("GET", BASE + "/communities", 200)}
    titles = [name + " · consulta" for name in (first, second)]
    for label, title in zip((first, second), titles):
        call("POST", FORUM + "/posts", 201, dict(title=title, content="Consulta de laboratorio.",
             category=cat, communityId=comms[label]), reader)
    for label, title in zip((first, second), titles):
        directory(visitor)
        community(visitor, label).get_by_role("button", name="Ver publicaciones").click()
        expect(visitor.locator(".tarjeta-pregunta h3")).to_have_text([title])
    print("Chromium · HU60 y HU68")

    community(student, first).get_by_role("button", name="Seguir comunidad").click()
    expect(community(student, first).get_by_role("button", name="Dejar de seguir")).to_be_visible()
    community(student, second).get_by_role("button", name="Seguir comunidad").click()
    expect(community(student, second).get_by_role("button", name="Dejar de seguir")).to_be_visible()
    navigate(student, "Inicio")
    student.get_by_label("Buscar publicaciones").fill(suffix)
    student.get_by_label("Ver publicaciones").select_option("FOLLOWING")
    headings = student.locator(".tarjeta-pregunta h3")
    expect(headings).to_have_text(titles[::-1])
    student.get_by_label("Orden").select_option("FEATURED")
    expect(headings).to_have_text(titles[::-1])
    for title, expected in [(titles[0], titles), (titles[1], titles[::-1])]:
        student.locator(".tarjeta-pregunta").filter(has_text=title).get_by_role("button", name="Votar como útil").click()
        expect(headings).to_have_text(expected)
    student.get_by_label("Ver publicaciones").select_option("ALL")
    expect(headings).to_have_text(titles[::-1])
    directory(student)
    community(student, second).get_by_role("button", name="Dejar de seguir").click()
    expect(community(student, second).get_by_role("button", name="Seguir comunidad")).to_be_visible()
    navigate(student, "Inicio")
    student.get_by_label("Ver publicaciones").select_option("FOLLOWING")
    expect(headings).to_have_text(titles[:1])
    student.reload()
    student.get_by_label("Ver publicaciones").select_option("FOLLOWING")
    expect(headings).to_have_text(titles[:1])
    print("Chromium · HU40, HU42 y HU43")

    new_name = "Renombrada " + suffix
    rename_and_archive(manager, catalog, cat, new_name)
    selector = open_form(student)
    expect(selector.locator("option").filter(has_text="General")).to_have_count(1)
    expect(selector.locator("option").filter(has_text=new_name)).to_have_count(0)
    student.keyboard.press("Escape")
    expect(student.locator(".tarjeta-pregunta").filter(has_text=titles[0])).to_contain_text(new_name)
    print("Chromium · HU61 y HU62")


def check_academic(browser, admin, tutor, reader, reader_id):
    student = session(browser, reader)
    manager = session(browser, admin)
    label = "Asignatura " + suffix
    subject = call("POST", BASE + "/catalogs/subjects", 201, {"name": label}, admin)
    material = submit_material(reader, dict(subject=subject, title="Recurso " + suffix,
                               author="Autor", url="https://example.org/recurso"))
    call("PUT", f"{BASE}/materials/{material}/review", 204, dict(approve=True, version=1), admin)
    cred = call("POST", BASE + "/credentials", 201, dict(kind="TUTOR", subject=subject, evidence="Ensayo"), tutor)
    call("PUT", f"{BASE}/credentials/{cred}", 204, {"approve": True}, admin)
    start = datetime.now(timezone.utc) + timedelta(days=2)
    slot = call("POST", BASE + "/slots", 201, dict(credential=cred, start=start.isoformat(), minutes=30), tutor)
    call("PUT", f"{BASE}/slots/{slot}/reserve", 204, token=reader)
    navigate(student, "Tutorías")
    booking = student.locator("article").filter(has_text="Reserva confirmada").filter(has_text=label)
    expect(booking.get_by_role("link", name="Ingresar a Google Meet")).to_be_visible(timeout=22000)
    expect(booking.get_by_role("button", name="Calificar sesión")).to_have_count(0)
    print("Chromium · HU70 (proveedor de ensayo, enlace visible en la agenda)")

    # Advance only the reservation created by this run, on the disposable loopback database.
    with local_database() as db:
        updated = db.execute("""update tutoring_slots set starts_at=now()-interval '2 hours',
            ends_at=now()-interval '1 hour' where id=%s and credential_id=%s and student_id=%s
            and rating is null""", (slot, cred, reader_id))
        assert updated.rowcount == 1
    call("PUT", f"{BASE}/sessions/{slot}/rating", 409, {"stars": 1}, tutor)
    call("PUT", f"{BASE}/sessions/{slot}/rating", 409, {"stars": 1}, admin)
    student.get_by_role("button", name="Actualizar agenda").click()
    booking.get_by_label("Puntuación").select_option("5")
    booking.get_by_role("button", name="Calificar sesión").click()
    expect(booking).to_contain_text("Calificación: 5/5")
    call("PUT", f"{BASE}/sessions/{slot}/rating", 409, {"stars": 1}, reader)
    student.reload()
    navigate(student, "Tutorías")
    expect(booking).to_contain_text("Calificación: 5/5")
    print("Chromium + API · HU34 (finalizada, valoración única y persistente)")

    navigate(manager, "Administración")
    catalog = manager.get_by_role("region", name="Asignaturas de biblioteca")
    catalog.get_by_role("searchbox").fill(label)
    renamed = "Curso " + suffix
    rename_and_archive(manager, catalog, label, renamed)
    navigate(student, "Biblioteca")
    student.get_by_role("button", name="Buscar por título o autor").click()
    student.get_by_label("Título o autor").fill("cuota")
    student.get_by_role("button", name="Buscar libros").click()
    student.get_by_role("button", name="Cálculo integral", exact=False).click()
    expect(student.get_by_role("link", name="Ver en Open Library")).to_have_attribute(
        "href", "https://openlibrary.org/works/OL42W")
    student.get_by_role("button", name="Quitar libro").click()
    resource = student.locator("article").filter(has=student.get_by_role("heading", name="Recurso " + suffix))
    expect(resource).to_contain_text(renamed)
    new_subject = student.locator('form select[name="subject"]')
    expect(new_subject).to_be_visible()
    expect(new_subject.locator("option").filter(has_text=renamed)).to_have_count(0)
    print("Chromium · HU64 y HU65")


if __name__ == "__main__":
    admin_token = login(os.environ["FORO_TEST_ADMIN_EMAIL"], os.environ["FORO_TEST_ADMIN_PASSWORD"])
    uid, _, reader_token = member("EstudianteS4")
    _, _, tutor_token = member("TutorS4")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        try:
            check_forum(browser, admin_token, reader_token)
            check_academic(browser, admin_token, tutor_token, reader_token, uid)
            check_administration(browser, admin_token)
        finally:
            browser.close()
