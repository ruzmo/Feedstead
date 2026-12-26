const byId = id => document.getElementById(id);
const limit = 5;
const statusLine = byId("status");
async function render() {
  const state = await chrome.storage.local.get({...defaults, pins:[]});
  for (const key of Object.keys(defaults)) if(key!=="level") byId(key).checked = state[key];
  if(document.activeElement!==byId("level")) byId("level").value = state.level;
  byId("percent").textContent=state.remember ? state.level+"%" : "Off";
  const links = state.pins.filter(url => canonicalClip(url) === url);
  byId("count").textContent = links.length + " / " + limit;
  byId("list").replaceChildren();
  for (const link of links) {
    const row = document.createElement("div");
    row.className = "row";
    const a = document.createElement("a");
    a.href = link;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.title = link;
    a.textContent = link.split("/")[3] + " · …" + link.slice(-6);
    const remove = document.createElement("button");
    remove.textContent = "×";
    remove.setAttribute("aria-label", "Remove " + a.textContent);
    remove.onclick = async () => {
      await chrome.storage.local.set({pins:links.filter(x => x !== link)});
      statusLine.textContent = "Link removed.";
    };
    row.append(a,remove);
    byId("list").append(row);
  }
}
for (const key of Object.keys(defaults)) {
  if(key==="level")continue;
  byId(key).onchange = e => chrome.storage.local.set({[key]:e.target.checked});
}
byId("level").oninput = e => {byId("percent").textContent=e.target.value+"%"};
byId("level").onchange = e => chrome.storage.local.set({remember:true,level:Number(e.target.value)});
byId("pin").onclick = async () => {
  try {
    const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
    const link = canonicalClip(await chrome.tabs.sendMessage(tab.id, "pin"));
    if (!link) {
      statusLine.textContent = "Open the individual TikTok post and try again.";
      return;
    }
    const {pins} = await chrome.storage.local.get({pins:[]});
    if (pins.includes(link)) statusLine.textContent = "Already pinned.";
    else if (pins.length >= limit) statusLine.textContent = "Remove a pin to make space.";
    else {
      await chrome.storage.local.set({pins:[link, ...pins]});
      statusLine.textContent = "Pinned on this device.";
    }
  } catch {
    statusLine.textContent = "Open or reload a TikTok video tab first.";
  }
};
chrome.storage.onChanged.addListener(render);
render();
