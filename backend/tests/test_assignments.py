"""Assigned-exam listing: de-duplicated across batches, drafts hidden."""

from conftest import as_user

PROF, STU = as_user("user_ap"), as_user("user_as")
Q = [{"prompt": "q", "options": ["a", "b"], "correct": [0]}]


def test_exam_in_two_of_my_batches_is_listed_once(client):
    client.put("/api/me", json={"role": "proctor"}, headers=PROF)
    client.put("/api/me", json={"role": "candidate", "name": "Sana", "email": "sana@x.io"}, headers=STU)
    client.post("/api/students", json={"name": "Sana", "email": "sana@x.io"}, headers=PROF)  # links existing student
    b1 = client.post("/api/batches", json={"name": "A"}, headers=PROF).json()["id"]
    b2 = client.post("/api/batches", json={"name": "B"}, headers=PROF).json()["id"]
    for b in (b1, b2):
        assert client.post(f"/api/batches/{b}/members", json={"student_ids": ["user_as"]}, headers=PROF).status_code == 200

    both = client.post("/api/exams", json={"title": "Both", "batch_ids": [b1, b2], "questions": Q}, headers=PROF).json()
    draft = client.post("/api/exams", json={"title": "Draft", "batch_ids": [b1], "questions": Q}, headers=PROF).json()
    client.post(f"/api/exams/{both['id']}/status", json={"status": "published"}, headers=PROF)

    titles = [e["title"] for e in client.get("/api/my/exams", headers=STU).json()]
    assert titles == ["Both"]  # once, and the unpublished draft stays hidden
    assert draft["id"] not in titles
