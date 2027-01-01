# Effects
The **EFFECTS** tab controls the various image effects: **Zoom/Move**, **Cross Fade**, **Strobe**, **Fade In/Out**, 
and **Panning**.

<img src="doc_images/scene_detail_effects.png" alt="Scene Detail Effects" class="col-xs-10 col-xl-7">

FlipFlip effects all share the same types of timings (in ms):
* **Constant**: Occurs at a set interval
* **Random**: Occurs at a random interval between min & max (ms)
* **Wave**: Occurs at sin wave between min & max (ms).
  * You can modify the rate of change as well. _95-100 is generally recommended_ 
* **BPM** (shown as **Audio BPM**): Occurs at the rate of the BPM of the first audio file, or at the session tempo 
  when [Ableton Link](config.md#ableton-link) is on
  * You can change the BPM multiplier to increase/decrease this rate. See [BPM Multiplier](#bpm-multiplier).
* **With Scene**: Occurs when the image changes

### BPM Multiplier
The BPM multiplier goes in musical steps that double or halve: **1/64x, 1/32x, 1/16x, 1/8x, 1/4x, 1/2x, 1x, 2x, 4x, 8x, 
16x**. At **1x** an effect fires once per beat; at **1/4x** once per bar in 4/4; at **1/64x** once every 16 bars; at 
**16x** sixteen times per beat. Because every step is a power of two, each interval divides (or spans whole) 4/4 bars.

?> Scenes and settings saved by older versions used a multiplier from 0.1x to 10x. They are converted to the nearest 
step the first time this version loads them, and a backup of your data is made before the conversion.

### Where the tempo comes from
* **Ableton Link on** (and connected): the session tempo is used, and repeating changes (the next image, back/forth, 
  strobe and fade in/out pulses) land on the session's beat grid, counted from the bar's downbeat, so they line up 
  with the other Link apps. The audio track's BPM is ignored, so BPM timing works in scenes without audio.
* **Link off**: the BPM of the first audio file in the first playlist, as before. With no audio, BPM timing runs at 
  a default rate instead (image changes use 60 BPM; most effects use 1s).
* **Fosfora's beat** ([Settings → Fosfora audio analysis](config.md#fosfora-audio-analysis), "Time BPM changes by 
  Fosfora's beat"): the beat Fosfora hears in the music, ahead of Link, with the same grid behaviour.

?> Advanced users may want to control the **_easing_** of these effects. To enable easing controls, 
visit [Settings](config.md#player-settings) and enable "Show Adv Easing Controls". A list of easings will appear 
below each effect configuration. Refer to [these graphs](https://github.com/d3/d3-ease#api-reference) for detailed 
information about what each easing type does.

## Zoom/Move
This section controls image movement. This effect restarts when the displayed image changes.
* Choose zoom on/off. Control start/end scale and randomization.
* Choose move horizontally left/right/either (or none). Control distance (%) and randomization.
* Choose move vertically up/down/either (or none). Control distance (%) and randomization.
* Control zoom/move timing options.

<div style="display:flex">
    <div>
        <div><img src="doc_images/zoom_ex.gif" alt="Zoom Example" class="col-xs-12"></div>
        <div>Using the default Linear easing</div>
    </div>
    <div>
        <div><img src="doc_images/zoom_ex2.gif" alt="Zoom Example" class="col-xs-12"></div>
        <div>Using the <b>Back Out</b> easing</div>
    </div>
</div>

## Cross-fade
This section controls fade effects.  This effect restarts when the displayed image changes.
* Choose whether to cross-fade images/video.
* Choose whether to cross-fade audio when cross-fading video.
* Control cross-fade timing options.

<div style="display:flex">
    <div>
        <div><img src="doc_images/fade_ex.gif" alt="Fade Example" class="col-xs-12"></div>
        <div>Using the default Linear easing</div>
    </div>
    <div>
        <div><img src="doc_images/fade_ex2.gif" alt="Fade Example" class="col-xs-12"></div>
        <div>Using the <b>Exp In</b> easing</div>
    </div>
</div>

## Slide
This section controls the slide effect.  This effect restarts when the displayed image changes.
* Choose slide on/off. Control slide time (ms).
* Control slide direction and distance


<div style="display:flex">
    <div>
        <div><img src="doc_images/slide_ex.gif" alt="Strobe Example" class="col-xs-12" style="max-height: 385px"></div>
        <div>Using the default Linear easing</div>
    </div>
    <div>
        <div><img src="doc_images/slide_ex2.gif" alt="Strobe Example" class="col-xs-12" style="max-height: 385px"></div>
        <div>Using the <b>Back In/Out</b> easing</div>
    </div>
</div>

## Strobe
This section controls the strobe effect.  This effect restarts when the displayed image changes.
* Choose strobe on/off. Control strobe time (ms).
* Choose delay on/off. Control delay time (ms).
* Control color(s). Choose single color, set of colors, or random colors.
* Control strobe layer. If at "Behind All", control opacity.


<div style="display:flex">
    <div>
        <div><img src="doc_images/strobe_ex.gif" alt="Strobe Example" class="col-xs-12"></div>
        <div>Using the default Linear easing</div>
    </div>
    <div>
        <div><img src="doc_images/strobe_ex2.gif" alt="Strobe Example" class="col-xs-12"></div>
        <div>Using the <b>Exp In</b> easing</div>
    </div>
</div>

## Fade In/Out
This section controls the fade in/out effect. This effect is continuous and will continue even if the displayed image 
changes.
* Choose fade in/out on/off. Control fade in/out time (ms).
  * This time represents a full fade in/out (half fade in, half fade out)

<div style="display:flex">
    <div>
        <div><img src="doc_images/fadeio_ex.gif" alt="Fade In/Out Example" class="col-xs-12"></div>
        <div>Using the default Linear easing for both start and end</div>
    </div>
    <div>
        <div><img src="doc_images/fadeio_ex2.gif" alt="Fade In/Out Example" class="col-xs-12"></div>
        <div>Using the <b>Poly In</b> easing for both start and end</div>
    </div>
</div>

## Panning
This section controls the panning effect. This effect is continuous and will continue even if the displayed image 
changes.
* Choose panning on/off.
* Choose panning horizontally from Left then Right/Right then Left/Random (or None). Control distance (%) and randomization.
  * Choose "Use Img Width" to only pan as far as the image reaches horizontally off-screen.
* Choose panning vertically from Up then Down/Down then Up/Random (or None). Control distance (%) and randomization.
  * Choose "Use Img Height" to only pan as far as the image reaches vertically off-screen.
* Control panning timing options.

<div style="display:flex">
    <div>
        <div><img src="doc_images/panning_ex.gif" alt="Panning Example" class="col-xs-12"></div>
        <div>Using the default Linear easing for both start and end</div>
    </div>
    <div>
        <div><img src="doc_images/panning_ex2.gif" alt="Panning Example" class="col-xs-12"></div>
        <div>Using the <b>Linear</b> easing for start and the <b>Bounce Out</b> easing for end</div>
    </div>
</div>

## Audio mappings (Fosfora)
With [Fosfora audio analysis](config.md#fosfora-audio-analysis) on, a scene can map Fosfora's values onto the 
whole picture (images, videos and overlays). Each mapping follows one value and changes one thing:
* **Follow**: a beat pulse, bar pulse (beat 1) or drop pulse (timed from the beat clock, so they use the lead), a beat 
  or bar ramp (0→1), or one of Fosfora's values: level, kick, onset, the seven bands, spectral flux, brightness, 
  loudness, build-up, percussive/harmonic energy, stereo width, pan.
* **Change**: zoom, rotate, shift left/right or up/down, brightness, contrast, saturation, hue shift, blur, invert or 
  opacity.
* **At 0 / At 1**: the amount when the value is at 0 and at its peak. With no Fosfora signal every mapping eases back 
  to its "At 0" amount.
* **Rise / Fall**: smoothing in ms as the value rises and falls (0 follows it at once).
* **Curve**: 1 is straight; below 1 boosts small values, above 1 leaves only the peaks.

Several mappings can change the same thing: zooms, brightness, contrast, saturation and opacity multiply, shifts, 
rotation and hue add, blur and invert take the largest.
