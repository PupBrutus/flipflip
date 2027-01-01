# Settings
The main purpose of Settings is to configure defaults for new Scenes (You cannot set default Audio or Text). 
Some other General Settings exist to help customize your FlipFlip experience. To access the Settings page, click the 
`Settings` icon ( 
<img style="vertical-align: -5px" src="doc_icons/gear.svg" alt="Settings" width="20" height="20"> ) in the Scene Picker
(Home) sidebar.

When you are done making changes to the Settings, click the `OK` button ( <img style="vertical-align: -5px" 
src="doc_icons/ok.svg" alt="OK" width="20" height="20"> ). Settings will only be saved if they are valid.

<img src="doc_images/config.png" alt="Config" class="col-xs-12 col-xl-10">

## Scene Default Option/Effects
Configure default settings for each Scene just like you would in the Scene itself. These preferences will be applied 
whenever you create a new Scene (or Generator). These defaults can also be applied to any existing Scene by clicking the 
"Restore Defaults" button in the Scene's sidebar.

## Player Settings
These settings control various player options.

* `Always On Top` - keep Player on top of other windows
* `Show Menu` - show menu bar while playing
* `Fullscreen` - display player in fullscreen mode
* `Start Immediately` - don't wait for full scene to load, start as soon as first image loads
  * _Be aware this may cause the beginning to be janky, while the sources continue loading_
* `Click to Progress` - enables the ability to advance to the next image in a scene by simply clicking the currently displayed image.
  * `While Playing` - by default, this is only enabled while playback is paused, enable this secondary option to allow 
