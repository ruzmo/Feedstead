const defaults = { typing: true, quiet: true, starter: true, economy:true, recovery:true,
  oneStep:true, theater:false, remember:false, level:70 };
function canonicalClip(link) {
  try {
    const u = new URL(link, "https://www.tiktok.com/");
    const match = u.pathname.match(/^\/@[\w.-]+\/(?:video|photo)\/\d+\/?$/);
    if (match && u.origin === "https://www.tiktok.com") return u.origin + u.pathname.replace(/\/$/, "");
  } catch {}
  return null;
}
