"""Frame pacing and object-detection scheduling from measured capacity (e.g. Render's 0.1 CPU)."""

import dataclasses
import time

from app.ml import runtime as rt
from app.ml.tracker import AnomalyTracker


def _runtime(full_s, light_s, streams, monkeypatch):
    r = rt.MLRuntime()
    r._cost = {True: full_s, False: light_s}
    now = time.monotonic()
    r.trackers = {f"a{i}": (AnomalyTracker(), now) for i in range(streams)}
    monkeypatch.setattr(rt, "settings", dataclasses.replace(rt.settings, ml_concurrency=1, frame_interval_ms=1000))
    return r


def test_fast_server_checks_phones_every_frame_at_the_base_rate(monkeypatch):
    r = _runtime(0.19, 0.04, streams=3, monkeypatch=monkeypatch)  # one full core, 3 students
    assert r.object_every() == 1
    assert r.next_frame_ms() == 1000


def test_render_free_one_student_keeps_phone_checks_on_every_frame(monkeypatch):
    r = _runtime(1.7, 0.35, streams=1, monkeypatch=monkeypatch)  # ~0.1 CPU
    assert r.object_every() == 1
    assert 1900 <= r.next_frame_ms() <= 2100  # ~2 s, not the old 4.5-6 s


def test_render_free_three_students_thin_phone_checks_and_stay_near_target(monkeypatch):
    r = _runtime(1.7, 0.35, streams=3, monkeypatch=monkeypatch)
    k = r.object_every()
    assert k > 1
    assert r.next_frame_ms() <= rt.TARGET_INTERVAL_S * 1000 * 1.15 + 1


def test_cpu_quota_is_read_from_cgroup(monkeypatch, tmp_path):
    real = rt.pathlib.Path

    def fake_path(p):
        return real(tmp_path / "cpu.max") if str(p) == "/sys/fs/cgroup/cpu.max" else real(p)

    (tmp_path / "cpu.max").write_text("10000 100000\n")
    monkeypatch.setattr(rt.pathlib, "Path", fake_path)
    assert abs(rt.effective_cpus() - 0.1) < 1e-9
