"use strict";
window.DefineScript ('track-info', { author:'kaosborn', options:{grab_focus:false} } );

const DT_TOP       = 0x00000000;
const DT_LEFT      = 0x00000000;
const DT_CENTER    = 0x00000001;
const DT_RIGHT     = 0x00000002;
const DT_VCENTER   = 0x00000004;
const DT_BOTTOM    = 0x00000008;
const DT_WORDBREAK = 0x00000010;
const DT_CALCRECT  = 0x00000400;
const DT_NOPREFIX  = 0x00000800;

const FONT_SIZE_MIN = 3;
const FONT_SIZE_MAX = 72;

String.prototype.qmToNull = function() { return this=='?' ? null : this; };
String.prototype.qmOrEmptyToNull = function() { return this.length==0 || this=='?' ? null : this; };
String.prototype.emptyToNull = function() { return this.length==0 ? null : this; };

function appendLine (s,v) { return s===null? v : v===null? s : `${s}\n${v}`; }
 
function getOrbitFlags(orbit) {
  return [
    DT_LEFT|DT_TOP,     DT_CENTER|DT_TOP,     DT_RIGHT|DT_TOP,
    DT_LEFT|DT_VCENTER, DT_CENTER|DT_VCENTER, DT_RIGHT|DT_VCENTER,
    DT_LEFT|DT_BOTTOM,  DT_CENTER|DT_BOTTOM,  DT_RIGHT|DT_BOTTOM] [orbit>=0? orbit%9 : orbit%9+9];
}

class BasePanel {
  #bgColor;
  #fgColor1;
  #fgColor2;
  #font0;
  #font1;
  #font1List;
  #font1SizeMaxFactor;
  #font3;
  #font3List;
  #font3SizeMaxFactor;
  #font5;

