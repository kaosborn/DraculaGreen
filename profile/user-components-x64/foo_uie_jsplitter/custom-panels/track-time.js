"use strict";
window.DefineScript ('track-time', { author:'kaosborn', options:{grab_focus:false} } );

// Display track time and duration as numerator over denominator.
// Separator is clickable as a play/pause button.
// Separator stays in same position with numerator right justified and denominator placed left.

const DT_CENTER    = 0x00000001;
const DT_VCENTER   = 0x00000004;
const DT_WORDBREAK = 0x00000010;
const DT_SINGLELINE= 0x00000020;
const DT_NOCLIP    = 0x00000100;
const DT_CALCRECT  = 0x00000400;
const DT_NOPREFIX  = 0x00000800;
const IDC_ARROW = 32512;
const IDC_HAND  = 32649;

const FONT_SIZE_MIN = 3;
const FONT_SIZE_MAX = 72;

class BasePanel {
  static #font5List = new Array(FONT_SIZE_MAX+1).fill(null);
  #fgColor1;
  #fgColor2;
  #bgColor;
  #font0;
  #font5Name;
  #font5;
  get fgColor1() { return this.#fgColor1; }
  get fgColor2() { return this.#fgColor2; }
  get bgColor() { return this.#bgColor; }
  get fb2kFont() { return this.#font0; }
  get tinyFont() { return this.#font5; }

  constructor (fontName) {
    this.font5Name = fontName;
    this.initColors();
    this.initFont();
  }

  initColors() {
    this.#fgColor1 = window.GetColourCUI(0);
    this.#fgColor2 = window.GetColourCUI(1);
    this.#bgColor = window.GetColourCUI(3);
  }

  initFont() {
    this.#font0 = window.GetFontCUI(0);
  }

  setTinyFontSize (fontSize) {
    if (BasePanel.#font5List[fontSize]===null)
      BasePanel.#font5List[fontSize] = GdiFont (this.#font5Name, fontSize);
    this.#font5 = BasePanel.#font5List[fontSize];
  }
}

class TimePanel extends BasePanel {
  #fontSizeRatioMax;
  #dividerWidth;
  #denominatorString;
  #playbackTime;
  #playbackStartTime;

  setNoTrack() {
    this.#denominatorString = null;
    this.#playbackStartTime = 0;
    this.#playbackTime = 0;
  }

  constructor (fontName, fontSizeRatioMax) {
    super (fontName);
    this.#fontSizeRatioMax = fontSizeRatioMax;
    this.setNoTrack();
  }

  static secondsToHHMMSS (t) {
    const s = t%60;
    const m = Math.floor(t/60)%60;
    return (t<3600? '' : Math.floor(t/3600) + (m<10? ':0':':')) + m + (s<10? ':0':':') + s;
  }

  get dividerWidth() { return this.#dividerWidth; }
  get denominatorString() { return this.#denominatorString; }
  get numeratorString() { return TimePanel.secondsToHHMMSS (Math.floor(this.#playbackTime-this.#playbackStartTime)); }
  get isTrack() { return this.#denominatorString!==null; }

  calcTinyFontSize (cbWidth, cbHeight, wWidth, wHeight) {
    let loSize = FONT_SIZE_MIN;
    let hiSize = Math.floor (Math.max (loSize+1, Math.max (FONT_SIZE_MAX+1, Math.max (this.fb2kFont.Size, this.fb2kFont.Size*this.#fontSizeRatioMax))));
    while (true) {
      this.setTinyFontSize (Math.floor ((hiSize+loSize) / 2));
      if (loSize>=this.tinyFont.Size)
        break;
      if (cbHeight('M',this.tinyFont)*0.85<=wHeight && cbWidth('0.00.00.M.0.00.00',this.tinyFont)<=wWidth)
        loSize = this.tinyFont.Size;
      else
        hiSize = this.tinyFont.Size;
    }
    this.#dividerWidth = cbWidth ('M.', timePanel.tinyFont);
  }

  set playbackTime (playTimeSeconds) {
    this.#playbackTime = playTimeSeconds;
    if (playTimeSeconds===null)
      this.#playbackStartTime = 0;
  }

  set playbackStartTime (startTime) {
    this.#playbackStartTime = startTime;
  }

  setFraction (playTimeSeconds, denominatorString) {
    this.#playbackTime = playTimeSeconds;
    this.#denominatorString = denominatorString!='?'? denominatorString : TimePanel.secondsToHHMMSS (Math.floor(playTimeSeconds));
  }
}

const timePanel = new TimePanel ('Tahoma', 6);

let hotPointer = false;
let dirtySize = true;
updatePlayStates();

function updatePlayStates() {
  if (! fb.IsPlaying)
    timePanel.playbackStartTime = 0;
  const h = fb.GetNowPlaying() ?? fb.GetFocusItem();
  if (h===null || plman.GetPlaylistFocusItemIndex(plman.ActivePlaylist)<0)
    timePanel.setNoTrack();
  else
    timePanel.setFraction (fb.PlaybackTime, fb.TitleFormat("%length%").EvalWithMetadb(h));
}

/////

function on_colours_changed() {
  timePanel.initColors();
  window.Repaint();
}

function on_font_changed() {
  timePanel.initFont();
  window.Repaint();
}

function on_item_focus_change() {
  updatePlayStates();
  window.Repaint();
}

function on_mouse_lbtn_up() {
  if (hotPointer)
    fb.PlayOrPause();
}

function on_mouse_move (x,y) {
  const newHot = x>(window.Width-timePanel.dividerWidth)/2 && x<(window.Width+timePanel.dividerWidth)/2;
  if (hotPointer!=newHot) {
    hotPointer = newHot;
    window.SetCursor (newHot? IDC_HAND : IDC_ARROW);
  }
}

function on_mouse_leave() {
  if (hotPointer)
    hotPointer = false;
}

function on_paint (gr) {
  if (window.Width==0 || window.Height==0)
    return;
  if (dirtySize) {
    dirtySize = false;
    if (window.MinHeight==0) {
      window.MinWidth = gr.CalcTextWidth ('00.00.M.00.00', timePanel.fb2kFont);
      window.MinHeight = gr.CalcTextHeight ('M', timePanel.fb2kFont)*0.85;
    }
    timePanel.calcTinyFontSize ((s,f)=> gr.CalcTextWidth(s,f), (s,f)=> gr.CalcTextHeight(s,f), window.Width, window.Height);
  }
  if (timePanel.isTrack) {
    const numeratorStringWidth = gr.CalcTextWidth (timePanel.numeratorString, timePanel.tinyFont);
    const dividerString = fb.IsPaused? '∥' : '/';
    gr.GdiDrawText (timePanel.numeratorString, timePanel.tinyFont, timePanel.fgColor2, (window.Width-timePanel.dividerWidth)/2-numeratorStringWidth, 0, 0, window.Height, DT_NOPREFIX|DT_CALCRECT|DT_NOCLIP|DT_VCENTER);
    gr.GdiDrawText (dividerString, timePanel.tinyFont, timePanel.fgColor2, 0, 0, window.Width, window.Height, DT_NOPREFIX|DT_CALCRECT|DT_VCENTER|DT_CENTER);
    gr.GdiDrawText (timePanel.denominatorString, timePanel.tinyFont, timePanel.fgColor2, (window.Width+timePanel.dividerWidth)/2, 0, 0, window.Height, DT_NOPREFIX|DT_CALCRECT|DT_NOCLIP|DT_VCENTER);
  }
}

function on_playback_dynamic_info_track() {
  const h = fb.GetNowPlaying();
  if (h!==null)
    // assert ! h.RawPath.startsWith('file:')
    if (fb.StopAfterCurrent)
      fb.Stop();
    else {
      timePanel.playbackStartTime = fb.PlaybackTime;
      window.Repaint();
    }
}

function on_playback_new_track() {
  timePanel.playbackStartTime = 0;
  updatePlayStates();
  window.Repaint();
}

function on_playback_pause() {
  window.Repaint();
}

function on_playback_seek() {
  updatePlayStates();
  window.Repaint();
}

function on_playback_stop() {
  updatePlayStates();
  window.Repaint();
}

function on_playback_time() {
  updatePlayStates();
  window.Repaint();
}

function on_playlist_switch() {
  updatePlayStates();
  window.Repaint();
}

function on_size(w,h) {
  dirtySize = true;
}
