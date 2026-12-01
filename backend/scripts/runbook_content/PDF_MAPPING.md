# troubleshooting commands.pdf → Knowledge Base mapping

How each row of `troubleshooting commands.pdf` was handled. Content is applied with `backend/scripts/apply_runbook_standard.py`
(safe to re-run). Credentials and key material in the PDF were deliberately **not** copied anywhere.

**Legend** — *Covered*: already documented, structure improved, no new runbook. *Improved*: existing runbook extended with the PDF's
commands. *New*: no equivalent existed (searched titles and command text). *Flagged*: no runbook; reason given.

## Already covered (no new runbook)
| PDF row | Runbook |
|---|---|
| vehicle login (`ssh ati@`) | how to log into the bot |
| see ssh key / To get ssh id | Get SSH Key |
| Adding ssh key | Add SSH Key |
| visualizer | Run Visualizer from the AMR |
| to check the usb inputs (`lsusb`) | Connection Issues |
| CHECK LiDAR ETHERNET port config (`sudo ethtool eth0`) | Lidar (step 2) |
| wifi script | Wifiscript |
| Wifi quality check | Network issues (iwconfig signal check) |
| FM restart (`docker-compose -p fm -f`) | FM(Fleet Manager) down & up |
| Slice data | Data Slicing (the `sudo reboot` shown on this row looks like a spreadsheet slip) |

## Existing runbooks improved with PDF content
| PDF row | Runbook | Change |
|---|---|---|
| To check Battery Logs | Battery | added `docker logs -n 1 -f mule_epo` |
| Checking size of each file / Check storage | storage clean up in AMR | added `ls -lh`, `df -kh`, `du -h` |
| Check storage (docker) | docker images clean up  in amr | corrected: `docker image prune` = dangling images; `docker builder prune -a` = build cache |
| Delfino flashing | Flashing the Delfino | added the `docker cp` of the firmware image and `./flash_v2.sh` |
| WHEEL Calibration (old/new) | Wheel Calibration | added the legacy `dbus_encoder_offset.py` method |

## New runbooks (38)
Log in to the Fleet Manager server · Reboot the AMR remotely (power cycle) · Check loops in mule.log · Check breaking distance ·
Repeat a command at an interval (watch) · Set up the Wi-Fi dongle · Check AMR temperature · Set the wg0 MTU to 1200 ·
Free a port held by port forwarding · Create a GMAJ file for a map · Install cron · Scan for and connect to a Wi-Fi network ·
Bring a saved Wi-Fi connection up or down · Find the lidar offset · Update LiDAR firmware and set the UDP profile to Legacy ·
Update the mule image from a tar (rows "Update mule image with tar from tug" + "Mule update") · Manage the tellslack service ·
Find missing lidar sectors · Set up the LiDAR on Ethernet · Purge and reinstall netplan · Manage the Bluetooth service ·
Download data from the AMR (by day, excluding file types) (rows "Downloading data…", "Exclude download", "Dumb files") ·
Download the syslog from the AMR · Download Fleet Manager logs · Download a health report from the AMR ·
Switch runaway_monitor between Python and C++ · Update Fleet Manager (FM) · Run the AMR without indicators ·
Connect the WebUI to the fleet · Start the Foxglove bridge (ROS 2) · Record a ROS 2 bag ·
Create a Python virtual environment and start JupyterLab · Copy the support-desk SSH folder · Configure EKF for encoder problems ·
Orchestrator modes reference · Set up WireGuard on a replacement CP board · Change the AMR hostname ·
Create a map with map_creator (Livox and Ouster) — *different from the existing "Map Generation"* (`mapping_and_stitching` vs `map_creator`)

## Flagged — no runbook created
| PDF row | Why |
|---|---|
| map pruning | The command cell only repeats the title. |
| Wifi router switch script | The command cell only repeats the title. |
| Restart ati_mule_maintenance service | No command is given. |
| CAMERA Calbiration | Cell holds `ati_init.sh` lines that are copy-pasted from the "Wifi quality check" row and conflict with the existing Sensor Calibration runbook; the real command could not be established. |
| Health report (`sudo ethtool eth0`) | Shares a label with the "health report" scp row but is the LiDAR ethernet check already in "Lidar". |
| To get ssh id (`docker ps`) | Label and command do not match; `docker ps` is used inside several runbooks. |

## Content that needs a person to confirm
Every runbook was left **Not verified**. Open items are written into each runbook as "Needs confirmation: …" notes (for example the
truncated `/sys/class/thermal/thermal_zon…` path, the garbled dongle menu text, the repeated lines in the LiDAR UDP-profile steps, and
`chmod -R 777` for the syslog).

## Left out on purpose
Fleet config editor login, dongle admin password, and the WireGuard PrivateKey/PublicKey/Endpoint that appear in the PDF. Those values
should be rotated if the PDF has been shared widely; runbooks use placeholders and point to the team's credential store.
