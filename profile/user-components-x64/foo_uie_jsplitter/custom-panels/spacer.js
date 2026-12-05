"use strict";
window.DefineScript ('spacer', { author:'kaosborn', options:{grab_focus:false} } );
window.EraseOnRepaint = true;

const minWidth = window.GetProperty ('MIN_WIDTH', 4);
const minHeight = window.GetProperty ('MIN_HEIGHT', 4);

let fgColor;
let bgColor;
initColors();

window.MinWidth = Math.max(minWidth,0);
window.MinHeight = Math.max(minHeight,0);

function initColors() {
  fgColor = window.GetColourCUI(0);
  bgColor = window.GetColourCUI(3);
}

function on_colours_changed() {
  initColors();
  window.Repaint();
}