Click to Progress, even while the scene is playing
* `Show Adv Easing Controls` - enables controls for advanced [easings](effects.md) in effects
* `Show Audio Info` - when enabled, [audio information](audio_tagging#tagging-a-track) will appear during playback when a track changes.
  * _This only ever applies to the first playlist_
* `Clone Grid Videos Directly` - when enabled, cloned grid cells will use a copy of the actual video file, instead of a
canvas. This may improve video framerate, but will remove absolute synchronization.
* `Hydrus: Render at Screen Size` - (on by default) Hydrus renders still images as JPEGs just large enough to cover 
your largest screen (never larger than the original), and Hydrus sources start without first fetching every file's 
details. Ugoira are rendered as animated PNGs; animated GIF/PNG/WebP and videos (MP4, WebM, MKV, MOV) use the original 
file, and other file types (PDFs, audio...) are skipped. Turn this off to use the original files for everything, as 
before. Changes apply to sources loaded after the change.
---
* `Prioritize Performance/Loading`
  * `Prioritize Performance` - This mode will prioritize smooth playback, while taking a longer time to load
  * `Prioritize Loading` - This mode will prioritize loading times, but may cause stuttering during playback.
* `Confirm Scene Deletion` - Disabling this will hide the confirmation dialog when deleting a Scene.
* `Confirm Blacklist` - Disabling this will hide the confirmation dialog when blacklisting a file.
* `Confirm File Deletion` - Disabling this will hide the confirmation dialog when deleting a file.
* `Portable Mode` - Portable Mode will save a copy of your data in the same directory as the FlipFlip executable, 
as well as the default save path. This needs to be enabled on each machine.
  * `Disable Local Saves` - When this is on, FlipFlip will _only_ save its data to the folder with the FlipFlip 
    executable and _will not_ save to the default save path.
---
* `Min Image/Video Size` - the minimum number of pixels each dimension of an image/video must be 
(default: 200 - image's width _and_ height must be larger than 200px).
* `Max in History` - the maximum number of images to keep in history (navigating backwards and forwards). 
* `Max in Memory` - the maximum number of images to queue up for rendering. 
  * Images in memory/history are cleared when the slideshow is stopped.
* `Max Loading at Once` - the number of threads to have loading images.
  * _Be cautious increasing this number as this will increase processing and may degrade performance._
* `Ignored Tags/Types` - add tags/types here to be globally ignored by Scene Generators 
  * This can be overridden by individual generators as needed

## Caching
These settings control the caching abilities of FlipFlip. By default, FlipFlip caches 500MB of images in the 
`appData` directory. However, you can customize the caching dir and max size by changing values here. 
Turning caching off will prevent FlipFlip from reading from or writing to the cache.

## API Keys
These settings control how remote sources are used. 

### Tumblr
By default, Tumblr API keys are provided. However, if you are experiencing 429 responses from Tumblr, you may replace 
these with your own API keys to improve performance. Instructions for getting your own API key are [here](tumblr_api.md). 

In order to import your Tumblr Following, you must first activate FlipFlip with your account. You should only ever 
have to do this once.

Tumblr has no Read-Only mode, so read AND write access are requested. FlipFlip does not store any user information or 
make any changes to your account.

* Click the `Tumblr` icon
* Click `OK` on the confirmation dialog
* You will be directed to Tumblr.com in your browser
* Click `Allow` to give FlipFlip read permission
* Go back to FlipFlip
* You should see a Success! message

?> Enable **Silence Tumblr Throttle Alert** to prevent FlipFlip from alerting you when Tumblr starts returning 429 responses.

### Hydrus
In order to use a Hydrus server for sources, you'll need to provide the server details. This includes protocol 
(`http` vs `https`), domain, port, and API Key.

?> You can only have **one Hydrus server** configured at a time.

FlipFlip does not store any user information or make changes to the server. Server information is stored locally
on your computer and is never shared with anyone or sent to any server (besides Hydrus, obviously).

* Click the `Hydrus` icon
* Enter the server's protocol, domain, port, and API Key.
* Click `Configure Hydrus`
* You should see a Success! message
  * If you see an error message, FlipFlip was not able to establish connection to the server.

### Piwigo
In order to use a Piwigo server for sources, you'll need to provide the server details. This includes protocol
(`http` vs `https`), host, username, and password

?> You can only have **one Piwigo server** configured at a time.

FlipFlip does not store any user information or make changes to the server. Server information is stored locally
on your computer and is never shared with anyone or sent to any server (besides Piwigo, obviously).

* Click the `Piwigo` icon
* Enter the server's protocol and hostname.
* Enter your username and password
* Click `Configure Piwigo`
* You should see a Success! message
  * If you see an error message, FlipFlip was not able to establish connection to the server or was unable to authenticate your user.

## Ableton Link
FlipFlip can join an [Ableton Link](https://www.ableton.com/link/) session on the local network and follow the tempo 
and beat of DJ software, Ableton Live and other Link apps. FlipFlip only follows the session tempo; it never sets it.

* `Ableton Link` - join the session. While on, every **BPM** timing (image changes, back/forth, strobe, fade in/out, 
  cross-fade, slide, panning, zoom/move, video parts, captions and the audio tick) uses the session tempo instead of 
  the audio track's BPM, and repeating changes land on the session's beat grid. See 
  [Where the tempo comes from](effects.md#where-the-tempo-comes-from).
  * Under the switch, a status line shows the number of peers, the session tempo and the current beat in the bar 
    (e.g. `1 peer · 124.0 BPM · beat 3/4`). It shows `Joining…` until Link has started.
* `Beats per bar` - Link's quantum. It must match the other apps in the session (4 in most software). Grid points are 
  laid out from the bar's downbeat, which Link lines up across all peers.
* `Lead` - fires beat-synced changes this many milliseconds early (0-1000), to make up for delay further down the 
  video chain, such as a capture card or video mixer. Measure that delay, then enter it here.
* `Set beat 1` - makes the moment you click beat 1 for FlipFlip's changes. Use it when the session's beat 1 isn't the 
  music's (for example, a session leader that only sends tempo). Click on the music's beat 1; in the player, press `1` 
  or use the toolbar button (shown while Link is on). Only FlipFlip's grid moves; the Link session and the other apps 
  don't. The card shows how far beat 1 was moved, `Reset` goes back to the session's own beat 1, and the setting is 
  cleared when Link is turned off or FlipFlip quits. If the session's tempo is slightly off the music's, beat 1 drifts 
  again over time: set it again when it does.

With Link off, BPM timing works exactly as before.

?> Link finds peers by multicast on the local network. All the devices in the session must be on the same network 
(subnet), or on networks that pass multicast between them. If the peer count stays at 0, check that first.

?> If the build was made without the Link addon, the switch is disabled and the card says Link is unavailable. 
Everything else works as normal.

?> Caption scripts keep their own decimal BPM multipliers (see [Caption Script Format](caption_script.md)). With Link 
on they use the session tempo, but they are not snapped to the beat grid.

## Fosfora audio analysis
FlipFlip can listen to [Fosfora](https://github.com/kevinraymond/fosfora)'s audio analysis (its OSC output) and use 
the beat Fosfora hears in the music, instead of a Link session's grid, and map Fosfora's values onto the picture 
([Audio mappings](effects.md#audio-mappings-fosfora)). FlipFlip only listens; it sends nothing to Fosfora. All of it is off 
by default.

In Fosfora, turn on OSC output and set its host to this computer and its port to the one below (OSC → output; it 
sends about 20-30 times a second).

* `Fosfora audio analysis` - listen for Fosfora on UDP. The line below says what is heard, e.g. 
  `21 ticks/s from 192.168.1.153 · Reliquary · 196.9 BPM · beat 2/4 · ±9 ms`: the sender, Fosfora's effect, the 
  tempo and beat, and how much the beat's timing jitters.
* `Listen on port` - the UDP port (default 9101).
* `Only from (IP)` - accept packets only from Fosfora's machine. Empty accepts any sender.
* `Time BPM changes by Fosfora's beat` - every **BPM** timing follows Fosfora's beat, ahead of Ableton Link. While 
  Fosfora isn't locked on a beat (or goes quiet), timing falls back to Link, then to the audio track's BPM.
* `Beats per bar` - the bar for FlipFlip's grid.
* `Lead` - fire beat-synced changes and pulses this many ms early, for delay on the way to the screen. FlipFlip's own 
  image change takes ~20-25 ms; if FlipFlip's output reaches Fosfora through a capture card, add that path's delay.
* `Fosfora's beat 1` - take beat 1 from Fosfora's downbeat detection. Fosfora guesses it from accents: often right on 
  4/4 dance music, arbitrary on an even click, and it can change its mind about the meter. FlipFlip only moves its bar 
  after Fosfora has agreed for several seconds. Off: beat 1 is wherever `Set beat 1` puts it.
* `Set beat 1` / `Reset` - as for Link: click (or press `1` in the player) on the music's beat 1.

?> Fosfora's beat comes from its own beat tracker, so it follows tempo changes in the music with no Link session at 
all. How steady it is depends on the music: on clear dance beats expect changes within a few tens of ms of Fosfora's 
beat; Fosfora's grid itself wanders by tens of ms as it corrects.

## Watermark
Enabling this will display a custom watermark during FlipFlip playback. In addition to the watermark text, you can also
select which corner it appears in, as well as font family, size, and color.

You can include the following special variables in your watermark text, and they will be automatically replaced
with the relevant information:

| Variable Code    | Replaced By                                         |
|:----------------:|:---------------------------------------------------:|
| `{scene_name}`   | Name of the current **Scene**                       |
| `{source_url}`   | URL of the current **Source**                       |
| `{source_name}`  | Name of the current **Source**                      |
| `{post_url}`     | URL of the currently displayed image's **Post**     |
| `{file_url}`     | URL of the currently displayed **File**             |
| `{file_name}`    | Name of the currently displayed **File**            |
| `{audio_url}`    | URL of the currently playing **Audio**              |
| `{audio_name}`   | Name of the currently playing **Audio**             |
| `{audio_title}`  | Title (metadata) of the currently playing **Audio** |
| `{audio_artist}` | Arist (metadata) of the currently playing **Audio** |
| `{audio_album}`  | Album (metadata) of the currently playing **Audio** |

?> A source/file/audio "Name" is the shortened name parsed from the full "URL". (e.g. `https://imgur.com/t/AnimalsBeingDerps/` becomes `AnimalsBeingDerps`)

## Backup
Backup your FlipFlip data or restore from a previous backup.

#### Auto Backup
Turn this on to automatically create a backup every time the number of configured days passes.

#### Auto Clean
Turn this on to automatically clean backups according to the configured settings. Will keep 1 backups from each of the
configured time-periods.

#### Backup Data
This creates a backup with all your current FlipFlip data (preferences, library, scenes, etc.)

#### Restore Backup
A dialog will appear with a list the your FlipFlip backups (by date/time). Select the backup you wish to 
restore and click `Restore`

#### Clean Backups
Backups might build up over time. Click `Clean Backups` to clean your backups. If you have Auto-Clean enabled, this will
use your configured rules. If Auto-Clean is off, you can choose how many of the most recent backups you'd like to keep.

## Theme
The FlipFlip UI allows you to customize the **Primary** and **Secondary** colors. You can also toggle Dark Mode on/off here

<img src="doc_images/flipflip_colors.png" alt="FlipFlip Colors" class="col-xs-10 col-xl-7">