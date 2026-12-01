"""
Turns the authored runbook content (runbook_content/*.py) into the lean step layout the Knowledge Base shows:

    explanation (instruction) -> command -> helpful notes / shortcuts (notes) -> expected result -> safety note (warning)

Helpful notes are plain text so they also read fine in the chat answer:
    "# Heading"       starts a group (e.g. "# Vim: edit and save", "# Terminal")
    "1. text"         a numbered instruction
    "`key` - text"    a shortcut (the `...` span is shown as a key / code)
    anything else     a bullet
Lines starting "Needs confirmation" are shown in amber.

Helpers are added ONLY when the step's command makes them relevant (Vim keys for a `vi` step, Ctrl + C for a follow/ping/watch step,
scp/rsync flag meanings for those commands, ...). They describe standard tool behaviour; nothing here invents output or paths.
"""
import re
from typing import Dict, List, Tuple

# ---- expected results that were generic guesses rather than source-backed facts -----------------------------------------------
DROP_EXPECTED_PREFIXES = (
    "The script prints or writes", "The script runs and creates", "The script prints the offset", "The dongle login page",
    "A shell prompt on the FM", "No output on success", "ros2 starts recording", "apt removes", "The node starts",
)

# ---- safety bullets that just restate that a command needs sudo / is harmless ------------------------------------------------
GENERIC_SAFETY = re.compile(
    r"(?i)^(modifies ssh access|does not delete data by itself|modifies system service configuration|reference only|"
    r"changes file ownership|read-only|only add keys|restarts the map_creator container only)"
)
DANGER = re.compile(
    r"(?i)delet|overwrit|interrupt|restart|reboot|stop|security|world-writable|approval|irreversible|do not|never|high-impact|"
    r"power|disable|break|lose|remov|customer|private key|stationary"
)

VIM_EDIT = [
    "# Vim: edit and save",
    "1. Press `i` to enter Insert mode.",
    "2. Make the required changes.",
    "3. Press `Esc` to return to Command mode.",
    "4. Type `:wq` and press Enter to save and exit.",
    "5. Type `:q!` and press Enter to exit without saving.",
]
VIM_NAV = [
    "# Vim: move around",
    "`gg` - Jump to the first line.",
    "`Shift + G` - Jump to the last line.",
    "`/text` then Enter - Search for text; press `n` for the next match.",
]
VIM_WARN = "Understand each change and review it before saving: a wrong value in a configuration file can stop the software or the network from working."
CTRL_C = ["# Terminal", "`Ctrl + C` - Stop the running command (for example to stop following live output)."]
CD_HELP = ["# Terminal: moving around", "`pwd` - Show the folder you are in.", "`ls` - List the files in it.", "`cd ..` - Go up one folder."]


META = re.compile(r"(?i)existing text|standardi[sz]ation|spreadsheet|\bthe pdf (example|row|lists|repeats|also|has|contains)")


REWORD = [
    (re.compile(r"\s*\((as in|from) the existing runbook[^)]*\)"), ""),
    (re.compile(r"\s*\(the PDF comment[^)]*\)"), ""),
    (re.compile(r"\s*\(the PDF notes ([^)]*)\)"), r" (example version \1)"),
    (re.compile(r"(?i)\bthe existing runbook\b"), "the original runbook"),
    (re.compile(r"\bthe PDF\b"), "the source"),
    (re.compile(r"\bThe PDF\b"), "The source"),
    (re.compile(r"\bfrom the PDF\b"), "from the source"),
]


def reword(text: str) -> str:
    for rx, rep in REWORD:
        text = rx.sub(rep, text or "")
    return text


def _lines(cmd: str) -> List[str]:
    return [l.strip() for l in (cmd or "").splitlines() if l.strip()]


def _has(cmd_lines: List[str], pattern: str) -> bool:
    rx = re.compile(pattern)
    return any(rx.search(l) for l in cmd_lines)


