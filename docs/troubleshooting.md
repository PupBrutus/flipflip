# Troubleshooting

## MacOS: "FlipFlip" is damaged and can't be opened.

**Cause:** When an application gets downloaded from unofficial sources (e.g. GitHub), MacOS puts it in quarantaine.<br/>
**Solution:** Run `xattr -d com.apple.quarantine /FlipFlip.app` in the unzipped directory.<br/>
**More info:** [Apple Support Community](https://discussions.apple.com/thread/253714860)

## Video/Images corrupted and complete white-out
<img src="doc_images/video_images_white_out.png" alt="Scene Detail Sources" class="col-xs-10 col-xl-7"/>

**Cause:** The display doesn't support high dynamic range (HDR) content.<br/>
**Solution:** Disable HDR options (Win+Alt+B).<br/>
**More info:** [Microsoft Support](https://support.microsoft.com/en-us/windows/what-is-hdr-in-windows-f5fbf5cb-149d-4a0d-8be1-9ed78c68d3b4)

## Ableton Link: 0 peers, or stuck on "Joining…"
**Cause:** Link finds peers by multicast on the local network. Devices on different subnets (e.g. `192.168.1.x` and 
`192.168.3.x`) can't see each other unless the router passes multicast between them. A firewall blocking FlipFlip's 
UDP traffic has the same effect.<br/>
**Solution:** Put every device in the Link session on the same network, or route multicast between the networks, and 
allow FlipFlip through the firewall. Then turn [Ableton Link](config.md#ableton-link) off and on again.

## Linux: videos stutter or use a lot of CPU
**Cause:** Electron decodes video in software on Linux unless hardware decoding is turned on.<br/>
**Solution:** Start FlipFlip with 
`--enable-features=AcceleratedVideoDecodeLinuxGL,AcceleratedVideoDecodeLinuxZeroCopyGL,VaapiIgnoreDriverChecks` 
(add `--ozone-platform=wayland` on Wayland). If the GPU runs out of decoders with many videos, lower **Max in Memory**, 
**Max in History** and **Max Loading at Once** in [Settings](config.md#player-settings).

## FlipFlip data storage location
The FlipFlip data storage location is different for each operating system:

<table>
<tr>
<td>Windows</td>
<td>`%APPDATA%/flipflip`</td>
</tr>
<tr>
<td>MacOS</td>
<td>`~/Library/Application Support/flipflip`</td>
</tr>
<tr>
<td>Linux</td>
<td>`~/.config/flipflip`</td>
</tr>
</table>

The `data.json` file is the latest config. Other `data-*.json` files with a timestamp are backups. 