"use strict";
window.DefineScript ('track-rg', { author:'kaosborn', options:{grab_focus:false} } );
window.EraseOnRepaint = true;

const DT_TOP       = 0x00000000;
const DT_LEFT      = 0x00000000;
const DT_CENTER    = 0x00000001;
const DT_RIGHT     = 0x00000002;
const DT_VCENTER   = 0x00000004;
const DT_BOTTOM    = 0x00000008;
const DT_WORDBREAK = 0x00000010;
const DT_CALCRECT  = 0x00000400;
const DT_NOPREFIX  = 0x00000800;

function getOrbitFlags (orbit) {
  return [
    DT_LEFT|DT_TOP,     DT_CENTER|DT_TOP,     DT_RIGHT|DT_TOP,
    DT_LEFT|DT_VCENTER, DT_CENTER|DT_VCENTER, DT_RIGHT|DT_VCENTER,
    DT_LEFT|DT_BOTTOM,  DT_CENTER|DT_BOTTOM,  DT_RIGHT|DT_BOTTOM] [orbit>=0? orbit%9 : orbit%9+9];
}

class TopPanel {
  #fgColor1;
  #fgColor2;
  #bgColor;
  #font0;
  #font5;
  #font5Name;

  get fgColor1() { return this.#fgColor1; }
  get fgColor2() { return this.#fgColor2; }
  get bgColor() { return this.#bgColor; }
  get uiFont() { return this.#font0; }
  get tinyFont() { return this.#font5 ?? (this.#font5 = GdiFont(this.#font5Name,this.#font0.Size)); }

  constructor (fontName) {
    this.#font5Name = fontName;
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
    this.#font5 = null;
  }
}

class GainPanel extends TopPanel {
  #gainScope;
  #gainOrbit;

  get gainInfoScope() { return this.#gainScope; }
  get gainInfoOrbit() { return this.#gainOrbit; }

  constructor (fontName, scope, orbit) {
    super (fontName);
    this.#gainScope = scope;
    this.#gainOrbit = orbit;
  }
}

class GainTrack {
  #albumGain;
  #albumPeak;
  #trackGain;
  #trackPeak;
  #gainLines;
  get albumGain() { return this.#albumGain; }
  get albumPeak() { return this.#albumPeak; }
  get trackGain() { return this.#trackGain; }
  get trackPeak() { return this.#trackPeak; }

  #init() {
    this.#initGain();
    this.#gainLines = null;
  }

  #initGain() {
    this.#albumGain = this.#albumPeak = this.#trackGain = this.#trackPeak = null;
  }

  parse (playingItemMeta, focusItemMeta) {
    this.#init();
    const h = playingItemMeta ?? focusItemMeta;
    if (h===null)
      return;

    this.#albumGain = fb.TitleFormat('%replaygain_album_gain%').EvalWithMetadb(h);
    this.#albumPeak = fb.TitleFormat('%replaygain_album_peak%').EvalWithMetadb(h);
    this.#trackGain = fb.TitleFormat('%replaygain_track_gain%').EvalWithMetadb(h);
    this.#trackPeak = fb.TitleFormat('%replaygain_track_peak%').EvalWithMetadb(h);
    if (this.#albumGain=='?' && this.#albumPeak=='?' && this.#trackGain=='?' && this.#trackPeak=='?')
      this.#initGain();
  }

  #buildGainLines() {
    if (gainPanel.gainInfoScope<0)
      return '';
    let lines = this.#trackGain===null? null : `Track gain ${this.#trackGain}`;
    if (this.#trackPeak!==null && gainPanel.gainInfoScope>=1)
      lines += `\nTrack peak ${this.#trackPeak}`;
    if (this.#albumGain!==null)
      lines += `\nAlbum gain ${this.#albumGain}`;
    if (this.#albumPeak!==null && gainPanel.gainInfoScope>=1)
      lines += `\nAlbum peak ${this.#albumPeak}`;
    return lines ?? '';
  }

  get gainLines() {
    return this.#gainLines ?? (this.#gainLines = this.#buildGainLines());
  }
}

const gainPanel = new GainPanel(
  window.GetProperty ('GAIN_INFO_FONT', 'Tahoma'),
  window.GetProperty ('GAIN_INFO_SCOPE', 1),
  window.GetProperty ('GAIN_INFO_ORBIT', 4));

const gainTrack = new GainTrack();
gainTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());

/////

function on_colours_changed() {
  gainPanel.initColors();
  window.Repaint();
}

function on_font_changed() {
  gainPanel.initFont();
  window.Repaint();
}

function on_item_focus_change(px,ix0,ix1) {
  gainTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  window.Repaint();
}

function on_metadb_changed(hz) {
  gainTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
}

function on_paint (gr) {
  if (window.Height==0)
    return;
  if (window.MinHeight==0) {
    window.MinWidth = gr.CalcTextWidth ('M', gainPanel.tinyFont)*15;
    window.MinHeight = gr.CalcTextHeight ('M', gainPanel.tinyFont)*4;
  }
  if (gainTrack.gainLines.length>0)
    gr.GdiDrawText (gainTrack.gainLines, gainPanel.tinyFont, gainPanel.fgColor2, 0, 0, window.Width, window.Height, getOrbitFlags(gainPanel.gainInfoOrbit)|DT_CALCRECT|DT_NOPREFIX);
}

function on_playback_edited(h) {
  console.log('::TRG::on_playback_edited::');
}

function on_playback_new_track(h) {
  gainTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  window.Repaint();
}

function on_playback_stop(r) {
  gainTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  window.Repaint();
}

function on_playlist_switch() {
  gainTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  window.Repaint();
}
