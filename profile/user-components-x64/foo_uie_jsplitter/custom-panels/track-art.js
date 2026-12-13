"use strict";
window.DefineScript ('track-art', { author:'kaosborn', options:{grab_focus:false} } );

const DT_TOP       = 0x00000000;
const DT_LEFT      = 0x00000000;
const DT_CENTER    = 0x00000001;
const DT_RIGHT     = 0x00000002;
const DT_VCENTER   = 0x00000004;
const DT_BOTTOM    = 0x00000008;
const DT_WORDBREAK = 0x00000010;
const DT_SINGLELINE= 0x00000020;
const DT_CALCRECT  = 0x00000400;
const DT_NOPREFIX  = 0x00000800;

const numFormatterDot3 = new Intl.NumberFormat ('en-US', { maximumFractionDigits:3, minimumFractionDigits:0 });
function getSineCurveAlpha (p) { return Math.max (0, Math.floor ((Math.sin (Math.PI/2 * p)) * 255)); }

class TopPanel {
  #fgColor1;
  #fgColor2;
  #bgColor;
  #font0;
  #font1;
  #font5;
  #width;
  #height;

  get fgColor1() { return this.#fgColor1; }
  get fgColor2() { return this.#fgColor2; }
  get bgColor() { return this.#bgColor; }
  get uiFont() { return this.#font0; }
  get marqueeFont() { return this.#font1; }
  get tinyFont() { return this.#font5; }
  get width() { return this.#width; }
  get height() { return this.#height; }

  constructor() {
    this.initColors();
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
  }

  initFont() {
    this.#font0 = window.GetFontCUI(0);
    this.#font5 = GdiFont ('Tahoma', this.#font0.Size);
    this.#font1 = GdiFont ('Segoe', this.#font0.Size*6);
  }
}

class ArtPanel extends TopPanel {
  #fadingImage;
  #fadingImageScale;
  #viewedImage;
  #viewedImageScale;
  #imageMeasurement;
  #artAlpha;
  #artTimerID;
  #artFadeMs;
  #artProgressMs;
  #zoomScope;
  #zoomOrbit;
  #zoomAlpha;
  #zoomTimerID;
  #zoomHoldMs;
  #zoomFadeMs;
  #zoomProgressMs;
  #defaultImageBaseName;
  #imageNameList;

  get artFadeMs() { return this.#artFadeMs; }
  get zoomScope() { return this.#zoomScope; }
  get zoomOrbit() { return this.#zoomOrbit; }
  get zoomHoldMs() { return this.#zoomHoldMs; }
  get zoomFadeMs() { return this.#zoomFadeMs; }
  get imageMeasurement() { return this.#imageMeasurement; }
  get viewedImage() { return this.#viewedImage; }
  get fadingImage() { return this.#fadingImage; }

  get zoomColor() { return (this.fgColor2&0x00ffffff) | (this.#zoomAlpha<<24); }
  get zoomAlpha() { return this.#zoomAlpha; }
  get viewedImageAlpha() { return this.#artAlpha; }
  get fadingImageAlpha() { return this.#fadingImage===null? 0 : 255 - this.#artAlpha; }
  get isArtDirty() { return this.#artProgressMs<0; }
  get isZoomDirty() { return this.#zoomProgressMs<0; }
  get isZoomInfoEnabled() { return (this.#zoomHoldMs>0 || this.#zoomFadeMs>0) && this.#zoomScope>=0; }

  get defaultImageFullName() { return this.#defaultImageBaseName==''? null : fb.ComponentPath+this.#defaultImageBaseName; }
  get defaultImage() { return this.defaultImageFullName===null? null : gdi.Image (this.defaultImageFullName); }
  get imageNameList() { return this.#imageNameList; }

  init() {
    this.#fadingImage = null;
    this.#fadingImageScale = 0;
    this.#viewedImage = null;
    this.#viewedImageScale = 0;
    this.#imageMeasurement = null;
    this.#artAlpha = 0;
    this.#artProgressMs = 0;
    this.#zoomAlpha = 0;
    this.#zoomProgressMs = -1;
  }

  constructor (artFadeTime, zoomScope, zoomOrbit, zoomHoldMs, zoomFadeMs, defaultImageBaseName, imageNameListValues) {
    super();
    this.#artFadeMs = Math.max (0, artFadeTime);
    this.#zoomScope = zoomScope;
    this.#zoomOrbit = zoomOrbit;
    this.#zoomHoldMs = Math.max(0,zoomHoldMs);
    this.#zoomFadeMs = Math.max(0,zoomFadeMs);
    this.#defaultImageBaseName = defaultImageBaseName;
    this.#imageNameList = imageNameListValues.length==0? [] : JSON.parse (imageNameListValues);
    this.init();
  }

  set fadingImage (image) {
    this.#fadingImage = image;
    this.#fadingImageScale = -1;
  }

  get fadingImageScale() {
    if (this.#fadingImageScale<0)
      this.#fadingImageScale = this.fadingImage===null? -1 : this.calcScale (this.#fadingImage);
    return this.#fadingImageScale;
  }

  setNewImage (image) {
    this.#fadingImage = this.#viewedImage;
    this.#fadingImageScale = this.#viewedImageScale;
    this.#viewedImage = image;
    this.#viewedImageScale = -1;
    this.#imageMeasurement = null;
    this.#artProgressMs = -1;
    this.#zoomProgressMs = -1;
  }

  set viewedImage (image) {
    this.#viewedImage = image;
    this.#viewedImageScale = -1;
    this.#imageMeasurement = null;
  }
  
  get viewedImageScale() {
    if (this.#viewedImageScale<0)
      this.#viewedImageScale = this.#viewedImage===null? -1 : this.calcScale (this.#viewedImage);
    return this.#viewedImageScale;
  }

  get viewedImageScaleLine() {
    return numFormatterDot3.format (artPanel.viewedImageScale) + 'x';
  }

  resize (width, height) {
    super.resize (width, height);
    this.#viewedImageScale = -1;
    this.#fadingImageScale = -1;
    this.#imageMeasurement = null;
  }

  calcScale (image) {
    const bestFitScale = Math.min (this.width/image.Width, this.height/image.Height);
    if (bestFitScale>=2.0)
      return 2.0;
    const minWinDim = Math.min (this.width, this.height);
    if (minWinDim<=100)
      return bestFitScale;
    const maxClip = Math.floor (minWinDim/100)+2;
    return Math.max(
      Math.floor (Math.min (this.width/(image.Width-maxClip), this.height/(image.Height-maxClip)) * 20) / 20,
      Math.floor (Math.min (this.width/(image.Width-maxClip), this.height/(image.Height-maxClip)) * 3) / 3);
  }

  evalImageMeasurement (gr) {
    if (this.#imageMeasurement===null)
      this.#imageMeasurement = gr.MeasureString (this.viewedImageScaleLine, this.uiFont, 0, 0, this.width, this.height, 0x4000);
    //console.log('::ART::calcImageMeasurement::line='+this.viewedImageScaleLine+', imageMeasurement.w='+(this.#imageMeasurement===null? '(null)' : this.#imageMeasurement.Width));
    return this.#imageMeasurement;
  }

  #artTimerTick (cb) {
    //console.log('::ART::artTimerTick::timerID='+this.#artTimerID+', artProgressMs='+this.#artProgressMs+', artAlpha='+this.#artAlpha);
    this.#artAlpha = getSineCurveAlpha (this.#artProgressMs / this.#artFadeMs);
    if (this.#artProgressMs>0)
      cb();
    const remainingFadeTime = this.#artFadeMs - this.#artProgressMs;
    if (remainingFadeTime<=0) {
      this.#artTimerID = null;
      this.fadingImage = null;
    }
    else {
      const intervalTime = Math.min (remainingFadeTime, tickTime);
      this.#artProgressMs += intervalTime;
      this.#artTimerID = setTimeout (() => { this.#artTimerTick (cb); }, intervalTime);
    }
  }

  artTimerStart (cb) {
    if (this.#artTimerID!==null) {
      clearTimeout (this.#artTimerID);
      this.#artTimerID = null;
    }
    this.#artProgressMs = 0;
    if (this.#artFadeMs>0)
      this.#artTimerTick (cb);
    else {
      this.#artAlpha = 255;
      this.fadingImage = null;
      cb();
    }
  }
 
  #zoomTimerTick (cb) {
    const remainingTime = this.#zoomFadeMs - this.#zoomProgressMs;
    this.#zoomAlpha = Math.floor ((remainingTime / this.#zoomFadeMs) * 255);
    cb();
    if (remainingTime>0) {
      const interval = Math.min (remainingTime, tickTime);
      this.#zoomProgressMs += interval;
      this.#zoomTimerID = setTimeout (()=> { this.#zoomTimerTick (cb); }, interval);
    }
  }

  zoomTimerStart (cb) {
    if (this.#zoomTimerID!==null) {
      clearTimeout (this.#zoomTimerID);
      this.#zoomTimerID = null;
    }
    this.#zoomProgressMs = 0;
    if (this.#zoomScope<0)
      this.#zoomAlpha = 0;
    else {
      this.#zoomAlpha = 255;
      cb();
      if (this.#zoomHoldMs>0 || this.#zoomFadeMs>0)
        this.#zoomTimerID = setTimeout (()=> { this.#zoomTimerTick (cb); }, this.#zoomHoldMs);
    }
  }
}

class BaseTrack {
  static isRawPathAFile (p) { return p.toLowerCase().startsWith('file:'); }
  #path;
  #rawPath;
  get path() { return this.#path; }
  get rawPath() { return this.#rawPath; }
  get folder() { return this.#path===null? null : utils.SplitFilePath (this.#path)[0]; }

  get noTrack() { return this.#rawPath===null; }
  get isFile() { return this.#rawPath!==null && BaseTrack.isRawPathAFile (this.#rawPath); }
  get isStream() { return this.#rawPath!==null && ! BaseTrack.isRawPathAFile (this.#rawPath); }

  constructor() {
    this.#init();
  }

  #init() {
    this.#path = this.#rawPath = null;
  }

  parse (h) {
    this.#init();
    if (h!==null) {
      this.#path = h.Path;
      this.#rawPath = h.RawPath;
    }
  }
}

class ArtTrack extends BaseTrack {
  #imageList;
  #imageIndex;
  get imageList() { return this.#imageList; }
  get imageIndex() { return this.#imageIndex; }
  get imageCount() { return this.#imageList.length; }

  constructor() {
    super();
    this.#init();
  }

  #init() {
    this.#imageList = [];
    this.#imageIndex = -1;
  }

  firstImage() {
    if (this.#imageList.length<2 || this.#imageIndex==0)
      return false;
    this.#imageIndex = 0;
    artPanel.setNewImage (this.#imageList[this.#imageIndex]);
    return true;
  }

  nextImage() {
    if (this.#imageList.length<2)
      return false;
    this.#imageIndex = (this.#imageIndex+1) % this.#imageList.length;
    artPanel.setNewImage (this.#imageList[this.#imageIndex]);
    return true;
  }

  parse (np, fo) {
    const wasFolder = this.folder;
    const h = np ?? fo;
    super.parse (h);
    if (h===null) {
      this.#init();
      artPanel.setNewImage (null);
      return artPanel.fadingImage!==null;
    }

    if (this.isStream) {
      this.#init();
      artPanel.setNewImage (null);
      return artPanel.fadingImage!==null;
    }

    if (this.folder==wasFolder)
      return false;

    this.#init();
    loadImages (artPanel.imageNameList, this);
    if (this.#imageList.length==0) {
      this.#imageIndex = -1;
      artPanel.setNewImage (utils.GetAlbumArtEmbedded(h.Path) ?? artPanel.defaultImage);
      return this.viewedImage!==null || this.fadingImage!==null;
    }
    this.#imageIndex = 0;
    artPanel.setNewImage (this.#imageList[0]);
    return true;

    function loadImages (nameList, state2) {
      for (const topNode of nameList)
        if (typeof topNode=='string')
          load1 (state2.folder+topNode);
        else if (typeof topNode=='object') {
          for (const baseName1 of topNode) {
            if (typeof baseName1!='string') {
              console.log ('Quoted string expected in IMAGE_LIST: '+JSON.stringify(baseName1));
              break;
            }
            if (load1 (state2.folder+baseName1))
              break;
          }
        }
      function load1 (fullName) {
        let result = false;
        try {
          const image = gdi.Image (fullName);
          if (image!==null && image.Width>0 && image.Height>0) {
            state2.imageList.push (image);
            result = true;
          }
        }
        catch (e) { console.log ('::ART::parse.loadImages.load1::error='+e); }
        return result;
      }
    }
  }
}

const tickTime = 25;

const artPanel = new ArtPanel(
  window.GetProperty ('ART_FADE_MS', 300),            // <=0 = noAnimation
  window.GetProperty ('ZOOM_INFO_SCOPE', 0),          //  <0 = noDisplay
  window.GetProperty ('ZOOM_INFO_ORBIT', 2),
  window.GetProperty ('ZOOM_INFO_HOLD_MS', 3000),     //  <0 = noDisplay
  window.GetProperty ('ZOOM_INFO_FADE_MS', 1000),     // <=0 = noFade
  window.GetProperty ('DEFAULT_IMAGE_BASENAME', 'default.jpg'),
  window.GetProperty ('IMAGE_LIST', `[["folder.jpg","front.jpg","front.webp"],"front-og.jpg","front-alt.jpg","front-lp.jpg","box.jpg",["back.jpg","back.webp"],"inside.jpg"]`));

const artTrack = new ArtTrack();
if (artTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem()))
  artPanel.artTimerStart (()=> { window.Repaint(); });

window.MinWidth = Math.max (window.GetProperty ('MIN_WIDTH', 4), 4);
window.MinHeight = Math.max (window.GetProperty ('MIN_HEIGHT', 4), 4);

/////

function on_colours_changed() {
  artPanel.initColors();
  window.Repaint();
}

function on_item_focus_change() {
  if (artTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem()))
    artPanel.artTimerStart (()=> { window.Repaint(); });
  if (artPanel.isZoomInfoEnabled)
    artPanel.zoomTimerStart (()=> { window.Repaint(); });
}

function on_mouse_lbtn_up() {
  if (artTrack.nextImage())
    artPanel.artTimerStart (()=> { window.Repaint(); });
  if (artPanel.isZoomInfoEnabled)
    artPanel.zoomTimerStart (()=> { window.Repaint(); });
}

function on_mouse_mbtn_up() {
  if (artTrack.firstImage())
    artPanel.artTimerStart (()=> { window.Repaint(); });
  if (artPanel.isZoomInfoEnabled)
    artPanel.zoomTimerStart (()=> { window.Repaint(); });
}

function on_paint (gr) {
  if (artTrack.isStream) {
    if (artPanel.defaultImage!==null)
      gr.GdiDrawText (`\u{1F4FB}`, artPanel.marqueeFont, artPanel.fgColor1, 0, 0, window.Width, window.Height, DT_CALCRECT|DT_CENTER|DT_VCENTER);
    return;
  }

  if (artTrack.noTrack) {
    if (artPanel.defaultImage!==null)
      gr.GdiDrawText ('no-track', artPanel.tinyFont, artPanel.fgColor1, 0, 0, window.Width, window.Height, DT_CALCRECT|DT_CENTER|DT_VCENTER);
    return;
  }

  if (artPanel.fadingImage!==null)
    gr.DrawImage(
      artPanel.fadingImage,
      (window.Width-artPanel.fadingImage.Width*artPanel.fadingImageScale)/2, (window.Height-artPanel.fadingImage.Height*artPanel.fadingImageScale)/2,
      artPanel.fadingImage.Width*artPanel.fadingImageScale, artPanel.fadingImage.Height*artPanel.fadingImageScale,
      0, 0,
      artPanel.fadingImage.Width, artPanel.fadingImage.Height,
      0, artPanel.fadingImageAlpha);

  if (artPanel.viewedImage===null)
    return;

  gr.DrawImage(
    artPanel.viewedImage,
    (window.Width-artPanel.viewedImage.Width*artPanel.viewedImageScale)/2, (window.Height-artPanel.viewedImage.Height*artPanel.viewedImageScale)/2,
    artPanel.viewedImage.Width*artPanel.viewedImageScale, artPanel.viewedImage.Height*artPanel.viewedImageScale,
    0, 0,
    artPanel.viewedImage.Width, artPanel.viewedImage.Height,
    0, artPanel.viewedImageAlpha);

  if (artPanel.zoomAlpha>0) {
    artPanel.evalImageMeasurement (gr);
    gr.DrawString(
      artPanel.viewedImageScaleLine,
      artPanel.uiFont, artPanel.zoomColor,
      artPanel.zoomOrbit%3==0? 0 : artPanel.zoomOrbit%3==1? (window.Width-artPanel.imageMeasurement.Width)/2 : window.Width-artPanel.imageMeasurement.Width,
      artPanel.zoomOrbit<3? 0 : artPanel.zoomOrbit<6? (window.Height-artPanel.imageMeasurement.Height)/2 : window.Height-artPanel.imageMeasurement.Height,
      artPanel.imageMeasurement.Width, artPanel.imageMeasurement.Height);
  }
}

function on_playback_new_track() {
  //console.log('::ART::on_playback_new_track::');
  artTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  if (artPanel.isArtDirty)
    artPanel.artTimerStart (()=> { window.Repaint(); } );
}

function on_playlist_switch() {
  //console.log('::ART::on_playlist_switch::');
  artTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  if (artPanel.isArtDirty)
    artPanel.artTimerStart (()=> { window.Repaint(); } );
  if (artPanel.isZoomInfoEnabled)
    artPanel.zoomTimerStart (()=> { window.Repaint(); });
}

function on_playback_stop() {
  artTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  if (artPanel.isArtDirty)
    artPanel.artTimerStart (()=> { window.Repaint(); } );
}

function on_size (w,h) {
  artPanel.resize (w,h);
  if (artPanel.viewedImage!==null && artPanel.isZoomInfoEnabled)
    artPanel.zoomTimerStart (()=> { window.Repaint(); });
}
