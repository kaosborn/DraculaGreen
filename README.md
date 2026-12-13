## DraculaGreen Overview

DraculaGreen is a set of foobar2000 JSplitter scripts that enable building an interface
to a media library or playlist to augment ones listening experience.
Internet radio is treated as first-class citizen in all scripts.

Each script is self-contained with no script dependencies.
All scripts are functional and used daily.
Some scripts are more functional than others, this is a work-in-progress.

## Configuring DraculaGreen scripts

Features are controlled by editing each panel's properties.
In general:
* Higher `SCOPE` panel property values increase features.
* `ORBIT` panel properties range from 0 to 8 row-wise where 0 denotes screen top left, 4 denotes middle, and 8 denotes screen bottom right.
* All time durations are specified in milliseconds.

DraculaGreen requirements
* foobar2000 2.x
* Columns UI component (foo_ui_columns)
* JSplitter component (foo_uie_jsplitter)

General roadmap
* build settings dialogs over existing panel properties
* encapsulate all scripts in a container of some sort

## DraculaGreen scripts 

### history.js
JSplitter script that displays recent history of played tracks.

Roadmap
* add smooth scrolling & scroll back
* add per-track tooltips for more track info

### main-bar.js
Provides application button bar.
* various states are indicated by button color
* provides dynamic tool tips based on track state
* buttons remain proportionally spaced to fit layout size
* minimum panel size set to size with all gaps removed

Requirements for full functionality
* Lyrics Show Panel v3 component (foo_uie_lyrics3) for balloon button
* layouts named *Layout 1* thru *Layout 5* exist for screen buttons
* equalizer setting 'EQ off' exists for equalizer button

Roadmap
* add hi-res display support
  * replace bitmaps with scalable images
* add/remove button sets based on panel width or configuration

### track-art.js
Displays album artwork.
* smooth image transitions
* snaps image resize factor to simple rations for clearer image
* if no folder-based art, embedded art is tried

Usage
* left click to cycle thru album artwork
* middle click for first image
* set `ZOOM_INFO_ORBIT` property to display zoom factor
* set `DEFAULT_IMAGE_BASENAME` property to no-art image name
  * shows when no files found in first image list only

Roadmap
* show station art for streams
* add orbital display of total image count

### track-info.js
Provides display of track artist, name, and other track information.
* supports streams and files
* separate orbits may be specified for primary info and secondary info

Usage
* left double click to toggle display of meta fields
* Edit panel orbit/scope properties to configure up to 3 text blocks
  * `META_` - for displaying track metadata
  * `SITE_` - for displaying stream source information
  * `TECH_` - for displaying stream data information

Layout configuration
* nest a panel under this JSplitter container to show this panel only when content is a stream

Requirements
* for optimal results, conform tags to DraculaGreen tagging standards below

### track-rating.js
Display and edit rating of current track.
* click on one of 5 stars for rating of 1-5
* click left margin to remove rating
* color changes after track played first time

Requirements
* Playback Statistics component (foo_playcount)

### track-rg.js
Display ReplayGain info using `SCOPE` and `ORBIT` panel properties.

### track-time.js
Display track time and duration as numerator over denominator.
* left click on divider to toggle between play and pause
* time and divider positions are fixed and properly aligned
* text size adjusts to fill panel
* minimum panel size is set to contain a play time of up to one hour
* for streams, displays track time over stream time

Roadmap
* add `ORBIT` panel property

### versions.js
This script simply displays the current versions of JavaScript and JSplitter.

## Some nice foobar2000 components to complement DraculaGreen

* foo_dsp_amp (Amplify)
* foo_dynamic_range (Dynamic Range Meter)
* foo_input_sacd (Super Audio CD Decoder)
* foo_np_simple (Now Playing Simple)
* foo_openlyrics (OpenLyrics)
* foo_run (Run services)
* foo_sqlite (SQLite Utilities)
* foo_vis_spectrum_analyzer (Spectrum analyzer)
* foo_ui_columns (Columns UI)
* foo_uie_jsplitter (JSplitter)
* foo_uie_lyrics3 (Lyric Show Panel)
* foo_uie_sql_tree (SQL Tree)
* foo_upnp (UPnP/DLNA Renderer, Server, Control Point)
* foo_wave_minibar_mod (Waveform Minibar (mod))

## DraculaGreen Standard for music file tagging

For DraculaGreen scripts to function at their optimum potential, these MP3/FLAC tagging requirements shall be met.
These standards align with other popular standards that play well with other players.
DraculaGreen Standard also adds the `EDITION` tag
that distinguishes variants of the same album release such as a deluxe version and a non-deluxe version.
Such non-title information is sometimes included with the ALBUM tag which is not the right way.
By removing variant information from the album title tag,
various album releases are easily grouped together.

DraculaGreen metatags with FLAC tag names given. See MP3 exceptions below.
Here are tags used by DraculaGreen scripts:
* `ALBUMARTIST` - album artist
  * tag required if all `ARTIST` values are not same for album
  * must be same for all tracks on album
  * must exist if all `ARTIST` values for an album are not identical
  * must contain an artist or "Various"
* `ALBUMARTISTSORT` (MP3) / `ALBUMARTISTSORTORDER` (FLAC) - identifies album artist grouping
  * must be same for all tracks on album
* `ARTIST` - track artist
  * required
  * if `ALBUMARTIST` not present, must be same for all album tracks
* `ALBUM` - title of album
  * required, must be same for all album tracks
  * must contain only actual album title that matches other variants
