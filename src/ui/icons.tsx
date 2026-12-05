// Small stroke icons (24×24 grid).
const S = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
export const I = {
  undo: S('M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3'),
  redo: S('m15 14 5-5-5-5M20 9H9a5 5 0 0 0 0 10h3'),
  move: S('M12 2v20M2 12h20M12 2l-3 3M12 2l3 3M12 22l-3-3M12 22l3-3M2 12l3-3M2 12l3 3M22 12l-3-3M22 12l-3 3'),
  rotate: S('M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5'),
  door: S('M4 21h16M6 21V4l9 2v15M11 12h.01'),
  moon: S('M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z'),
  tag: S('M3 12V4h8l10 10-8 8L3 12zM7.5 7.5h.01'),
  menu: S('M4 6h16M4 12h16M4 18h16'),
  cube: S('m12 2 9 5v10l-9 5-9-5V7zM12 22V12M21 7l-9 5-9-5'),
  eye: S('M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'),
  eyeOff: S('M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.6A17 17 0 0 0 2 12s4 7 10 7a9.7 9.7 0 0 0 5.4-1.6'),
  lock: S('M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4'),
  unlock: S('M5 11h14v10H5zM8 11V7a4 4 0 0 1 7.5-2'),
  camera: S('M3 7h4l2-3h6l2 3h4v13H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'),
  x: S('M6 6l12 12M18 6 6 18'),
  plus: S('M12 5v14M5 12h14'),
  copy: S('M8 8h12v12H8zM4 16V4h12'),
  trash: S('M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15'),
  send: S('M22 2 11 13M22 2l-7 20-4-9-9-4z'),
  upload: S('M12 16V4M7 9l5-5 5 5M4 20h16'),
  ext: S('M14 4h6v6M20 4l-9 9M18 14v6H4V6h6'),
};
