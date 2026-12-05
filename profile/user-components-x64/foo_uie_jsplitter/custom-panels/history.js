"use strict";
window.DefineScript ('history', { author:'kaosborn', options:{grab_focus:false} } );

const DT_CENTER   = 0x00000001;
const DT_NOPREFIX = 0x00000800;

class TopPanel {
  #fgColor1;
  #fgColor2;
  #bgColor;
  #font0;
  #font3;
  #font3Name;

  get fgColor1() { return this.#fgColor1; }
  get fgColor2() { return this.#fgColor2; }
  get bgColor() { return this.#bgColor; }
  get uiFont() { return this.#font0; }
  get bodyFont() { return this.#font3; }

  constructor (fontName) {
    this.#font3Name = fontName;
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
    this.#font3 = gdi.Font (this.#font3Name, this.#font0.Size*2);
  }
}

class HistoryPanel extends TopPanel {
  #songList;
  #maxCount;
  #fileName;
  get songCount() { return this.#songList.length; }
  get songLimit() { return this.#maxCount; }
  getRow(ix) { return this.#songList.at(ix); }

  constructor (fontName, songLimit) {
    super (fontName);
    this.#songList = [];
    this.#maxCount = Math.min (50000, Math.max (2, songLimit));
  }

  loadHistory (historyFileName) {
    this.#fileName = historyFileName;
    const historyItems = utils.ReadTextFile (historyFileName, 65001).split (/\n/);
    for (let lx=historyItems.length-3; lx>=0; lx-=2)
      historyPanel.addRow (historyItems[lx], historyItems[lx+1]);
  }

  saveHistory () {
    let s = '';
    for (let ix=0; ix<Math.min(this.songLimit,historyPanel.songCount); ix++) {
      const r = historyPanel.getRow(ix);
      s += r.artist + "\n" + r.title + "\n";
    }
    utils.WriteTextFile (this.#fileName, s, true);
  }

  addRow (artist, title) {
    if (this.songCount>=this.#maxCount)
      this.#songList.pop();
    this.#songList.unshift({ artist:artist, title:title });
  }
}

class PlayingTrack {
  #rawPath;
  static isRawPathAFile (p) { return p!==null && p.toLowerCase().startsWith('file:'); }
  get isTrack() { return this.#rawPath!==null; }
  get isFile() { return PlayingTrack.isRawPathAFile (this.#rawPath); }

  constructor() {
    this.RawPath = null;
  }

  init() {
    this.#rawPath = null;
  }

  parse (np) {
    this.init();
    if (np===null)
      return;
    this.#rawPath = np.RawPath;
  }
}

class HistoryTrack extends PlayingTrack {
  #artist;
  #title;
  get artist() { return this.#artist; }
  get title() { return this.#title; }

  init() {
    super.init();
    this.#artist = null;
    this.#title = null;
  }

  constructor() {
    super();
    this.init();
  }

  parse (h) {
    super.parse (h);
    this.#artist = fb.TitleFormat('%artist%').Eval(h);
    this.#title = fb.TitleFormat('%title%').Eval(h);
    return this;
  }
}

const historyPanel = new HistoryPanel(
  window.GetProperty ('HISTORY_FONT', 'Segoe UI'),
  window.GetProperty ('HISTORY_LIMIT', 500)
);

const historyTrack = new HistoryTrack();
historyPanel.loadHistory ('.playHistory.txt');

/////

function on_colours_changed() {
  historyPanel.initColors();
  window.Repaint();
}

function on_font_changed() {
  historyPanel.initFont();
  window.Repaint();
}

function on_paint (gr) {
  if (window.MinHeight==0) {
    window.MinWidth = gr.CalcTextWidth('M',historyPanel.bodyFont)*5;
    window.MinHeight = gr.CalcTextHeight('M',historyPanel.bodyFont)*2;
  }
  const rc = Math.min (Math.floor (window.Height/historyPanel.bodyFont.Height)-1, historyPanel.songCount);
  for (let ix=0; ix<rc; ix++) {
    const r = historyPanel.getRow(ix);
    gr.GdiDrawText(
      `${r.artist} \u2014 ${r.title}`,
      historyPanel.bodyFont,
      historyPanel.fgColor1,
      0, ix*historyPanel.bodyFont.Height + historyPanel.bodyFont.Height/2,
      window.Width, window.Height,
      DT_CENTER|DT_NOPREFIX);
  }
}

function on_playback_new_track (h) {
  if (historyTrack.parse(fb.GetNowPlaying()).isFile) {
    historyPanel.addRow (historyTrack.artist, historyTrack.title);
    window.Repaint();
  }
}

function on_playback_dynamic_info_track() {
  if (historyTrack.parse(fb.GetNowPlaying()).isTrack) {
    historyPanel.addRow (historyTrack.artist, historyTrack.title);
    window.Repaint();
  }
}

function on_script_unload() {
  historyPanel.saveHistory();
}
