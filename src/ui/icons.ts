export function svgIcon(name: string, color = "currentColor"): string {
  const common = `fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"`;
  const paths: Record<string, string> = {
    soul: `<polygon points="12,2 20,8 17,20 7,20 4,8" ${common}/>`,
    gold: `<circle cx="12" cy="12" r="8" ${common}/><path d="M12 7v10M9 10h6" ${common}/>`,
    hp: `<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 5.6-7 10-7 10z" ${common}/>`,
    pause: `<path d="M8 6v12M16 6v12" ${common}/>`,
    sound: `<path d="M4 10h4l5-4v12l-5-4H4zM16 9a4 4 0 0 1 0 6" ${common}/>`,
    mute: `<path d="M4 10h4l5-4v12l-5-4H4zM16 10l5 5M21 10l-5 5" ${common}/>`,
    shop: `<path d="M4 9h16l-1.5 10h-13zM7 9V7a5 5 0 0 1 10 0v2" ${common}/>`,
    crate: `<path d="M4 8l8-4 8 4v10l-8 4-8-4zM4 8l8 4 8-4M12 12v10" ${common}/>`,
    apple: `<path d="M12 7c2-4 6-3 6 1 3 1 4 5 2 8-2 4-6 5-8 5s-6-1-8-5c-2-3-1-7 2-8 0-4 4-5 6-1z" ${common}/>`,
    portal: `<circle cx="12" cy="12" r="8" ${common}/><circle cx="12" cy="12" r="3" ${common}/>`,
    altar: `<path d="M6 20h12M8 20V10l4-6 4 6v10" ${common}/>`,
    bug: `<ellipse cx="12" cy="13" rx="6" ry="5" ${common}/><path d="M12 8V5M7 10L4 8M17 10l3-2M7 16l-3 2M17 16l3 2" ${common}/>`,
    dash: `<path d="M4 12h10M12 7l6 5-6 5" ${common}/>`,
    ult: `<polygon points="12,3 14.5,9 21,9.5 16,14 17.5,21 12,17.5 6.5,21 8,14 3,9.5 9.5,9" ${common}/>`,
    weapon: `<path d="M4 14h10l6-4v8l-6-4H4z" ${common}/>`,
    repair: `<path d="M14 6l4 4-8 8H6v-4z" ${common}/>`,
    fuse: `<path d="M7 7h4v4H7zM13 13h4v4h-4zM11 9l2 4" ${common}/>`,
    lock: `<rect x="6" y="11" width="12" height="9" ${common}/><path d="M9 11V8a3 3 0 0 1 6 0v3" ${common}/>`,
  };
  const body = paths[name] || paths.weapon;
  return `<svg class="ico" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">${body}</svg>`;
}
