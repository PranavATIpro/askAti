import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))  # repo root, so `backend.scripts` is not needed: use path below
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from scripts.runbook_format import build_steps, clean_expected  # noqa: E402


def steps(*pairs, **extra):
    return {"steps": [{"t": f"s{i}", "i": inst, "c": cmd} for i, (cmd, inst) in enumerate(pairs)], **extra}


def test_vim_helpers_only_on_editor_steps():
    out = build_steps(steps(("sudo vi /etc/x.conf", "Edit the file."), ("ls", "List")))
    assert "# Vim: edit and save" in out[0]["n"] and ":wq" in out[0]["n"] and out[0]["w"]
    assert "Vim" not in out[1]["n"]


def test_follow_commands_get_ctrl_c_but_plain_ones_do_not():
    out = build_steps(steps(("tail -f run/mule.log", "Follow it."), ("cat run/mule.log", "Read it.")))
    assert "Ctrl + C" in out[0]["n"] and "Ctrl + C" not in out[1]["n"]


def test_command_text_is_never_changed():
    cmd = "rsync -avz --exclude='*.mp4' ati@IP"
    assert build_steps(steps((cmd, "Copy")))[0]["c"] == cmd


def test_only_present_flags_are_explained():
    note = build_steps(steps(("rsync -avz --exclude='*.mp4' ati@IP", "Copy")))[0]["n"]
    assert "`-a`" in note and "`-z`" in note and "--exclude" in note
    assert "`-r`" not in note


def test_generic_expected_results_are_dropped():
    assert clean_expected("The script runs and creates the GMAJ output.") == ""
    assert clean_expected("Link detected: yes") == "Link detected: yes"


def test_runbook_level_safety_moves_to_its_step_and_generic_is_dropped():
    e = steps(("ssh ati@x", "Login"), ("sudo reboot", "Reboot"),
              safety=["Restarts the AMR and interrupts the vehicle software.", "Modifies system service configuration; needs sudo."])
    out = build_steps(e)
    assert "interrupts the vehicle" in out[1]["w"] and not out[0]["w"]
    assert "needs sudo" not in out[1]["w"]