  get bgColor() { return this.#bgColor; }
  get fgColor1() { return this.#fgColor1; }
  get fgColor2() { return this.#fgColor2; }
  get fb2kFont() { return this.#font0; }
  get marqueeFont() { return this.#font1; }
  get bodyFont() { return this.#font3; }
  get tinyFont() { return this.#font5; }
  get font1Name() { return 'Segoe'; }
  get font1SizeMax() { return Math.min (FONT_SIZE_MAX, Math.floor(this.#font0.Size*this.#font1SizeMaxFactor)); }
  get font3Name() { return 'Segoe UI'; }
  get font3SizeMax() { return Math.min (FONT_SIZE_MAX, Math.floor(this.#font0.Size*this.#font3SizeMaxFactor)); }
  get font5Name() { return 'Tahoma'; }
  get hideSubpanelsOnStream() { return true; }
 
  constructor (metaFontSizeMaxFactor, siteFontSizeMaxFactor) {
    this.#font1List = new Array(FONT_SIZE_MAX+1).fill(null);
    this.#font1SizeMaxFactor = metaFontSizeMaxFactor;
    this.#font3List = new Array(FONT_SIZE_MAX+1).fill(null);
    this.#font3SizeMaxFactor = siteFontSizeMaxFactor;
    this.initFont();
    this.initColors();
  }

  initColors() {
    this.#bgColor = window.GetColourCUI(3);
    this.#fgColor1 = window.GetColourCUI(0);
    this.#fgColor2 = window.GetColourCUI(1);
  }

  initFont() {
    this.#font0 = window.GetFontCUI(0);
    this.#font5 = GdiFont (this.font5Name, this.#font0.Size);
  }

  setFont1Size (size) {
    if (this.#font1List[size]===null)
      this.#font1List[size] = GdiFont (this.font1Name, size);
    this.#font1 = this.#font1List[size];
  }

  setFont3Size (size) {
    if (this.#font3List[size]===null)
      this.#font3List[size] = GdiFont (this.font3Name, size);
    this.#font3 = this.#font3List[size];
  }

  setSubpanelVisibility (w, subpanelName, isHidden) {
    if (infoTrack!==null && this.hideSubpanelsOnStream)
      for (let px=0; px<w.GetPanelCount(); px++) {
        const p = w.GetPanelByIndex(px);
        if (p.Name==subpanelName)
          p.Hidden = isHidden;
      }
  }
}

class InfoPanel extends BasePanel {
  #metaScope;             // <0:disable; 0:trackTitle, 1:trackArtist, 2:albumTitleAlbumDate, 3:genreComment
  #metaOrbit;
  #techScope;             // <0:disable; 0:codec, 1:rate, 2:tool, 3:tag, 4:server, 5:paths, 6:station
  #techOrbit;
  #siteScope;             // <0:disable; 0:station, 2:codecRate, 3:tool, 4:server, 5:path
  #siteOrbit;
  #minLineCount;
  get metaScope() { return this.#metaScope; }
  get metaOrbit() { return this.#metaOrbit; }
  get techScope() { return this.#techScope; }
  get techOrbit() { return this.#techOrbit; }
  get siteScope() { return this.#siteScope; }
  get siteOrbit() { return this.#siteOrbit; }
  get minLineCount() { return this.#minLineCount; }

  constructor (metaScope, metaOrbit, metaFontSizeMaxFactor, techScope, techOrbit, siteScope, siteOrbit, siteFontSizeMaxFactor, minLineCount) {
    super (metaFontSizeMaxFactor, siteFontSizeMaxFactor);
    this.#metaScope = metaScope;
    this.#metaOrbit = metaOrbit%9;
    this.#techScope = techScope;
    this.#techOrbit = techOrbit%9;
    this.#siteScope = siteScope;
    this.#siteOrbit = siteOrbit%9;
    this.#minLineCount = minLineCount;
  }

  setMarqueeFontSizeByLineCount (cbHeight, lineCount, panelHeight) {
    if (lineCount<1)
      lineCount = 1;
    let loSize = FONT_SIZE_MIN;
    let hiSize = Math.max(loSize,this.font1SizeMax)+1;
    while (true) {
      this.setFont1Size (Math.floor((hiSize+loSize)/2));
      if (loSize>=this.marqueeFont.Size)
        break;
      if (cbHeight('M',this.marqueeFont)*(Math.max(0,lineCount))<=panelHeight)
        loSize = this.marqueeFont.Size;
      else
        hiSize = this.marqueeFont.Size;
    }
  }

  setBodyFontSizeByLineWidth (cbWidth, cbHeight, text, panelWidth, panelHeight) {
    let loSize = FONT_SIZE_MIN;
    let hiSize = Math.max(loSize,this.font3SizeMax)+1;
    while (true) {
      this.setFont3Size (Math.floor((hiSize+loSize)/2));
      if (loSize>=this.bodyFont.Size)
        break;
      if (cbWidth(text,this.bodyFont)<=panelWidth && cbHeight('M',this.bodyFont)<=panelHeight)
        loSize = this.bodyFont.Size;
      else
        hiSize = this.bodyFont.Size;
    }
  }

  invertTechOrbit (w) {
    this.#techOrbit = -this.#techOrbit-1;
    w.SetProperty ('TECH_INFO_ORBIT', this.#techOrbit);
  }

  invertTechScope (w) {
    this.#techScope = -this.#techScope-1;
    w.SetProperty ('TECH_INFO_SCOPE', this.#techScope);
  }
}

class BaseTrack {
  static isRawPathAFile (p) { return p.toLowerCase().startsWith('file:'); }

  #path;
  #rawPath;
  #codec;
  #codecProfile;
  #reportedBitRate;
  #actualBitRate;
  #tool;
  #sampleRate;
  #stereoMode;
  #rateLine;
  #codecLine;
  #infoLines;
  #siteLines;

  get rawPath() { return this.#rawPath; }
  get noTrack() { return this.#rawPath===null; }
  get isFile() { return this.#rawPath!==null && BaseTrack.isRawPathAFile (this.#rawPath); }
  get isStream() { return this.#rawPath!==null && ! BaseTrack.isRawPathAFile (this.#rawPath); }
  get codec() { return this.#codec; }
  get codecProfile() { return this.#codecProfile; }
  get actualBitRate() { return this.#actualBitRate; }
  set actualBitRate(r) { this.#actualBitRate = r; this.#codecLine = null; this.#infoLines = null; }
  get reportedBitRate() { return this.#reportedBitRate; }
  get tool() { return this.#tool; }
  get sampleRate() { return this.#sampleRate; }
  get stereoMode() { return this.#stereoMode; }
  get station() { throw "Invocation of abstract 'station'"; }
  get siteUrl() { throw "Invocation of abstract 'siteUrl'"; }
  get server() { throw "Invocation of abstract 'server'"; }
  get codecLine() { return this.codecLine; }

  init() {
    this.#path = null;
    this.#rawPath = null;
    this.#codec = null;
    this.#codecProfile = null;
    this.#reportedBitRate = null;
    this.#actualBitRate = null;
    this.#tool = null;
    this.#sampleRate = null;
    this.#stereoMode = null;
    this.#rateLine = null;
    this.#codecLine = null;
    this.#infoLines = null;
    this.#siteLines = null;
  }

  get bitRate() { return this.actualBitRate ?? this.reportedBitRate; }
  get cookedCodec() { return this.codec===null? null : this.codec!='AAC'? this.codec : this.codecProfile=='HE'? 'HE-AAC' : `AAC-${this.codecProfile}`; }
  buildCodecLine() { return this.bitRate===null? this.cookedCodec : this.cookedCodec===null? `${this.bitRate} kbps` : `${this.cookedCodec} ${this.bitRate} kbps`; }

  parse (h) {
    this.#path = h.path;
    this.#rawPath = h.RawPath;
    this.#codec = fb.TitleFormat('%codec%').EvalWithMetadb(h);
    this.#codecProfile = fb.TitleFormat('%codec_profile%').EvalWithMetadb(h).qmToNull();
    this.#actualBitRate = fb.TitleFormat('%bitrate%').Eval().emptyToNull();
    this.#reportedBitRate = fb.TitleFormat('%bitrate%').EvalWithMetadb(h).emptyToNull();
    this.#tool = fb.TitleFormat('%__tool%').EvalWithMetadb(h).qmOrEmptyToNull();
    this.#sampleRate = fb.TitleFormat('%samplerate%').EvalWithMetadb(h);
    this.#stereoMode = fb.TitleFormat('%__mp3_stereo_mode%').EvalWithMetadb(h);
    if (this.#stereoMode=='?' && this.codec!='MP3')
      this.#stereoMode = null;
  }

  get codecLine() {
    if (this.#codecLine===null)
      this.#codecLine = this.buildCodecLine();
    return this.#codecLine;
  }

  get rateLine() {
    if (this.#rateLine===null)
      if (this.sampleRate!==null)
        if (this.stereoMode!==null)
          this.#rateLine = `${this.sampleRate} Hz ${this.stereoMode}`
        else
          this.#rateLine = `${this.sampleRate} Hz`
      else
        this.#rateLine = this.stereoMode===null? null : `(?) Hz ${this.stereoMode}`;
    return this.#rateLine;
  }

  get toolLine() {
    if (this.tool!==null)
      return this.codecProfile===null? this.tool : `${this.tool} ${this.codecProfile}`;
    else if (this.codecProfile!==null && this.codec!='AAC')
      return this.codecProfile;
    return null;
  }

  get infoLines() {
    if (this.#infoLines===null || this.#siteLines===null)
      this.buildInfoAndSiteLines();
    return this.#infoLines;
  }

  get siteLines() {
    if (this.#infoLines===null || this.#siteLines===null)
      this.buildInfoAndSiteLines();
    return this.#siteLines;
  }

  buildInfoAndSiteLines() {
    this.#infoLines = null;
    this.#siteLines = null;
    this.#addLines (this.station, 6, 0);
    this.#addLines (this.codecLine, 0, 2);
    this.#addLines (this.rateLine, 1, 2);
    this.#addLines (this.toolLine, 2, 3);
    this.#addLines (this.tagType, 3, null);
    this.#addLines (this.server, 4, 4);
    this.#addLines (this.siteUrl, 5, 5);
    this.#addLines (this.rawPath, 5, 5);
  }

  #addLines (lx, minTechScope, minSiteScope) {
    if (lx===null || lx.length==0)
      return;
    if ((minTechScope!==null && infoPanel.techScope>=minTechScope)
      || (infoPanel.techOrbit==infoPanel.siteOrbit && minSiteScope!==null && infoPanel.siteScope>=minSiteScope))
      this.#infoLines = this.#infoLines===null? lx : `${this.#infoLines}\n${lx}`;
    else if (minSiteScope!==null && infoPanel.siteScope>=minSiteScope)
      this.#siteLines = this.#siteLines===null? lx : `${this.#siteLines}\n${lx}`;
  }
}

class InfoTrack extends BaseTrack {
  #tagType;
  #station;
  #siteUrl;
  #server;
  #trackTitle;
  #trackArtist;
  #trackNumber;
  #albumTitle;
  #subtitle;
  #edition;
  #publisher;
  #ogArtist;
  #genre;
  #comment;
  #meta_YEAR;         // ALBUM RELEASE DATE
  #meta_RELEASE_DATE; // ORIGINAL ALBUM RELEASE DATE
  #trackDate;         // ORIGINAL TRACK RELEASE DATE
  #metaLines;
  get tagType() { return this.#tagType; }
  get station() { return this.#station; }
  get siteUrl() { return this.#siteUrl; }
  get server() { return this.#server; }
  get trackTitle() { return this.#trackTitle; }
  get trackArtist() { return this.#trackArtist; }
  get trackNumber() { return this.#trackNumber; }
  get albumTitle() { return this.#albumTitle; }
  get subtitle() { return this.#subtitle; }
  get edition() { return this.#edition; }
  get publisher() { return this.#publisher; }
  get ogArtist() { return this.#ogArtist; }
  get genre() { return this.#genre; }
  get comment() { return this.#comment; }
  get meta_YEAR() { return this.#meta_YEAR; }
  get meta_RELEASE_DATE() { return this.#meta_RELEASE_DATE; }
  get trackDate() { return this.#trackDate; }
  get ogAlbumDate() { return this.#meta_RELEASE_DATE ?? this.#meta_YEAR; }
  
  init() {
    super.init();
    this.#tagType = null;
    this.#station = null;
    this.#siteUrl = null;
    this.#server = null;
    this.#trackTitle = null;
    this.#trackArtist = null;
    this.#trackNumber = null;
    this.#albumTitle = null;
    this.#subtitle = null;
    this.#edition = null;
    this.#publisher = null;
    this.#ogArtist = null;
    this.#genre = null;
    this.#comment = null;
    this.#meta_YEAR = null;
    this.#meta_RELEASE_DATE = null;
    this.#trackDate = null;
    this.#metaLines = null;
  }

  parse (pi, fi) {
    this.init();
    const h = pi ?? fi;
    if (h===null)
      return;
    super.parse (h);
    if (this.isFile)
      this.parseFileMetadata (h);
    else if (this.isStream)
      this.parseStreamMetadata (h);
  }

  parseStreamMetadata (h) {
    this.#trackTitle = fb.TitleFormat('%title%').Eval();
    this.#trackArtist = fb.TitleFormat('%artist%').Eval().qmOrEmptyToNull();
    this.#station = fb.TitleFormat('%title%').EvalWithMetadb(h);
    this.#siteUrl = fb.TitleFormat('%url%').EvalWithMetadb(h).qmToNull();
    this.#server = fb.TitleFormat('%server%').EvalWithMetadb(h).qmToNull();
  }

  parseFileMetadata (h) {
    this.#tagType = fb.TitleFormat('%__tagtype%').EvalWithMetadb(h).qmToNull();
    this.#meta_RELEASE_DATE = fb.TitleFormat('%release date%').EvalWithMetadb(h).qmToNull();
    this.#meta_YEAR = fb.TitleFormat('%year%').EvalWithMetadb(h).qmToNull();
    this.#albumTitle = fb.TitleFormat('%album%').EvalWithMetadb(h).qmToNull();
    this.#edition = fb.TitleFormat('%edition%').EvalWithMetadb(h).qmToNull();
    this.#publisher = fb.TitleFormat('%publisher%').EvalWithMetadb(h).qmToNull();
    this.#subtitle = fb.TitleFormat('%subtitle%').EvalWithMetadb(h).qmToNull();
    this.#trackDate = fb.TitleFormat('%original release date%').EvalWithMetadb(h).qmToNull();
    this.#trackNumber = fb.TitleFormat('%tracknumber%').EvalWithMetadb(h).qmToNull();
    this.#trackTitle = fb.TitleFormat('%title%').EvalWithMetadb(h);
    this.#trackArtist = fb.TitleFormat('%artist%').EvalWithMetadb(h);
    this.#ogArtist = fb.TitleFormat('%original artist%').EvalWithMetadb(h).qmToNull();
    this.#genre = fb.TitleFormat('%genre%').EvalWithMetadb(h).qmToNull();
    this.#comment = fb.TitleFormat('%comment%').EvalWithMetadb(h).qmToNull();
  }
  
  get cookedPublisher() {
    if (this.#publisher===null)
      return null;
    if (this.#publisher=='Mobile Fidelity Sound Lab')
      return 'MFSL';
    else if (this.#publisher.endsWith(' Records'))
      return this.#publisher.slice(0,-8);
    else if (this.#publisher.endsWith(' Music'))
      return this.#publisher.slice(0,-6);
    return this.#publisher;
  }

  get cookedVariant() {
    const variantDate = this.meta_RELEASE_DATE===null? null : this.meta_YEAR;
    const cookedPub = this.cookedPublisher;
    let lx = null;
    if (variantDate!==null || this.edition!==null || cookedPub!==null || this.codec!='MP3') {
      if (this.edition!==null)
        lx = variantDate===null? this.edition : `${variantDate} ${this.edition}`;
      else if (variantDate!==null)
        lx = variantDate;
      if (cookedPub!==null)
        lx = lx===null? cookedPub : lx + `, ${cookedPub}`;
      if (this.codec!='MP3')
        lx = lx===null? this.cookedCodec : lx + ', ' + this.cookedCodec;
    }
    return lx;
  }

  get cookedAlbumTitle() {
    const variant = this.cookedVariant;
    if (this.#albumTitle===null && this.#subtitle===null)
      return null;
    if (variant===null)
      return this.#albumTitle;
    return (this.#albumTitle===null? '?album?' : `${this.#albumTitle}`) + ` [${variant}]`;
  }

  get albumLine() {
    return this.subtitle===null? this.cookedAlbumTitle : this.cookedAlbumTitle + ` \u{2022} ${this.subtitle}`;
  }

  get trackTitleLine() {
    const cookedTrackDate = infoPanel.metaScope<2? (this.trackDate ?? this.ogAlbumDate) : this.trackDate;
    let lx = this.trackNumber===null || infoPanel.metaScope<2? null : `${this.trackNumber} \u{2022} `;
    if (cookedTrackDate!==null)
      if (this.trackTitle===null)
        lx = lx===null? `(?) [${cookedTrackDate}]` : lx + `(?) [${cookedTrackDate}]`;
      else if (! this.trackTitle.endsWith(']'))
        lx = lx===null? `${this.trackTitle} [${cookedTrackDate}]` : lx + `${this.trackTitle} [${cookedTrackDate}]`;
      else
        lx = lx===null? this.trackTitle.slice(0,-1) + `, ${cookedTrackDate}]` : lx + this.trackTitle.slice(0,-1) + `, ${cookedTrackDate}]`;
    else if (this.trackTitle!==null)
      lx = lx===null? this.trackTitle : this.trackNumber===null? `\n` + this.trackTitle : lx + this.trackTitle;
    else if (this.trackNumber!==null)
      lx = appendLine (lx, '(?)');
    return lx;
  }

  get trackArtistLine() {
    if (infoPanel.metaScope<2)
      return this.trackArtist;
    if (this.ogArtist!==null)
      return 'by ' + (this.trackArtist ?? '(?)') + ` \u{2022} originally by ${this.ogArtist}`;
    else
      return this.trackArtist===null? null : 'by ' + this.trackArtist;
  }

  get genreCommentLine() {
    if (this.comment===null)
      return this.genre;
    return (this.genre ?? `(?)`) + ` \u{2022} ${this.comment}`;
  }

  get metaLines() {
    if (infoPanel.metaScope<0)
      return null;
    if (this.#metaLines!==null)
      return this.#metaLines;

    this.#metaLines = this.trackTitleLine;
    if (infoPanel.metaScope<1)
      return this.#metaLines;

    const artistLine = this.trackArtistLine;
    if (artistLine!==null) {
      this.#metaLines = appendLine (this.#metaLines, artistLine);
    }
    if (infoPanel.metaScope<2)
      return this.#metaLines;

    if (this.albumLine!==null) {
      this.#metaLines = appendLine (this.#metaLines, this.albumLine);
      if (infoPanel.metaScope==2 && this.ogAlbumDate!==null)
        this.#metaLines += ` \u{2022} ${this.ogAlbumDate}`;
    }

    if (infoPanel.metaScope>=3)
      if (this.ogAlbumDate!==null)
        this.#metaLines = appendLine (this.#metaLines, this.ogAlbumDate);
    if (infoPanel.metaScope<3)
      return this.#metaLines;

    const gcLine = this.genreCommentLine;
    if (gcLine!==null)
      this.#metaLines = appendLine (this.#metaLines, gcLine);

    return this.#metaLines;
  }
}

const infoPanel = new InfoPanel (
  window.GetProperty ('META_INFO_SCOPE', 1),
  window.GetProperty ('META_INFO_ORBIT', 4),
  window.GetProperty ('META_INFO_FONT_SIZE_MAX_FACTOR', 5.2),
  window.GetProperty ('TECH_INFO_SCOPE', 0),
  window.GetProperty ('TECH_INFO_ORBIT', 6),
  window.GetProperty ('SITE_INFO_SCOPE', 0),
  window.GetProperty ('SITE_INFO_ORBIT', 0),
  window.GetProperty ('SITE_INFO_FONT_SIZE_MAX_FACTOR', 1.7),
  window.GetProperty ('MIN_LINE_COUNT', 1));

const infoTrack = new InfoTrack();
infoTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());

/////

let dirtySize = true;

function on_colours_changed() {
  infoPanel.initColors();
  window.Repaint();
}

function on_font_changed() {
  infoPanel.initFont();
  window.Repaint();
}

function on_item_focus_change (px,ix0,ix1) {
  infoTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  window.Repaint();
}

function on_metadb_changed() {
  infoTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
}

function on_mouse_lbtn_dblclk (x,y,m) {
  infoPanel.invertTechScope (window);
  infoTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  window.Repaint();
}

function on_paint (gr) {
  if (window.Height==0)
    return;
  if (dirtySize) {
    dirtySize = false;
    if (window.MinHeight==0) {
      window.MinHeight = gr.CalcTextHeight('M',infoPanel.fb2kFont)*infoPanel.minLineCount;
      window.MinWidth = gr.CalcTextWidth('M',infoPanel.fb2kFont)*10;
    }
    infoPanel.setBodyFontSizeByLineWidth ((s,f)=> gr.CalcTextWidth(s,f), (s,f)=> gr.CalcTextHeight(s,f), infoTrack.station, window.Width, window.Height);
    infoPanel.setMarqueeFontSizeByLineCount ((s,f)=> gr.CalcTextHeight(s,f), Math.max(3,infoPanel.metaScope+1), window.Height);
  }
  infoPanel.setSubpanelVisibility (window, 'Waveform minibar (mod)', infoTrack.isStream);

  if (infoTrack.siteLines!==null)
    gr.GdiDrawText(
      infoTrack.siteLines,
      infoPanel.bodyFont, infoPanel.fgColor2,
      0, 0,
      window.Width, window.Height,
      getOrbitFlags(infoPanel.siteOrbit)|DT_CALCRECT|DT_NOPREFIX);

  if (infoTrack.infoLines!==null)
    gr.GdiDrawText(
      infoTrack.infoLines,
      infoPanel.tinyFont, infoPanel.fgColor2,
      0, 0,
      window.Width, window.Height,
      getOrbitFlags(infoPanel.techOrbit)|DT_WORDBREAK|DT_CALCRECT|DT_NOPREFIX);

  if (infoPanel.metaScope>=0)
    gr.GdiDrawText(
      infoTrack.metaLines ?? 'no-track',
      infoPanel.marqueeFont, infoPanel.fgColor1,
      0, 0,
      window.Width, window.Height,
      getOrbitFlags(infoPanel.metaOrbit)|DT_WORDBREAK|DT_CALCRECT|DT_NOPREFIX);
}

function on_playback_dynamic_info() {
  infoTrack.actualBitRate = fb.TitleFormat('%bitrate%').Eval();
  window.Repaint();
}

function on_playback_dynamic_info_track() {
  infoTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  window.Repaint();
}

function on_playback_new_track(h) {
  infoTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  window.Repaint();
}

function on_playback_starting(c,p) {
  dirtySize = true;
  infoTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  window.Repaint();
}

function on_playback_stop(r) {
  infoTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  window.Repaint();
}

function on_playlist_switch() {
  infoTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  window.Repaint();
}

function on_size(w,h) {
  dirtySize = true;
}
