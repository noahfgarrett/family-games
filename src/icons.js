const shapes = {
  arrow: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  sound:
    '<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>',
  silent:
    '<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="m16 9 6 6m0-6-6 6"/>',
  help: '<path d="M7 8a5 5 0 1 1 8 4c-2 1-3 1-3 3M12 20v.1" stroke-width="3.7"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  left: '<path stroke-width="4" d="m15 5-7 7 7 7"/>',
  right: '<path stroke-width="4" d="m9 5 7 7-7 7"/>',
  play: '<path fill="currentColor" d="M5 4Q5 2 7 3l13 8q2 1 0 2L7 21q-2 1-2-1z"/>',
  user: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2z"/>',
  players:
    '<circle cx="9" cy="7" r="4"/><path d="M2 20v-1a7 5 0 0 1 14 0v1zM16 4q6 3 0 7m3 4q3 1 3 5"/>',
  edit: '<path d="m4 15 12-12q4-2 5 5L9 20l-6 1zM14 6l4 4"/>',
  link: '<path d="M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2"/>',
  share: '<path d="M12 15V2m-5 5 5-5 5 5M6 11H3v11h18V11h-3"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  menu: '<path d="M4 5h16M4 12h16M4 19h16"/>',
  crown:
    '<path fill="#ffcd32" stroke="#bf670a" stroke-width="1.6" d="m2 6 5 4 5-7 5 7 5-4-3 13H5z"/>',
  tank: '<path d="M5 13h14a4 4 0 0 1 0 8H5a4 4 0 0 1 0-8Zm0 4h14M5 12l1-7h8l2 7M15 7h7"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
};
export const icon = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">' +
  shapes[k] +
  "</svg>";