def helper_for_step(cmd: str, instruction: str, state: Dict) -> Tuple[List[str], List[str]]:
    """Returns (helper note lines, extra warnings) for one step. `state` is per runbook (so a helper is not repeated needlessly)."""
    cl = _lines(cmd)
    notes: List[str] = []
    warns: List[str] = []
    if not cl:
        return notes, warns

    def add(block: List[str]):
        if notes:
            notes.append("")
        notes.extend(block)

    # --- editors -----------------------------------------------------------------------------------------------------------
    if _has(cl, r"^(sudo\s+)?vim?\s+\S"):
        block = list(VIM_EDIT)
        if re.search(r"(?i)\b(inspect|locate|look for|find)\b", instruction or ""):
            block += VIM_NAV
        add(block)
        warns.append(VIM_WARN)
    if _has(cl, r"^crontab -e"):
        add(["# If the editor that opens is Vim"] + VIM_EDIT[1:])
        warns.append(VIM_WARN)

    # --- live output / long-running commands -------------------------------------------------------------------------------
    follows = _has(cl, r"^tail\b.*\s-f\b") or _has(cl, r"^docker logs\b.*\s-f\b") or _has(cl, r"^watch\b") or _has(cl, r"^ping\b")
    tunnel = _has(cl, r"^ssh\b.*\s-N\b") and not _has(cl, r"^ssh\b.*\s-f\b")
    if follows or tunnel or _has(cl, r"^ros2 (run|bag record)"):
        block = list(CTRL_C)
        if tunnel:
            block = ["# Terminal", "Keep this terminal open while the tunnel is needed.", "`Ctrl + C` - Close the tunnel."]
        add(block)
    if _has(cl, r"^ping\b"):
        add(["# Reading the result", "Replies with a time mean the target is reachable.", "No replies, or `Destination Host Unreachable`, mean it is not."])

    # --- sessions ----------------------------------------------------------------------------------------------------------
    if _has(cl, r"^ssh\s") and not tunnel and not _has(cl, r"^ssh\b.*\s-f\b"):
        add(["# Terminal", "`exit` or `Ctrl + D` - Leave the SSH session and return to your own terminal."])
    if _has(cl, r"^docker exec\b.*\bbash\b"):
        add(["# Terminal", "`exit` - Leave the container shell and return to the AMR."])

    # --- file copy ---------------------------------------------------------------------------------------------------------
    if _has(cl, r"^scp\b"):
        block = ["# SCP", "Run it on your own machine, not inside the SSH session.", "Format: `scp <from> <to>`; `user@host:path` marks the remote side."]
        if _has(cl, r"^scp\b.*\s-r\b"):
            block.append("`-r` - Copy a folder and everything in it.")
        add(block)
    if _has(cl, r"^rsync\b"):
        block = ["# RSYNC"]
        if _has(cl, r"^rsync\s+-\w*a"):
            block.append("`-a` - Copy folders and keep permissions and timestamps.")
        if _has(cl, r"^rsync\s+-\w*v"):
            block.append("`-v` - List the files as they are copied.")
        if _has(cl, r"^rsync\s+-\w*z"):
            block.append("`-z` - Compress the data during the transfer.")
        if _has(cl, r"--exclude"):
            block.append("`--exclude='*.mp4'` - Skip files that match the pattern.")
        add(block)

    # --- search / inspect --------------------------------------------------------------------------------------------------
    if _has(cl, r"\bgrep\b") and _has(cl, r"\bgrep\s+-c\b"):
        add(["# grep", "`-c` - Print how many lines match instead of printing the lines."])
    elif _has(cl, r"\|\s*grep\b"):
        add(["# grep", "Only lines that contain the search text are shown."])
    if _has(cl, r"^find\b.*\|\s*tar\b"):
        add(["# find and tar", "`find` lists the matching files; `tar -cvzf <name>.tar.gz -T -` packs that list into one compressed archive."])
    if _has(cl, r"^lsof\s+-ti"):
        add(["The command prints the process ID (PID) that is using the port; use that number in the next command."])
    if _has(cl, r"^ls\s+-lh"):
        add(["# ls", "`-l` - One line per file.", "`-h` - Show sizes in KB / MB / GB."])
    if _has(cl, r"^df\s+-k?h"):
        add(["# df", "`Use%` - How full each disk is.", "`Avail` - Free space left."])

    # --- docker ------------------------------------------------------------------------------------------------------------
    if _has(cl, r"^docker ps\s*$"):
        add(["# Docker", "Lists the running containers. Add `-a` to include stopped ones."])
    if _has(cl, r"^docker logs\b"):
        block = ["# docker logs"]
        if _has(cl, r"^docker logs\b.*\s-f\b"):
            block.append("`-f` - Keep following new log lines.")
        if _has(cl, r"^docker logs\b.*\s-n\s"):
            block.append("`-n <N>` - Start from the last N lines only.")
        add(block)

    # --- services ----------------------------------------------------------------------------------------------------------
    if _has(cl, r"^(sudo\s+)?systemctl status\b"):
        add(["# systemctl status", "`q` - Leave the status view.", "Check the `Active:` line: `active (running)` means the service is running; `failed` or `inactive` means it is not."])

    # --- directories (first cd of the runbook only) ------------------------------------------------------------------------
    if _has(cl, r"^cd\s") and not state.get("cd_help"):
        state["cd_help"] = True
        add(CD_HELP)

    return notes, warns