* `EDITION` - optional name of album variant, does not include release date
  * optional, must be same for all album tracks
  * if present and album is not original release, `RELEASE DATE` must also be present
  * for re-releases, should contain values such as Remaster, Reissue, Deluxe Edition, etc.
  * for descriptive purposes, may contain values such as Soundtrack, Bootleg, Live, etc.
* `PUBLISHER` (MP3) / `ORGANIZATION` (FLAC)
  * optional, must be same for all album tracks
* `YEAR` - variant release date of album
  * must be present and same for all album tracks
  * if album is not a variant, contains album original release date and `RELEASE DATE` must not be present
* `RELEASE DATE` - original release date of album
  * present only for non-original album release date
  * must be same for all album tracks
  * must be less than `YEAR` tag if exists
* `ORIGINAL RELEASE DATE` - original release date of track
  * optional
  * used in compilations, bonus tracks, etc.
  * must be less than or equal to `RELEASE DATE` if present otherwise `YEAR`
* `GENRE`
  * multiple `GENRE` tags may be present for each track
* `COMPILATION` - indicate that album consists primarily of previously released tracks
  * if present, must be same for all album tracks
  * if present, `ORIGINAL RELEASE DATE` should be present
* `SUBTITLE` - subsort of `ALBUM`, e.g. album titles in a compilation of albums
* `TRACK` - track number of track
  * must contain single positive integer with no leading zeros
  * must be distinct for all album tracks
* `TITLE` - title of track
* `COMMENT` - optional description of track

Addional tags not currently in use by display scripts
* `DISCNUMBER`, `DISCTOTAL`
  * contains single positive integer value only with no leading zeros
  * if either tag is present, both tags must be present
  * `DISCTOTAL` must be same for all album tracks
  * `DISCNUMBER` must be same for all tracks on disc
  * `DISCNUMBER` for a track must not be less than value of previous track by `TRACK`
  * `TRACK` must be greater than any `TRACK` for any album track with a lesser `DISCNUMBER`
* `BARCODE` - UPC digits
  * if exists, must be same for all album tracks
  * should use same spacing as printed text
* `CATALOGNUMBER` - publisher-specific album identifier
  * if exists, must be same for all album tracks
* `SERIES` - publisher-identified name of a catalog grouping
* `ARTISTSORT`

#### Notes
* all dates are in form YYYY[-MM[-DD]]
* the following tags define a distinct album (variant)
* the following tag combination defines distinct album variant
  * `ALBUMARTIST`/`ARTIST`, `ALBUM`, `YEAR`, `RELEASE DATE`, `EDITION`

#### MP3 tagging friction with FLAC, etc.

Friction exists between modern FLAC tagging versus decrepit MP3 tagging.
MP3 tags are stored by mapping names to frame IDs while FLAC stores tags directly by name using Vorbis comments.
Also, the names that MP3 tags assign to frame IDs are different than tag names used by FLAC.

FLAC/MP3 tagging differences:

| FLAC Tag Name           | MP3 Tag Name      |
| :------------           | :-----------      |
| `ALBUMARTISTSORTORDER`  | `ALBUMARTISTSORT` |
| `RELEASE DATE`          | `RELEASETIME`     |
| `ORIGINAL RELEASE DATE` | `ORIGYEAR`        |
| `ORIGINAL ARTIST`       | `ORIGARTIST`      |
| `ORGANIZATION`          | `PUBLISHER`       |

For MP3 frame mappings and more, see https://docs.mp3tag.de/mapping/

DraculaGreen tagging requires MP3 files to contain ID3v2.3 tags only.

### Handling compilations and various artists

The `COMPILATION` tag indicates that the album primarily contains previously released material
including albums with tracks by a single artist.
Typically, `ORIGINAL RELEASE DATE` tag values would be supplied for previously released tracks when `COMPILATION` is supplied.

`COMPILATION` does not indicate the album's tracks do not all contain the same `ARTIST` tag values.
Instead, supply either *Various* or *Various Artists* for all the album's `ALBUMARTIST` tag values.

If the `COMPILATION` tag exists for a track, then its value must be **1** for all album tracks.

MP3 files should write the `COMPILATION` tag with the `TCMP` frame.
Some tools will write `COMPILATION` tags with the `TXXX` frame.
Such files can be repaired by rewriting the tags using a tool such as Mp3tag.

### Examples
*

## Random fb2k links
* Library Tree
  * docs - https://regorxxx.github.io/foobar2000-SMP.github.io/scripts/library-tree-smp/
* foo_wavebar
  * forum - https://hydrogenaudio.org/index.php/topic,129820.9999.html
* foo_webview2
  * forum - https://hydrogenaudio.org/index.php/topic,129067.9999.html
* foo_out_upnp
  * docs - https://wiki.hydrogenaudio.org/index.php?title=Foobar2000:Components/UPnP_MediaRenderer_Output_(foo_out_upnp)
* foo_uie_webview HALTED
  * repo - https://github.com/stuerp/foo_uie_webview
  * forum - https://hydrogenaudio.org/index.php/topic,126042.9999.html
* foo_vis_spectrum_analyzer (Spectrum Analyzer)
  * repo - https://github.com/stuerp/foo_vis_spectrum_analyzer
  * fb2k - https://www.foobar2000.org/components/view/foo_vis_spectrum_analyzer
  * forum - https://hydrogenaudio.org/index.php/topic,125031.msg1085428.html
* foo_uie_jsplitter (JSplitter)
  * repo - https://github.com/dima-lur/jsplitter
  * review - https://audio-file.org/tag/jsplitter/
  * en forum - https://hydrogenaudio.org/index.php/topic,126743.0.html
  * ru forum - https://foobar2000.ru/forum/viewtopic.php?t=6378
