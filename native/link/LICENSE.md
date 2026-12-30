# flipflip-link-native license

This folder links against [Ableton Link](https://github.com/Ableton/link)
(vendored as a git submodule in `vendor/link`), which Ableton publishes under
the GNU General Public License, version 2 or later.

The binding in `src/` is therefore also licensed **GPL-2.0-or-later**. See
`vendor/link/LICENSE.md` and `vendor/link/GNU-GPL-v2.0.md` for the full terms.

The rest of FlipFlip stays MIT-licensed. MIT code may be combined with GPL code,
but any build of FlipFlip that includes this addon is distributed under the GPL
as a whole. A proprietary build would need a separate license from Ableton
(link-devs@ableton.com).