def clean_expected(e: str) -> str:
    e = (e or "").strip()
    return "" if e.startswith(DROP_EXPECTED_PREFIXES) else e


def _tokens(s: str):
    return set(re.findall(r"[a-z]{4,}", s.lower()))


def pick_step(item: str, steps: List[Dict]):
    """Which step a runbook-level safety note belongs to: the step whose command it is about, else the first risky/command step."""
    rules = [
        (r"(?i)delet|prune|irreversible", r"\brm\b|prune|docker .*(kill|rm)"),
        (r"(?i)permission|world-writable", r"chmod|chown"),
        (r"(?i)restart|reboot|interrupt|reload", r"reboot|restart|docker kill|update_mule|systemctl (stop|restart)|\bdown\b|calibration|flash"),
        (r"(?i)firmware|flash", r"flash|firmware"),
        (r"(?i)private key|key material", r"\.ssh|wg0|cp -r"),
        (r"(?i)network|netplan", r"netplan|ethtool|nmcli|ifconfig"),
    ]
    for item_rx, cmd_rx in rules:
        if re.search(item_rx, item):
            for i, s in enumerate(steps):
                hay = (s.get("c") or "") + (" " + (s.get("i") or "") if "flash" in cmd_rx else "")
                if hay.strip() and re.search(cmd_rx, hay):
                    return i
            return None  # the note is about something no step of this runbook does: do not pin it to an unrelated step
    for i, s in enumerate(steps):
        if s.get("c") and re.search(r"sudo|restart|reboot|\brm\b|kill|flash|systemctl|bash .*(calibration|update)", s["c"]):
            return i
    for i, s in enumerate(steps):
        if s.get("c"):
            return i
    return None


def build_steps(entry: Dict) -> List[Dict]:
    """Final step dicts (keys t, i, c, e, w, n) for an authored entry."""
    state: Dict = {}
    raw = entry.get("steps", [])
    out: List[Dict] = []
    for s in raw:
        notes, warns = helper_for_step(s.get("c") or "", s.get("i") or "", state)
        own = [l.strip() for l in (s.get("n") or "").splitlines()
               if l.strip() and (l.lower().startswith("needs confirmation") or not META.search(l))]
        note_lines = own + ([""] if own and notes else []) + notes
        w = [x.strip() for x in (s.get("w") or "").splitlines() if x.strip()]
        for x in warns:
            if x not in w and not (x == VIM_WARN and w):
                w.append(x)
        out.append({"t": s.get("t"), "i": reword(s.get("i")), "c": s.get("c"), "e": reword(clean_expected(s.get("e"))),
                    "w": reword("\n".join(w)), "n": reword("\n".join(note_lines).strip())})

    # runbook-level safety notes that are real cautions move onto the step they concern (unless a step warning already says it)
    existing = [_tokens(s["w"]) for s in out if s["w"]]
    for item in entry.get("safety") or []:
        if GENERIC_SAFETY.search(item) or not DANGER.search(item):
            continue
        toks = _tokens(item)
        if any(toks and len(toks & e) / len(toks) >= 0.3 for e in existing):
            continue
        idx = pick_step(item, out)
        if idx is None or len(out[idx]["w"].splitlines()) >= 2:
            continue
        out[idx]["w"] = (out[idx]["w"] + "\n" if out[idx]["w"] else "") + item
        existing.append(toks)

    # a few facts that lived in runbook-level notes but belong to a specific command
    for note in entry.get("notes") or []:
        for key, (fact, cmd_rx) in STEP_FACTS.items():
            if key in note:
                for st in out:
                    if st.get("c") and re.search(cmd_rx, st["c"]):
                        st["n"] = fact + ("\n" + st["n"] if st["n"] else "")  # plain facts first, before any "# group" block
                        break
    return out


# Facts that were runbook-level notes but are operationally useful where the command is used (matched by a phrase in the note).
STEP_FACTS = {
    "PS4 indications:": ("PS4 not turning on means the battery died. A constant yellow light means fully charged; a blinking yellow light means charging.", r"^ping"),
    "Never share private keys": ("Paste only the public key (the `.pub` file), never a private key.", r"authorized_keys"),
}


def flags_of(entry: Dict) -> str:
    return "\n".join(n for n in (entry.get("notes") or []) if n.lower().startswith("needs confirmation"))
