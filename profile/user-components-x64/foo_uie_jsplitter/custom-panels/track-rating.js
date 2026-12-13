"use strict";
window.DefineScript ('track-rating', { author:'kaosborn', options:{grab_focus:false} } );

// Display and edit rating of current track.
// Requires foo_playcount component.

const DT_CENTER   = 0x00000001;
const DT_VCENTER  = 0x00000004;
const DT_WORDBREAK= 0x00000010;
const DT_CALCRECT = 0x00000400;
const DT_NOPREFIX = 0x00000800;
const IDC_HAND = 32649;

class TopPanel {
  #fgColor1;
  #fgColor2;
  #bgColor;
  #hlColor;
  #font0;
  #font5;
  #font5Name;
  #maxFontSizeRatio;
  #width=0;
  #height=0;

  get fgColor1() { return this.#fgColor1; }
  get fgColor2() { return this.#fgColor2; }
  get hlColor() { return this.#hlColor; }
  get bgColor() { return this.#bgColor; }
  get uiFont() { return this.#font0; }
  get tinyFont() { return this.#font5 ?? (this.#font5 = GdiFont (this.#font5Name, this.#font0.Size)); }
  get width() { return this.#width; }

  get tinyFontName() { return this.#font5Name; }
  get maxFontSizeRatio() { return this.#maxFontSizeRatio; }
  get maxFontSize() { return Math.floor (this.#font0.Size * this.#maxFontSizeRatio); }

  constructor (fontName, maxFontSizeRatio) {
    this.initColors();
    this.#font5Name = fontName;
    this.#maxFontSizeRatio = maxFontSizeRatio;
    this.initFont();
  }

  resize (width, height) {
    this.#width = width;
    this.#height = height;
  }

  initColors() {
    this.#fgColor1 = window.GetColourCUI(0);
    this.#fgColor2 = window.GetColourCUI(1);
    this.#bgColor = window.GetColourCUI(3);
    this.#hlColor = 0xFFffaa11;
  }

  initFont() {
    this.#font0 = window.GetFontCUI(0);
    this.#font5 = null;
  }

  setTinyFontSize (fontSize) {
    this.#font5 = GdiFont (this.#font5, fontSize);
  }
}

class RatingsPanel extends TopPanel {
  #starWidth;
  #starHeight;
  static get emptyStar() { return '☆'; }
  static get solidStar() { return '★'; }
  static get maxRating() { return 5; }
  get starWidth() { return this.#starWidth; }
  get starHeight() { return this.#starHeight; }
  get cellWidth() { return this.width/(RatingsPanel.maxRating+1); }

  constructor (fontName, maxFontSizeRatio) {
    super (fontName, maxFontSizeRatio);
  }

  isWindowOverflow (w,h) { return this.starWidth*(RatingsPanel.maxRating+1)>w || this.starHeight>h; }
  isWindowUnderflow (w,h) { return this.starWidth*(RatingsPanel.maxRating+1)<w && this.starHeight<h; }

  setTinyFontSize (gr, fontSize) {
    super.setTinyFontSize (fontSize);
    this.setStarSizes (gr);    
  }

  setStarSizes (gr) {
    this.#starWidth = gr.CalcTextWidth (RatingsPanel.solidStar, this.tinyFont);
    this.#starHeight = gr.CalcTextHeight (RatingsPanel.solidStar, this.tinyFont);
  }
}

class BaseTrack {
  static isRawPathAFile (p) { return p.toLowerCase().startsWith('file:'); }
  #path;
  #rawPath;
  get path() { return this.#path; }
  get rawPath() { return this.#rawPath; }
  get noTrack() { return this.#rawPath===null; }
  get isFile() { return this.#rawPath!==null && BaseTrack.isRawPathAFile (this.#rawPath); }
  get isStream() { return this.#rawPath!==null && ! BaseTrack.isRawPathAFile (this.#rawPath); }

  parse (h) {
    this.#path = h===null? null : h.Path;
    this.#rawPath = h===null? null : h.RawPath;
  }
}

class RatingsTrack extends BaseTrack {
  #playCount;
  #rating;
  get playCount() { return this.#playCount; }
  get rating() { return this.#rating; }

  parse (playingItemMeta, focusItemMeta) {
    const h = playingItemMeta ?? focusItemMeta;
    super.parse (h);
    if (this.isFile) {
      this.#playCount = Number (fb.TitleFormat("%play_count%").EvalWithMetadb(h));
      this.#rating = Number (fb.TitleFormat("%rating%").EvalWithMetadb(h));
    }
    else {
      this.#playCount = null;
      this.#rating = null;
    }
  }
}

const ratingsPanel = new RatingsPanel ('Tahoma', 6);
const ratingsTrack = new RatingsTrack();
ratingsTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());

/////

let hotCursor = false;
let dirtySize = false;

function on_colours_changed() {
	ratingsPanel.initColors();
	window.Repaint();
}

function on_focus (isFocus) {
  if (isFocus)
    plman.SetActivePlaylistContext();	
}

function on_item_focus_change (px,ix0,ix1) {
  ratingsTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  window.Repaint();
}

function on_metadb_changed (hList, isFromHook) {
  if (isFromHook) {
    ratingsTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
    window.Repaint();
  }
}

function on_mouse_lbtn_up (x,y) {
  if (x<0 || y<0 || x>window.Width || y>window.Height)
    return;
  const h = fb.GetNowPlaying() ?? fb.GetFocusItem();
  if (h!==null) {
    const newRating = Math.min (Math.floor(x/ratingsPanel.cellWidth+0.5), RatingsPanel.maxRating);
    fb.RunContextCommandWithMetadb ("Playback Statistics/Rating/" + (newRating<1? '<not set>' : newRating), h);
  }
}

function on_mouse_move() {
  if (! hotCursor && ratingsTrack.isFile) {
    hotCursor = true;
    window.SetCursor (IDC_HAND);
    window.Repaint();
  }
}

function on_mouse_leave() {
  if (hotCursor) {
    hotCursor = false;
    window.Repaint();
  }
}

function on_paint (gr) {
  if (dirtySize) {
    dirtySize = false;
    ratingsPanel.setTinyFontSize (gr, ratingsPanel.uiFont.Size);
    if (window.MinHeight==0) {
      window.MinWidth = ratingsPanel.starWidth*(RatingsPanel.maxRating+1);
      window.MinHeight = ratingsPanel.starHeight;
    }
    if (ratingsPanel.isWindowUnderflow(window.Width,window.Height))
      while (ratingsPanel.tinyFont.Size<ratingsPanel.maxFontSize) {
        ratingsPanel.setTinyFontSize (gr, ratingsPanel.tinyFont.Size+1);
        if (! ratingsPanel.isWindowUnderflow(window.Width,window.Height)) {
          if (ratingsPanel.isWindowOverflow(window.Width,window.Height))
            ratingsPanel.setTinyFontSize (gr, ratingsPanel.tinyFont.Size-1);
          break;
        }
      }
  }

  if (ratingsTrack.noTrack)
    gr.GdiDrawText (`—`, ratingsPanel.tinyFont, ratingsPanel.fgColor1, 0,0, window.Width,window.Height, DT_VCENTER|DT_CENTER|DT_CALCRECT|DT_NOPREFIX);
  else if (ratingsTrack.isStream)
    gr.GdiDrawText (`\u{1F4FB}`, ratingsPanel.tinyFont, ratingsPanel.fgColor1, 0,0, window.Width,window.Height, DT_VCENTER|DT_CENTER|DT_CALCRECT|DT_NOPREFIX);
  else
    for (let j=1; j<=RatingsPanel.maxRating; j++)
      gr.GdiDrawText(
        ratingsTrack.rating>=j? RatingsPanel.solidStar : RatingsPanel.emptyStar,
        ratingsPanel.tinyFont,
        ratingsTrack.playCount>0? ratingsPanel.hlColor : ratingsPanel.fgColor1,
        j*ratingsPanel.cellWidth-ratingsPanel.starWidth/2, window.Height/2-ratingsPanel.starHeight/1.75,
        ratingsPanel.starWidth, ratingsPanel.starHeight,
        DT_NOPREFIX);
}

function on_playback_edited() {
  ratingsTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  window.Repaint();
}

function on_playback_new_track() {
  ratingsTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  window.Repaint();
}

function on_playback_stop() {
  ratingsTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  window.Repaint();
}

function on_playlist_switch() {
  ratingsTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  window.Repaint();
}

function on_size (w,h) {
  ratingsPanel.resize (w,h);
  dirtySize = w>0 && h>0;
}
