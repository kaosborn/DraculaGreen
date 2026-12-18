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

const FONT_SIZE_MIN = 3;
const FONT_SIZE_MAX = 72;

class BasePanel {
  static #font5List = new Array(FONT_SIZE_MAX+1).fill(null);
  #fgColor1;
  #fgColor2;
  #bgColor;
  #hlColor;
  #font0;
  #font5;
  #font5Name;
  #fontSizeRatioMax;
  #width;
  #height;

  get fgColor1() { return this.#fgColor1; }
  get fgColor2() { return this.#fgColor2; }
  get hlColor() { return this.#hlColor; }
  get bgColor() { return this.#bgColor; }
  get fb2kFont() { return this.#font0; }
  get tinyFont() { return this.#font5; }
  get width() { return this.#width; }
  get tinyFontName() { return this.#font5Name; }
  get fontSizeRatioMax() { return this.#fontSizeRatioMax; }

  constructor (fontName, fontSizeRatioMax) {
    this.initColors();
    this.#font5Name = fontName;
    this.#fontSizeRatioMax = fontSizeRatioMax;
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
  }

  setTinyFontSize (fontSize) {
    if (BasePanel.#font5List[fontSize]===null)
      BasePanel.#font5List[fontSize] = GdiFont (this.#font5Name, fontSize);
    this.#font5 = BasePanel.#font5List[fontSize];
  }
}

class RatingsPanel extends BasePanel {
  static get emptyStar() { return '☆'; }
  static get solidStar() { return '★'; }
  static get maxRating() { return 5; }
  #starWidth;
  #starHeight;
  get starWidth() { return this.#starWidth; }
  get starHeight() { return this.#starHeight; }
  get cellWidth() { return this.width/(RatingsPanel.maxRating+1); }

  constructor (fontName, fontSizeRatioMax) {
    super (fontName, fontSizeRatioMax);
  }

  calcTinyFontSize (cbWidth, cbHeight, wWidth, wHeight) {
    let loSize = FONT_SIZE_MIN;
    let hiSize = Math.floor (Math.max (loSize+1, Math.max (FONT_SIZE_MAX+1, Math.max (this.fb2kFont.Size, this.fb2kFont.Size*this.fontSizeRatioMax))));
    while (true) {
      super.setTinyFontSize (Math.floor ((hiSize+loSize) / 2));
      this.#starWidth = cbWidth (RatingsPanel.solidStar, this.tinyFont);
      this.#starHeight = cbHeight (RatingsPanel.solidStar, this.tinyFont);
      if (loSize>=this.tinyFont.Size)
        break;
      if (this.starWidth*(RatingsPanel.maxRating+1)<=wWidth && this.starHeight<=wHeight)
        loSize = this.tinyFont.Size;
      else
        hiSize = this.tinyFont.Size;
    }
  }
}

class BaseTrack {
  static isRawPathAFile (p) { return p.toLowerCase().startsWith('file:'); }
  #path;
  #rawPath;
  get path() { return this.#path; }
  get rawPath() { return this.#rawPath; }
  get noTrack() { return this.#rawPath===null; }
  get isFile() { return this.#rawPath!==null && BaseTrack.isRawPathAFile(this.#rawPath); }
  get isStream() { return this.#rawPath!==null && ! BaseTrack.isRawPathAFile(this.#rawPath); }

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
  if (x<0 || y<0 || x>=window.Width || y>=window.Height)
    return;
  const h = fb.GetNowPlaying() ?? fb.GetFocusItem();
  if (h!==null) {
    const n = Math.min (Math.floor(x/ratingsPanel.cellWidth+0.5), RatingsPanel.maxRating);
    fb.RunContextCommandWithMetadb ("Playback Statistics/Rating/" + (n<1? '<not set>' : n), h);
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
    if (window.MinHeight==0) {
      window.MinWidth = gr.CalcTextWidth (RatingsPanel.solidStar,ratingsPanel.fb2kFont) * (RatingsPanel.maxRating+1);
      window.MinHeight = gr.CalcTextHeight (RatingsPanel.solidStar,ratingsPanel.fb2kFont);
    }
    ratingsPanel.calcTinyFontSize ((s,f)=> gr.CalcTextWidth(s,f), (s,f)=> gr.CalcTextHeight(s,f), window.Width, window.Height);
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
