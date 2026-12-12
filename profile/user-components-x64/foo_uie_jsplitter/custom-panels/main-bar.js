'use strict';
window.DefineScript ('main-bar', { author:'kaosborn', options:{grab_focus:false} } );
window.EraseOnRepaint = true;

/////

function metainfo (f,n) {
  return f.InfoValue(f.InfoFind(n));
}

function metaval (f,n) {
  const b = f.MetaFind(n);
  return b<0? null : f.MetaValue(b,0);
}

function metavalq (f,n) {
  const b = f.MetaFind(n);
  if (b<0)
    return null;
  const a = f.MetaValue(b,0);
  return a.includes('"')? '""' : a.includes(' ')? '"' + a + '"' : a;
}

function metaWinclean (f,n,d='') {
  const b = f.MetaFind(n);
  return b<0? d : f.MetaValue(b,0).replace (/[/\\?*:|"<>]/g, '-');
}

String.prototype.qmOrEmptyToNull = function() { return this.length==0 || this=='?' ? null : this; };

/////

const SyncState = { noPlay:0, ok:0, offTrack:1, offPlaylist:2, noTrack:3 };

class BasePanel {
  #width;
  #height;
  #bgColor;

  get width() { return this.#width; }
  get height() { return this.#height; }
  get bgColor() { return this.#bgColor; }

  constructor (bgColor) {
    this.#bgColor = bgColor;
  }

  resize (width, height) {
    this.#width = width;
    this.#height = height;
  }
}

class BarPanel extends BasePanel {
  #iPath = fb.ComponentPath + 'custom-panels/images/';
  get iPath() { return this.#iPath; }

  static get orderTips() { return ['repeat','repeating tracks','repeating 1 track','randomizing tracks','shuffling tracks','shuffling albums','shuffling folders']; }
  static get nextOrder() { return [2,4,1,0,0,0,0]; }

  #layoutID =
    fb.IsMainMenuCommandChecked ('View/Layout/Layout 1')? 1 : 
    fb.IsMainMenuCommandChecked ('View/Layout/Layout 2')? 2 :
    fb.IsMainMenuCommandChecked ('View/Layout/Layout 3')? 3 :
    fb.IsMainMenuCommandChecked ('View/Layout/Layout 4')? 4 :
    fb.IsMainMenuCommandChecked ('View/Layout/Layout 5')? 5 :
    fb.IsMainMenuCommandChecked ('View/Layout/Layout 6')? 6 : 0;
  get layoutID() { return this.#layoutID; }

  constructor (bgColor, exportPath, lyricsPath, isTips) {
    super (bgColor);
    this.#exportPath = exportPath;
    this.#lyricsPath = lyricsPath;
    this.#isTips = isTips;
    this.#activeEqName = '';
  }

  #exportPath;
  get exportPath() { return this.#exportPath; }
  set exportPath(v) {
    if (v.length>0 && ! v.endsWith('/') && ! v.endsWith('\\'))
      v += v.includes('/') ? '/' : '\\';
    window.SetProperty ('EXPORT_PATH', v);
    this.#exportPath = v;
  }

  #lyricsPath;
  get lyricsPath() { return this.#lyricsPath; }

  #isTips;
  get isTips() { return this.#isTips; }

  #activeEqName; // null=disablePreset, ''=noPreset, else=useSuppliedPreset
  get activeEqName() { return this.#activeEqName; }
  updateEqState() {
    const allPresets = JSON.parse(fb.GetDSPPresets());
    const activePresetPair = allPresets.find (item=> item.active==true);
    this.#activeEqName = activePresetPair===undefined? '' : activePresetPair.name=='EQ off'? null : activePresetPair.name;
  }

  #libActivityCount = fb.IsLibraryEnabled()? 1 : 0;
  get libActivityCount() { return this.#libActivityCount; }
  bumpLibIndicator() {
    this.#libActivityCount = fb.IsLibraryEnabled()? this.#libActivityCount%3 + 1 : 0;
  }

  #barWidth = 0;
  #minWidth = 0;
  #minHeight = 0;
  #topPadSize = 0;
  #minGapSize = 0;
  #maxGapSize = 12;
  #gapSize = -1;

  get barWidth() { return this.#barWidth; }
  get minWidth() { return this.#minWidth; }
  get minHeight() { return this.#minHeight; }
  get topPadSize() { return this.#topPadSize; }
  get minGapSize() { return this.#minGapSize; }
  get maxGapSize() { return this.#maxGapSize; }
  get gapSize() { return this.#gapSize; }

  addButtonSizes (w,h) {
    this.#minWidth += w;
    if (this.#minHeight<h)
      this.#minHeight = h;
  }

  resize (w,h) {
    super.resize (w,h);
    this.#topPadSize = Math.max(0,Math.floor((h-this.#minHeight+3)/2));
    let g = this.#gapSize;
    if (w<this.#barWidth)
      while (g>this.#minGapSize && w<=barButtons.reduce ((s,bb)=> s+Math.max(this.#minGapSize,Math.floor(bb.calcGap(g)))+bb.w, 0) )
        g--;
    else
      while (g<this.#maxGapSize) {
        g++;
        if (w<barButtons.reduce ((s,bb)=> s+Math.max(this.#minGapSize,Math.floor(bb.calcGap(g)))+bb.w, 0)) {
          if (g>this.#minGapSize)
            g--;
          break;
        }
      }
    if (this.#gapSize!=g) {
      this.#gapSize = g;
      this.#barWidth = barButtons.reduce ((s,bb)=> { bb.x = s+Math.max(this.#minGapSize,Math.floor(bb.calcGap(g))); return bb.x+bb.w; }, 0);
    }
  }

  save() {
    const px = plman.ActivePlaylist;
    if (px<0)
      return;
    try {
      this.exportPath = utils.InputBox (0, 'Hypothetical destination folder?', 'Generate track export script', this.exportPath, true);
    } catch (e) { console.log (e); return; };
    let errs = 0;
    let sx = 'chcp 65001\n';
    const items = plman.GetPlaylistItems(px);
    for (let j = 0; j<items.Count; j++) {
      const f = items[j].GetFileInfo();
      if (f.InfoCount==0) {
        const msg = 'Track export ignoring item '+(j+1);
        sx += 'rem ' + msg;
        console.log (msg);
        continue;
      }
      const srcPath = items[j].Path;
      if (metainfo(f,'codec')!='MP3') {
        errs++;
        const msg = 'rem WRONG CODEC (' + metainfo(f,'codec') + '): ' + srcPath;
        sx += 'rem ' + msg;
        console.log (msg);
        continue;
      }
      const track = (j+1).toString().padStart(Math.max(3,items.Count.toString().length),'0');
      const title = metaWinclean(f,'title','NOTITLE');
      const artist = metaWinclean(f,'artist','NOARTIST');
      const artPath = utils.SplitFilePath(srcPath)[0] + 'folder.jpg';
      const outPath = this.exportPath + track + ' - ' + artist + ' - ' + title + '.mp3';
      const cmd = 'ffmpeg -hide_banner -loglevel error -n -i "' + srcPath + '" -n -i "' + artPath
                  + '" -map_metadata 0 -map 0 -map 1 -acodec copy "' + outPath + '"';
      sx += cmd + '\n';
    }
    let m = (items.Count-errs) + '/' + items.Count + ' track'; if (items.Count!=1) m += 's';
    m += ' to export from playlist ' + plman.GetPlaylistName(px) + ' at ' + new Date(Date.now()).toISOString();
    sx = 'rem ' + m + '\n' + sx+'pause\n';
    fb.ShowPopupMessage (sx, m);
  }

  #previewTimerID = null;
  #previewTimeS = -2;

  get previewTime() { return this.#previewTimeS>0? this.#previewTimeS : 1-this.#previewTimeS; }
  set previewTime(v) { this.#previewTimeS = Math.max(1,v); }
  get isPreview() { return this.#previewTimeS>0; }

  #previewTimerTick (cb) {
    this.#previewTimerID = null;
    if (this.isPreview)
      if (fb.PlaybackTime<this.#previewTimeS)
        this.#previewTimerID = setTimeout (()=> { this.#previewTimerTick (cb); }, tickTime);
      else
        cb();
  }

  previewTimerStart (cb) {
    if (this.#previewTimeS<=0)
      this.#previewTimeS = 1-this.#previewTimeS;
    if (this.#previewTimerID!==null)
      clearTimeout (this.#previewTimerID);
    this.#previewTimerID = setTimeout (()=> { this.#previewTimerTick (cb); }, tickTime);
  }

  previewTimerStop() {
    if (this.#previewTimerID!==null) {
      clearTimeout (this.#previewTimerID);
      this.#previewTimerID = null;
    }
  }

  previewStop() {
    if (this.#previewTimeS>0)
      this.#previewTimeS = 1-this.#previewTimeS;
    this.previewTimerStop();
  }
}

class BarButton {
  #tip;
  #action;
  #selector;
  #calcGap;
  #images;
  #w;
  #h;
  x;
  get tip() { return this.#tip; }
  get action() { return this.#action; }
  get selector() { return this.#selector; }
  get calcGap() { return this.#calcGap; }
  get w() { return this.#w; }
  imageAt(ix) { return this.#images[ix]; }

  constructor (imageBasenames, tip, action, selector=null, calcGap=null) {
    this.#tip = tip;
    this.#action = action;
    this.#selector = selector!==null? selector : ()=>0;
    this.#calcGap = calcGap!==null && calcGap!==undefined? calcGap : g=>g;
    this.#images = [];
    this.#w = 0;
    this.#h = 0;
    for (const n of imageBasenames)
      try {
        const i = gdi.Image (barPanel.iPath+n+'.png');
        if (this.#w<i.Width)
          this.#w = i.Width;
        if (this.#h<i.Height)
          this.#h = i.Height;
        this.#images.push (i);
      } catch (e) { console.log ('**BarButton0() cannot find "'+n+'.png'+'"'); };
    barPanel.addButtonSizes (this.#w, this.#h);
  }
  containsXY (x,y) {
    return x>=this.x && x<=this.x+this.w && y>=barPanel.topPadSize && y<barPanel.topPadSize+barPanel.minHeight;
  }
}

class BaseTrack {
  static isRawPathAFile (p) { return p.toLowerCase().startsWith('file:'); }
  #rawPath;
  #path;
  get rawPath() { return this.#rawPath; }
  get path() { return this.#path; }
  get noTrack() { return this.#rawPath===null; }
  get isFile() { return this.#rawPath!==null && BaseTrack.isRawPathAFile (this.#rawPath); }
  get isStream() { return this.#rawPath!==null && ! BaseTrack.isRawPathAFile (this.#rawPath); }

  constructor() {
    this.#init();
  }

  #init() {
    this.#rawPath = null;
    this.#path = null;
  }

  parse (h) {
    if (h==null) {
      this.#init();
      return;
    }
    this.#rawPath = h.RawPath;
    this.#path = h.Path;
  }
}

class BarTrack extends BaseTrack {
  #trackArtist;
  #trackTitle;
  #isLyricsLocal;
  #isFileMissing;
  #isFinalTrack;
  #syncState;
  get artist() { return this.#trackArtist; }
  get title() { return this.#trackTitle; }
  get isLyricsPresent() { return this.#isLyricsLocal; }
  get isFileMissing() { return this.#isFileMissing; }
  get isFinalTrack() { return this.#isFinalTrack; }
  get syncState() { return this.#syncState; }

  constructor() {
    super();
    this.#init();
  }

  #init() {
    this.#trackArtist = null;
    this.#trackTitle = null;
    this.#isLyricsLocal = false;
    this.#isFileMissing = false;
    this.#isFinalTrack = false;
    this.#syncState = SyncState.noTrack;
  }

  parse (playingMeta, focusMeta) {
    const h = playingMeta ?? focusMeta;
    if (h===null) {
      const wasNoTrack = this.noTrack;
      super.parse (null);
      this.#init();
      return ! wasNoTrack;
    }
    const wasRawPath = this.rawPath;
    const wasArtist = this.#trackArtist;
    const wasTitle = this.#trackTitle;
    const wasLyricsLocal = this.#isLyricsLocal;
    const wasFileMissing = this.#isFileMissing;
    const wasFinalTrack = this.#isFinalTrack;
    const wasSyncState = this.#syncState;

    super.parse (h);
    if (this.isStream) {
      this.#trackTitle = fb.TitleFormat('%title%').Eval();
      this.#trackArtist = fb.TitleFormat('%artist%').Eval().qmOrEmptyToNull();
      this.#isFileMissing = false;
      this.#syncState = SyncState.ok;
    }
    else if (this.rawPath!=wasRawPath) {
      this.#trackTitle = fb.TitleFormat('%title%').EvalWithMetadb(h);
      this.#trackArtist = fb.TitleFormat('%artist%').EvalWithMetadb(h);
      this.#isFileMissing = ! utils.FileExists (this.path);
    }

    if (this.#trackArtist!=wasArtist || this.#trackTitle!=wasTitle)
      this.#isLyricsLocal = this.#trackArtist===null || this.#trackTitle===null
        ? false
        : utils.FileExists (barPanel.lyricsPath+`${this.artist} - ${this.title}.lrc`);

    const npLocation = plman.GetPlayingItemLocation();
    const npListIndex = npLocation.IsValid? npLocation.PlaylistIndex : -1;
    const npItemIndex = npLocation.IsValid? npLocation.PlaylistItemIndex : -1;
    const acListIndex = plman.ActivePlaylist;
    const acItemIndex = acListIndex>=0? plman.GetPlaylistFocusItemIndex(acListIndex) : -1;

    this.#isFinalTrack =
      npItemIndex>=0
      && plman.PlaybackOrder==0
      && (acItemIndex<0
          || fb.StopAfterCurrent
          || (this.isFile
              && npItemIndex>=plman.PlaylistItemCount(npListIndex)-1
              && (! fb.PlaybackFollowCursor || npListIndex==acListIndex && npItemIndex==acItemIndex)));

    this.#syncState =
      ! fb.IsPlaying
      ? SyncState.noPlay
      : npItemIndex<0
      ? SyncState.noTrack
      : acListIndex!=npListIndex
      ? SyncState.offPlaylist
      : acItemIndex!=npItemIndex
      ? SyncState.offTrack
      : SyncState.ok;

    return this.#isLyricsLocal!=wasLyricsLocal || this.#isFileMissing!=wasFileMissing || this.#isFinalTrack!=wasFinalTrack || this.#syncState!=wasSyncState;
  }
}

const tickTime = 200;

const barPanel = new BarPanel(
  0xFF333333,
  window.GetProperty ('EXPORT_PATH', ''),
  window.GetProperty ('LYRICS_PATH', './Lyrics/'),
  ! window.GetProperty ('NOTIPS', 0)
);
barPanel.updateEqState();

const barTrack = new BarTrack();
barTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());

let barButtons = [new BarButton (['burger'], 'menu', ()=>fb2kMenu(), null, g=>g/2)];

barButtons.push (new BarButton(
  ['stop10','stop11'],
  ix=> ix==1? 'stopping after this track' : 'stop after this track',
  ()=> fb.StopAfterCurrent = ! fb.StopAfterCurrent,
  ()=> fb.StopAfterCurrent? 1 : 0));

barButtons.push (new BarButton(
  ['stop00','stop01'],
  ix=> ix==0? 'stop playing' : 'playing last track',
  ()=> fb.Stop(),
  ()=> barTrack.isFinalTrack? 1 : 0,
  g => g/6));

barButtons.push (new BarButton(
  ['play','pause','resume'],
  ix=> ix==2? 'resume' : ix==1? 'pause' : 'play',
  ()=> { fb.PlayOrPause(); },
  ()=> fb.IsPlaying? fb.IsPaused? 2 : 1 : 0));

// Ctrl+Back - go to first track in playlist
barButtons.push (new BarButton(
  ['prev'],
  'previous',
  kb=> {
    if ((kb&12)==8 && plman.ActivePlaylist>=0) {
      plman.SetPlaylistFocusItem(plman.ActivePlaylist,0);
      if (fb.StopAfterCurrent)
        fb.Stop();
      else if (fb.IsPlaying)
        fb.Play();
    }
    else if (fb.StopAfterCurrent)
      fb.Stop();
    else
      fb.Prev();
  }));

// Ctrl+Next - go to last track in playlist                 
barButtons.push (new BarButton(
  ['next'],
  'next',
  kb=> {
    if ((kb&12)==8) {
      const px = plman.ActivePlaylist;
      if (px<0)
        return;
      const trackCount = plman.PlaylistItemCount(px)-1;
      if (trackCount>=0) {
        plman.SetPlaylistFocusItem(px,trackCount);
        if (fb.StopAfterCurrent)
          fb.Stop();
        else if (fb.IsPlaying)
          fb.Play();
      }
    }
    else if (fb.StopAfterCurrent)
      fb.Stop();
    else
      fb.Next();
  }));

// Ctrl+Order - repeat mode off
barButtons.push (new BarButton(
  ['repeat0','repeat1','repeat2','repeat3','repeat4','repeat5','repeat6'],
  ix=> BarPanel.orderTips[ix],
  kb=> plman.PlaybackOrder = (kb&12)==8? 0 : BarPanel.nextOrder[plman.PlaybackOrder],
  ()=> plman.PlaybackOrder<=6? plman.PlaybackOrder : 5));

// Ctrl+Preview - extended preview
barButtons.push (new BarButton(
  ['stare0','stare1'],
  ix=> ix==0? 'preview' : 'previewing ('+barPanel.previewTime+'s)',
  kb=> {
    if (barPanel.isPreview)
      barPanel.previewStop();
    else {
      barPanel.previewTime = (kb&12)==8? 6 : 3;
      if (fb.IsPlaying && barTrack.isFile)
        barPanel.previewTimerStart (()=> { if (fb.StopAfterCurrent) fb.Stop(); else fb.Next(); });
    }
  },
  ()=> barPanel.isPreview? 1 : 0));

barButtons.push (new BarButton(
  ['rgt0','rgt1','rgt2'],
  ix=> ix==0? 'apply track ReplayGain' : 'applying track ReplayGain',
  ()=> fb.ReplaygainMode ^= 1,
  ()=> (fb.ReplaygainMode&3)==3? 2 : fb.ReplaygainMode&1));

barButtons.push (new BarButton(
  ['rga0','rga1','rga2'],
  ix=> ix==0? 'apply album ReplayGain' : 'applying album ReplayGain',
  ()=> fb.ReplaygainMode ^= 2,
  ()=> (fb.ReplaygainMode&3)==3? 2 : (fb.ReplaygainMode&2)==2? 1 : 0,
  g => g/2));

barButtons.push (new BarButton(
  ['eq0','eq1'],
  ()=> barPanel.activeEqName==null || barPanel.activeEqName==''? 'show Equalizer' : 'show '+barPanel.activeEqName+' preset',
  kb=> fb.RunMainMenuCommand('View/DSP/Equalizer'),
  ()=> barPanel.activeEqName==null? 0 : 1,
  g => g/2));

barButtons.push (new BarButton(
  ['tree0','tree1','tree2','tree3'],
  ix=> ix==0? 'initialize media library' : 'show Album List',
  ()=> fb.RunMainMenuCommand('Library/Album List'),
  ()=> barPanel.libActivityCount));

barButtons.push (new BarButton(
  ['bolt0','bolt1'],
  ix=> ix==0? 'show Media Library Search' : 'show Media Library Search for dead track',
  kb=> findTrack(kb),
  ()=> barTrack.isFileMissing? 1 : 0));

barButtons.push (new BarButton(
  ['glass'],
  'show Playlist Search',
  ()=> fb.RunMainMenuCommand('Edit/Search'),
  null,
  g => g/2));

for (let lx=1; lx<=4; lx++)
  barButtons.push (new BarButton(
    ['layout' + (lx<4 || barPanel.layoutID<=4? lx : barPanel.layoutID) + (barPanel.layoutID==lx || lx==4 && barPanel.layoutID>=4? '1' : '0')],
    barPanel.layoutID==lx? 'showing layout '+lx : lx==4 && barPanel.layoutID>4? 'show layout '+lx+' (showing ' + barPanel.layoutID + ')' : 'show layout '+lx,
    ()=> fb.RunMainMenuCommand ('View/Layout/Layout '+lx),
    null,
    g => lx==1? g : g/2));

barButtons.push (new BarButton(
  ['balloon0','balloon1'],
  ix=> ix==0? 'find lyrics' : 'show cached lyrics',
  ()=> fb.RunMainMenuCommand('View/Lyrics Show Panel v3'),
  ()=> barTrack.isLyricsPresent? 1 : 0));

barButtons.push (new BarButton (['cog'], 'show Preferences', ()=> fb.ShowPreferences()));

if (barPanel.layoutID==3 || barPanel.layoutID==4) {
  barButtons.push (new BarButton (['console'], 'show Console', ()=> fb.ShowConsole()));
  barButtons.push (new BarButton (['disk'], 'export playlist', ()=> barPanel.save()));
  barButtons.push (new BarButton (['sizeInc'], 'increase size', ()=> fb.RunMainMenuCommand('View/Playlist view/Increase font size')))
  barButtons.push (new BarButton (['sizeDec'], 'decrease size', ()=> fb.RunMainMenuCommand('View/Playlist view/Decrease font size'), null, g=>g/4));
  barButtons.push (new BarButton (['selDead'], 'select dead tracks', ()=> selectDeadTracks()));
  barButtons.push (new BarButton (['selDupes'], 'select duplicates', kb=> selectDupes(kb), null, g=>g/2));
  barButtons.push (new BarButton (['scrollup'], 'scroll to selection', ()=> scrollToSelection(), null, g=>g/2));
}

barButtons.push (new BarButton(
  ['arrows0','arrows1','arrows2','arrows3'],
  ix=> ix==3? 'playing track removed' : 'sync playlist',
  ()=> focusToPlaying(),
  ()=> barTrack.syncState,
  g => g*1.5));

fb.RegisterMainMenuCommand (1,'main-bar');
fb.RegisterMainMenuCommand (2,'main-bar');

window.MinWidth = Math.max (barPanel.minWidth, window.GetProperty ('MIN_WIDTH', 0));
window.MinHeight = Math.max (barPanel.minHeight, window.GetProperty ('MIN_HEIGHT', 24));

/////

function fb2kMenu() {
  const basemenu = window.CreatePopupMenu();
  const contextman = fb.CreateContextMenuManager();
  contextman.InitNowPlaying();

  const child1 = window.CreatePopupMenu(); // File
  const child2 = window.CreatePopupMenu(); // Edit
  const child3 = window.CreatePopupMenu(); // View
  const child4 = window.CreatePopupMenu(); // Playback
  const child5 = window.CreatePopupMenu(); // Library
  const child6 = window.CreatePopupMenu(); // Help
  const child7 = window.CreatePopupMenu(); // Now playing
  const menuman1 = fb.CreateMainMenuManager();
  const menuman2 = fb.CreateMainMenuManager();
  const menuman3 = fb.CreateMainMenuManager();
  const menuman4 = fb.CreateMainMenuManager();
  const menuman5 = fb.CreateMainMenuManager();
  const menuman6 = fb.CreateMainMenuManager();
  child1.AppendTo (basemenu, 0, 'File');
  child2.AppendTo (basemenu, 0, 'Edit');
  child3.AppendTo (basemenu, 0, 'View');
  child4.AppendTo (basemenu, 0, 'Playback');
  child5.AppendTo (basemenu, 0, 'Library');
  child6.AppendTo (basemenu, 0, 'Help');
  basemenu.AppendMenuSeparator();
  child7.AppendTo (basemenu, 0, 'Now Playing');
  menuman1.Init ('File');
  menuman2.Init ('Edit');
  menuman3.Init ('View');
  menuman4.Init ('Playback');
  menuman5.Init ('Library');
  menuman6.Init ('Help');
  menuman1.BuildMenu (child1,   1, 200);
  menuman2.BuildMenu (child2, 201, 200);
  menuman3.BuildMenu (child3, 401, 200);
  menuman4.BuildMenu (child4, 601, 300);
  menuman5.BuildMenu (child5, 901, 300);
  menuman6.BuildMenu (child6,1201, 100);

  contextman.InitNowPlaying();
  contextman.BuildMenu (child7, 1301);

  const r = basemenu.TrackPopupMenu(0,0);
  if (r>0)
    if (r<201)
      menuman1.ExecuteByID(r-1);
    else if (r<401)
      menuman2.ExecuteByID(r-201);
    else if (r<601)
      menuman3.ExecuteByID(r-401);
    else if (r<901)
      menuman4.ExecuteByID(r-601);
    else if (r<1201)
      menuman5.ExecuteByID(r-901);
    else if (r<1301)
      menuman6.ExecuteByID(r-1201);
    else
      contextman.ExecuteByID(r-1301);
}

// default = quoted artist/title
// ctrl = quoted album/date/track
// shift = unquoted artist/title
// alt = none
function findTrack (kb) {
  const ih = fb.GetFocusItem(false);
  let q1 = '';
  let q2 = '';
  if (ih!=null) {
    const fo = ih.GetFileInfo();
    if ((kb&12)==4) {
      const ar = fb.TitleFormat('%artist%').Eval().toLowerCase();
      const ti = fb.TitleFormat('%title%').Eval().toLowerCase();
      if (ar!=null) q1 = ar;
      if (ti!=null) { if (q1!='') q1 += ' '; q1 += ti; }
    }
    else {
      const ar = fb.TitleFormat('%artist%').Eval().toLowerCase();
      const ti = fb.TitleFormat('%title%').Eval().toLowerCase();
      if ((kb&12)!=8) {
        if (ar!=null) q1 = 'artist IS ' + ar;
        if (ti!=null) { if (q1!='') q1 += ' AND '; q1 += 'title IS ' + ti; }
      }
      if ((kb&8)!=0) {
        const al = metavalq(fo,'album');
        const dt = metavalq(fo,'date');
        const tr = metavalq(fo,'tracknumber');
        if (al!=null) q2 = 'album IS ' + al;
        if (dt!=null) { if (q2!='') q2 += ' AND '; q2 += 'date IS ' + dt; }
        if (tr!=null) { if (q2!='') q2 += ' AND '; q2 += 'tracknumber IS ' + tr; }
      }
    }
  }
  const q = q2==''? q1 : q1==''? q2 : q1 + ' OR (' + q2 + ')';
  fb.ShowLibrarySearchUI (q);
}

function selectDeadTracks() {
  const px = plman.ActivePlaylist;
  if (px<0)
    return;
  let deadCount = 0;
  let dt = '';
  const items = plman.GetPlaylistItems(px);
  for (let j = 0; j<items.Count; j++)
    if (! utils.FileExists(items[j].Path)) {
      let f = items[j].GetFileInfo();
      dt += metaval(f,'artist') + ' - ' + metaval(f,'title') + '\n';
      plman.SetPlaylistSelectionSingle (px,j,true);
      deadCount++;
      //console.log ('Dead track @'+j+', path='+items[j].Path);
    }
  let m = deadCount + ' dead track'; if (deadCount!=1) m += 's';
  m += ' selected of ' + items.Count + ' track'; if (items.Count!=1) m += 's';
  fb.ShowPopupMessage (dt, m + ' in playlist ' + plman.GetPlaylistName(px));    
}

function selectDupes(kb) {
  const px = plman.ActivePlaylist;
  if (px<0)
    return;
  const items = plman.GetPlaylistItems(px);
  let f = new Array(items.Count).fill(false);
  let ct = 0;
  let dt = '';
  for (let j0 = 0; j0<items.Count; j0++) {
    if (f[j0])
      continue;
    const fo0 = items[j0].GetFileInfo();
    const ar0 = metaval(fo0,'artist');
    const ti0 = metaval(fo0,'title');
    for (let j1 = j0+1; j1<items.Count; j1++) {
      if (f[j1])
        continue;
      const fo1 = items[j1].GetFileInfo();
      const ar1 = metaval(fo1,'artist');
      const ti1 = metaval(fo1,'title');
      if ((kb&12)!=8 && (ar0!=ar1 || ti0!=ti1) || (kb&12)==8 && items[j0].Path!=items[j1].Path)
        continue;
      if (! f[j0]) {
        ct++;
        f[j0] = true;
        dt += ar0 + ' - ' + ti0 + '\n';
        plman.SetPlaylistSelectionSingle (px,j0,true);
        //console.log ('Dupe track @'+j0+', path='+items[j0].Path);
      }
      ct++;
      f[j1] = true;
      dt += ar1 + ' - ' + ti1 + '\n';
      plman.SetPlaylistSelectionSingle (px,j1,true);
      //console.log ('Dupe track @'+j1+', path='+items[j1].Path);
    }
  }
  let m = ct + ' duplicate track'; if (ct!=1) m += 's';
  m += ' selected of ' + items.Count + ' tracks';
  fb.ShowPopupMessage (dt, m + ' in playlist ' + plman.GetPlaylistName(px));
}

function scrollToSelection() {
  const px = plman.ActivePlaylist;
  if (px>=0)
    for (let j = plman.GetPlaylistFocusItemIndex(px)+1; j<plman.PlaylistItemCount(px); ++j)
      if (plman.IsPlaylistItemSelected(px,j)) {
        plman.SetPlaylistFocusItem (px,j);
        plman.EnsurePlaylistItemVisible (px,j);
        break;
      }
}

function focusToPlaying() {
  const np = plman.GetPlayingItemLocation();
  if (np.IsValid) {
    plman.ActivePlaylist = np.PlaylistIndex;
    plman.ClearPlaylistSelection (plman.ActivePlaylist)
    plman.SetPlaylistFocusItem (np.PlaylistIndex, np.PlaylistItemIndex);
    plman.SetPlaylistSelectionSingle (np.PlaylistIndex,np.PlaylistItemIndex,true);
  }
}

/////

let isDown = false;
let target = null;

function chooseTarget (x,y) {
  const prior = target;
  for (let j = 0; j<barButtons.length; ++j)
    if (barButtons[j].containsXY(x,y)) {
      target = j;
      return prior!=target;
    }
  target = null;
  return prior!==null;
}

function on_dsp_preset_changed() {
  barPanel.updateEqState();
  window.Repaint();
}

function on_item_focus_change() {
  if (barTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem()))
    window.Repaint();
}

function on_library_items_added() {
  barPanel.bumpLibIndicator();
  barTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  window.Repaint();
}

function on_library_items_removed() {
  barPanel.bumpLibIndicator();
  barTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  window.Repaint();
}

function on_library_items_changed() {
  barPanel.bumpLibIndicator();
  barTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  window.Repaint();
}

function on_mouse_lbtn_down (x,y) {
  isDown = true;
  if (target!=null)
    window.Repaint();
}

function on_mouse_lbtn_up (x,y,m) {
  if (isDown) {
    if (target!=null)
      barButtons[target].action(m);
    isDown = false;
    window.Repaint();
  }
}

function on_mouse_leave() {
  if (target!=null) {
    target = null;
    if (barPanel.isTips)
      window.Tooltip.Deactivate();
  }
  if (isDown) {
    isDown = false;
    window.Repaint();
  }
}

function on_mouse_move (x,y) {
  if (chooseTarget(x,y)) {
    window.Repaint();
    if (barPanel.isTips)
      if (target==null)
        window.Tooltip.Deactivate();
      else {
        const tc = barButtons[target].tip;
        window.Tooltip.Text = typeof tc != 'function' ? tc : tc (barButtons[target].selector());
        window.Tooltip.Activate();
      }
  }
}

function on_paint (gr) {
  gr.FillSolidRect (0, 0, barPanel.width, barPanel.height, barPanel.bgColor);
  for (let j = 0; j<barButtons.length; j++) {
    const b = barButtons[j];
    const i = b.imageAt(b.selector());
    const skew = isDown && target==j? 1 : 0;
    gr.DrawImage (i, b.x+skew,barPanel.topPadSize+skew, i.Width,i.Height, 0,0, i.Width,i.Height);
  }
}

function on_playback_follow_cursor_changed() {
  if (barTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem()))
    window.Repaint();
}

function on_playback_new_track() {
  if (barTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem()))
    window.Repaint();
}

function on_playback_order_changed() {
  window.Repaint();
}

function on_playback_pause (isPaused) {
  if (isPaused)
    barPanel.previewTimerStop();
  else if (barPanel.isPreview && barTrack.isFile)
    barPanel.previewTimerStart(()=> { if (fb.StopAfterCurrent) fb.Stop(); else fb.Next(); });
  window.Repaint();
}

function on_playback_starting() {
  if (barPanel.isPreview && barTrack.isFile)
    barPanel.previewTimerStart (()=> { if (fb.StopAfterCurrent) fb.Stop(); else fb.Next(); });
  window.Repaint();
}

function on_playback_stop() {
  barPanel.previewTimerStop();
  if (barTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem()))
    window.Repaint();
}

function on_playlist_items_added() {
  if (barTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem()))
    window.Repaint();
}

function on_playlist_items_reordered() {
  if (barTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem()))
    window.Repaint();
}

function on_playlist_items_removed() {
  if (barTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem()))
    window.Repaint();
}

function on_playlist_stop_after_current_changed() {
  barTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  window.Repaint();
}

function on_playlist_switch() {
  barTrack.parse (fb.GetNowPlaying(), fb.GetFocusItem());
  window.Repaint();
}

function on_replaygain_mode_changed() {
  window.Repaint();
}

function on_size (w,h) {
  barPanel.resize (w,h);
}
